import React, { useState, useEffect, useRef } from 'react';
import { TestPatternType, APP_NAME, APP_VERSION, APP_SUBTITLE } from '@shared/types';

interface TestPatternProps {
  type: TestPatternType;
  displayNumber?: number;
}

export const TestPattern: React.FC<TestPatternProps> = ({ type, displayNumber = 1 }) => {
  // Common state for dynamic patterns (info, motion)
  const [dimensions, setDimensions] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
    pixelRatio: window.devicePixelRatio || 1,
  });

  const [currentTime, setCurrentTime] = useState(new Date());
  const motionCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Resize listener
  useEffect(() => {
    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
        screenWidth: window.screen.width,
        screenHeight: window.screen.height,
        pixelRatio: window.devicePixelRatio || 1,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Clock interval for 'info'
  useEffect(() => {
    if (type !== 'info') return;
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, [type]);

  // Animation frame loop for 'motion'
  useEffect(() => {
    if (type !== 'motion') return;

    let animationId: number;
    let frameCount = 0;
    let lastFpsTime = performance.now();
    let currentFps = 60;
    let xPos = 0;
    let direction = 1;

    const renderMotion = (time: number) => {
      const canvas = motionCanvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = canvas.width;
      const height = canvas.height;

      // Update FPS every 500ms
      frameCount++;
      if (time - lastFpsTime >= 500) {
        currentFps = Math.round((frameCount * 1000) / (time - lastFpsTime));
        frameCount = 0;
        lastFpsTime = time;
      }

      // Clear background
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, width, height);

      // Grid background
      ctx.strokeStyle = '#222222';
      ctx.lineWidth = 1;
      const step = 80;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Moving bar
      const barWidth = 80;
      const speed = 12; // px per frame
      xPos += speed * direction;
      if (xPos + barWidth >= width) {
        xPos = width - barWidth;
        direction = -1;
      } else if (xPos <= 0) {
        xPos = 0;
        direction = 1;
      }

      // Draw sweeping bar
      const barGradient = ctx.createLinearGradient(xPos, 0, xPos + barWidth, 0);
      barGradient.addColorStop(0, '#3b82f6');
      barGradient.addColorStop(0.5, '#60a5fa');
      barGradient.addColorStop(1, '#93c5fd');
      ctx.fillStyle = barGradient;
      ctx.fillRect(xPos, 120, barWidth, height - 240);

      // Center rotating wheel
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = 90;
      const angle = (time / 1000) * Math.PI * 2; // 1 revolution per second

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(angle);

      // Circle rim
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Circle quadrants
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, 0, Math.PI / 2);
      ctx.fill();

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, Math.PI, (3 * Math.PI) / 2);
      ctx.fill();

      ctx.restore();

      // Stats HUD
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px monospace';
      ctx.fillText(`FPS: ${currentFps}`, 60, 70);

      ctx.font = '22px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`Frame Time: ${time.toFixed(1)} ms`, 60, 110);
      ctx.fillText(
        `Resolution: ${width} x ${height} @ ${window.devicePixelRatio || 1}x`,
        width - 450,
        70
      );

      animationId = requestAnimationFrame(renderMotion);
    };

    animationId = requestAnimationFrame(renderMotion);
    return () => cancelAnimationFrame(animationId);
  }, [type]);

  // Aspect ratio string calculation
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(dimensions.width, dimensions.height);
  const aspectString = `${dimensions.width / divisor}:${dimensions.height / divisor}`;

  switch (type) {
    case 'white':
      return <div className="test-pattern-container" style={{ backgroundColor: '#ffffff' }} />;

    case 'black':
      return <div className="test-pattern-container" style={{ backgroundColor: '#000000' }} />;

    case 'red':
      return <div className="test-pattern-container" style={{ backgroundColor: '#ff0000' }} />;

    case 'green':
      return <div className="test-pattern-container" style={{ backgroundColor: '#00ff00' }} />;

    case 'blue':
      return <div className="test-pattern-container" style={{ backgroundColor: '#0000ff' }} />;

    case 'grayscale': {
      const steps = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      return (
        <div
          className="test-pattern-container"
          style={{ flexDirection: 'column', padding: '30px', gap: '24px' }}
        >
          {/* Step bars */}
          <div style={{ display: 'flex', width: '100%', height: '45%' }}>
            {steps.map((step) => {
              const lum = Math.round((step / 100) * 255);
              const hex = `rgb(${lum}, ${lum}, ${lum})`;
              return (
                <div
                  key={step}
                  style={{
                    flex: 1,
                    backgroundColor: hex,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    paddingBottom: '16px',
                    color: step > 50 ? '#000000' : '#ffffff',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    fontSize: '18px',
                  }}
                >
                  {step}%
                </div>
              );
            })}
          </div>

          {/* Continuous gradient */}
          <div
            style={{
              width: '100%',
              height: '45%',
              background: 'linear-gradient(to right, #000000 0%, #ffffff 100%)',
              border: '1px solid #333333',
            }}
          />
        </div>
      );
    }

    case 'colorbars': {
      // SMPTE color bars
      const topBars = [
        '#c0c0c0', // 75% Gray
        '#c0c000', // Yellow
        '#00c0c0', // Cyan
        '#00c000', // Green
        '#c000c0', // Magenta
        '#c00000', // Red
        '#0000c0', // Blue
      ];
      const middleBars = [
        '#0000c0', // Blue
        '#131313', // Black
        '#c000c0', // Magenta
        '#131313', // Black
        '#00c0c0', // Cyan
        '#131313', // Black
        '#c0c0c0', // Gray
      ];
      return (
        <div className="test-pattern-container" style={{ flexDirection: 'column' }}>
          {/* Top 67% */}
          <div style={{ display: 'flex', width: '100%', height: '67%' }}>
            {topBars.map((color, idx) => (
              <div key={idx} style={{ flex: 1, backgroundColor: color }} />
            ))}
          </div>
          {/* Middle 8% */}
          <div style={{ display: 'flex', width: '100%', height: '8%' }}>
            {middleBars.map((color, idx) => (
              <div key={idx} style={{ flex: 1, backgroundColor: color }} />
            ))}
          </div>
          {/* Bottom 25% (I, White, Q, Black, PLUGE) */}
          <div style={{ display: 'flex', width: '100%', height: '25%' }}>
            <div style={{ flex: 1.25, backgroundColor: '#00214c' }} /> {/* -I */}
            <div style={{ flex: 1.25, backgroundColor: '#ffffff' }} /> {/* 100% White */}
            <div style={{ flex: 1.25, backgroundColor: '#32006a' }} /> {/* +Q */}
            <div style={{ flex: 1.25, backgroundColor: '#131313' }} /> {/* Black */}
            {/* PLUGE (Superblack, Black, Gray) */}
            <div style={{ flex: 0.67, backgroundColor: '#070707' }} />
            <div style={{ flex: 0.67, backgroundColor: '#131313' }} />
            <div style={{ flex: 0.67, backgroundColor: '#1f1f1f' }} />
            <div style={{ flex: 1.49, backgroundColor: '#131313' }} />
          </div>
        </div>
      );
    }

    case 'checkerboard': {
      const cols = 16;
      const rows = 9;
      return (
        <div
          className="test-pattern-container"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`,
          }}
        >
          {Array.from({ length: cols * rows }).map((_, i) => {
            const x = i % cols;
            const y = Math.floor(i / cols);
            const isWhite = (x + y) % 2 === 0;
            return (
              <div
                key={i}
                style={{
                  backgroundColor: isWhite ? '#ffffff' : '#000000',
                  width: '100%',
                  height: '100%',
                }}
              />
            );
          })}
        </div>
      );
    }

    case 'grid': {
      return (
        <div className="test-pattern-container">
          <svg width="100%" height="100%" style={{ position: 'absolute', top: 0, left: 0 }}>
            <defs>
              <pattern id="smallGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#222222" strokeWidth="1" />
              </pattern>
              <pattern id="mainGrid" width="160" height="160" patternUnits="userSpaceOnUse">
                <rect width="160" height="160" fill="url(#smallGrid)" />
                <path d="M 160 0 L 0 0 0 160" fill="none" stroke="#444444" strokeWidth="1.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#mainGrid)" />

            {/* Center axes */}
            <line
              x1="50%"
              y1="0"
              x2="50%"
              y2="100%"
              stroke="#ef4444"
              strokeWidth="2"
            />
            <line
              x1="0"
              y1="50%"
              x2="100%"
              y2="50%"
              stroke="#ef4444"
              strokeWidth="2"
            />

            {/* Center target circle */}
            <circle
              cx="50%"
              cy="50%"
              r="120"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2"
            />
            <circle
              cx="50%"
              cy="50%"
              r="240"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2"
            />
          </svg>
        </div>
      );
    }

    case 'safe-area': {
      return (
        <div className="test-pattern-container">
          {/* Action Safe (93%) */}
          <div
            style={{
              position: 'absolute',
              width: '93%',
              height: '93%',
              border: '2px dashed #eab308',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'flex-start',
              padding: '8px',
              color: '#eab308',
              fontFamily: 'monospace',
              fontSize: '14px',
              fontWeight: 700,
            }}
          >
            ACTION SAFE (93%)
          </div>

          {/* Title Safe (90%) */}
          <div
            style={{
              position: 'absolute',
              width: '90%',
              height: '90%',
              border: '2px solid #22c55e',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'flex-start',
              padding: '8px',
              color: '#22c55e',
              fontFamily: 'monospace',
              fontSize: '14px',
              fontWeight: 700,
            }}
          >
            TITLE SAFE (90%)
          </div>

          {/* Center crosshair */}
          <svg
            width="100"
            height="100"
            style={{ position: 'absolute', top: 'calc(50% - 50px)', left: 'calc(50% - 50px)' }}
          >
            <line x1="50" y1="20" x2="50" y2="80" stroke="#ffffff" strokeWidth="2" />
            <line x1="20" y1="50" x2="80" y2="50" stroke="#ffffff" strokeWidth="2" />
            <circle cx="50" cy="50" r="16" fill="none" stroke="#ffffff" strokeWidth="2" />
          </svg>
        </div>
      );
    }

    case 'aspect-16-9': {
      return (
        <div className="test-pattern-container">
          <div
            style={{
              width: 'min(100vw, calc(100vh * 16 / 9))',
              height: 'min(100vh, calc(100vw * 9 / 16))',
              border: '4px solid #3b82f6',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              position: 'relative',
            }}
          >
            <span
              style={{
                fontSize: '48px',
                fontWeight: 900,
                color: '#3b82f6',
                fontFamily: 'monospace',
              }}
            >
              16 : 9
            </span>
            <span style={{ fontSize: '20px', color: '#94a3b8', marginTop: '12px' }}>
              Aspect Ratio Guide Frame
            </span>
          </div>
        </div>
      );
    }

    case 'aspect-4-3': {
      return (
        <div className="test-pattern-container">
          <div
            style={{
              width: 'min(100vw, calc(100vh * 4 / 3))',
              height: 'min(100vh, calc(100vw * 3 / 4))',
              border: '4px solid #10b981',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              position: 'relative',
            }}
          >
            <span
              style={{
                fontSize: '48px',
                fontWeight: 900,
                color: '#10b981',
                fontFamily: 'monospace',
              }}
            >
              4 : 3
            </span>
            <span style={{ fontSize: '20px', color: '#94a3b8', marginTop: '12px' }}>
              Aspect Ratio Guide Frame
            </span>
          </div>
        </div>
      );
    }

    case 'crosshair': {
      return (
        <div className="test-pattern-container">
          <svg width="100%" height="100%" style={{ position: 'absolute', top: 0, left: 0 }}>
            {/* Center line cross */}
            <line x1="50%" y1="0" x2="50%" y2="100%" stroke="#ffffff" strokeWidth="1" />
            <line x1="0" y1="50%" x2="100%" y2="50%" stroke="#ffffff" strokeWidth="1" />

            {/* Target concentric circles */}
            {[50, 100, 200, 300, 400].map((r) => (
              <circle
                key={r}
                cx="50%"
                cy="50%"
                r={r}
                fill="none"
                stroke="#666666"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            ))}
            <circle cx="50%" cy="50%" r="10" fill="#ef4444" />
          </svg>
          <div
            style={{
              position: 'absolute',
              bottom: '40px',
              color: '#aaaaaa',
              fontFamily: 'monospace',
              fontSize: '18px',
            }}
          >
            PRECISION CENTER CROSSHAIR ({dimensions.width / 2}px, {dimensions.height / 2}px)
          </div>
        </div>
      );
    }

    case 'motion': {
      return (
        <div className="test-pattern-container">
          <canvas
            ref={motionCanvasRef}
            width={dimensions.width}
            height={dimensions.height}
            style={{ display: 'block', width: '100%', height: '100%' }}
          />
        </div>
      );
    }

    case 'info':
    default: {
      const timeFormatted = currentTime.toLocaleTimeString();
      const dateFormatted = currentTime.toLocaleDateString();

      return (
        <div
          className="test-pattern-container"
          style={{
            flexDirection: 'column',
            gap: '24px',
            fontFamily: 'monospace',
            backgroundColor: '#0c0f17',
          }}
        >
          <div
            style={{
              border: '2px solid #3b82f6',
              borderRadius: '16px',
              padding: '48px 64px',
              backgroundColor: 'rgba(15, 23, 42, 0.95)',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              minWidth: '500px',
              boxShadow: '0 0 50px rgba(59, 130, 246, 0.3)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <h1 style={{ fontSize: '38px', fontWeight: 900, color: '#60a5fa' }}>{APP_NAME}</h1>
              <span style={{ fontSize: '18px', color: '#94a3b8' }}>v{APP_VERSION}</span>
            </div>
            <div style={{ fontSize: '16px', color: '#cbd5e1' }}>{APP_SUBTITLE}</div>

            <hr style={{ borderColor: '#334155', margin: '8px 0' }} />

            <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr', rowGap: '12px', fontSize: '20px' }}>
              <span style={{ color: '#94a3b8' }}>Display ID:</span>
              <span style={{ fontWeight: 700, color: '#38bdf8' }}>Display {displayNumber}</span>

              <span style={{ color: '#94a3b8' }}>Resolution:</span>
              <span style={{ fontWeight: 700, color: '#f8fafc' }}>
                {dimensions.width} &times; {dimensions.height}
              </span>

              <span style={{ color: '#94a3b8' }}>Screen Size:</span>
              <span style={{ fontWeight: 700, color: '#f8fafc' }}>
                {dimensions.screenWidth} &times; {dimensions.screenHeight}
              </span>

              <span style={{ color: '#94a3b8' }}>Aspect Ratio:</span>
              <span style={{ fontWeight: 700, color: '#f8fafc' }}>{aspectString}</span>

              <span style={{ color: '#94a3b8' }}>Pixel Ratio:</span>
              <span style={{ fontWeight: 700, color: '#f8fafc' }}>{dimensions.pixelRatio}x</span>

              <span style={{ color: '#94a3b8' }}>Current Time:</span>
              <span style={{ fontWeight: 700, color: '#4ade80' }}>
                {timeFormatted} ({dateFormatted})
              </span>
            </div>
          </div>
        </div>
      );
    }
  }
};

export default TestPattern;
