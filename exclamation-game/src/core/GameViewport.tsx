import React, { useEffect, useState } from 'react';

interface GameViewportProps {
  children: React.ReactNode;
}

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const GameViewport: React.FC<GameViewportProps> = ({ children }) => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const updateScale = () => {
      const scaleX = window.innerWidth / GAME_WIDTH;
      const scaleY = window.innerHeight / GAME_HEIGHT;
      // 画面内に収まる最大倍率を計算（余白を少し持たせるため 0.96 を掛ける）
      setScale(Math.min(scaleX, scaleY) * 0.96);
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111111',
      }}
    >
      <div
        style={{
          width: `${GAME_WIDTH}px`,
          height: `${GAME_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          backgroundColor: '#1e1e24',
          border: '2px solid #3a3a45',
          borderRadius: '8px',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
        }}
      >
        {children}
      </div>
    </div>
  );
};