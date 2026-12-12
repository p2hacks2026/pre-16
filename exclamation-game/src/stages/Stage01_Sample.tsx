import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameViewport } from '../core/GameViewport';
import type { StageProps } from '../core/types';

export const Stage01_Sample: React.FC<StageProps> = ({ onClear, setHint }) => {
  const { scale, getDragClientPoint } = useGameViewport();
  const slotRef = useRef<HTMLDivElement>(null);
  const [isSolved, setIsSolved] = useState(false);

  useEffect(() => {
    setHint('記号はただの飾りではない。必要な場所へ運ぼう。');
  }, [setHint]);

  // ドラッグ終了時にドロップ先（空欄スロット）と重なっているか判定
  const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: { point: { x: number; y: number } }) => {
    if (isSolved || !slotRef.current) return;

    const slotRect = slotRef.current.getBoundingClientRect();
    const { x, y } = getDragClientPoint(event, info.point);
    const pad = 20 * scale;

    const isInside =
      x >= slotRect.left - pad &&
      x <= slotRect.right + pad &&
      y >= slotRect.top - pad &&
      y <= slotRect.bottom + pad;

    if (isInside) {
      setIsSolved(true);
      setTimeout(() => {
        onClear();
      }, 600);
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      {/* 問題文エリア（末尾の「！」だけがドラッグ可能） */}
      <div style={{ fontSize: '42px', fontWeight: 'bold', marginBottom: '80px', display: 'flex', alignItems: 'center' }}>
        <span>数式を完成させろ</span>
        {!isSolved && (
          <motion.span
            drag
            dragElastic={0.1}
            dragMomentum={false}
            whileHover={{ scale: 1.2, color: '#ff4757', cursor: 'grab' }}
            whileDrag={{ scale: 1.3, cursor: 'grabbing', zIndex: 50 }}
            onDragEnd={handleDragEnd}
            style={{
              display: 'inline-block',
              marginLeft: '4px',
              padding: '0 8px',
              color: '#ff6b81',
            }}
          >
            ！
          </motion.span>
        )}
      </div>

      {/* 数式エリア */}
      <div style={{ fontSize: '96px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '24px' }}>
        <span>3</span>

        {/* ドロップ先の空欄スロット */}
        <div
          ref={slotRef}
          style={{
            width: '90px',
            height: '110px',
            border: isSolved ? '3px solid #2ed573' : '3px dashed #747d8c',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isSolved ? 'rgba(46, 213, 115, 0.2)' : 'rgba(255, 255, 255, 0.05)',
            color: '#2ed573',
          }}
        >
          {isSolved ? '!' : ''}
        </div>

        <span>= 6</span>
      </div>
    </div>
  );
};