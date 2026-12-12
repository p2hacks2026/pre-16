import React from 'react';

interface GameViewportProps {
  children: React.ReactNode;
  isDragging?: boolean;
}

export const GAME_WIDTH = 1024; // 元の広さが良ければ 1280 に戻してOK
export const GAME_HEIGHT = 640; // 元の高さが良ければ 720 に戻してOK

export const GameViewport: React.FC<GameViewportProps> = ({ children, isDragging = false }) => {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        overflow: 'auto',
        backgroundColor: '#111111',
        overflow: 'auto', // 万が一画面が極端に小さい場合だけスクロール可能にする
      }}
    >
      <div
        style={{
          width: `${GAME_WIDTH}px`,
          height: `${GAME_HEIGHT}px`,
          flexShrink: 0,
          backgroundColor: '#1e1e24',
          border: '2px solid #3a3a45',
          borderRadius: '8px',
          position: 'relative',
          overflow: isDragging ? 'visible' : 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
        }}
      >
        <GameViewportContext.Provider value={contextValue}>
          {children}
        </GameViewportContext.Provider>
      </div>
    </div>
  );
};