import React, { createContext, useCallback, useContext, useMemo } from 'react';

interface GameViewportProps {
  children: React.ReactNode;
}

export interface ViewportPoint {
  x: number;
  y: number;
}

interface GameViewportContextValue {
  scale: number;
  getDragClientPoint: (
    event: MouseEvent | TouchEvent | PointerEvent,
    transformedPagePoint: ViewportPoint
  ) => ViewportPoint;
  toStageCenterOffset: (
    container: HTMLElement | null,
    clientX: number,
    clientY: number
  ) => ViewportPoint;
}

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

const getDragClientPoint = (
  event: MouseEvent | TouchEvent | PointerEvent,
  point: ViewportPoint
): ViewportPoint => {
  if ('clientX' in event && typeof event.clientX === 'number') {
    return { x: event.clientX, y: event.clientY };
  }
  if ('changedTouches' in event && event.changedTouches.length > 0) {
    return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
  }
  return point;
};

const getStageCenterOffset = (
  container: HTMLElement | null,
  clientX: number,
  clientY: number
): ViewportPoint => {
  if (!container) {
    return { x: clientX - window.innerWidth / 2, y: clientY - window.innerHeight / 2 };
  }
  const rect = container.getBoundingClientRect();
  const scaleX = container.offsetWidth > 0 ? rect.width / container.offsetWidth : 1;
  const scaleY = container.offsetHeight > 0 ? rect.height / container.offsetHeight : 1;
  return {
    x: (clientX - (rect.left + rect.width / 2)) / scaleX,
    y: (clientY - (rect.top + rect.height / 2)) / scaleY,
  };
};

const GameViewportContext = createContext<GameViewportContextValue>({
  scale: 1,
  getDragClientPoint,
  toStageCenterOffset: getStageCenterOffset,
});

export const useGameViewport = () => useContext(GameViewportContext);

export const GameViewport: React.FC<GameViewportProps> = ({ children }) => {
  const toStageCenterOffset = useCallback(
    (container: HTMLElement | null, clientX: number, clientY: number) =>
      getStageCenterOffset(container, clientX, clientY),
    []
  );

  const contextValue = useMemo(
    () => ({ scale: 1, getDragClientPoint, toStageCenterOffset }),
    [toStageCenterOffset]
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
          margin: 'auto',
          flex: 'none',
          backgroundColor: '#1e1e24',
          border: '2px solid #3a3a45',
          borderRadius: '8px',
          position: 'relative',
          overflow: 'hidden',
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