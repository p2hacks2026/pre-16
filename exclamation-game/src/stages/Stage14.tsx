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
  isInverted: boolean;
  used: boolean;
}

const CLOCK_NUMBERS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const Stage14: React.FC<StageProps> = ({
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
  const clockFaceRef = useRef<HTMLDivElement>(null);
  const centerPinRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  // 時計の修理状態：hasHand = 長針（|）装着 / hasPin = 中心留め具（・）装着
  const [hasHand, setHasHand] = useState(false);
  const [hasPin, setHasPin] = useState(false);

  // 短針が指している時間（1〜12）。修理完了時は9時からスタートし、3時に合わせるとクリア
  const [hour, setHour] = useState<number>(9);
  const [isDraggingHand, setIsDraggingHand] = useState(false);

  const [titleExclDone, setTitleExclDone] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  const isRepaired = hasHand && hasPin;
  const isSolved = isRepaired && hour === 3;

  useEffect(() => {
    setHint(
      '「！」をダブルクリックすると縦棒「|」と点「・」に分解できます。縦棒を時計の「長針」に、点を真ん中の「留め具」にはめて修理し、針を3時に合わせよう！'
    );
  }, [setHint]);

  // 修理完了＆3時に合わせたらクリア
  useEffect(() => {
    if (isSolved) {
      const timer = setTimeout(() => {
        onClear();
      }, 950);
      return () => clearTimeout(timer);
    }
  }, [isSolved, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  // 縦棒「|」を時計盤にドロップ → 長針として装着
  const tryAttachHand = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasHand || !clockFaceRef.current) return false;
      const rect = clockFaceRef.current.getBoundingClientRect();
      const pad = 20 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setHasHand(true);
        return true;
      }
      return false;
    },
    [hasHand, scale]
  );

  // 点「・」を時計の中央（または盤面内）にドロップ → 中心の留め具として装着
  const tryAttachPin = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasPin || !centerPinRef.current) return false;
      const rect = centerPinRef.current.getBoundingClientRect();
      const pad = 48 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setHasPin(true);
        return true;
      }
      return false;
    },
    [hasPin, scale]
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

  // 問題文「！」のクリック切り出し（回転してフィールドへ）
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

  // 自由移動「！」の回転（！ ↔ i）
  const toggleExclRotation = (id: string) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === id && p.type === 'exclamation'
          ? { ...p, isInverted: !p.isInverted }
          : p
      )
    );
  };

  // ポインター位置から時計の「時（1〜12）」を計算する
  const updateHourFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!isRepaired || isSolved || !clockFaceRef.current) return;
      const rect = clockFaceRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = clientX - centerX;
      const dy = clientY - centerY;

      // 12時方向を0度として時計回りに0〜360度へ変換
      const deg = (Math.atan2(dy, dx) * (180 / Math.PI) + 90 + 360) % 360;
      const snappedHour = Math.round(deg / 30) % 12;
      setHour(snappedHour === 0 ? 12 : snappedHour);
    },
    [isRepaired, isSolved]
  );

  // 短針の角度：留め具がないときは重力で真下（180度）に垂れ下がる
  const shortHandAngle = hasPin ? (hour % 12) * 30 : 180;

  return (
    <div
      ref={containerRef}
      onPointerMove={(e) => {
        if (isDraggingHand) {
          updateHourFromPointer(e.clientX, e.clientY);
        }
      }}
      onPointerUp={() => {
        if (isDraggingHand) {
          setIsDraggingHand(false);
        }
      }}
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
          marginBottom: '44px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>3時のおやつだ</span>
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
              padding: '0 6px',
              color: '#ff6b81',
            }}
          >
            ！
          </motion.span>
        )}
      </div>

      {/* アナログ時計本体 */}
      <div
        ref={clockFaceRef}
        onPointerDown={(e) => {
          if (isRepaired && !isSolved) {
            setIsDraggingHand(true);
            updateHourFromPointer(e.clientX, e.clientY);
          }
        }}
        style={{
          position: 'relative',
          width: '310px',
          height: '310px',
          borderRadius: '50%',
          backgroundColor: '#1e272e',
          border: `8px solid ${
            isSolved ? '#2ed573' : isRepaired ? '#1dd1a1' : '#57606f'
          }`,
          boxShadow: isSolved
            ? '0 0 40px rgba(46, 213, 115, 0.45)'
            : '0 16px 36px rgba(0, 0, 0, 0.5), inset 0 4px 16px rgba(0, 0, 0, 0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: isRepaired && !isSolved ? 'pointer' : 'default',
          transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
        }}
      >
        {/* 文字盤の数字（1〜12） */}
        {CLOCK_NUMBERS.map((num, idx) => {
          const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
          const radius = 116;
          const x = Math.cos(angleRad) * radius;
          const y = Math.sin(angleRad) * radius;
          const isThree = num === 3;

          return (
            <div
              key={num}
              style={{
                position: 'absolute',
                transform: `translate(${x}px, ${y}px)`,
                fontSize: isThree ? '26px' : '20px',
                fontWeight: 'bold',
                color: isThree
                  ? isSolved
                    ? '#2ed573'
                    : '#eccc68'
                  : '#a4b0be',
              }}
            >
              {num}
            </div>
          );
        })}

        {/* 3時の位置のおやつマーク */}
        <div
          style={{
            position: 'absolute',
            right: '54px',
            fontSize: '18px',
            opacity: isSolved ? 1 : 0.45,
            transition: 'opacity 0.3s ease',
          }}
        >
          🍩
        </div>

        {/* 未装着時の長針スロット（12時方向の点線ガイド） */}
        {!hasHand && (
          <div
            style={{
              position: 'absolute',
              bottom: '50%',
              width: '8px',
              height: '92px',
              borderRadius: '4px',
              border: '2px dashed #57606f',
              transformOrigin: 'bottom center',
            }}
          />
        )}

        {/* 装着された長針（縦棒 '|' が変形・12時を指す） */}
        {hasHand && (
          <motion.div
            initial={{ scaleY: 0.3, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            style={{
              position: 'absolute',
              bottom: '50%',
              width: '8px',
              height: '96px',
              borderRadius: '4px',
              backgroundColor: isSolved ? '#2ed573' : '#70a1ff',
              boxShadow: '0 0 10px rgba(112, 161, 255, 0.5)',
              transformOrigin: 'bottom center',
              zIndex: 10,
            }}
          />
        )}

        {/* 短針（留め具がないときは下に垂れ下がり、留め具をハメると起き上がる） */}
        <motion.div
          animate={{ rotate: shortHandAngle }}
          transition={
            isDraggingHand
              ? { duration: 0.05 }
              : { type: 'spring', stiffness: 220, damping: 16 }
          }
          style={{
            position: 'absolute',
            bottom: '50%',
            width: '12px',
            height: '68px',
            borderRadius: '6px',
            backgroundColor: isSolved
              ? '#2ed573'
              : hasPin
              ? '#ffffff'
              : '#747d8c',
            transformOrigin: 'bottom center',
            zIndex: 12,
          }}
        />

        {/* 中心の留め具スロット（点 '・' をハメる場所） */}
        <div
          ref={centerPinRef}
          style={{
            position: 'relative',
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            border: hasPin ? 'none' : '2px dashed #eccc68',
            backgroundColor: hasPin ? 'transparent' : 'rgba(236, 204, 104, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 20,
          }}
        >
          {hasPin && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                backgroundColor: isSolved ? '#2ed573' : '#eccc68',
                boxShadow: '0 0 12px rgba(236, 204, 104, 0.7)',
              }}
            />
          )}
        </div>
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

                // 1. 縦棒「|」を長針として装着
                if (part.type === 'bar' && tryAttachHand(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 2. 点「・」を中心の留め具として装着
                if (part.type === 'dot' && tryAttachPin(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 3. 分解したパーツ同士を重ねて「！」に再結合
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