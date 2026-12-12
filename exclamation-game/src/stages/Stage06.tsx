import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameViewport } from '../core/GameViewport';
import type { StageProps } from '../core/types';

interface PlateItem {
  id: string;
  source: 'header' | 'pillar' | 'counter';
}

interface FloatingPart {
  id: string;
  type: 'exclamation' | 'bar' | 'dot';
  source: 'pillar' | 'counter';
  label: string;
  initialX: number;
  initialY: number;
  isInverted: boolean; // counter の 'i' は初期状態 true（逆さまの！）
  used: boolean;
}

export const Stage06: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint, toStageCenterOffset: toViewportStageCenterOffset } = useGameViewport();
  const containerRef = useRef<HTMLDivElement>(null);
  const rightPlateRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [rightItems, setRightItems] = useState<PlateItem[]>([]);

  // オブジェ・文字から引き抜かれたかどうかのフラグ
  const [pillarBarDetached, setPillarBarDetached] = useState(false);
  const [pillarDotDetached, setPillarDotDetached] = useState(false);
  const [counterIDetached, setCounterIDetached] = useState(false);

  const [parts, setParts] = useState<FloatingPart[]>([]);

  const LEFT_WEIGHT = 3;
  const rightWeight = rightItems.length;
  const isBalanced = rightWeight === LEFT_WEIGHT;

  // 重さの差に応じてリアルタイムに傾き角度を計算
  const tiltAngle = (rightWeight - LEFT_WEIGHT) * 7;

  useEffect(() => {
    setHint(
      '右のお皿に「！」を3つ載せよう。①左上の「!」、②天秤の下にある縦棒と点を重ねて合体、③「RIGHT」の文字に紛れた逆さまの「i」をクリックで回転！'
    );
  }, [setHint]);

  // 3つ載って水平になったらクリア
  useEffect(() => {
    if (isBalanced) {
      const timer = setTimeout(() => {
        onClear();
      }, 950);
      return () => clearTimeout(timer);
    }
  }, [isBalanced, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  // 右のお皿の上空〜本体へのドロップ判定
  const isOverRightPlate = useCallback((point: { x: number; y: number }): boolean => {
    if (!rightPlateRef.current) return false;
    const rect = rightPlateRef.current.getBoundingClientRect();
    return (
      point.x >= rect.left - 45 * scale &&
      point.x <= rect.right + 45 * scale &&
      point.y >= rect.top - 110 * scale &&
      point.y <= rect.bottom + 45 * scale
    );
  }, [scale]);

  const addItemToPlate = useCallback((source: 'header' | 'pillar' | 'counter') => {
    setRightItems((prev) => {
      if (prev.some((item) => item.source === source)) return prev;
      return [...prev, { id: `plate-${source}-${Date.now()}`, source }];
    });
  }, []);

  // お皿から「！」を降ろす処理（クリックでステージ中央付近に再配置）
  const removeItemFromPlate = (item: PlateItem) => {
    if (isBalanced) return;
    setRightItems((prev) => prev.filter((i) => i.id !== item.id));
    if (item.source === 'pillar' || item.source === 'counter') {
      setParts((prev) => [
        ...prev,
        {
          id: `returned-${item.source}-${Date.now()}`,
          type: 'exclamation',
          source: item.source === 'pillar' ? 'pillar' : 'counter',
          label: '！',
          initialX: 80,
          initialY: 40,
          isInverted: false,
          used: false,
        },
      ]);
    }
  };

  // 縦棒（bar）と点（dot）を重ねて「！」に再結合する判定
  const tryMergeParts = (draggedPart: FloatingPart, dropPoint: { x: number; y: number }): boolean => {
    if (draggedPart.type !== 'bar' && draggedPart.type !== 'dot') return false;

    const targetType = draggedPart.type === 'bar' ? 'dot' : 'bar';
    const MERGE_DISTANCE = 56 * scale;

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
              id: `merged-pillar-excl-${Date.now()}`,
              type: 'exclamation',
              source: 'pillar',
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

  // ヘッダー左上の「！」をドロップしたときの処理
  useEffect(() => {
    if (!onHeaderExclamationDrop) return;
    onHeaderExclamationDrop((point, isRotated) => {
      if (!isRotated && isOverRightPlate(point)) {
        addItemToPlate('header');
        return true;
      }
      return false;
    });
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop, isOverRightPlate, addItemToPlate]);

  // 支柱パーツ（縦棒 | または 点 ・）を引き抜く
  const detachPillarPart = (type: 'bar' | 'dot', e: React.MouseEvent) => {
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    if (type === 'bar') {
      if (pillarBarDetached) return;
      setPillarBarDetached(true);
      setParts((prev) => [
        ...prev,
        {
          id: `pillar-bar-${Date.now()}`,
          type: 'bar',
          source: 'pillar',
          label: '|',
          initialX: pos.x,
          initialY: pos.y,
          isInverted: false,
          used: false,
        },
      ]);
    } else {
      if (pillarDotDetached) return;
      setPillarDotDetached(true);
      setParts((prev) => [
        ...prev,
        {
          id: `pillar-dot-${Date.now()}`,
          type: 'dot',
          source: 'pillar',
          label: '・',
          initialX: pos.x,
          initialY: pos.y,
          isInverted: false,
          used: false,
        },
      ]);
    }
  };

  // カウンター文字「RIGHT」の「i」を引き抜く
  const detachCounterI = (e: React.MouseEvent) => {
    if (counterIDetached) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setCounterIDetached(true);
    setParts((prev) => [
      ...prev,
      {
        id: `counter-i-${Date.now()}`,
        type: 'exclamation',
        source: 'counter',
        label: '！',
        initialX: pos.x,
        initialY: pos.y - 24,
        isInverted: true, // 最初は逆さまの「i」のまま出現
        used: false,
      },
    ]);
  };

  // 自由移動パーツのクリック回転
  const togglePartRotation = (id: string) => {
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
      {/* 問題文エリア（末尾の「！」はあえて置かない） */}
      <div
        style={{
          fontSize: '42px',
          fontWeight: 'bold',
          marginBottom: '56px',
        }}
      >
        天秤を水平にしろ
      </div>

      {/* 天秤（シーソー）本体エリア */}
      <div
        style={{
          position: 'relative',
          width: '560px',
          height: '280px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* リアルタイムに傾く天秤の腕（ビーム） */}
        <motion.div
          animate={{ rotate: tiltAngle }}
          transition={{ type: 'spring', stiffness: 120, damping: 14 }}
          style={{
            position: 'relative',
            width: '460px',
            height: '10px',
            borderRadius: '5px',
            backgroundColor: isBalanced ? '#2ed573' : '#dfe4ea',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 10,
          }}
        >
          {/* 中央の回転軸ピン */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              backgroundColor: '#2f3542',
              border: `3px solid ${isBalanced ? '#2ed573' : '#ffffff'}`,
            }}
          />

          {/* 左のお皿（重さ 3 固定） */}
          <motion.div
            animate={{ rotate: -tiltAngle }}
            transition={{ type: 'spring', stiffness: 120, damping: 14 }}
            style={{
              position: 'relative',
              marginLeft: '-40px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                bottom: '16px',
                width: '74px',
                height: '68px',
                borderRadius: '10px',
                backgroundColor: '#3742fa',
                border: '3px solid #70a1ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '36px',
                fontWeight: 'bold',
                color: '#ffffff',
                boxShadow: '0 6px 14px rgba(0,0,0,0.35)',
              }}
            >
              3
            </div>
            <div
              style={{
                width: '130px',
                height: '12px',
                borderRadius: '0 0 12px 12px',
                backgroundColor: isBalanced ? '#2ed573' : '#a4b0be',
              }}
            />
          </motion.div>

          {/* 右のお皿（重さ 1 の「！」を3つ載せるターゲット） */}
          <motion.div
            ref={rightPlateRef}
            animate={{ rotate: -tiltAngle }}
            transition={{ type: 'spring', stiffness: 120, damping: 14 }}
            style={{
              position: 'relative',
              marginRight: '-40px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                bottom: '14px',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                gap: '4px',
                minHeight: '64px',
                minWidth: '120px',
              }}
            >
              {rightItems.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ y: -30, scale: 0.4, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                  onClick={() => removeItemFromPlate(item)}
                  title="クリックで降ろす"
                  style={{
                    fontSize: '52px',
                    fontWeight: 'bold',
                    lineHeight: 1,
                    color: isBalanced ? '#2ed573' : '#ff6b81',
                    cursor: isBalanced ? 'default' : 'pointer',
                    textShadow: '0 4px 10px rgba(0,0,0,0.4)',
                  }}
                >
                  ！
                </motion.div>
              ))}
            </div>

            <div
              style={{
                width: '130px',
                height: '12px',
                borderRadius: '0 0 12px 12px',
                backgroundColor: isBalanced ? '#2ed573' : '#a4b0be',
                boxShadow: isBalanced ? '0 0 16px rgba(46, 213, 115, 0.6)' : 'none',
              }}
            />
          </motion.div>
        </motion.div>

        {/* 天秤の下の支柱オブジェ（実は 縦棒「|」と 点「・」の2パーツ！） */}
        <div
          style={{
            marginTop: '14px',
            height: '120px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-start',
          }}
        >
          {/* 支柱の縦棒 | */}
          <div style={{ height: '78px', display: 'flex', alignItems: 'center' }}>
            {!pillarBarDetached && (
              <motion.div
                whileHover={{ scale: 1.15, color: '#70a1ff', cursor: 'grab' }}
                onPointerDown={(e) => detachPillarPart('bar', e)}
                style={{
                  fontSize: '74px',
                  lineHeight: 1,
                  color: isBalanced ? '#2ed573' : '#747d8c',
                  fontWeight: 'normal',
                  padding: '0 16px',
                }}
              >
                |
              </motion.div>
            )}
          </div>

          {/* 支柱の下の丸い台座点 ・ */}
          <div style={{ height: '36px', display: 'flex', alignItems: 'center' }}>
            {!pillarDotDetached && (
              <motion.div
                whileHover={{ scale: 1.3, color: '#eccc68', cursor: 'grab' }}
                onPointerDown={(e) => detachPillarPart('dot', e)}
                style={{
                  fontSize: '54px',
                  lineHeight: 1,
                  color: isBalanced ? '#2ed573' : '#747d8c',
                  fontWeight: 'bold',
                  padding: '0 16px',
                }}
              >
                ・
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* 重さカウンター表示（「RiGHT」の「i」が引き抜ける！） */}
      <div
        style={{
          marginTop: '36px',
          padding: '12px 28px',
          borderRadius: '12px',
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          fontSize: '26px',
          fontWeight: 'bold',
          letterSpacing: '2px',
          color: isBalanced ? '#2ed573' : '#a4b0be',
          display: 'flex',
          alignItems: 'center',
          gap: '24px',
        }}
      >
        <span>LEFT: {LEFT_WEIGHT}</span>
        <span style={{ opacity: 0.3 }}>/</span>
        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
          <span>R</span>
          {!counterIDetached ? (
            <motion.span
              whileHover={{ scale: 1.35, color: '#1dd1a1', cursor: 'grab' }}
              onPointerDown={detachCounterI}
              style={{
                display: 'inline-block',
                color: isBalanced ? '#2ed573' : '#dfe4ea',
                padding: '0 2px',
              }}
            >
              i
            </motion.span>
          ) : (
            <span style={{ display: 'inline-block', width: '10px' }} />
          )}
          <span>GHT: {rightWeight}</span>
        </span>
      </div>

      {/* 引き抜いた自由移動パーツ群 */}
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
              initial={{ x: part.initialX, y: part.initialY, scale: 0.7 }}
              animate={{
                scale: 1,
                rotate: part.type === 'exclamation' && part.isInverted ? 180 : 0,
              }}
              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
              whileHover={{ scale: 1.3, cursor: 'grab' }}
              whileDrag={{ scale: 1.4, cursor: 'grabbing', zIndex: 80 }}
              onClick={() => {
                if (part.type === 'exclamation') {
                  togglePartRotation(part.id);
                }
              }}
              onDragEnd={(e, info) => {
                const dropPoint = getDragClientPoint(e, info.point);
                // 完成した「！」（正位置）を右のお皿に載せる判定
                if (
                  part.type === 'exclamation' &&
                  !part.isInverted &&
                  isOverRightPlate(dropPoint)
                ) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  addItemToPlate(part.source);
                  return;
                }

                // 支柱から外した縦棒と点を重ねて「！」に合体させる判定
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