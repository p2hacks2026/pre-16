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
  isInverted: boolean; // true のとき180度回転した「i（鍵）」の状態
  used: boolean;
}

export const Stage13: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint, toStageCenterOffset: toViewportStageCenterOffset } = useGameViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  // 左右の鍵穴シリンダーのRef
  const leftKeyholeRef = useRef<HTMLDivElement>(null);
  const rightKeyholeRef = useRef<HTMLDivElement>(null);

  // 左ロック状態：inserted = 鍵が刺さっているか / turned = 90度回して解錠したか
  const [leftInserted, setLeftInserted] = useState(false);
  const [leftTurned, setLeftTurned] = useState(false);

  // 右ロック状態
  const [rightInserted, setRightInserted] = useState(false);
  const [rightTurned, setRightTurned] = useState(false);

  // 扉プレート「SECURiTY」の「i」が引き抜かれたか
  const [plateIDetached, setPlateIDetached] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  const isDoorUnlocked = leftTurned && rightTurned;

  useEffect(() => {
    setHint(
      '鍵穴は逆さまの「i」の形をしています。①扉のプレート「SECURiTY」の「i」と、②左上の「!」を180度回転させた「i」を左右の鍵穴に差し込み、最後に鍵穴をクリックして回そう！'
    );
  }, [setHint]);

  // 左右両方のシリンダーを回して解錠したらクリア
  useEffect(() => {
    if (isDoorUnlocked) {
      const timer = setTimeout(() => {
        onClear();
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [isDoorUnlocked, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  const checkHit = useCallback(
    (
      ref: React.RefObject<HTMLDivElement | null>,
      point: { x: number; y: number },
      padX = 28,
      padY = 36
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

  // 逆さまの「i」を左右どちらかの鍵穴に差し込む判定
  const tryInsertKey = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!leftInserted && checkHit(leftKeyholeRef, point, 28, 36)) {
        setLeftInserted(true);
        return true;
      }
      if (!rightInserted && checkHit(rightKeyholeRef, point, 28, 36)) {
        setRightInserted(true);
        return true;
      }
      return false;
    },
    [checkHit, leftInserted, rightInserted]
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
      if (isRotated && tryInsertKey(point)) {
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
          isInverted: Boolean(isRotated),
          used: false,
        },
      ]);
      return true;
    });
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop, toStageCenterOffset, tryInsertKey]);

  // プレート「SECURiTY」の「i」を引き抜く
  const detachPlateI = (e: React.MouseEvent) => {
    if (plateIDetached) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setPlateIDetached(true);
    setParts((prev) => [
      ...prev,
      {
        id: `plate-i-${Date.now()}`,
        type: 'exclamation',
        label: '！',
        initialX: pos.x,
        initialY: pos.y + 16,
        isInverted: true, // 最初から鍵の向き（i）で出現
        used: false,
      },
    ]);
  };

  // 自由移動「！」の分解（誤って分解しても再結合可能）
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

  // 自由移動「！」のクリック回転（！ ↔ i）
  const toggleExclRotation = (id: string) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === id && p.type === 'exclamation' ? { ...p, isInverted: !p.isInverted } : p
      )
    );
  };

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
          marginBottom: '56px',
        }}
      >
        扉を開けろ
      </div>

      {/* 金庫扉メインフレーム */}
      <div
        style={{
          position: 'relative',
          width: '420px',
          height: '320px',
          borderRadius: '22px',
          backgroundColor: '#1e272e',
          border: `4px solid ${isDoorUnlocked ? '#2ed573' : '#57606f'}`,
          boxShadow: isDoorUnlocked
            ? '0 0 40px rgba(46, 213, 115, 0.45)'
            : '0 16px 36px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'border-color 0.4s ease, box-shadow 0.4s ease',
        }}
      >
        {/* 扉が開いたあとに奥から見える「OPEN」サイン */}
        <div
          style={{
            position: 'absolute',
            fontSize: '48px',
            fontWeight: 'bold',
            letterSpacing: '6px',
            color: '#2ed573',
            textShadow: '0 0 20px rgba(46, 213, 115, 0.7)',
          }}
        >
          UNLOCKED
        </div>

        {/* 左側のスライド扉 */}
        <motion.div
          animate={{ x: isDoorUnlocked ? -195 : 0 }}
          transition={{ type: 'spring', stiffness: 90, damping: 16, delay: 0.15 }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '50%',
            height: '100%',
            backgroundColor: '#2f3542',
            borderRight: '2px solid #1e272e',
            zIndex: 5,
          }}
        />

        {/* 右側のスライド扉 */}
        <motion.div
          animate={{ x: isDoorUnlocked ? 195 : 0 }}
          transition={{ type: 'spring', stiffness: 90, damping: 16, delay: 0.15 }}
          style={{
            position: 'absolute',
            right: 0,
            top: 0,
            width: '50%',
            height: '100%',
            backgroundColor: '#2f3542',
            borderLeft: '2px solid #1e272e',
            zIndex: 5,
          }}
        />

        {/* 上部の銘板プレート：「SECURiTY」（「i」が1つ目の鍵！） */}
        <motion.div
          animate={{ opacity: isDoorUnlocked ? 0 : 1, y: isDoorUnlocked ? -20 : 0 }}
          style={{
            position: 'absolute',
            top: '26px',
            padding: '6px 22px',
            borderRadius: '8px',
            backgroundColor: '#1e272e',
            border: '2px solid #747d8c',
            fontSize: '20px',
            fontWeight: 'bold',
            letterSpacing: '3px',
            color: '#a4b0be',
            display: 'flex',
            alignItems: 'center',
            zIndex: 10,
          }}
        >
          <span>SECUR</span>
          {!plateIDetached ? (
            <motion.span
              whileHover={{ scale: 1.35, color: '#1dd1a1', cursor: 'grab' }}
              onPointerDown={detachPlateI}
              style={{
                display: 'inline-block',
                color: '#dfe4ea',
                padding: '0 2px',
              }}
            >
              i
            </motion.span>
          ) : (
            <span style={{ display: 'inline-block', width: '9px' }} />
          )}
          <span>TY</span>
        </motion.div>

        {/* 中央の二重ロック機構（左右のカンヌキ ＋ 左右のシリンダー鍵穴） */}
        <motion.div
          animate={{ opacity: isDoorUnlocked ? 0 : 1, scale: isDoorUnlocked ? 0.9 : 1 }}
          style={{
            position: 'relative',
            width: '340px',
            height: '140px',
            marginTop: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 10,
          }}
        >
          {/* 左のカンヌキ（回して解錠すると左へ引っ込む） */}
          <motion.div
            animate={{ x: leftTurned ? -34 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            style={{
              width: '48px',
              height: '20px',
              borderRadius: '4px',
              backgroundColor: leftTurned ? '#2ed573' : '#ff6b81',
              boxShadow: leftTurned
                ? '0 0 12px rgba(46, 213, 115, 0.7)'
                : '0 0 10px rgba(255, 107, 129, 0.4)',
            }}
          />

          {/* 【左シリンダー鍵穴】 */}
          <motion.div
            ref={leftKeyholeRef}
            onClick={() => {
              if (leftInserted && !leftTurned) {
                setLeftTurned(true);
              }
            }}
            animate={{ rotate: leftTurned ? 90 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            whileHover={leftInserted && !leftTurned ? { scale: 1.08, cursor: 'pointer' } : {}}
            title={leftInserted && !leftTurned ? 'クリックして鍵を回す' : ''}
            style={{
              width: '96px',
              height: '96px',
              borderRadius: '50%',
              backgroundColor: '#1e272e',
              border: `4px solid ${
                leftTurned ? '#2ed573' : leftInserted ? '#1dd1a1' : '#57606f'
              }`,
              boxShadow: leftInserted
                ? '0 0 18px rgba(29, 209, 161, 0.45)'
                : 'inset 0 4px 10px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            {/* 鍵穴（逆さまの ！ ＝ i の形） */}
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: leftInserted
                  ? leftTurned
                    ? '#2ed573'
                    : '#1dd1a1'
                  : '#0f1418',
                transition: 'background-color 0.2s ease',
              }}
            />
            <div
              style={{
                width: '10px',
                height: '34px',
                borderRadius: '4px',
                backgroundColor: leftInserted
                  ? leftTurned
                    ? '#2ed573'
                    : '#1dd1a1'
                  : '#0f1418',
                transition: 'background-color 0.2s ease',
              }}
            />
          </motion.div>

          {/* 【右シリンダー鍵穴】 */}
          <motion.div
            ref={rightKeyholeRef}
            onClick={() => {
              if (rightInserted && !rightTurned) {
                setRightTurned(true);
              }
            }}
            animate={{ rotate: rightTurned ? -90 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            whileHover={rightInserted && !rightTurned ? { scale: 1.08, cursor: 'pointer' } : {}}
            title={rightInserted && !rightTurned ? 'クリックして鍵を回す' : ''}
            style={{
              width: '96px',
              height: '96px',
              borderRadius: '50%',
              backgroundColor: '#1e272e',
              border: `4px solid ${
                rightTurned ? '#2ed573' : rightInserted ? '#1dd1a1' : '#57606f'
              }`,
              boxShadow: rightInserted
                ? '0 0 18px rgba(29, 209, 161, 0.45)'
                : 'inset 0 4px 10px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            {/* 鍵穴（逆さまの ！ ＝ i の形） */}
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                backgroundColor: rightInserted
                  ? rightTurned
                    ? '#2ed573'
                    : '#1dd1a1'
                  : '#0f1418',
                transition: 'background-color 0.2s ease',
              }}
            />
            <div
              style={{
                width: '10px',
                height: '34px',
                borderRadius: '4px',
                backgroundColor: rightInserted
                  ? rightTurned
                    ? '#2ed573'
                    : '#1dd1a1'
                  : '#0f1418',
                transition: 'background-color 0.2s ease',
              }}
            />
          </motion.div>

          {/* 右のカンヌキ（回して解錠すると右へ引っ込む） */}
          <motion.div
            animate={{ x: rightTurned ? 34 : 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            style={{
              width: '48px',
              height: '20px',
              borderRadius: '4px',
              backgroundColor: rightTurned ? '#2ed573' : '#ff6b81',
              boxShadow: rightTurned
                ? '0 0 12px rgba(46, 213, 115, 0.7)'
                : '0 0 10px rgba(255, 107, 129, 0.4)',
            }}
          />
        </motion.div>
      </div>

      {/* 自由移動パーツ群 */}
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
                // 逆さまの「i」のみ鍵穴に差し込める
                if (part.type === 'exclamation' && part.isInverted && tryInsertKey(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 分解したパーツ同士を重ねて「！」に再結合
                tryMergeParts(part, dropPoint);
              }}
              style={{
                position: 'absolute',
                fontSize: part.type === 'bar' ? '74px' : '52px',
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