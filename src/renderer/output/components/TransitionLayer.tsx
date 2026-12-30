import React, { useState, useEffect, useRef, ReactNode } from 'react';
import { TransitionType } from '@shared/types';

interface TransitionLayerProps {
  content: ReactNode;
  contentKey: string;
  transition?: TransitionType;
  duration?: number; // ms
}

interface LayerItem {
  key: string;
  element: ReactNode;
}

export const TransitionLayer: React.FC<TransitionLayerProps> = ({
  content,
  contentKey,
  transition = 'cut',
  duration = 300,
}) => {
  const [currentLayer, setCurrentLayer] = useState<LayerItem>({
    key: contentKey,
    element: content,
  });

  const [previousLayer, setPreviousLayer] = useState<LayerItem | null>(null);
  const [isFading, setIsFading] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // If key hasn't changed, update element content in-place without triggering transition
    if (contentKey === currentLayer.key) {
      setCurrentLayer({ key: contentKey, element: content });
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (transition !== 'cut' && duration > 0) {
      // Begin fade transition:
      // Keep old layer as previousLayer
      setPreviousLayer(currentLayer);
      setCurrentLayer({ key: contentKey, element: content });
      setIsFading(true);

      timerRef.current = setTimeout(() => {
        setPreviousLayer(null);
        setIsFading(false);
      }, duration);
    } else {
      // Cut transition (instant)
      setPreviousLayer(null);
      setIsFading(false);
      setCurrentLayer({ key: contentKey, element: content });
    }

  }, [contentKey, content, transition, duration]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="transition-container">
      {/* Background/Previous layer during fade */}
      {previousLayer && (
        <div
          key={`prev-${previousLayer.key}`}
          className="transition-layer"
          style={{
            zIndex: 1,
            opacity: 1,
          }}
        >
          {previousLayer.element}
        </div>
      )}

      {/* Current / Incoming layer */}
      <div
        key={`curr-${currentLayer.key}`}
        className="transition-layer"
        style={{
          zIndex: 2,
          opacity: isFading && (transition === 'fade' || transition === 'crossfade' || transition === 'zoom') ? 0 : 1,
          animation:
            isFading && duration > 0
              ? transition === 'slide' || transition === 'push'
                ? `slideIn ${duration}ms cubic-bezier(0.16, 1, 0.3, 1) forwards`
                : transition === 'zoom'
                ? `zoomIn ${duration}ms cubic-bezier(0.16, 1, 0.3, 1) forwards`
                : `fadeIn ${duration}ms ease-in-out forwards`
              : undefined,
        }}
      >
        {currentLayer.element}
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        @keyframes zoomIn {
          from { transform: scale(0.94); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default TransitionLayer;
