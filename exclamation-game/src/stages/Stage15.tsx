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

// 'slash' は rotate(-45deg)（ / の向き）、'backslash' は rotate(45deg)（ \ の向き）
type MirrorAngle = 'slash' | 'backslash';

export const Stage15: React.FC<StageProps> = ({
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
  const mirror1SlotRef = useRef<HTMLDivElement>(null);
  const mirror2SlotRef = useRef<HTMLDivElement>(null);
  const switchSlotRef = useRef<HTMLDivElement>(null);
  const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  
  // 鏡1（左上）の状態：初期角度は 'slash'（/：下反射）→ クリックで 'backslash'（\：上反射）へ切替
  const [hasMirror1, setHasMirror1] = useState(false);
  const [mirror1Angle, setMirror1Angle] = useState<MirrorAngle>('slash');

  // 鏡2（左下）の状態：初期角度は 'slash'（/：右反射）→ クリックで 'backslash'（\：左反射）へ切替
  const [hasMirror2, setHasMirror2] = useState(false);
  const [mirror2Angle, setMirror2Angle] = useState<MirrorAngle>('slash');

  // 感圧スイッチの状態：点「・」を乗せると固定
  const [hasWeight, setHasWeight] = useState(false);
  const [switchPressedTemp, setSwitchPressedTemp] = useState(false);

  // 問題文内の「！」の使用状態
  const [titleExclDone, setTitleExclDone] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  const isShutterOpen = hasWeight || switchPressedTemp;
  const isMirror1Correct = hasMirror1 && mirror1Angle === 'slash';
  const isMirror2Correct = hasMirror2 && mirror2Angle === 'slash';
  const isSolved = isMirror1Correct && isMirror2Correct && hasWeight;

  useEffect(() => {
    setHint(
      '「！」をダブルクリックすると縦棒「|」と点「・」に分解できます（左上の「！」も使えます）。縦棒2本を枠にはめて鏡にし、角度を「/」に揃えよう！点「・」は右上のスイッチに乗せるとシャッターが開きます。'
    );
  }, [setHint]);

  // 2枚の鏡の角度が正しく揃い、かつスイッチに点を乗せたらクリア
  useEffect(() => {
    if (isSolved) {
      const timer = setTimeout(() => {
        onClear();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isSolved, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  // 縦棒「|」をミラースロット1または2にドロップ → 鏡として装着
  const tryAttachMirror = useCallback(
    (point: { x: number; y: number }): boolean => {
      const pad = 32 * scale;

      if (!hasMirror1 && mirror1SlotRef.current) {
        const rect1 = mirror1SlotRef.current.getBoundingClientRect();
        if (
          point.x >= rect1.left - pad &&
          point.x <= rect1.right + pad &&
          point.y >= rect1.top - pad &&
          point.y <= rect1.bottom + pad
        ) {
          setHasMirror1(true);
          return true;
        }
      }

      if (!hasMirror2 && mirror2SlotRef.current) {
        const rect2 = mirror2SlotRef.current.getBoundingClientRect();
        if (
          point.x >= rect2.left - pad &&
          point.x <= rect2.right + pad &&
          point.y >= rect2.top - pad &&
          point.y <= rect2.bottom + pad
        ) {
          setHasMirror2(true);
          return true;
        }
      }

      return false;
    },
    [hasMirror1, hasMirror2, scale]
  );

  // 点「・」を感圧スイッチにドロップ → 重りとして固定
  const tryAttachWeight = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasWeight || !switchSlotRef.current) return false;
      const rect = switchSlotRef.current.getBoundingClientRect();
      const pad = 34 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setHasWeight(true);
        return true;
      }
      return false;
    },
    [hasWeight, scale]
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

  // スイッチを直接クリックしたとき（一瞬だけ開いてすぐ閉まる）
  const handleSwitchClick = () => {
    if (hasWeight || switchPressedTemp) return;
    setSwitchPressedTemp(true);
    setTimeout(() => {
      setSwitchPressedTemp(false);
    }, 320);
  };

  // レーザー光線の経路計算（盤面サイズ: 640 x 380）
  // 発射口: (76, 95) / 障害物壁左端: x=336 / 鏡1: (230, 95) / 鏡2: (230, 285)
  // シャッター: x=395 / 受光コア: (568, 285)
  const laserColor = isSolved ? '#2ed573' : '#ff4757';

  const getLaserPoints = (): { points: string; hit: { x: number; y: number } } => {
    // 鏡1未装着 → 中央の鉄壁（x=336）に直撃
    if (!hasMirror1) {
      return {
        points: '76,95 336,95',
        hit: { x: 336, y: 95 },
      };
    }

    // 鏡1が '\'（上向き反射）→ 天井（y=14）に直撃
    if (mirror1Angle === 'backslash') {
      return {
        points: '76,95 230,95 230,14',
        hit: { x: 230, y: 14 },
      };
    }

    // 鏡1が '/'（下向き反射）で、鏡2未装着 → 床（y=366）に直撃
    if (!hasMirror2) {
      return {
        points: '76,95 230,95 230,366',
        hit: { x: 230, y: 366 },
      };
    }

    // 鏡2が '/'（右向き反射）→ シャッター開閉で到達点が変わる
    if (mirror2Angle === 'slash') {
      const endX = isShutterOpen ? 562 : 383;
      return {
        points: `76,95 230,95 230,285 ${endX},285`,
        hit: { x: endX, y: 285 },
      };
    }

    // 鏡2が '\'（左向き反射）→ 左壁（x=14）に直撃
    if (mirror2Angle === 'backslash') {
      return {
        points: '76,95 230,95 230,285 14,285',
        hit: { x: 14, y: 285 },
      };
    }

    return {
      points: '76,95 230,95 230,285 383,285',
      hit: { x: 383, y: 285 },
    };
  };

  const { points: laserPoints, hit: hitPoint } = getLaserPoints();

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
          marginBottom: '32px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>光を届けろ</span>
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

      {/* レーザーパズル盤面（640 x 380） */}
      <div
        style={{
          position: 'relative',
          width: '640px',
          height: '380px',
          borderRadius: '20px',
          backgroundColor: '#1e272e',
          border: `4px solid ${isSolved ? '#2ed573' : '#57606f'}`,
          boxShadow: isSolved
            ? '0 0 40px rgba(46, 213, 115, 0.45)'
            : '0 16px 36px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden',
          transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
        }}
      >
        {/* スイッチからシャッターへ繋がる配線ライン */}
        <svg
          width="640"
          height="380"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}
        >
          <polyline
            points="510,130 510,195 395,195 395,220"
            fill="none"
            stroke={isShutterOpen ? '#eccc68' : '#3d4654'}
            strokeWidth="3"
            strokeDasharray={isShutterOpen ? 'none' : '6 6'}
          />
        </svg>

        {/* 中央の遮蔽ブロック壁（直進ルートを塞ぐ） */}
        <div
          style={{
            position: 'absolute',
            left: '336px',
            top: '0px',
            width: '28px',
            height: '185px',
            backgroundColor: '#2f3542',
            borderLeft: '3px solid #57606f',
            borderRight: '3px solid #57606f',
            borderBottom: '3px solid #57606f',
            borderRadius: '0 0 8px 8px',
            zIndex: 8,
          }}
        />

        {/* ① レーザー発射装置（左上 x=50, y=95） */}
        <div
          style={{
            position: 'absolute',
            left: '24px',
            top: '69px',
            width: '56px',
            height: '52px',
            borderRadius: '10px',
            backgroundColor: '#2f3542',
            border: '3px solid #747d8c',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            zIndex: 10,
          }}
        >
          <div
            style={{
              width: '14px',
              height: '22px',
              marginRight: '-10px',
              borderRadius: '3px',
              backgroundColor: laserColor,
              boxShadow: `0 0 14px ${laserColor}`,
            }}
          />
        </div>

        {/* ② ミラースロット1（左上 x=230, y=95 / クリックで '/' ↔ '\' 切替） */}
        <div
          ref={mirror1SlotRef}
          onClick={() => {
            if (hasMirror1) {
              setMirror1Angle((prev) => (prev === 'slash' ? 'backslash' : 'slash'));
            }
          }}
          style={{
            position: 'absolute',
            left: '190px',
            top: '55px',
            width: '80px',
            height: '80px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: hasMirror1 ? 'pointer' : 'default',
            zIndex: 12,
          }}
        >
          {!hasMirror1 ? (
            <div
              style={{
                width: '14px',
                height: '74px',
                borderRadius: '6px',
                border: '2px dashed #70a1ff',
                backgroundColor: 'rgba(112, 161, 255, 0.08)',
                transform: 'rotate(-45deg)',
              }}
            />
          ) : (
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: 1,
                rotate: mirror1Angle === 'backslash' ? 45 : -45,
              }}
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
              style={{
                width: '14px',
                height: '80px',
                borderRadius: '6px',
                background: 'linear-gradient(90deg, #70a1ff, #dff9fb, #70a1ff)',
                boxShadow: '0 0 18px rgba(112, 161, 255, 0.85)',
              }}
            />
          )}
        </div>

        {/* ③ ミラースロット2（左下 x=230, y=285 / クリックで '/' ↔ '\' 切替） */}
        <div
          ref={mirror2SlotRef}
          onClick={() => {
            if (hasMirror2) {
              setMirror2Angle((prev) => (prev === 'slash' ? 'backslash' : 'slash'));
            }
          }}
          style={{
            position: 'absolute',
            left: '190px',
            top: '245px',
            width: '80px',
            height: '80px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: hasMirror2 ? 'pointer' : 'default',
            zIndex: 12,
          }}
        >
          {!hasMirror2 ? (
            <div
              style={{
                width: '14px',
                height: '74px',
                borderRadius: '6px',
                border: '2px dashed #70a1ff',
                backgroundColor: 'rgba(112, 161, 255, 0.08)',
                transform: 'rotate(-45deg)',
              }}
            />
          ) : (
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{
                scale: 1,
                opacity: 1,
                rotate: mirror2Angle === 'backslash' ? 45 : -45,
              }}
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
              style={{
                width: '14px',
                height: '80px',
                borderRadius: '6px',
                background: 'linear-gradient(90deg, #70a1ff, #dff9fb, #70a1ff)',
                boxShadow: '0 0 18px rgba(112, 161, 255, 0.85)',
              }}
            />
          )}
        </div>

        {/* ④ 感圧スイッチ（右上 x=510, y=130） */}
        <div
          ref={switchSlotRef}
          onClick={handleSwitchClick}
          style={{
            position: 'absolute',
            left: '472px',
            top: '96px',
            width: '76px',
            height: '44px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'flex-end',
            cursor: hasWeight ? 'default' : 'pointer',
            zIndex: 11,
          }}
        >
          {hasWeight && (
            <motion.div
              initial={{ y: -24, scale: 0.6, opacity: 0 }}
              animate={{ y: 2, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '50%',
                backgroundColor: '#eccc68',
                boxShadow: '0 0 14px rgba(236, 204, 104, 0.8)',
                zIndex: 2,
              }}
            />
          )}

          <motion.div
            animate={{ y: isShutterOpen ? 6 : 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            style={{
              width: '54px',
              height: '10px',
              borderRadius: '4px 4px 0 0',
              backgroundColor: isShutterOpen ? '#eccc68' : '#ff6b81',
              border: hasWeight ? 'none' : '1px dashed rgba(255,255,255,0.4)',
            }}
          />

          <div
            style={{
              width: '72px',
              height: '12px',
              borderRadius: '4px',
              backgroundColor: '#57606f',
            }}
          />
        </div>

        {/* ⑤ シャッター機構（下段通路 x=395, y=285） */}
        <div
          style={{
            position: 'absolute',
            left: '381px',
            top: '215px',
            width: '28px',
            height: '140px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 12,
          }}
        >
          {/* 上側シャッター扉 */}
          <motion.div
            animate={{ y: isShutterOpen ? -48 : 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            style={{
              width: '24px',
              height: '70px',
              backgroundColor: isShutterOpen ? '#57606f' : '#ff6b81',
              borderRadius: '4px 4px 0 0',
              border: '2px solid #1e272e',
              boxShadow: isShutterOpen
                ? 'none'
                : '0 0 12px rgba(255, 107, 129, 0.45)',
            }}
          />
          {/* 下側シャッター扉 */}
          <motion.div
            animate={{ y: isShutterOpen ? 48 : 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
            style={{
              width: '24px',
              height: '70px',
              backgroundColor: isShutterOpen ? '#57606f' : '#ff6b81',
              borderRadius: '0 0 4px 4px',
              border: '2px solid #1e272e',
              boxShadow: isShutterOpen
                ? 'none'
                : '0 0 12px rgba(255, 107, 129, 0.45)',
            }}
          />
        </div>

        {/* ⑥ 受光コア（ゴール：右下 x=568, y=285） */}
        <motion.div
          animate={{
            scale: isSolved ? [1, 1.18, 1.08] : 1,
          }}
          transition={{ duration: 0.4 }}
          style={{
            position: 'absolute',
            left: '536px',
            top: '253px',
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: '#0f1418',
            border: `4px solid ${isSolved ? '#2ed573' : '#747d8c'}`,
            boxShadow: isSolved
              ? '0 0 28px rgba(46, 213, 115, 0.85), inset 0 0 14px rgba(46, 213, 115, 0.6)'
              : 'inset 0 4px 10px rgba(0, 0, 0, 0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
          }}
        >
          <div
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: isSolved ? '#2ed573' : '#2f3542',
              boxShadow: isSolved ? '0 0 16px #2ed573' : 'none',
              transition: 'background-color 0.2s ease',
            }}
          />
        </motion.div>

        {/* ⑦ レーザービーム描画（SVGオーバーレイ） */}
        <svg
          width="640"
          height="380"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 15 }}
        >
          {/* 外側のグロー光線 */}
          <polyline
            points={laserPoints}
            fill="none"
            stroke={laserColor}
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.32"
          />
          {/* 中心のコア光線 */}
          <polyline
            points={laserPoints}
            fill="none"
            stroke="#ffffff"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* レーザー着弾点のスパーク */}
          <circle
            cx={hitPoint.x}
            cy={hitPoint.y}
            r={isSolved ? 10 : 7}
            fill={laserColor}
          />
          <circle cx={hitPoint.x} cy={hitPoint.y} r="4" fill="#ffffff" />
        </svg>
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

                // 1. 縦棒「|」をミラースロットへ設置
                if (part.type === 'bar' && tryAttachMirror(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 2. 点「・」を感圧スイッチへ設置
                if (part.type === 'dot' && tryAttachWeight(dropPoint)) {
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