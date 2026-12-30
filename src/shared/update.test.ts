import { describe, it, expect } from 'vitest';
import {
  parseSemver,
  compareSemver,
  isNewerVersion,
  selectUpdateAsset,
  isTrustedDownloadUrl,
  parseSha256Digest,
  evaluateRelease,
  GitHubRelease,
} from './update';

const release = (over: Partial<GitHubRelease> = {}): GitHubRelease => ({
  tag_name: 'v1.1.0',
  name: 'Stage Wizard 1.1.0',
  body: 'Bug fixes',
  html_url: 'https://github.com/arashtabaa/StageWizard/releases/tag/v1.1.0',
  draft: false,
  prerelease: false,
  assets: [
    {
      name: 'StageWizard-Portable-1.1.0.exe',
      size: 76000000,
      browser_download_url:
        'https://github.com/arashtabaa/StageWizard/releases/download/v1.1.0/StageWizard-Portable-1.1.0.exe',
      digest: `sha256:${'a'.repeat(64)}`,
    },
    {
      name: 'StageWizard-Setup-1.1.0.exe',
      size: 78000000,
      browser_download_url:
        'https://github.com/arashtabaa/StageWizard/releases/download/v1.1.0/StageWizard-Setup-1.1.0.exe',
    },
  ],
  ...over,
});

describe('semver', () => {
  it('parses v-prefixed and plain versions', () => {
    expect(parseSemver('v1.2.3')?.major).toBe(1);
    expect(parseSemver('1.2.3')?.patch).toBe(3);
    expect(parseSemver('not-a-version')).toBeNull();
    expect(parseSemver('1.2')).toBeNull();
  });

  it('compares numerically, not lexically', () => {
    expect(compareSemver('1.10.0', '1.9.9')).toBe(1);
    expect(compareSemver('v2.0.0', '1.99.99')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1);
  });

  it('ranks releases above prereleases', () => {
    expect(compareSemver('1.0.0', '1.0.0-beta')).toBe(1);
    expect(compareSemver('1.0.0-beta.2', '1.0.0-beta.10')).toBe(-1);
    expect(isNewerVersion('1.1.0', '1.0.0')).toBe(true);
    expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false);
    expect(isNewerVersion('garbage', '1.0.0')).toBe(false);
  });
});

describe('asset selection', () => {
  it('picks portable vs setup by install kind', () => {
    expect(selectUpdateAsset(release(), 'portable')?.name).toContain('Portable');
    expect(selectUpdateAsset(release(), 'nsis')?.name).toContain('Setup');
    expect(selectUpdateAsset(release(), 'dev')?.name).toContain('Portable');
  });

  it('returns null when the matching asset is missing', () => {
    const onlyPortable = release({ assets: [release().assets![0]] });
    expect(selectUpdateAsset(onlyPortable, 'nsis')).toBeNull();
    expect(selectUpdateAsset(release({ assets: [] }), 'portable')).toBeNull();
  });
});

describe('download URL validation', () => {
  it('accepts this repo release downloads and the redirect host', () => {
    expect(
      isTrustedDownloadUrl(
        'https://github.com/arashtabaa/StageWizard/releases/download/v1.1.0/StageWizard-Portable-1.1.0.exe'
      )
    ).toBe(true);
    expect(isTrustedDownloadUrl('https://objects.githubusercontent.com/abc?sig=x')).toBe(true);
  });

  it('rejects other repos, hosts and plain http', () => {
    expect(
      isTrustedDownloadUrl('https://github.com/evil/StageWizard/releases/download/v9/x.exe')
    ).toBe(false);
    expect(
      isTrustedDownloadUrl('https://github.com/arashtabaa/Other/releases/download/v9/x.exe')
    ).toBe(false);
    expect(isTrustedDownloadUrl('https://example.com/StageWizard-Portable-1.1.0.exe')).toBe(false);
    expect(
      isTrustedDownloadUrl(
        'http://github.com/arashtabaa/StageWizard/releases/download/v1.1.0/x.exe'
      )
    ).toBe(false);
    expect(isTrustedDownloadUrl('not a url')).toBe(false);
  });
});

describe('evaluateRelease', () => {
  it('offers a newer release with asset and digest', () => {
    const result = evaluateRelease(release(), '1.0.0', 'portable');
    expect(result.status).toBe('available');
    if (result.status === 'available') {
      expect(result.info.latestVersion).toBe('1.1.0');
      expect(result.info.asset?.sha256).toBe('a'.repeat(64));
    }
  });

  it('reports latest when equal or older', () => {
    expect(evaluateRelease(release(), '1.1.0', 'portable').status).toBe('latest');
    expect(evaluateRelease(release(), '2.0.0', 'portable').status).toBe('latest');
  });

  it('never offers drafts or prereleases', () => {
    expect(evaluateRelease(release({ draft: true }), '1.0.0', 'portable').status).toBe('latest');
    expect(evaluateRelease(release({ prerelease: true }), '1.0.0', 'portable').status).toBe(
      'latest'
    );
  });

  it('drops an asset whose URL is untrusted', () => {
    const bad = release();
    bad.assets![0].browser_download_url = 'https://example.com/evil.exe';
    const result = evaluateRelease(bad, '1.0.0', 'portable');
    expect(result.status).toBe('available');
    if (result.status === 'available') expect(result.info.asset).toBeNull();
  });

  it('parses sha256 digests only in the expected shape', () => {
    expect(parseSha256Digest(`sha256:${'B'.repeat(64)}`)).toBe('b'.repeat(64));
    expect(parseSha256Digest('md5:abc')).toBeNull();
    expect(parseSha256Digest(null)).toBeNull();
  });
});
