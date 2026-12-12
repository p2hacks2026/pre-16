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

export const Stage10: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint, toStageCenterOffset: toViewportStageCenterOffset } = useGameViewport();
  const containerRef = useRef<HTMLDivElement>(null);

  // 各パーツのDOM要素を追跡するMap（再結合時の距離判定用）
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  // 数式内の判定ゾーンのRef
  const leftBarTargetRef = useRef<HTMLDivElement>(null);  // -25 の左（|）
  const rightBarTargetRef = useRef<HTMLDivElement>(null); // -25 の右（|）
  const dot1TargetRef = useRef<HTMLDivElement>(null);     // 2 と 5 の間（.）→ 2.5
  const factTargetRef = useRef<HTMLDivElement>(null);     // 3 の直後（!）→ 3! (= 6)
  const dot2TargetRef = useRef<HTMLDivElement>(null);     // 8 と 5 の間（.）→ 8.5
  const neqTargetRef = useRef<HTMLDivElement>(null);      // = の直前（!= 別解用）

  const [hasLeftBar, setHasLeftBar] = useState(false);
  const [hasRightBar, setHasRightBar] = useState(false);
  const [hasDot1, setHasDot1] = useState(false);
  const [hasFact, setHasFact] = useState(false);
  const [hasDot2, setHasDot2] = useState(false);
  const [hasNeq, setHasNeq] = useState(false);

  const [titleExclDone, setTitleExclDone] = useState(false);
  const [guideExclDone, setGuideExclDone] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  useEffect(() => {
    setHint('分解しすぎても大丈夫！縦棒「|」と点「・」を重ねるようにドラッグすると、再び「！」に合体します。');
  }, [setHint]);

  // クリア判定：|-2.5| + 3! = 8.5 または != 別解
  useEffect(() => {
    const isStandardClear = hasLeftBar && hasRightBar && hasDot1 && hasFact && hasDot2;
    const isAltClear = hasNeq;

    if (isStandardClear || isAltClear) {
      const timer = setTimeout(() => {
        if (!isStandardClear && isAltClear) {
          onClear(
            '別解クリア！プログラマー発想の「!=」も正解です！\n（※実は「！」を3つ使って |-2.5| + 3! = 8.5 を作る王道ルートもあります）'
          );
        } else {
          onClear();
        }
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [hasLeftBar, hasRightBar, hasDot1, hasFact, hasDot2, hasNeq, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  const checkHit = useCallback(
    (
      ref: React.RefObject<HTMLDivElement | null>,
      point: { x: number; y: number },
      padX = 24,
      padY = 45
    ) => {
      if (!ref.current) return false;
      const rect = ref.current.getBoundingClientRect();
      return (
        point.x >= rect.left - padX * scale &&
        point.x <= rect.right + padX * scale &&
        point.y >= rect.top - padY * scale &&
        point.y <= rect.bottom + padY * scale
      );
    },
    [scale]
  );

  // 縦棒「|」の挿入判定
  const tryInsertBar = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasLeftBar && checkHit(leftBarTargetRef, point, 28, 45)) {
        setHasLeftBar(true);
        return true;
      }
      if (!hasRightBar && checkHit(rightBarTargetRef, point, 24, 45)) {
        setHasRightBar(true);
        return true;
      }
      return false;
    },
    [checkHit, hasLeftBar, hasRightBar]
  );

  // 点「・」の挿入判定（2.5 と 8.5 の小数点 . として機能する）
  const tryInsertDot = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasDot1 && checkHit(dot1TargetRef, point, 22, 45)) {
        setHasDot1(true);
        return true;
      }
      if (!hasDot2 && checkHit(dot2TargetRef, point, 22, 45)) {
        setHasDot2(true);
        return true;
      }
      return false;
    },
    [checkHit, hasDot1, hasDot2]
  );

  // 未分解「！」の挿入判定（3! または !=）
  const tryInsertExclamation = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasFact && checkHit(factTargetRef, point, 24, 45)) {
        setHasFact(true);
        return true;
      }
      if (!hasNeq && checkHit(neqTargetRef, point, 24, 45)) {
        setHasNeq(true);
        return true;
      }
      return false;
    },
    [checkHit, hasFact, hasNeq]
  );

  // 縦棒（bar）と点（dot）が近づいたときに「！」へ再結合する判定
  const tryMergeParts = (draggedPart: FloatingPart, dropPoint: { x: number; y: number }): boolean => {
    if (draggedPart.type !== 'bar' && draggedPart.type !== 'dot') return false;

    const targetType = draggedPart.type === 'bar' ? 'dot' : 'bar';
    const MERGE_DISTANCE = 52 * scale; // 合体判定の半径(px)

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
    onHeaderExclamationDrop((point, isRotated) => {
      if (isRotated) return false;

      if (tryInsertExclamation(point)) {
        return true;
      }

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
  }, [onHeaderExclamationDrop, toStageCenterOffset, tryInsertExclamation]);

  // インライン「！」の分解
  const splitInlineExcl = (source: 'title' | 'guide', e: React.MouseEvent) => {
    if (source === 'title' && titleExclDone) return;
    if (source === 'guide' && guideExclDone) return;

    const pos = toStageCenterOffset(e.clientX, e.clientY);
    if (source === 'title') setTitleExclDone(true);
    if (source === 'guide') setGuideExclDone(true);

    setParts((prev) => [
      ...prev,
      {
        id: `${source}-bar-${Date.now()}`,
        type: 'bar',
        label: '|',
        initialX: pos.x - 24,
        initialY: pos.y,
        used: false,
      },
      {
        id: `${source}-dot-${Date.now()}`,
        type: 'dot',
        label: '・',
        initialX: pos.x + 24,
        initialY: pos.y + 32,
        used: false,
      },
    ]);
  };

  // 自由移動「！」の分解
  const splitFloatingExcl = (id: string, e: React.MouseEvent) => {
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

  const isSolved = (hasLeftBar && hasRightBar && hasDot1 && hasFact && hasDot2) || hasNeq;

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
      {/* 1つ目の「！」：問題文の末尾 */}
      <div
        style={{
          fontSize: '42px',
          fontWeight: 'bold',
          marginBottom: '88px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>すべてのパーツを使い切り数式を成り立たせろ</span>
        {!titleExclDone && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 80 }}
            onDoubleClick={(e) => splitInlineExcl('title', e)}
            onDragEnd={(e, info) => {
              if (tryInsertExclamation(getDragClientPoint(e, info.point))) {
                setTitleExclDone(true);
              }
            }}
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

      {/* 数式エリア（括弧なし）： -25 + 3 = 85 → |-2.5| + 3! = 8.5 */}
      <div
        style={{
          fontSize: '88px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          color: isSolved ? '#2ed573' : '#ffffff',
        }}
      >
        {/* 左の絶対値棒 | */}
        <div
          ref={leftBarTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasLeftBar ? '32px' : '20px',
            height: '105px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasLeftBar && (
            <motion.span initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ color: isSolved ? '#2ed573' : '#70a1ff', fontWeight: 'normal' }}>
              |
            </motion.span>
          )}
        </div>

        <span>-2</span>

        {/* 2 と 5 の間の小数点 . */}
        <div
          ref={dot1TargetRef}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            minWidth: hasDot1 ? '22px' : '12px',
            height: '88px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasDot1 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: isSolved ? '#2ed573' : '#eccc68', lineHeight: 0.85 }}>
              .
            </motion.span>
          )}
        </div>

        <span>5</span>

        {/* 右の絶対値棒 | */}
        <div
          ref={rightBarTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasRightBar ? '32px' : '20px',
            height: '105px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasRightBar && (
            <motion.span initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ color: isSolved ? '#2ed573' : '#70a1ff', fontWeight: 'normal' }}>
              |
            </motion.span>
          )}
        </div>

        <span style={{ margin: '0 22px' }}>+</span>

        <span>3</span>

        {/* 3 の直後の階乗 ! */}
        <div
          ref={factTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasFact ? '42px' : '22px',
            height: '105px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasFact && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: isSolved ? '#2ed573' : '#ff6b81' }}>
              !
            </motion.span>
          )}
        </div>

        {/* 別解 != 用スロット */}
        <div
          ref={neqTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasNeq ? '42px' : '22px',
            height: '105px',
            marginLeft: '12px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasNeq && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#2ed573' }}>
              !
            </motion.span>
          )}
        </div>

        <span style={{ marginRight: '22px' }}>=</span>

        <span>8</span>

        {/* 8 と 5 の間の小数点 . */}
        <div
          ref={dot2TargetRef}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            minWidth: hasDot2 ? '22px' : '12px',
            height: '88px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasDot2 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: isSolved ? '#2ed573' : '#eccc68', lineHeight: 0.85 }}>
              .
            </motion.span>
          )}
        </div>

        <span>5</span>
      </div>

      {/* 操作ガイド */}
      <div
        style={{
          marginTop: '72px',
          fontSize: '16px',
          color: '#747d8c',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>※記号はダブルクリックで分解、パーツ同士を重ねると再結合できる</span>
        {!guideExclDone && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.4, color: '#ff6b81', cursor: 'grab' }}
            whileDrag={{ scale: 1.6, color: '#ff6b81', cursor: 'grabbing', zIndex: 80 }}
            onDoubleClick={(e) => splitInlineExcl('guide', e)}
            onDragEnd={(e, info) => {
              if (tryInsertExclamation(getDragClientPoint(e, info.point))) {
                setGuideExclDone(true);
              }
            }}
            style={{
              display: 'inline-block',
              marginLeft: '2px',
              padding: '0 4px',
              fontWeight: 'bold',
              color: '#a4b0be',
            }}
          >
            ！
          </motion.span>
        )}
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
              whileHover={{ scale: 1.35, cursor: 'grab' }}
              whileDrag={{ scale: 1.45, cursor: 'grabbing', zIndex: 80 }}
              onDoubleClick={(e) => {
                if (part.type === 'exclamation') {
                  splitFloatingExcl(part.id, e);
                }
              }}
              onDragEnd={(e, info) => {
                const dropPoint = getDragClientPoint(e, info.point);
                // 1. まず数式スロットへの差し込み判定
                if (part.type === 'bar' && tryInsertBar(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }
                if (part.type === 'dot' && tryInsertDot(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }
                if (part.type === 'exclamation' && tryInsertExclamation(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 2. スロットに入らなかった場合、他のパーツと重ねて再結合できるか判定
                tryMergeParts(part, dropPoint);
              }}
              style={{
                position: 'absolute',
                fontSize: part.type === 'bar' ? '76px' : '54px',
                fontWeight: part.type === 'bar' ? 'normal' : 'bold',
                color: part.type === 'bar' ? '#70a1ff' : part.type === 'dot' ? '#eccc68' : '#ff6b81',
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