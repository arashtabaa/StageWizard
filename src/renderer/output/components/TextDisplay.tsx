import React from 'react';
import { TextConfig } from '@shared/types';

interface TextDisplayProps {
  config: TextConfig;
}

// Helper to detect if a text contains Persian/Arabic characters
export function containsPersianOrArabic(text: string): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export const TextDisplay: React.FC<TextDisplayProps> = ({ config }) => {
  const {
    title,
    subtitle,
    body,
    alignment = 'center',
    fontSize = 54,
    textColor = '#ffffff',
    backgroundColor = '#000000',
  } = config;

  const isRtl =
    containsPersianOrArabic(title) ||
    containsPersianOrArabic(subtitle) ||
    containsPersianOrArabic(body);

  const directionClass = isRtl ? 'rtl' : 'ltr';
  const alignClass = `align-${alignment}`;

  const titleSize = `${fontSize * 1.3}px`;
  const subtitleSize = `${fontSize * 0.75}px`;
  const bodySize = `${fontSize * 0.6}px`;

  return (
    <div
      className="text-display-container"
      style={{
        backgroundColor: backgroundColor || '#000000',
      }}
    >
      <div
        className={`text-card ${directionClass} ${alignClass}`}
        style={{ color: textColor || '#ffffff' }}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {title && (
          <h1
            className="text-card-title"
            style={{ fontSize: titleSize, color: textColor }}
          >
            {title}
          </h1>
        )}

        {subtitle && (
          <h2
            className="text-card-subtitle"
            style={{ fontSize: subtitleSize, color: textColor }}
          >
            {subtitle}
          </h2>
        )}

        {body && (
          <div
            className="text-card-body"
            style={{ fontSize: bodySize, color: textColor }}
          >
            {body}
          </div>
        )}
      </div>
    </div>
  );
};

export default TextDisplay;
