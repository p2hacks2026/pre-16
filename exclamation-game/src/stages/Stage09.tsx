import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameViewport } from '../core/GameViewport';
import type { StageProps } from '../core/types';

interface FloatingPart {
  id: string;
  type: 'exclamation' | 'bar' | 'dot';
  label: string;
  initialX: number;
  initialY: number;
  used: boolean;
}

export const Stage09: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint, toStageCenterOffset: toViewportStageCenterOffset } = useGameViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const leftBarTargetRef = useRef<HTMLDivElement>(null);
  const rightBarTargetRef = useRef<HTMLDivElement>(null);

  const [hasLeftBar, setHasLeftBar] = useState(false);
  const [hasRightBar, setHasRightBar] = useState(false);
  const [titleExclSplit, setTitleExclSplit] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  useEffect(() => {
    setHint('負の数を正の数に変える記号といえば？「！」をダブルクリックすると縦棒と点に分解できます（左上も忘れずに）。');
  }, [setHint]);

  // 左右両方の縦棒が入ったら |-3| + 1 = 4 が成立してクリア
  useEffect(() => {
    if (hasLeftBar && hasRightBar) {
      const timer = setTimeout(() => {
        onClear();
      }, 850);
      return () => clearTimeout(timer);
    }
  }, [hasLeftBar, hasRightBar, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  const checkHit = useCallback(
    (ref: React.RefObject<HTMLDivElement | null>, point: { x: number; y: number }) => {
      if (!ref.current) return false;
      const rect = ref.current.getBoundingClientRect();
      return (
        point.x >= rect.left - 35 * scale &&
        point.x <= rect.right + 35 * scale &&
        point.y >= rect.top - 45 * scale &&
        point.y <= rect.bottom + 45 * scale
      );
    },
    [scale]
  );

  // 縦棒「|」を -3 の左右に差し込む判定
  const tryInsertBar = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasLeftBar && checkHit(leftBarTargetRef, point)) {
        setHasLeftBar(true);
        return true;
      }
      if (!hasRightBar && checkHit(rightBarTargetRef, point)) {
        setHasRightBar(true);
        return true;
      }
      return false;
    },
    [checkHit, hasLeftBar, hasRightBar]
  );

  // 縦棒（bar）と点（dot）を重ねて「！」に再結合する判定
  const tryMergeParts = (draggedPart: FloatingPart, dropPoint: { x: number; y: number }): boolean => {
    if (draggedPart.type !== 'bar' && draggedPart.type !== 'dot') return false;

    const targetType = draggedPart.type === 'bar' ? 'dot' : 'bar';
    const MERGE_DISTANCE = 52 * scale;

    for (const candidate of parts) {
      if (candidate.used || candidate.id === draggedPart.id || candidate.type !== targetType) {
        continue;
      }

      const el = partElementsRef.current.get(candidate.id);
      if (!el) continue;

      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dist = Math.hypot(dropPoint.x - centerX, dropPoint.y - centerY);

      if (dist <= MERGE_DISTANCE) {
        const mergedPos = toStageCenterOffset(centerX, centerY);
        setParts((prev) => {
          const remaining = prev.filter(
            (p) => p.id !== draggedPart.id && p.id !== candidate.id
          );
          return [
            ...remaining,
            {
              id: `merged-excl-${Date.now()}-${Math.random()}`,
              type: 'exclamation',
              label: '！',
              initialX: mergedPos.x,
              initialY: mergedPos.y,
              used: false,
            },
          ];
        });
        return true;
      }
    }
    return false;
  };

  // ヘッダー左上の「！」をステージ内に引き込んだときの処理
  useEffect(() => {
    if (!onHeaderExclamationDrop) return;
    onHeaderExclamationDrop((point) => {
      const pos = toStageCenterOffset(point.x, point.y);
      setParts((prev) => [
        ...prev,
        {
          id: `header-excl-${Date.now()}`,
          type: 'exclamation',
          label: '！',
          initialX: pos.x,
          initialY: pos.y,
          used: false,
        },
      ]);
      return true;
    });
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop, toStageCenterOffset]);

  // 問題文末尾の「！」をダブルクリックで分解する処理
  const handleTitleExclSplit = (e: React.MouseEvent) => {
    if (titleExclSplit) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setTitleExclSplit(true);
    setParts((prev) => [
      ...prev,
      {
        id: `title-bar-${Date.now()}`,
        type: 'bar',
        label: '|',
        initialX: pos.x - 24,
        initialY: pos.y + 10,
        used: false,
      },
      {
        id: `title-dot-${Date.now()}`,
        type: 'dot',
        label: '・',
        initialX: pos.x + 24,
        initialY: pos.y + 38,
        used: false,
      },
    ]);
  };

  // 自由移動中の「！」をダブルクリックで分解する処理
  const handleFloatingExclSplit = (id: string, e: React.MouseEvent) => {
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setParts((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target || target.type !== 'exclamation') return prev;
      const others = prev.filter((p) => p.id !== id);
      return [
        ...others,
        {
          id: `${id}-bar-${Date.now()}`,
          type: 'bar',
          label: '|',
          initialX: pos.x - 24,
          initialY: pos.y - 10,
          used: false,
        },
        {
          id: `${id}-dot-${Date.now()}`,
          type: 'dot',
          label: '・',
          initialX: pos.x + 24,
          initialY: pos.y + 28,
          used: false,
        },
      ];
    });
  };

  const isSolved = hasLeftBar && hasRightBar;

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        userSelect: 'none',
      }}
    >
      {/* 問題文エリア */}
      <div
        style={{
          fontSize: '42px',
          fontWeight: 'bold',
          marginBottom: '88px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>数式を正しく成り立たせろ</span>
        {!titleExclSplit && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 80 }}
            onDoubleClick={handleTitleExclSplit}
            style={{
              display: 'inline-block',
              marginLeft: '4px',
              padding: '0 6px',
              color: '#ff6b81',
            }}
          >
            ！
          </motion.span>
        )}
      </div>

      {/* 数式エリア： -3 + 1 = 4 → |-3| + 1 = 4 */}
      <div
        style={{
          fontSize: '92px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          color: isSolved ? '#2ed573' : '#ffffff',
        }}
      >
        {/* 絶対値の左の縦棒スロット */}
        <div
          ref={leftBarTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasLeftBar ? '34px' : '24px',
            height: '110px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasLeftBar && (
            <motion.span
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ color: isSolved ? '#2ed573' : '#70a1ff', fontWeight: 'normal' }}
            >
              |
            </motion.span>
          )}
        </div>

        <span>-3</span>

        {/* 絶対値の右の縦棒スロット */}
        <div
          ref={rightBarTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasRightBar ? '34px' : '24px',
            height: '110px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasRightBar && (
            <motion.span
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ color: isSolved ? '#2ed573' : '#70a1ff', fontWeight: 'normal' }}
            >
              |
            </motion.span>
          )}
        </div>

        <span style={{ marginLeft: '20px' }}>+ 1 = 4</span>
      </div>

      {/* 操作ガイド（Stage 10 と文章を統一） */}
      <div style={{ marginTop: '72px', fontSize: '16px', color: '#747d8c' }}>
        ※記号はダブルクリックで分解、パーツ同士を重ねると再結合できる
      </div>

      {/* 分解後・およびヘッダーから持ってきた自由移動パーツ群 */}
      {parts.map(
        (part) =>
          !part.used && (
            <motion.div
              key={part.id}
              ref={(el) => {
                if (el) {
                  partElementsRef.current.set(part.id, el);
                } else {
                  partElementsRef.current.delete(part.id);
                }
              }}
              drag
              dragMomentum={false}
              initial={{ x: part.initialX, y: part.initialY, scale: 0.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
              whileHover={{ scale: 1.3, cursor: 'grab' }}
              whileDrag={{ scale: 1.4, cursor: 'grabbing', zIndex: 80 }}
              onDoubleClick={(e) => {
                if (part.type === 'exclamation') {
                  handleFloatingExclSplit(part.id, e);
                }
              }}
              onDragEnd={(e, info) => {
                const dropPoint = getDragClientPoint(e, info.point);
                if (part.type === 'bar' && tryInsertBar(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }
                tryMergeParts(part, dropPoint);
              }}
              style={{
                position: 'absolute',
                fontSize: part.type === 'bar' ? '76px' : '54px',
                fontWeight: part.type === 'bar' ? 'normal' : 'bold',
                color: part.type === 'bar' ? '#70a1ff' : part.type === 'dot' ? '#a4b0be' : '#ff6b81',
                padding: '4px 12px',
                lineHeight: 1,
              }}
            >
              {part.label}
            </motion.div>
          )
      )}
    </div>
  );
};