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

const SOS_SEQUENCE = [
  { char: 'S', code: '・・・' },
  { char: 'O', code: '－－－' },
  { char: 'S', code: '・・・' },
];

export const Stage16: React.FC<StageProps> = ({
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
  const dotKeySlotRef = useRef<HTMLDivElement>(null);
  const dashKeySlotRef = useRef<HTMLDivElement>(null);
    const partElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  // 無線機キーの装着状態：hasDotKey = 点「・」装着 / hasDashKey = 縦棒「|」装着
  const [hasDotKey, setHasDotKey] = useState(false);
  const [hasDashKey, setHasDashKey] = useState(false);

  // モールス信号の入力状態
  const [charIndex, setCharIndex] = useState(0);
  const [currentCode, setCurrentCode] = useState('');
  const [activeKey, setActiveKey] = useState<'・' | '－' | null>(null);
  const [isErrorFlash, setIsErrorFlash] = useState(false);

  // 問題文内の「！」の使用状態
  const [titleExclDone, setTitleExclDone] = useState(false);
  const [parts, setParts] = useState<FloatingPart[]>([]);

  const isRepaired = hasDotKey && hasDashKey;
  const isSolved = charIndex >= SOS_SEQUENCE.length;

  useEffect(() => {
    setHint(
      '「！」を分解し、無線機の左右の枠にはめてキーを修理しよう！修理できたら SOS（・・・ －－－ ・・・）を打電！'
    );
  }, [setHint]);

  // SOSの3文字を打ち終えたらクリア
  useEffect(() => {
    if (isSolved) {
      const timer = setTimeout(() => {
        onClear();
      }, 1050);
      return () => clearTimeout(timer);
    }
  }, [isSolved, onClear]);

  const toStageCenterOffset = useCallback(
    (clientX: number, clientY: number) =>
      toViewportStageCenterOffset(containerRef.current, clientX, clientY),
    [toViewportStageCenterOffset]
  );

  // 点「・」を左キー枠にドロップ → 「・（トン）」キーとして装着
  const tryAttachDotKey = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasDotKey || !dotKeySlotRef.current) return false;
      const rect = dotKeySlotRef.current.getBoundingClientRect();
      const pad = 28 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setHasDotKey(true);
        return true;
      }
      return false;
    },
    [hasDotKey, scale]
  );

  // 縦棒「|」を右キー枠にドロップ → 横向き「－（ツー）」キーとして装着
  const tryAttachDashKey = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (hasDashKey || !dashKeySlotRef.current) return false;
      const rect = dashKeySlotRef.current.getBoundingClientRect();
      const pad = 28 * scale;
      if (
        point.x >= rect.left - pad &&
        point.x <= rect.right + pad &&
        point.y >= rect.top - pad &&
        point.y <= rect.bottom + pad
      ) {
        setHasDashKey(true);
        return true;
      }
      return false;
    },
    [hasDashKey, scale]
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

  // モールス打鍵処理
  const handlePressSymbol = (symbol: '・' | '－') => {
    if (!isRepaired || isSolved || isErrorFlash) return;

    setActiveKey(symbol);
    setTimeout(() => setActiveKey(null), 130);

    const target = SOS_SEQUENCE[charIndex];
    const nextCode = currentCode + symbol;

    // 打ち間違えた場合は赤フラッシュして入力を最初からやり直し
    if (!target.code.startsWith(nextCode)) {
      setIsErrorFlash(true);
      setCurrentCode(nextCode);
      setTimeout(() => {
        setIsErrorFlash(false);
        setCharIndex(0);
        setCurrentCode('');
      }, 360);
      return;
    }

    // 1文字（S または O）が完成
    if (nextCode === target.code) {
      setCharIndex((prev) => prev + 1);
      setCurrentCode('');
      return;
    }

    setCurrentCode(nextCode);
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
          marginBottom: '26px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>助けを呼べ</span>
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

      {/* 緊急無線機ユニット */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {/* 上部アンテナと発信波紋 */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            marginBottom: '-4px',
          }}
        >
          {/* クリア時の救難電波エフェクト */}
          {isSolved && (
            <>
              <motion.div
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 2.6, opacity: 0 }}
                transition={{ duration: 1.1, repeat: Infinity }}
                style={{
                  position: 'absolute',
                  top: '-18px',
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  border: '3px solid #2ed573',
                  pointerEvents: 'none',
                }}
              />
              <motion.div
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 2.6, opacity: 0 }}
                transition={{ duration: 1.1, delay: 0.45, repeat: Infinity }}
                style={{
                  position: 'absolute',
                  top: '-18px',
                  width: '48px',
                  height: '48px',
                  borderRadius: '50%',
                  border: '3px solid #2ed573',
                  pointerEvents: 'none',
                }}
              />
            </>
          )}

          {/* アンテナ先端ランプ */}
          <div
            style={{
              width: '16px',
              height: '16px',
              borderRadius: '50%',
              backgroundColor: isSolved
                ? '#2ed573'
                : activeKey
                ? '#eccc68'
                : isRepaired
                ? '#1dd1a1'
                : '#57606f',
              boxShadow: isSolved
                ? '0 0 20px #2ed573'
                : activeKey
                ? '0 0 18px #eccc68'
                : 'none',
              transition: 'background-color 0.12s ease',
            }}
          />
          {/* アンテナ支柱 */}
          <div
            style={{
              width: '6px',
              height: '38px',
              backgroundColor: '#747d8c',
            }}
          />
        </div>

        {/* 無線機メインボディ */}
        <div
          style={{
            width: '460px',
            padding: '24px 28px 28px',
            borderRadius: '22px',
            backgroundColor: '#1e272e',
            border: `4px solid ${
              isSolved
                ? '#2ed573'
                : isErrorFlash
                ? '#ff4757'
                : isRepaired
                ? '#1dd1a1'
                : '#57606f'
            }`,
            boxShadow: isSolved
              ? '0 0 40px rgba(46, 213, 115, 0.45)'
              : '0 16px 36px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
          }}
        >
          {/* 上段：機種プレート＆モールス符号刻印 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '13px',
              fontWeight: 'bold',
              letterSpacing: '1.5px',
              color: '#a4b0be',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  display: 'inline-block',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  backgroundColor: isSolved
                    ? '#2ed573'
                    : isRepaired
                    ? '#1dd1a1'
                    : '#ff4757',
                  boxShadow: isRepaired
                    ? '0 0 10px rgba(29, 209, 161, 0.8)'
                    : '0 0 8px rgba(255, 71, 87, 0.6)',
                }}
              />
              EMERGENCY RADIO
            </span>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: '6px',
                backgroundColor: '#2f3542',
                border: '1px solid #57606f',
                fontFamily: 'monospace',
                color: '#dfe4ea',
              }}
            >
              S : ・・・ ／ O : －－－
            </span>
          </div>

          {/* 中段：SOS受信・送信ディスプレイ */}
          <div
            style={{
              height: '96px',
              borderRadius: '14px',
              backgroundColor: '#0f1418',
              border: '2px solid #2f3542',
              boxShadow: 'inset 0 4px 12px rgba(0, 0, 0, 0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-around',
              padding: '0 20px',
            }}
          >
            {SOS_SEQUENCE.map((item, idx) => {
              const isCompleted = idx < charIndex;
              const isCurrent = idx === charIndex && !isSolved;

              return (
                <div
                  key={idx}
                  style={{
                    width: '104px',
                    height: '72px',
                    borderRadius: '10px',
                    backgroundColor: isCompleted
                      ? 'rgba(46, 213, 115, 0.14)'
                      : isCurrent
                      ? 'rgba(236, 204, 104, 0.08)'
                      : 'transparent',
                    border: isCompleted
                      ? '2px solid #2ed573'
                      : isCurrent
                      ? isErrorFlash
                        ? '2px solid #ff4757'
                        : '2px dashed #eccc68'
                      : '2px solid #2f3542',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <span
                    style={{
                      fontSize: '30px',
                      fontWeight: 'bold',
                      lineHeight: 1,
                      color: isCompleted ? '#2ed573' : '#57606f',
                    }}
                  >
                    {item.char}
                  </span>
                  <span
                    style={{
                      fontSize: '15px',
                      fontFamily: 'monospace',
                      fontWeight: 'bold',
                      letterSpacing: '1px',
                      minHeight: '18px',
                      color: isCompleted
                        ? '#2ed573'
                        : isErrorFlash && isCurrent
                        ? '#ff4757'
                        : isCurrent
                        ? '#eccc68'
                        : '#3d4654',
                    }}
                  >
                    {isCompleted
                      ? item.code
                      : isCurrent
                      ? currentCode || '___'
                      : '___'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 下段：モールス打鍵キー（左：点「・」スロット / 右：棒「－」スロット） */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '20px',
            }}
          >
            {/* 【左キー】点「・」をはめるスロット */}
            <motion.div
              ref={dotKeySlotRef}
              onClick={() => handlePressSymbol('・')}
              animate={{
                scale: activeKey === '・' ? 0.94 : 1,
                y: activeKey === '・' ? 3 : 0,
              }}
              transition={{ duration: 0.08 }}
              whileHover={isRepaired && !isSolved ? { scale: 1.03 } : {}}
              style={{
                flex: 1,
                height: '88px',
                borderRadius: '14px',
                backgroundColor: hasDotKey ? '#2f3542' : '#161d22',
                border: hasDotKey
                  ? `3px solid ${activeKey === '・' ? '#eccc68' : '#747d8c'}`
                  : '3px dashed #57606f',
                boxShadow: hasDotKey
                  ? '0 6px 0 #0f1418'
                  : 'inset 0 4px 10px rgba(0,0,0,0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isRepaired && !isSolved ? 'pointer' : 'default',
              }}
            >
              {!hasDotKey ? (
                /* 未装着時の丸い窪みガイド */
                <div
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    border: '2px dashed #eccc68',
                    backgroundColor: 'rgba(236, 204, 104, 0.08)',
                  }}
                />
              ) : (
                /* 装着された点「・」ボタン */
                <motion.div
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: '#eccc68',
                    boxShadow: '0 0 14px rgba(236, 204, 104, 0.75)',
                  }}
                />
              )}
            </motion.div>

            {/* 【右キー】縦棒「|」をはめるスロット（横向き「－」になる） */}
            <motion.div
              ref={dashKeySlotRef}
              onClick={() => handlePressSymbol('－')}
              animate={{
                scale: activeKey === '－' ? 0.94 : 1,
                y: activeKey === '－' ? 3 : 0,
              }}
              transition={{ duration: 0.08 }}
              whileHover={isRepaired && !isSolved ? { scale: 1.03 } : {}}
              style={{
                flex: 1,
                height: '88px',
                borderRadius: '14px',
                backgroundColor: hasDashKey ? '#2f3542' : '#161d22',
                border: hasDashKey
                  ? `3px solid ${activeKey === '－' ? '#70a1ff' : '#747d8c'}`
                  : '3px dashed #57606f',
                boxShadow: hasDashKey
                  ? '0 6px 0 #0f1418'
                  : 'inset 0 4px 10px rgba(0,0,0,0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isRepaired && !isSolved ? 'pointer' : 'default',
              }}
            >
              {!hasDashKey ? (
                /* 未装着時の横長の窪みガイド */
                <div
                  style={{
                    width: '68px',
                    height: '16px',
                    borderRadius: '6px',
                    border: '2px dashed #70a1ff',
                    backgroundColor: 'rgba(112, 161, 255, 0.08)',
                  }}
                />
              ) : (
                /* 装着された横棒「－」ボタン */
                <motion.div
                  initial={{ scale: 0.3, rotate: 90, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 18 }}
                  style={{
                    width: '72px',
                    height: '16px',
                    borderRadius: '6px',
                    backgroundColor: '#70a1ff',
                    boxShadow: '0 0 14px rgba(112, 161, 255, 0.75)',
                  }}
                />
              )}
            </motion.div>
          </div>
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

                // 1. 点「・」を左キー枠へ装着
                if (part.type === 'dot' && tryAttachDotKey(dropPoint)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                  return;
                }

                // 2. 縦棒「|」を右キー枠へ装着
                if (part.type === 'bar' && tryAttachDashKey(dropPoint)) {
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