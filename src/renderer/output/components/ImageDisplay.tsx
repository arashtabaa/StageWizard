import React, { useState, useEffect } from 'react';
import { ImageFitMode } from '@shared/types';
import { resolveMediaSource } from '@shared/mediaUrl';

export { resolveMediaSource };
export const formatMediaUrl = resolveMediaSource;

interface ImageDisplayProps {
  path: string;
  fitMode?: ImageFitMode;
}

export const ImageDisplay: React.FC<ImageDisplayProps> = ({ path, fitMode = 'fit' }) => {
  const [loaded, setLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  const formattedUrl = resolveMediaSource(path);

  useEffect(() => {
    setLoaded(false);
    setHasError(false);
  }, [path]);

  const fitClass = `image-fit-${fitMode}`;

  if (hasError || !path) {
    return <div className="image-display" />;
  }

  return (
    <div className="image-display">
      <img
        src={formattedUrl}
        alt=""
        className={fitClass}
        style={{
          opacity: loaded ? 1 : 0,
          transition: 'opacity 0.15s ease-in',
        }}
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        draggable={false}
      />
    </div>
  );
};

export default ImageDisplay;
