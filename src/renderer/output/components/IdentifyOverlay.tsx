import React, { useEffect, useState } from 'react';

interface IdentifyOverlayProps {
  displayNumber: number;
  onDismiss?: () => void;
}

export const IdentifyOverlay: React.FC<IdentifyOverlayProps> = ({ displayNumber, onDismiss }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      if (onDismiss) {
        onDismiss();
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, [displayNumber, onDismiss]);

  if (!visible) return null;

  return (
    <div className="identify-overlay">
      <div className="identify-badge">
        <span className="identify-label">DISPLAY</span>
        <span className="identify-number">{displayNumber}</span>
      </div>
    </div>
  );
};

export default IdentifyOverlay;
