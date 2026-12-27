// src/renderer/src/components/Modal.tsx — Unified animated modal component
import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../store/useStore';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
  ariaLabelledBy?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  className = '',
  style,
  children,
  closeOnBackdrop = true,
  closeOnEsc = true,
  ariaLabelledBy,
}) => {
  const uiAnimations = useStore((s) => s.settings.uiAnimations ?? 'on');
  const [mounted, setMounted] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const closingTimeoutRef = useRef<number | null>(null);

  // Check system prefers-reduced-motion
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const effectiveAnimMode = prefersReduced && uiAnimations === 'on' ? 'reduced' : uiAnimations;

  // Animation duration in ms based on animation mode
  const getExitDuration = () => {
    if (effectiveAnimMode === 'off') return 0;
    if (effectiveAnimMode === 'reduced') return 100;
    return 160;
  };

  useEffect(() => {
    if (isOpen) {
      if (closingTimeoutRef.current) {
        clearTimeout(closingTimeoutRef.current);
        closingTimeoutRef.current = null;
      }
      setMounted(true);
      setIsClosing(false);
    } else if (mounted && !isClosing) {
      const duration = getExitDuration();
      if (duration === 0) {
        setMounted(false);
        setIsClosing(false);
      } else {
        setIsClosing(true);
        closingTimeoutRef.current = window.setTimeout(() => {
          setMounted(false);
          setIsClosing(false);
          closingTimeoutRef.current = null;
        }, duration);
      }
    }
  }, [isOpen, effectiveAnimMode]);

  useEffect(() => {
    return () => {
      if (closingTimeoutRef.current) {
        clearTimeout(closingTimeoutRef.current);
      }
    };
  }, []);

  // Escape key handler
  useEffect(() => {
    if (!mounted || !closeOnEsc) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mounted, closeOnEsc, onClose]);

  if (!mounted) return null;

  const animClass =
    effectiveAnimMode === 'off'
      ? 'modal--no-anim'
      : effectiveAnimMode === 'reduced'
      ? 'modal--reduced-anim'
      : 'modal--full-anim';

  const closingClass = isClosing ? 'modal--closing' : 'modal--entering';

  return (
    <div
      className={`dialog-overlay ${animClass} ${closingClass}`}
      onClick={() => {
        if (closeOnBackdrop && !isClosing) {
          onClose();
        }
      }}
      style={{ zIndex: 9999 }}
    >
      <div
        className={`dialog ${className} ${animClass} ${closingClass}`}
        onClick={(e) => e.stopPropagation()}
        style={style}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
      >
        {children}
      </div>
    </div>
  );
};
