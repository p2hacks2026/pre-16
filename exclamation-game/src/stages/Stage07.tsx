import React, { useEffect, useRef } from 'react';
import type { StageProps } from '../core/types';
import stage07Html from './Stage07.html?raw';

type Stage07Message =
  | { source: 'stage07'; type: 'clear'; message?: string }
  | { source: 'stage07'; type: 'fail' };

export const Stage07: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    setHint('敵を上から踏んで進み、最後のボスを倒してゴールしよう。');
  }, [setHint]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as Stage07Message;
      if (!data || data.source !== 'stage07') return;

      if (data.type === 'clear') {
        onClear(data.message);
        return;
      }

      if (data.type === 'fail') {
        onFail();
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [onClear, onFail]);

  return (
    <iframe
      ref={iframeRef}
      title="Stage 7: 2Dゲーム"
      srcDoc={stage07Html}
      style={{
        width: '100%',
        height: '100%',
        border: 'none',
        backgroundColor: '#0f172a',
      }}
    />
  );
};
