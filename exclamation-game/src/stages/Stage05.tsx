import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { StageProps } from '../core/types';

const COLS = 16;
const ROWS = 7;
const TOTAL = COLS * ROWS; // 112文字

// 出題パターン（1: 正面向き「！」 / 2: 逆さま「！」 / 3: 問題文末尾の「！」）
type StageMode = 1 | 2 | 3;

export const Stage05: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  const [found, setFound] = useState(false);
  const [isFailed, setIsFailed] = useState(false);
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [missCount, setMissCount] = useState(0);

  // マウント時にランダムでモード（1〜3）と正解位置を決定
  const { mode, targetIndex, tilts } = useMemo(() => {
    const selectedMode = (Math.floor(Math.random() * 3) + 1) as StageMode;
    const target = selectedMode === 3 ? -1 : Math.floor(Math.random() * TOTAL);
    const randomTilts = Array.from({ length: TOTAL }, () => (Math.random() - 0.5) * 10);
    return { mode: selectedMode, targetIndex: target, tilts: randomTilts };
  }, []);

  // 出題パターンに合わせてヒント文を切り替え
  useEffect(() => {
    if (mode === 1) {
      setHint('「i」の中に1つだけ、点が下にある普通の「！」が混ざっています。');
    } else if (mode === 2) {
      setHint('すべて「i」に見えますが、1つだけ「逆さまの！」が紛れています。棒の先が細い文字を探して！');
    } else {
      setHint('枠の中をいくら探しても見つかりませんか？画面上の「問題文」をよく読んでみてください。');
    }
  }, [mode, setHint]);

  // ミス加算の共通処理（3回でステージ失敗）
  const registerMiss = () => {
    const nextMiss = missCount + 1;
    setMissCount(nextMiss);

    if (nextMiss >= 3) {
      setIsFailed(true);
      setTimeout(() => {
        onFail();
      }, 450);
    }
  };

  // グリッド内の文字をクリックした時
  const handleCellClick = (index: number) => {
    if (found || isFailed) return;

    if (mode !== 3 && index === targetIndex) {
      setFound(true);
      setTimeout(() => {
        onClear();
      }, 1000);
    } else {
      setWrongIndex(index);
      registerMiss();
      setTimeout(() => {
        setWrongIndex(null);
      }, 350);
    }
  };

  // 問題文末尾の「！」をクリックした時（モード3専用の正解）
  const handleTitleExclClick = () => {
    if (found || isFailed || mode !== 3) return;

    setFound(true);
    setTimeout(() => {
      onClear();
    }, 1000);
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 48px',
        gap: '24px',
        userSelect: 'none',
      }}
    >
      {/* 問題文エリア（パターン3のときだけ末尾に「！」が出現する） */}
      <div style={{ textAlign: 'center' }}>
        <h2
          style={{
            fontSize: '36px',
            fontWeight: 'bold',
            margin: '0 0 8px 0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span>紛れ込んだ本物の記号を見つけ出せ</span>
          {mode === 3 && (
            <motion.span
              onClick={handleTitleExclClick}
              animate={
                found
                  ? { scale: [1, 2.4, 2.0], rotate: [0, -15, 15, 0], color: '#2ed573' }
                  : { scale: 1, color: '#ffffff' }
              }
              transition={{ duration: 0.4 }}
              whileHover={!found && !isFailed ? { scale: 1.25, color: '#eccc68' } : {}}
              style={{
                display: 'inline-block',
                marginLeft: '4px',
                padding: '0 4px',
                cursor: 'pointer',
              }}
            >
              ！
            </motion.span>
          )}
        </h2>

        <p
          style={{
            fontSize: '16px',
            color: missCount === 2 ? '#ff4757' : '#a4b0be',
            margin: 0,
            fontWeight: 'bold',
          }}
        >
          残りライフ: {'❤️'.repeat(Math.max(0, 3 - missCount))}
          {'🖤'.repeat(Math.min(3, missCount))}（3回ミスで失敗）
        </p>
      </div>

      {/* グリッドエリア */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gap: '8px 14px',
          padding: '24px 32px',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          border: '2px solid #3a3a45',
          borderRadius: '16px',
        }}
      >
        {Array.from({ length: TOTAL }).map((_, idx) => {
          const isTarget = mode !== 3 && idx === targetIndex;
          const isWrong = idx === wrongIndex;
          const char = isTarget ? '!' : 'i';

          const baseRotate = mode === 2 && isTarget ? 180 + tilts[idx] : tilts[idx];

          return (
            <motion.button
              key={idx}
              onClick={() => handleCellClick(idx)}
              initial={{ rotate: baseRotate, y: 0, scale: 1 }}
              animate={
                found && isTarget
                  ? {
                      rotate: 0,
                      scale: [1, 2.5, 2.2],
                      color: '#2ed573',
                    }
                  : isWrong
                  ? {
                      x: [-6, 6, -5, 5, 0],
                      rotate: baseRotate,
                      color: '#ff4757',
                    }
                  : {
                      rotate: baseRotate,
                      y: [0, idx % 2 === 0 ? -3 : 3, 0],
                      opacity: found && !isTarget ? 0.15 : 1,
                    }
              }
              transition={
                found && isTarget
                  ? { duration: 0.55, type: 'spring', stiffness: 260 }
                  : isWrong
                  ? { duration: 0.3 }
                  : {
                      y: {
                        repeat: Infinity,
                        duration: 1.6 + (idx % 5) * 0.25,
                        ease: 'easeInOut',
                      },
                    }
              }
              whileHover={!found && !isFailed ? { scale: 1.35, color: '#eccc68' } : {}}
              style={{
                background: 'none',
                border: 'none',
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: '42px',
                fontWeight: 'bold',
                color: '#dfe4ea',
                cursor: 'pointer',
                width: '48px',
                height: '54px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                position: 'relative',
                zIndex: found && isTarget ? 50 : 1,
              }}
            >
              {char}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};