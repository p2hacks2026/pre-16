import React, { useEffect } from 'react';
import type { StageProps } from '../core/types';

export const Stage02_Template: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  useEffect(() => {
    setHint('ここにステージのヒント文を設定します');
  }, [setHint]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
      <h2 style={{ fontSize: '40px' }}>新規ステージテンプレート</h2>
      <p style={{ color: '#a4b0be' }}>このファイルをコピーして新しいギミックを作ってください</p>

      <div style={{ display: 'flex', gap: '16px' }}>
        <button
          onClick={() => onClear()}
          style={{ padding: '12px 24px', fontSize: '20px', cursor: 'pointer', backgroundColor: '#2ed573', border: 'none', borderRadius: '6px' }}
        >
          クリアテスト
        </button>
        <button
          onClick={onFail}
          style={{ padding: '12px 24px', fontSize: '20px', cursor: 'pointer', backgroundColor: '#ff4757', color: '#fff', border: 'none', borderRadius: '6px' }}
        >
          ミステスト
        </button>
      </div>
    </div>
  );
};