import React, { createContext, useContext, useMemo } from 'react';

interface GameViewportProps {
  children: React.ReactNode;
  isDragging?: boolean;
}

export const GAME_WIDTH = 1024; // 元の広さが良ければ 1280 に戻してOK
export const GAME_HEIGHT = 640; // 元の高さが良ければ 720 に戻してOK

interface GameViewportContextValue {
  scale: number;
  getDragClientPoint: (
    _event: unknown,
    point: { x: number; y: number }
  ) => { x: number; y: number };
  toStageCenterOffset: (
    container: HTMLElement | null,
    clientX: number,
    clientY: number
  ) => { x: number; y: number };
}

const GameViewportContext = createContext<GameViewportContextValue | null>(null);

export const useGameViewport = () => {
  const context = useContext(GameViewportContext);
  if (!context) {
    throw new Error('useGameViewport must be used within GameViewport');
  }
  return context;
};

export const GameViewport: React.FC<GameViewportProps> = ({ children, isDragging = false }) => {
  const contextValue = useMemo<GameViewportContextValue>(
    () => ({
      scale: 1,
      getDragClientPoint: (_event, point) => point,
      toStageCenterOffset: (container, clientX, clientY) => {
        if (!container) return { x: clientX, y: clientY };
        const rect = container.getBoundingClientRect();
        return {
          x: clientX - (rect.left + rect.width / 2),
          y: clientY - (rect.top + rect.height / 2),
        };
      },
    }),
    []
  );

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        overflow: 'auto',
        backgroundColor: '#111111',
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