import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameViewport } from '../core/GameViewport';
import type { StageProps } from '../core/types';

interface FloatingPart {
  id: string;
  type: 'exclamation' | 'bar' | 'dot' | 'zero';
  label: string;
  initialX: number;
  initialY: number;
  isInverted: boolean;
  used: boolean;
}

export const Stage17: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const {
    scale,
    getDragClientPoint,
    toStageCenterOffset: toViewportStageCenterOffset,
  } = useGameViewport();

  const containerRef = useRef<HTMLDivElement>(null);
  const currentSlotRef = useRef<HTMLDivElement>(null);
  const target100Ref = useRef<HTMLDivElement>(null);
    const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  // 所持数スロットの状態：'zero'（初期の0） | 'empty'（引っこ抜いた状態） | 'one'（縦棒 '|' を入れた状態）
  const [slotState, setSlotState] = useState<'zero' | 'empty' | 'one'>('zero');

  // 目標数「100」に小数点「・」が入って「1.00」になったか
  const [hasDecimal, setHasDecimal] = useState(false);

  // ギャグ演出：100の後ろに未分解の「！」を置いたとき一瞬「100!」になる
  const [factorialEasterEgg, setFactorialEasterEgg] = useState(false);

  // ダミーの「コイン獲得」ボタンを押したときの反応
  const [outOfStockShake, setOutOfStockShake] = useState(false);

  const [titleExclDone, setTitleExclDone] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  const isSolved = slotState === 'one' && hasDecimal;

  useEffect(() => {
    setHint(
      'コインがない？スロットをいじって何とかコインを使わずに条件を達成できないかな？'
    );
  }, [setHint]);

  // 「1 / 1.00」が完成したらクリア
  useEffect(() => {
    if (isSolved) {
      const timer = setTimeout(() => {
        onClear();
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [isSolved, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  // 所持数スロットへ縦棒「|」（または外した「0」）を入れる判定
  const tryInsertCurrentSlot = useCallback(
    (partType: 'bar' | 'zero', point: { x: number; y: number }): boolean => {
      if (slotState !== 'empty' || !currentSlotRef.current) return false;
      const rect = currentSlotRef.current.getBoundingClientRect();
      const pad = 28 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setSlotState(partType === 'bar' ? 'one' : 'zero');
        return true;
      }
      return false;
    },
    [slotState, scale]
  );

  // 「100」の間に点「・」を入れて「1.00」にする判定
  const tryInsertDecimal = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasDecimal || !target100Ref.current) return false;
      const rect = target100Ref.current.getBoundingClientRect();
      const padX = 20 * scale;
      const padY = 36 * scale;
      if (
        point.x >= rect.left - padX &&
        point.x <= rect.right + padX &&
        point.y >= rect.top - padY &&
        point.y <= rect.bottom + padY
      ) {
        setHasDecimal(true);
        return true;
      }
      return false;
    },
    [hasDecimal, scale]
  );

  // 遊び心：未分解の「！」を「100」にドロップすると「100!」になって弾かれる
  const tryTriggerFactorialTrap = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasDecimal || factorialEasterEgg || !target100Ref.current) return false;
      const rect = target100Ref.current.getBoundingClientRect();
      const pad = 24 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setFactorialEasterEgg(true);
        setTimeout(() => {
          setFactorialEasterEgg(false);
        }, 900);
        return true;
      }
      return false;
    },
    [hasDecimal, factorialEasterEgg, scale]
  );

  // 縦棒（bar）と点（dot）を重ねて「！」に再結合する判定
  const tryMergeParts = (
    draggedPart: FloatingPart,
    dropPoint: { x: number; y: number }
  ): boolean => {
    if (draggedPart.type !== 'bar' && draggedPart.type !== 'dot') return false;

    const targetType = draggedPart.type === 'bar' ? 'dot' : 'bar';
    const MERGE_DISTANCE = 52 * scale;

    for (const candidate of parts) {
      if (
        candidate.used ||
        candidate.id === draggedPart.id ||
        candidate.type !== targetType
      ) {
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

  // ヘッダー左上の「！」をステージ内に引き込んだときの処理
  useEffect(() => {
    if (!onHeaderExclamationDrop) return;
    onHeaderExclamationDrop((point, isRotated) => {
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
  }, [onHeaderExclamationDrop, toStageCenterOffset]);

  // 初期の「0」を引っこ抜く
  const detachZero = (e: React.PointerEvent) => {
    if (slotState !== 'zero' || isSolved) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setSlotState('empty');
    setParts((prev) => [
      ...prev,
      {
        id: `detached-zero-${Date.now()}`,
        type: 'zero',
        label: '0',
        initialX: pos.x,
        initialY: pos.y + 12,
        isInverted: false,
        used: false,
      },
    ]);
  };

  // 問題文「！」のダブルクリック分解
  const splitTitleExcl = (e: React.MouseEvent) => {
    if (titleExclDone) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setTitleExclDone(true);

    setParts((prev) => [
      ...prev,
      {
        id: `title-bar-${Date.now()}`,
        type: 'bar',
        label: '|',
        initialX: pos.x - 26,
        initialY: pos.y + 10,
        isInverted: false,
        used: false,
      },
      {
        id: `title-dot-${Date.now()}`,
        type: 'dot',
        label: '・',
        initialX: pos.x + 26,
        initialY: pos.y + 36,
        isInverted: false,
        used: false,
      },
    ]);
  };

  // 問題文「！」のクリック切り出し
  const detachTitleExcl = (e: React.MouseEvent) => {
    if (titleExclDone) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setTitleExclDone(true);

    setParts((prev) => [
      ...prev,
      {
        id: `title-excl-${Date.now()}`,
        type: 'exclamation',
        label: '！',
        initialX: pos.x,
        initialY: pos.y + 18,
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

  // 自由移動「！」の回転
  const toggleExclRotation = (id: string) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === id && p.type === 'exclamation'
          ? { ...p, isInverted: !p.isInverted }
          : p
      )
    );
  };

  // ダミーボタンクリック時の反応
  const handleDummyCoinClick = () => {
    if (outOfStockShake) return;
    setOutOfStockShake(true);
    setTimeout(() => setOutOfStockShake(false), 450);
  };

  // 達成率ゲージの幅（0% / 1% / 100%）
  const progressPercent = isSolved ? 100 : slotState === 'one' ? 1 : 0;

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
          marginBottom: '36px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>コインを100枚集めろ</span>
        {!titleExclDone && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 80 }}
            onClick={detachTitleExcl}
            onDoubleClick={splitTitleExcl}
            style={{
              display: 'inline-block',
              marginLeft: '4px',
              padding: '0 4px',
              color: '#ff6b81',
            }}
          >
            ！
          </motion.span>
        )}
      </div>

      {/* システムノルマUIパネル */}
      <div
        style={{
          width: '480px',
          padding: '28px 32px',
          borderRadius: '22px',
          backgroundColor: '#1e272e',
          border: `4px solid ${
            isSolved
              ? '#2ed573'
              : factorialEasterEgg
              ? '#ff4757'
              : '#57606f'
          }`,
          boxShadow: isSolved
            ? '0 0 40px rgba(46, 213, 115, 0.45)'
            : '0 16px 36px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '24px',
          transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
        }}
      >
        {/* 上段ラベル */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '14px',
            fontWeight: 'bold',
            letterSpacing: '2px',
            color: '#a4b0be',
          }}
        >
          <span>CLEAR CONDITION</span>
          <span
            style={{
              color: isSolved ? '#2ed573' : '#eccc68',
              fontFamily: 'monospace',
            }}
          >
            {isSolved ? '100% ACHIEVED' : `${progressPercent}%`}
          </span>
        </div>

        {/* 中段：書き換え可能な数値カウンター [ 0 ] / 100 */}
        <div
          style={{
            width: '100%',
            height: '124px',
            borderRadius: '16px',
            backgroundColor: '#0f1418',
            border: '2px solid #2f3542',
            boxShadow: 'inset 0 4px 12px rgba(0, 0, 0, 0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '18px',
            fontSize: '68px',
            fontWeight: 'bold',
            fontFamily: 'monospace',
          }}
        >
          {/* 左側：所持数スロット（'0' を引っこ抜いて '|' を差し込める） */}
          <div
            ref={currentSlotRef}
            style={{
              width: '74px',
              height: '88px',
              borderRadius: '12px',
              border:
                slotState === 'empty'
                  ? '2px dashed #70a1ff'
                  : '2px solid transparent',
              backgroundColor:
                slotState === 'empty'
                  ? 'rgba(112, 161, 255, 0.08)'
                  : 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
            }}
          >
            {slotState === 'zero' && (
              <motion.span
                whileHover={{ scale: 1.18, color: '#1dd1a1', cursor: 'grab' }}
                onPointerDown={detachZero}
                style={{
                  display: 'inline-block',
                  color: '#dfe4ea',
                  lineHeight: 1,
                }}
              >
                0
              </motion.span>
            )}

            {slotState === 'one' && (
              <motion.span
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                style={{
                  display: 'inline-block',
                  color: isSolved ? '#2ed573' : '#70a1ff',
                  lineHeight: 1,
                }}
              >
                1
              </motion.span>
            )}
          </div>

          {/* スラッシュ区切り */}
          <span style={{ color: '#57606f', fontSize: '54px' }}>/</span>

          {/* 右側：目標数「100」（'・' を割り込ませると「1.00」になる） */}
          <div
            ref={target100Ref}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isSolved
                ? '#2ed573'
                : factorialEasterEgg
                ? '#ff4757'
                : '#dfe4ea',
              transition: 'color 0.2s ease',
            }}
          >
            <span>1</span>
            {hasDecimal && (
              <motion.span
                initial={{ scale: 0, width: 0 }}
                animate={{ scale: 1, width: '26px' }}
                transition={{ type: 'spring', stiffness: 340, damping: 18 }}
                style={{
                  display: 'inline-flex',
                  justifyContent: 'center',
                  color: isSolved ? '#2ed573' : '#eccc68',
                }}
              >
                .
              </motion.span>
            )}
            <span>00</span>
            {factorialEasterEgg && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: [1.3, 1] }}
                style={{ color: '#ff4757', marginLeft: '2px' }}
              >
                !
              </motion.span>
            )}
          </div>
        </div>

        {/* プログレスバー */}
        <div
          style={{
            width: '100%',
            height: '12px',
            borderRadius: '6px',
            backgroundColor: '#0f1418',
            overflow: 'hidden',
          }}
        >
          <motion.div
            animate={{ width: `${progressPercent}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            style={{
              height: '100%',
              backgroundColor: isSolved ? '#2ed573' : '#70a1ff',
              boxShadow: isSolved ? '0 0 14px #2ed573' : 'none',
            }}
          />
        </div>

        {/* ダミーのコイン獲得ボタン（押しても在庫切れで手に入らない） */}
        <motion.button
          animate={
            outOfStockShake
              ? { x: [-6, 6, -5, 5, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.35 }}
          whileHover={!isSolved ? { scale: 1.03 } : {}}
          whileTap={!isSolved ? { scale: 0.96 } : {}}
          onClick={handleDummyCoinClick}
          style={{
            width: '100%',
            padding: '12px 18px',
            borderRadius: '12px',
            border: `2px solid ${outOfStockShake ? '#ff4757' : '#57606f'}`,
            backgroundColor: '#2f3542',
            color: outOfStockShake ? '#ff6b81' : '#a4b0be',
            fontSize: '17px',
            fontWeight: 'bold',
            cursor: isSolved ? 'default' : 'pointer',
            transition: 'border-color 0.2s ease, color 0.2s ease',
          }}
        >
          {outOfStockShake
            ? '⚠ コインは在庫切れです（残り 0 枚）'
            : '🪙 コインを獲得する（+1）'}
        </motion.button>
      </div>

      {/* 引っこ抜いた「0」や分解パーツ群 */}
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
              initial={{ x: part.initialX, y: part.initialY, scale: 0.6 }}
              animate={{
                scale: 1,
                rotate: part.type === 'exclamation' && part.isInverted ? 180 : 0,
              }}
              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
              whileHover={{ scale: 1.35, cursor: 'grab' }}
              whileDrag={{ scale: 1.45, cursor: 'grabbing', zIndex: 80 }}
              onClick={() => {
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

                // 1. 縦棒「|」または「0」を所持数スロットへ差し込む
                if (
                  (part.type === 'bar' || part.type === 'zero') &&
                  tryInsertCurrentSlot(part.type, dropPoint)
                ) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 2. 点「・」を「100」の間に割り込ませて「1.00」にする
                if (part.type === 'dot' && tryInsertDecimal(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 3. 遊び心：未分解の「！」を「100」に置くと「100!」になって弾かれる
                if (part.type === 'exclamation' && !part.isInverted) {
                  tryTriggerFactorialTrap(dropPoint);
                }

                // 4. 分解したパーツ同士を重ねて「！」に再結合
                tryMergeParts(part, dropPoint);
              }}
              style={{
                position: 'absolute',
                fontSize:
                  part.type === 'bar'
                    ? '76px'
                    : part.type === 'zero'
                    ? '64px'
                    : '54px',
                fontWeight: part.type === 'bar' ? 'normal' : 'bold',
                fontFamily: part.type === 'zero' ? 'monospace' : 'inherit',
                color:
                  part.type === 'exclamation'
                    ? part.isInverted
                      ? '#1dd1a1'
                      : '#ff6b81'
                    : part.type === 'bar'
                    ? '#70a1ff'
                    : part.type === 'zero'
                    ? '#dfe4ea'
                    : '#eccc68',
                padding: '4px 12px',
                lineHeight: 1,
                zIndex: 40,
              }}
            >
              {part.label}
            </motion.div>
          )
      )}
    </div>
  );
};