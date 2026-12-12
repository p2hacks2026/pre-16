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
  isInverted: boolean; // exclamation が true のとき180度回転して虚数 'i' になる
  used: boolean;
}

export const Stage11: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint, toStageCenterOffset: toViewportStageCenterOffset } = useGameViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const inlineExclDraggedRef = useRef(false);

  // 数式内の判定ゾーンのRef
  // 初期: (22 + 3) / 8 = 5  →  正解: (2i² + 3!) / 8 = 0.5
  const twentyTwoTargetRef = useRef<HTMLDivElement>(null); // 「22」全体（i を割り込ませて 2i² にする）
  const factTargetRef = useRef<HTMLDivElement>(null);      // 「3」の直後（! を置いて 3! にする）
  const fiveTargetRef = useRef<HTMLDivElement>(null);      // 「5」の直前〜本体（・ を置いて 0.5 にする）
  const neqTargetRef = useRef<HTMLDivElement>(null);       // 「=」の直前（!= 別解用）

  const [hasImag, setHasImag] = useState(false);
  const [hasFact, setHasFact] = useState(false);
  const [hasDot, setHasDot] = useState(false);
  const [hasNeq, setHasNeq] = useState(false);

  const [titleExclDone, setTitleExclDone] = useState(false);
  const [guideExclDone, setGuideExclDone] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  useEffect(() => {
    setHint(
      '「！」をクリックすると「i」（i² = -1）になります。分子は 2i² + 3! = -2 + 6 = 4、分母は 8、右辺の「5」の前に小数点を入れると？'
    );
  }, [setHint]);

  // クリア判定：(2i² + 3!) / 8 = 0.5 または != 別解
  useEffect(() => {
    const isStandardClear = hasImag && hasFact && hasDot;
    const isAltClear = hasNeq;

    if (isStandardClear || isAltClear) {
      const timer = setTimeout(() => {
        if (!isStandardClear && isAltClear) {
          onClear(
            '別解クリア！「!=」も正解です！\n（※虚数 i・階乗・小数点を使った (2i² + 3!) / 8 = 0.5 のルートもあります）'
          );
        } else {
          onClear();
        }
      }, 950);
      return () => clearTimeout(timer);
    }
  }, [hasImag, hasFact, hasDot, hasNeq, onClear]);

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
      padY = 42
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

  // 虚数「i」（180度回転した ！ ）を「22」に割り込ませる判定
  const tryInsertImag = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasImag && checkHit(twentyTwoTargetRef, point, 22, 42)) {
        setHasImag(true);
        return true;
      }
      return false;
    },
    [checkHit, hasImag]
  );

  // 階乗「!」（未回転の ！ ）を「3」の後ろに置く判定
  const tryInsertFact = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasFact && checkHit(factTargetRef, point, 28, 42)) {
        setHasFact(true);
        return true;
      }
      return false;
    },
    [checkHit, hasFact]
  );

  // 小数点「.」（分解した点 ・ ）を「5」の前に置く判定 → 0.5 に変化
  const tryInsertDot = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasDot && fiveTargetRef.current) {
        const rect = fiveTargetRef.current.getBoundingClientRect();
        // 「5」の左側〜中心付近へのドロップを判定
        if (
          point.x >= rect.left - 45 * scale &&
          point.x <= rect.right + 12 * scale &&
          point.y >= rect.top - 45 * scale &&
          point.y <= rect.bottom + 45 * scale
        ) {
          setHasDot(true);
          return true;
        }
      }
      return false;
    },
    [hasDot, scale]
  );

  // 別解「!=」（未回転の ！ ）の挿入判定
  const tryInsertNeq = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasNeq && checkHit(neqTargetRef, point, 26, 48)) {
        setHasNeq(true);
        return true;
      }
      return false;
    },
    [checkHit, hasNeq]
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
              isInverted: false,
              used: false,
            },
          ];
        });
        return true;
      }
    }
    return false;
  };

  // ヘッダー左上の「！」（または回転済みの「i」）をステージ内に引き込んだときの処理
  useEffect(() => {
    if (!onHeaderExclamationDrop) return;
    onHeaderExclamationDrop((point, isRotated) => {
      if (isRotated) {
        if (tryInsertImag(point)) return true;
      } else {
        if (tryInsertFact(point)) return true;
        if (tryInsertNeq(point)) return true;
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
          isInverted: Boolean(isRotated),
          used: false,
        },
      ]);
      return true;
    });
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop, toStageCenterOffset, tryInsertImag, tryInsertFact, tryInsertNeq]);

  // インライン「！」の分解（ダブルクリック）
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
        isInverted: false,
        used: false,
      },
      {
        id: `${source}-dot-${Date.now()}`,
        type: 'dot',
        label: '・',
        initialX: pos.x + 24,
        initialY: pos.y + 32,
        isInverted: false,
        used: false,
      },
    ]);
  };

  // インライン「！」の回転切り出し（シングルクリック → 逆さまの 'i' としてフィールドに出現）
  const invertInlineExcl = (
    source: 'title' | 'guide',
    e: MouseEvent | PointerEvent | TouchEvent
  ) => {
    if (source === 'title' && titleExclDone) return;
    if (source === 'guide' && guideExclDone) return;

    const clientPoint = 'changedTouches' in e ? e.changedTouches.item(0) : e;
    if (!clientPoint) return;
    const pos = toStageCenterOffset(clientPoint.clientX, clientPoint.clientY);
    if (source === 'title') setTitleExclDone(true);
    if (source === 'guide') setGuideExclDone(true);

    setParts((prev) => [
      ...prev,
      {
        id: `${source}-imag-${Date.now()}`,
        type: 'exclamation',
        label: '！',
        initialX: pos.x,
        initialY: pos.y + 12,
        isInverted: true,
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
          isInverted: false,
          used: false,
        },
        {
          id: `${id}-dot-${Date.now()}`,
          type: 'dot',
          label: '・',
          initialX: pos.x + 24,
          initialY: pos.y + 28,
          isInverted: false,
          used: false,
        },
      ];
    });
  };

  // 自由移動「！」のシングルクリック回転（！ ↔ i）
  const toggleExclRotation = (id: string) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === id && p.type === 'exclamation' ? { ...p, isInverted: !p.isInverted } : p
      )
    );
  };

  const isSolved = (hasImag && hasFact && hasDot) || hasNeq;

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
          marginBottom: '76px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>数式を正しく成り立たせろ</span>
        {!titleExclDone && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 80 }}
            onPointerDown={() => {
              inlineExclDraggedRef.current = false;
            }}
            onDragStart={() => {
              inlineExclDraggedRef.current = true;
            }}
            onTap={(e) => {
              if (!inlineExclDraggedRef.current) invertInlineExcl('title', e);
            }}
            onDoubleClick={(e) => splitInlineExcl('title', e)}
            onDragEnd={(e, info) => {
              const dropPoint = getDragClientPoint(e, info.point);
              if (tryInsertFact(dropPoint) || tryInsertNeq(dropPoint)) {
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

      {/* 数式エリア： (22 + 3) / 8 = 5  →  (2i² + 3!) / 8 = 0.5 */}
      <div
        style={{
          fontSize: '84px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          color: isSolved ? '#2ed573' : '#ffffff',
        }}
      >
        {/* 左辺：縦積みの分数 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* 分子： 22 + 3  →  2i² + 3! */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0 16px',
              height: '96px',
            }}
          >
            {/* 「22」エリア：最初は隙間なしの2桁、i が入るとパカッと割れて 2i² に変形 */}
            <div
              ref={twentyTwoTargetRef}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span>2</span>
              {hasImag && (
                <motion.span
                  initial={{ scale: 0, width: 0, rotate: 0 }}
                  animate={{ scale: 1, width: '32px', rotate: 180 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'serif',
                    color: isSolved ? '#2ed573' : '#1dd1a1',
                  }}
                >
                  !
                </motion.span>
              )}
              <motion.span
                animate={{
                  fontSize: hasImag ? '44px' : '84px',
                  y: hasImag ? -26 : 0,
                  color: isSolved ? '#2ed573' : hasImag ? '#1dd1a1' : '#ffffff',
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                style={{ display: 'inline-block' }}
              >
                2
              </motion.span>
            </div>

            <span style={{ margin: '0 22px' }}>+</span>

            {/* 「3」と階乗「!」スロット */}
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <span>3</span>
              <div
                ref={factTargetRef}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: hasFact ? '38px' : '14px',
                  height: '90px',
                  transition: 'all 0.2s ease',
                }}
              >
                {hasFact && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    style={{ color: isSolved ? '#2ed573' : '#ff6b81' }}
                  >
                    !
                  </motion.span>
                )}
              </div>
            </div>
          </div>

          {/* 分数の横線 */}
          <motion.div
            animate={{
              width: hasImag || hasFact ? '340px' : '290px',
              backgroundColor: isSolved ? '#2ed573' : '#ffffff',
            }}
            style={{
              height: '6px',
              borderRadius: '3px',
              margin: '10px 0',
            }}
          />

          {/* 分母： 8 */}
          <div
            style={{
              height: '96px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span>8</span>
          </div>
        </div>

        {/* 別解 != 用スロット */}
        <div
          ref={neqTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasNeq ? '42px' : '24px',
            height: '110px',
            marginLeft: '18px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasNeq && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#2ed573' }}>
              !
            </motion.span>
          )}
        </div>

        <span style={{ marginRight: '24px' }}>=</span>

        {/* 右辺：最初は「5」だけ、前に点を入れると「0.」が現れて「0.5」になる */}
        <div
          ref={fiveTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '110px',
          }}
        >
          {hasDot && (
            <motion.span
              initial={{ opacity: 0, x: 16, scale: 0.7 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              style={{
                color: isSolved ? '#2ed573' : '#eccc68',
                marginRight: '2px',
              }}
            >
              0.
            </motion.span>
          )}
          <span>5</span>
        </div>
      </div>

      {/* 操作ガイド */}
      <div
        style={{
          marginTop: '64px',
          fontSize: '16px',
          color: '#747d8c',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>※記号はダブルクリックで分解、クリックで回転、重ねると再結合できる</span>
        {!guideExclDone && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.4, color: '#ff6b81', cursor: 'grab' }}
            whileDrag={{ scale: 1.6, color: '#ff6b81', cursor: 'grabbing', zIndex: 80 }}
            onPointerDown={() => {
              inlineExclDraggedRef.current = false;
            }}
            onDragStart={() => {
              inlineExclDraggedRef.current = true;
            }}
            onTap={(e) => {
              if (!inlineExclDraggedRef.current) invertInlineExcl('guide', e);
            }}
            onDoubleClick={(e) => splitInlineExcl('guide', e)}
            onDragEnd={(e, info) => {
              const dropPoint = getDragClientPoint(e, info.point);
              if (tryInsertFact(dropPoint) || tryInsertNeq(dropPoint)) {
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
              animate={{
                scale: 1,
                rotate: part.type === 'exclamation' && part.isInverted ? 180 : 0,
              }}
              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
              whileHover={{ scale: 1.35, cursor: 'grab' }}
              whileDrag={{ scale: 1.45, cursor: 'grabbing', zIndex: 80 }}
              onTap={() => {
                if (part.type === 'exclamation') {
                  toggleExclRotation(part.id);
                }
              }}
              onDoubleClick={(e) => {
                if (part.type === 'exclamation') {
                  splitFloatingExcl(part.id, e);
                }
              }}
              onDragEnd={(e, info) => {
                const dropPoint = getDragClientPoint(e, info.point);
                // 1. 「！」（逆さまなら虚数 i、正位置なら階乗 3! または !=）の挿入判定
                if (part.type === 'exclamation') {
                  if (part.isInverted && tryInsertImag(dropPoint)) {
                    setParts((prev) =>
                      prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                    );
                    return;
                  }
                  if (!part.isInverted && (tryInsertFact(dropPoint) || tryInsertNeq(dropPoint))) {
                    setParts((prev) =>
                      prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                    );
                    return;
                  }
                }

                // 2. 点「・」の挿入判定（5 の前に置くと 0.5 になる）
                if (part.type === 'dot' && tryInsertDot(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 3. パーツ同士を重ねて「！」に再結合
                tryMergeParts(part, dropPoint);
              }}
              style={{
                position: 'absolute',
                fontSize: part.type === 'bar' ? '76px' : '54px',
                fontWeight: part.type === 'bar' ? 'normal' : 'bold',
                color:
                  part.type === 'exclamation'
                    ? part.isInverted
                      ? '#1dd1a1'
                      : '#ff6b81'
                    : part.type === 'bar'
                    ? '#70a1ff'
                    : '#eccc68',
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