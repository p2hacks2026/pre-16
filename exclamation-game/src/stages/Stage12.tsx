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
  isRotated: boolean; // bar が true のとき横向き「-」になる
  used: boolean;
}

export const Stage12: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint, toStageCenterOffset: toViewportStageCenterOffset } = useGameViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  // 回路内の3つの断線ポイントのRef
  const leftWireGapRef = useRef<HTMLDivElement>(null);   // 1. 左の横ワイヤー断線（横棒 - を入れる）
  const powerSlotRef = useRef<HTMLDivElement>(null);     // 2. 中央の電源マーク ⏻ の縦棒（縦棒 | を入れる）
  const rightJointRef = useRef<HTMLDivElement>(null);    // 3. 右のワイヤー接点（点 ・ でハンダ付け）

  const [hasLeftWire, setHasLeftWire] = useState(false);
  const [hasPowerBar, setHasPowerBar] = useState(false);
  const [hasRightJoint, setHasRightJoint] = useState(false);

  const [titleExclSplit, setTitleExclSplit] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  const isPowerConnected = hasLeftWire && hasPowerBar;
  const isAllConnected = hasLeftWire && hasPowerBar && hasRightJoint;

  useEffect(() => {
    setHint(
      '「！」をダブルクリックで分解し、①縦棒「|」を電源マークの上の隙間に、②クリックで横向き「-」に回転させた棒を左の断線に、③点「・」を右の接点にはめ込もう！'
    );
  }, [setHint]);

  // 3箇所すべて通電したらクリア
  useEffect(() => {
    if (isAllConnected) {
      const timer = setTimeout(() => {
        onClear();
      }, 1050);
      return () => clearTimeout(timer);
    }
  }, [isAllConnected, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  const checkHit = useCallback(
    (
      ref: React.RefObject<HTMLDivElement | null>,
      point: { x: number; y: number },
      padX = 32,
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

  // 1. 左ワイヤーの断線判定（90度回転した横棒 - が必要）
  const tryConnectLeftWire = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasLeftWire && checkHit(leftWireGapRef, point, 36, 36)) {
        setHasLeftWire(true);
        return true;
      }
      return false;
    },
    [checkHit, hasLeftWire]
  );

  // 2. 電源マーク ⏻ の縦棒判定（未回転の縦棒 | が必要）
  const tryConnectPowerBar = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasPowerBar && checkHit(powerSlotRef, point, 34, 42)) {
        setHasPowerBar(true);
        return true;
      }
      return false;
    },
    [checkHit, hasPowerBar]
  );

  // 3. 右ワイヤーの接点判定（点 ・ が必要）
  const tryConnectRightJoint = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasRightJoint && checkHit(rightJointRef, point, 32, 36)) {
        setHasRightJoint(true);
        return true;
      }
      return false;
    },
    [checkHit, hasRightJoint]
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
              isRotated: false,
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
      const pos = toStageCenterOffset(point.x, point.y);
      setParts((prev) => [
        ...prev,
        {
          id: `header-excl-${Date.now()}`,
          type: 'exclamation',
          label: '！',
          initialX: pos.x,
          initialY: pos.y,
          isRotated: false,
          used: false,
        },
      ]);
      return true;
    });
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop, toStageCenterOffset]);

  // 問題文中の「！」をダブルクリックで分解
  const splitTitleExcl = (e: React.MouseEvent) => {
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
        initialY: pos.y + 16,
        isRotated: false,
        used: false,
      },
      {
        id: `title-dot-${Date.now()}`,
        type: 'dot',
        label: '・',
        initialX: pos.x + 24,
        initialY: pos.y + 44,
        isRotated: false,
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
          isRotated: false,
          used: false,
        },
        {
          id: `${id}-dot-${Date.now()}`,
          type: 'dot',
          label: '・',
          initialX: pos.x + 24,
          initialY: pos.y + 28,
          isRotated: false,
          used: false,
        },
      ];
    });
  };

  // 縦棒「|」のシングルクリック回転（| ↔ -）
  const toggleBarRotation = (id: string) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === id && p.type === 'bar' ? { ...p, isRotated: !p.isRotated } : p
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
          fontSize: '40px',
          fontWeight: 'bold',
          marginBottom: '84px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>電気が通らない</span>
        {!titleExclSplit && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 80 }}
            onDoubleClick={splitTitleExcl}
            style={{
              display: 'inline-block',
              margin: '0 4px',
              padding: '0 4px',
              color: '#ff6b81',
            }}
          >
            ！
          </motion.span>
        )}
        <span>回路を繋げ</span>
      </div>

      {/* 電気回路メインエリア：[バッテリー] ──(断線)── [⏻ 電源] ──(接点)── [💡ランプ] */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 40px',
          borderRadius: '20px',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        {/* 1. 左端：バッテリー（電源供給源） */}
        <div
          style={{
            width: '64px',
            height: '86px',
            borderRadius: '10px',
            backgroundColor: '#2f3542',
            border: '3px solid #feca57',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 0',
            boxShadow: '0 0 18px rgba(254, 202, 87, 0.25)',
          }}
        >
          <span style={{ color: '#ff6b81', fontWeight: 'bold', fontSize: '20px', lineHeight: 1 }}>
            +
          </span>
          <span style={{ color: '#feca57', fontSize: '11px', fontWeight: 'bold', letterSpacing: '1px' }}>
            PWR
          </span>
          <span style={{ color: '#70a1ff', fontWeight: 'bold', fontSize: '20px', lineHeight: 1 }}>
            -
          </span>
        </div>

        {/* 左ワイヤー前半（常に通電中） */}
        <div
          style={{
            width: '44px',
            height: '6px',
            backgroundColor: '#feca57',
            boxShadow: '0 0 10px rgba(254, 202, 87, 0.6)',
          }}
        />

        {/* 【断線ポイント①】左ワイヤーの隙間（横向き「-」を橋渡しする） */}
        <div
          ref={leftWireGapRef}
          style={{
            width: '68px',
            height: '44px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {/* 断線を示す左右の端子丸 */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#feca57',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: 0,
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: hasLeftWire ? '#feca57' : '#57606f',
            }}
          />
          {hasLeftWire ? (
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              style={{
                width: '64px',
                height: '6px',
                borderRadius: '3px',
                backgroundColor: isAllConnected ? '#2ed573' : '#feca57',
                boxShadow: isAllConnected
                  ? '0 0 14px rgba(46, 213, 115, 0.8)'
                  : '0 0 12px rgba(254, 202, 87, 0.8)',
              }}
            />
          ) : (
            <div
              style={{
                width: '46px',
                height: '6px',
                borderBottom: '2px dashed rgba(255, 255, 255, 0.2)',
              }}
            />
          )}
        </div>

        {/* 左ワイヤー後半 */}
        <div
          style={{
            width: '44px',
            height: '6px',
            backgroundColor: isAllConnected
              ? '#2ed573'
              : hasLeftWire
              ? '#feca57'
              : '#57606f',
            boxShadow: hasLeftWire ? '0 0 10px rgba(254, 202, 87, 0.5)' : 'none',
            transition: 'background-color 0.3s ease',
          }}
        />

        {/* 【断線ポイント②】中央の大きな電源マーク（⏻ の上の縦棒が欠けている） */}
        <div
          ref={powerSlotRef}
          style={{
            position: 'relative',
            width: '116px',
            height: '116px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* 上が開いた円弧（SVGで綺麗な電源シンボルを描画） */}
          <svg width="116" height="116" viewBox="0 0 116 116">
            <path
              d="M 35 24 A 42 42 0 1 0 81 24"
              fill="none"
              stroke={
                isAllConnected
                  ? '#2ed573'
                  : isPowerConnected
                  ? '#feca57'
                  : '#747d8c'
              }
              strokeWidth="10"
              strokeLinecap="round"
              style={{
                transition: 'stroke 0.3s ease',
                filter: isPowerConnected
                  ? 'drop-shadow(0 0 8px rgba(46, 213, 115, 0.5))'
                  : 'none',
              }}
            />
          </svg>

          {/* 電源マークの上の縦棒スロット */}
          <div
            style={{
              position: 'absolute',
              top: '8px',
              width: '28px',
              height: '52px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {hasPowerBar ? (
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                style={{
                  width: '10px',
                  height: '46px',
                  borderRadius: '5px',
                  backgroundColor: isAllConnected
                    ? '#2ed573'
                    : isPowerConnected
                    ? '#feca57'
                    : '#70a1ff',
                  boxShadow: isPowerConnected
                    ? '0 0 12px rgba(46, 213, 115, 0.7)'
                    : 'none',
                }}
              />
            ) : (
              <div
                style={{
                  width: '10px',
                  height: '42px',
                  borderRadius: '5px',
                  border: '2px dashed rgba(255, 255, 255, 0.22)',
                }}
              />
            )}
          </div>
        </div>

        {/* 右ワイヤー前半 */}
        <div
          style={{
            width: '44px',
            height: '6px',
            backgroundColor: isAllConnected
              ? '#2ed573'
              : isPowerConnected
              ? '#feca57'
              : '#57606f',
            boxShadow: isPowerConnected ? '0 0 10px rgba(254, 202, 87, 0.5)' : 'none',
            transition: 'background-color 0.3s ease',
          }}
        />

        {/* 【断線ポイント③】右ワイヤーの接点（分解した点「・」をハンダ付けする） */}
        <div
          ref={rightJointRef}
          style={{
            width: '36px',
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {hasRightJoint ? (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '50%',
                backgroundColor: isAllConnected ? '#2ed573' : '#eccc68',
                boxShadow: isAllConnected
                  ? '0 0 16px rgba(46, 213, 115, 0.9)'
                  : '0 0 10px rgba(236, 204, 104, 0.7)',
              }}
            />
          ) : (
            <div
              style={{
                width: '20px',
                height: '20px',
                borderRadius: '50%',
                border: '2px dashed rgba(255, 255, 255, 0.25)',
              }}
            />
          )}
        </div>

        {/* 右ワイヤー後半 */}
        <div
          style={{
            width: '44px',
            height: '6px',
            backgroundColor: isAllConnected ? '#2ed573' : '#57606f',
            boxShadow: isAllConnected ? '0 0 12px rgba(46, 213, 115, 0.7)' : 'none',
            transition: 'background-color 0.3s ease',
          }}
        />

        {/* 右端：出力ランプ（通電すると明るく点灯！） */}
        <motion.div
          animate={{
            scale: isAllConnected ? [1, 1.15, 1.05] : 1,
            backgroundColor: isAllConnected ? '#2ed573' : '#2f3542',
            borderColor: isAllConnected ? '#7bed9f' : '#57606f',
            boxShadow: isAllConnected
              ? '0 0 36px rgba(46, 213, 115, 0.9)'
              : 'none',
          }}
          transition={{ duration: 0.4 }}
          style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            border: '4px solid #57606f',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '15px',
            fontWeight: 'bold',
            color: isAllConnected ? '#1e272e' : '#747d8c',
          }}
        >
          {isAllConnected ? 'ON' : 'OFF'}
        </motion.div>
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
              initial={{ x: part.initialX, y: part.initialY, scale: 0.5, rotate: 0 }}
              animate={{
                scale: 1,
                rotate: part.type === 'bar' && part.isRotated ? 90 : 0,
              }}
              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
              whileHover={{ scale: 1.35, cursor: 'grab' }}
              whileDrag={{ scale: 1.45, cursor: 'grabbing', zIndex: 80 }}
              onClick={() => {
                if (part.type === 'bar') {
                  toggleBarRotation(part.id);
                }
              }}
              onDoubleClick={(e) => {
                if (part.type === 'exclamation') {
                  splitFloatingExcl(part.id, e);
                }
              }}
              onDragEnd={(e, info) => {
                const dropPoint = getDragClientPoint(e, info.point);
                // 1. 棒パーツの接続判定（未回転なら電源マーク縦棒、90度回転なら左の横ワイヤー）
                if (part.type === 'bar') {
                  if (!part.isRotated && tryConnectPowerBar(dropPoint)) {
                    setParts((prev) =>
                      prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                    );
                    return;
                  }
                  if (part.isRotated && tryConnectLeftWire(dropPoint)) {
                    setParts((prev) =>
                      prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                    );
                    return;
                  }
                }

                // 2. 点パーツの接続判定（右ワイヤーの丸い接点）
                if (part.type === 'dot' && tryConnectRightJoint(dropPoint)) {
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
                  part.type === 'bar'
                    ? part.isRotated
                      ? '#feca57'
                      : '#70a1ff'
                    : part.type === 'dot'
                    ? '#eccc68'
                    : '#ff6b81',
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