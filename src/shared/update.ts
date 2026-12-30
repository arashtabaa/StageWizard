// src/shared/update.ts — Pure update logic (semver, release/asset selection,
// URL validation). Kept free of Electron/Node imports so it is unit-testable
// and shared by the main-process updater.

export const UPDATE_REPO_OWNER = 'arashtabaa';
export const UPDATE_REPO_NAME = 'StageWizard';
export const UPDATE_API_URL = `https://api.github.com/repos/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases/latest`;

export type InstallKind = 'portable' | 'nsis' | 'dev';

export interface ReleaseAsset {
  name: string;
  size: number;
  browser_download_url: string;
  digest?: string | null;
}

export interface GitHubRelease {
  tag_name?: string;
  name?: string;
  body?: string | null;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: ReleaseAsset[];
}

export interface UpdateAssetInfo {
  name: string;
  size: number;
  downloadUrl: string;
  /** sha256 hex digest when the GitHub API provides one, else null. */
  sha256: string | null;
}

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  releaseNotes: string;
  releaseUrl: string;
  installKind: InstallKind;
  asset: UpdateAssetInfo | null;
}

export type UpdateCheckResult =
  | { status: 'available'; info: UpdateInfo }
  | { status: 'latest'; currentVersion: string; latestVersion: string }
  | { status: 'error'; currentVersion: string; error: string };

export type UpdateInstallResult =
  | { status: 'installing' }
  | { status: 'dev-mode' }
  | { status: 'saved-fallback'; path: string }
  | { status: 'cancelled' }
  | { status: 'error'; error: string };

export interface UpdateProgress {
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

/** Parse "v1.2.3", "1.2.3-beta.1+build" etc. Returns null when unparsable. */
export function parseSemver(
  input: string
): { major: number; minor: number; patch: number; prerelease: string[] } | null {
  if (typeof input !== 'string') return null;
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(
    input.trim()
  );
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

/** Compare two semver strings. Returns -1, 0 or 1; null when either is invalid. */
export function compareSemver(a: string, b: string): number | null {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return null;
  for (const key of ['major', 'minor', 'patch'] as const) {
    if (pa[key] !== pb[key]) return pa[key] < pb[key] ? -1 : 1;
  }
  // A release outranks any of its prereleases (1.0.0 > 1.0.0-beta).
  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0;
  if (pa.prerelease.length === 0) return 1;
  if (pb.prerelease.length === 0) return -1;
  const len = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < len; i++) {
    const xa = pa.prerelease[i];
    const xb = pb.prerelease[i];
    if (xa === undefined) return -1;
    if (xb === undefined) return 1;
    const na = /^\d+$/.test(xa) ? Number(xa) : null;
    const nb = /^\d+$/.test(xb) ? Number(xb) : null;
    if (na !== null && nb !== null) {
      if (na !== nb) return na < nb ? -1 : 1;
    } else if (na !== null) {
      return -1; // numeric identifiers rank below alphanumeric
    } else if (nb !== null) {
      return 1;
    } else if (xa !== xb) {
      return xa < xb ? -1 : 1;
    }
  }
  return 0;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const cmp = compareSemver(candidate, current);
  return cmp !== null && cmp > 0;
}

const PORTABLE_ASSET_RE = /^StageWizard-Portable-.+\.exe$/i;
const SETUP_ASSET_RE = /^StageWizard-Setup-.+\.exe$/i;

/**
 * Pick the release asset matching the install kind. Dev builds report the
 * portable asset (for size display); installing is refused later in dev mode.
 */
export function selectUpdateAsset(
  release: GitHubRelease,
  kind: InstallKind
): ReleaseAsset | null {
  const assets = Array.isArray(release.assets) ? release.assets : [];
  const re = kind === 'nsis' ? SETUP_ASSET_RE : PORTABLE_ASSET_RE;
  return (
    assets.find(
      (a) =>
        a &&
        typeof a.name === 'string' &&
        re.test(a.name) &&
        typeof a.browser_download_url === 'string' &&
        typeof a.size === 'number' &&
        a.size > 0
    ) ?? null
  );
}

/**
 * Only GitHub release-download URLs for this repository are accepted, plus
 * the objects.githubusercontent.com host GitHub redirects downloads to.
 */
export function isTrustedDownloadUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.hostname === 'objects.githubusercontent.com') return true;
  if (url.hostname !== 'github.com') return false;
  const prefix = `/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases/download/`;
  return url.pathname.startsWith(prefix) && url.pathname.length > prefix.length;
}

export function parseSha256Digest(digest: string | null | undefined): string | null {
  if (!digest) return null;
  const match = /^sha256:([0-9a-fA-F]{64})$/.exec(digest.trim());
  return match ? match[1].toLowerCase() : null;
}

/**
 * Turn a GitHub "latest release" payload into a check result. Drafts and
 * prereleases are never offered. `asset` may be null when the release has no
 * matching build yet; the dialog then cannot install and says so.
 */
export function evaluateRelease(
  release: GitHubRelease,
  currentVersion: string,
  kind: InstallKind
): UpdateCheckResult {
  const tag = typeof release.tag_name === 'string' ? release.tag_name : '';
  const latestVersion = tag.replace(/^v/i, '');
  if (release.draft || release.prerelease || !parseSemver(latestVersion)) {
    return { status: 'latest', currentVersion, latestVersion: latestVersion || currentVersion };
  }
  if (!isNewerVersion(latestVersion, currentVersion)) {
    return { status: 'latest', currentVersion, latestVersion };
  }
  const asset = selectUpdateAsset(release, kind);
  const notes = typeof release.body === 'string' ? release.body.trim() : '';
  return {
    status: 'available',
    info: {
      currentVersion,
      latestVersion,
      releaseName: release.name || tag,
      releaseNotes: notes.length > 2000 ? `${notes.slice(0, 2000)}…` : notes,
      releaseUrl:
        typeof release.html_url === 'string'
          ? release.html_url
          : `https://github.com/${UPDATE_REPO_OWNER}/${UPDATE_REPO_NAME}/releases`,
      installKind: kind,
      asset:
        asset && isTrustedDownloadUrl(asset.browser_download_url)
          ? {
              name: asset.name,
              size: asset.size,
              downloadUrl: asset.browser_download_url,
              sha256: parseSha256Digest(asset.digest),
            }
          : null,
    },
  };
}
