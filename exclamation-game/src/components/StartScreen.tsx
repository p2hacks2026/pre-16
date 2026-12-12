import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { STAGES } from '../core/stageRegistry';

interface StartScreenProps {
  onStartGame: (stageIndex?: number) => void;
  clearedStageIds: string[];
  onResetClearedStages: () => void;
  isBgmEnabled: boolean;
  onToggleBgm: () => void;
  bgmVolume: number;
  onBgmVolumeChange: (volume: number) => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  onStartGame,
  clearedStageIds,
  onResetClearedStages,
  isBgmEnabled,
  onToggleBgm,
  bgmVolume,
  onBgmVolumeChange,
}) => {
  const [showStageGrid, setShowStageGrid] = useState(false);

  // 「M!X」中央の「！」のインタラクション状態
  const [isInverted, setIsInverted] = useState(false);
  const [isSplit, setIsSplit] = useState(false);
  const [isDraggingExcl, setIsDraggingExcl] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);
  const [isRedActivated, setIsRedActivated] = useState(false);

  const isAllCleared = clearedStageIds.length === STAGES.length;
  const isDraggingRef = useRef(false);
  const playBtnRef = useRef<HTMLButtonElement>(null);

  // PLAYボタンの上にパーツをドロップしたら赤く点灯する隠しギミック
  const checkDropOnPlay = (el: HTMLElement | null, fallbackPoint: { x: number; y: number }) => {
    if (!playBtnRef.current) return;
    const btnRect = playBtnRef.current.getBoundingClientRect();

    let cx = fallbackPoint.x;
    let cy = fallbackPoint.y;
    if (el) {
      const rect = el.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
    }

    if (
      cx >= btnRect.left - 24 &&
      cx <= btnRect.right + 24 &&
      cy >= btnRect.top - 24 &&
      cy <= btnRect.bottom + 24
    ) {
      setIsRedActivated(true);
    }
  };

  const handleResetLogo = () => {
    setIsSplit(false);
    setIsInverted(false);
    setIsDraggingExcl(false);
    setHasMoved(false);
    setIsRedActivated(false);
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        userSelect: 'none',
        backgroundColor: '#16161a',
        // 『Q』風の黒板・方眼グリッド背景
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: '40px 40px',
        fontFamily: '"Helvetica Neue", Arial, "Hiragino Kaku Gothic ProN", sans-serif',
      }}
    >
      {!showStageGrid ? (
        <>
          {/* 『Q』アイコン風の太枠角丸エンブレムバッジ */}
          <div
            style={{
              position: 'relative',
              padding: '28px 52px',
              borderRadius: '32px',
              border: `4px solid ${isAllCleared ? '#ffd700' : isRedActivated ? '#ff4757' : '#f5f6fa'}`,
              backgroundColor: '#1a1a20',
              boxShadow: isAllCleared
                ? '0 0 0 3px rgba(255, 215, 0, 0.28), 0 0 30px rgba(255, 215, 0, 0.42), 0 12px 32px rgba(0, 0, 0, 0.45)'
                : isRedActivated
                  ? '0 12px 36px rgba(255, 71, 87, 0.28)'
                  : '0 12px 32px rgba(0, 0, 0, 0.45)',
              transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
              marginBottom: '26px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isAllCleared && (
              <span
                style={{
                  position: 'absolute',
                  top: '-18px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  padding: '6px 16px',
                  borderRadius: '20px',
                  border: '1px solid #fff1a8',
                  backgroundColor: '#ffd700',
                  boxShadow: '0 0 18px rgba(255, 215, 0, 0.7)',
                  color: '#16161a',
                  fontSize: '13px',
                  fontWeight: '900',
                  letterSpacing: '2px',
                  whiteSpace: 'nowrap',
                }}
              >
                👑 ALL CLEAR!
              </span>
            )}
            {/* メインタイトル「M!X」 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '136px',
                fontWeight: '900',
                lineHeight: 1,
                letterSpacing: '2px',
              }}
            >
              {/* 左文字「M」 */}
              <span style={{ color: '#f5f6fa' }}>M</span>

              {/* 中央の「！」スロット（引き抜くと点線ソケットが現れる） */}
              <div
                style={{
                  position: 'relative',
                  width: '64px',
                  height: '136px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    inset: '6px 4px',
                    borderRadius: '12px',
                    border:
                      hasMoved || isSplit
                        ? '2px dashed rgba(245, 246, 250, 0.22)'
                        : '2px solid transparent',
                    pointerEvents: 'none',
                    transition: 'border-color 0.25s ease',
                  }}
                />

                {!isSplit ? (
                  /* 外側：ドラッグ移動専用 / 内側：回転・拡大アニメーション専用 */
                  <motion.div
                    drag
                    dragMomentum={false}
                    animate={
                      isDraggingExcl
                        ? { rotate: 0, scale: 1 }
                        : { rotate: [0, -4, 4, -3, 0], scale: [1, 1.035, 1.035, 1.02, 1] }
                    }
                    transition={
                      isDraggingExcl
                        ? { duration: 0.15 }
                        : {
                            rotate: { duration: 0.55, repeat: Infinity, repeatDelay: 3.25, ease: 'easeInOut' },
                            scale: { duration: 0.55, repeat: Infinity, repeatDelay: 3.25, ease: 'easeInOut' },
                          }
                    }
                    onDragStart={() => {
                      isDraggingRef.current = true;
                      setIsDraggingExcl(true);
                      setHasMoved(true);
                    }}
                    onClick={() => {
                      if (!isDraggingRef.current) {
                        setIsInverted((prev) => !prev);
                      }
                    }}
                    onDoubleClick={() => {
                      setIsSplit(true);
                    }}
                    onDragEnd={(e, info) => {
                      setIsDraggingExcl(false);
                      checkDropOnPlay(e.currentTarget as HTMLElement, info.point);
                      setTimeout(() => {
                        isDraggingRef.current = false;
                      }, 50);
                    }}
                    style={{
                      position: 'relative',
                      zIndex: isDraggingExcl ? 60 : 20,
                      cursor: isDraggingExcl ? 'grabbing' : 'grab',
                    }}
                  >
                    <motion.div
                      animate={{
                        rotate: isInverted ? 180 : 0,
                        scale: isDraggingExcl ? 1.15 : 1,
                      }}
                      whileHover={{ scale: 1.08 }}
                      transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                      style={{
                        fontSize: '136px',
                        fontWeight: '900',
                        lineHeight: 1,
                        color: isInverted ? '#70a1ff' : '#ff4757',
                        textShadow: isDraggingExcl
                          ? isInverted
                            ? '0 0 24px rgba(112, 161, 255, 0.75)'
                            : '0 0 24px rgba(255, 71, 87, 0.75)'
                          : 'none',
                        padding: '0 8px',
                      }}
                    >
                      !
                    </motion.div>
                  </motion.div>
                ) : (
                  /* ダブルクリックで分解された「|」と「・」 */
                  <>
                    <motion.div
                      drag
                      dragMomentum={false}
                      initial={{ x: -24, y: -22 }}
                      onDragEnd={(e, info) =>
                        checkDropOnPlay(e.currentTarget as HTMLElement, info.point)
                      }
                      style={{
                        position: 'absolute',
                        zIndex: 50,
                        cursor: 'grab',
                      }}
                    >
                      <motion.div
                        initial={{ scale: 0.7 }}
                        animate={{ scale: 1 }}
                        whileHover={{ scale: 1.12 }}
                        whileTap={{ scale: 1.2 }}
                        style={{
                          fontSize: '116px',
                          fontWeight: 'bold',
                          lineHeight: 1,
                          color: '#f5f6fa',
                          padding: '0 12px',
                        }}
                      >
                        |
                      </motion.div>
                    </motion.div>

                    <motion.div
                      drag
                      dragMomentum={false}
                      initial={{ x: 28, y: 44 }}
                      onDragEnd={(e, info) =>
                        checkDropOnPlay(e.currentTarget as HTMLElement, info.point)
                      }
                      style={{
                        position: 'absolute',
                        zIndex: 50,
                        cursor: 'grab',
                      }}
                    >
                      <motion.div
                        initial={{ scale: 0.7 }}
                        animate={{ scale: 1 }}
                        whileHover={{ scale: 1.18 }}
                        whileTap={{ scale: 1.25 }}
                        style={{
                          fontSize: '86px',
                          fontWeight: '900',
                          lineHeight: 1,
                          color: '#ff4757',
                          padding: '0 12px',
                        }}
                      >
                        ・
                      </motion.div>
                    </motion.div>
                  </>
                )}
              </div>

              {/* 右文字「X」 */}
              <span style={{ color: '#f5f6fa' }}>X</span>
            </div>
          </div>

          {/* 『Q』風の問題文スタイルキャッチコピー */}
          <div
            style={{
              fontSize: '20px',
              fontWeight: 'bold',
              letterSpacing: '3px',
              color: '#f5f6fa',
              marginBottom: '8px',
            }}
          >
            画面内の「！」を使え
          </div>
          <div
            style={{
              fontSize: '12px',
              letterSpacing: '2px',
              color: '#747d8c',
              marginBottom: '40px',
            }}
          >
            DRAG / CLICK TO ROTATE / DOUBLE-CLICK TO SPLIT
          </div>

          {/* シンプルな白黒＋赤アクセントのボタン群 */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px' }}>
            <motion.button
              ref={playBtnRef}
              onClick={() => onStartGame(0)}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              style={{
                width: '240px',
                padding: '15px 0',
                fontSize: '22px',
                fontWeight: '900',
                letterSpacing: '4px',
                borderRadius: '6px',
                border: isRedActivated ? '2px solid #ff4757' : '2px solid #f5f6fa',
                backgroundColor: isRedActivated ? '#ff4757' : '#f5f6fa',
                color: isRedActivated ? '#ffffff' : '#16161a',
                boxShadow: isRedActivated ? '0 8px 24px rgba(255, 71, 87, 0.45)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
              }}
            >
              PLAY
            </motion.button>

            <motion.button
              onClick={() => setShowStageGrid(true)}
              whileHover={{ scale: 1.03, borderColor: '#f5f6fa', color: '#f5f6fa' }}
              whileTap={{ scale: 0.97 }}
              style={{
                width: '240px',
                padding: '11px 0',
                fontSize: '14px',
                fontWeight: 'bold',
                letterSpacing: '3px',
                borderRadius: '6px',
                border: '1px solid #57606f',
                backgroundColor: 'transparent',
                color: '#a4b0be',
                cursor: 'pointer',
              }}
            >
              STAGE ({STAGES.length})
            </motion.button>
          </div>

          {/* タイトルロゴを動かした後のリセットリンク */}
          {(hasMoved || isSplit || isInverted || isRedActivated) && (
            <button
              onClick={handleResetLogo}
              style={{
                position: 'absolute',
                bottom: '22px',
                right: '26px',
                background: 'none',
                border: 'none',
                color: '#747d8c',
                fontSize: '12px',
                letterSpacing: '1px',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              RESET M!X
            </button>
          )}
        </>
      ) : (
        /* 『Q』風の正方形ナンバリング・ステージセレクト画面 */
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
            maxWidth: '720px',
          }}
        >
          <div
            style={{
              fontSize: '13px',
              letterSpacing: '4px',
              color: '#747d8c',
              fontWeight: 'bold',
              marginBottom: '6px',
            }}
          >
            SELECT QUESTION
          </div>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 'bold',
              letterSpacing: '2px',
              color: '#2ed573',
              marginBottom: '10px',
            }}
          >
            CLEARED {String(clearedStageIds.length).padStart(2, '0')} / {String(STAGES.length).padStart(2, '0')}
          </div>
          <div
            style={{
              fontSize: '30px',
              fontWeight: '900',
              letterSpacing: '4px',
              color: '#f5f6fa',
              marginBottom: '28px',
              display: 'flex',
              alignItems: 'center',
              gap: '2px',
            }}
          >
            <span>M</span>
            <span style={{ color: '#ff4757' }}>!</span>
            <span>X</span>
            <span style={{ fontSize: '14px', color: '#747d8c', marginLeft: '12px', letterSpacing: '3px' }}>
              PRIMARY
            </span>
          </div>

          {/* 正方形タイルグリッド */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: '14px',
              marginBottom: '32px',
            }}
          >
            {STAGES.map((stage, idx) => {
              const isCleared = clearedStageIds.includes(stage.id);
              return (
                <motion.button
                  key={stage.id}
                  onClick={() => onStartGame(idx)}
                  whileHover={
                    isCleared
                      ? { scale: 1.06, backgroundColor: '#58e995', color: '#fff', borderColor: '#58e995' }
                      : { scale: 1.06, backgroundColor: '#f5f6fa', color: '#16161a', borderColor: '#f5f6fa' }
                  }
                  whileTap={{ scale: 0.95 }}
                  title={stage.title}
                  style={{
                    position: 'relative',
                    width: '108px',
                    height: '108px',
                    borderRadius: '12px',
                    border: `2px solid ${isCleared ? '#2ed573' : '#3a3a45'}`,
                    backgroundColor: isCleared ? '#2ed573' : '#1e1e24',
                    color: '#f5f6fa',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    transition: 'background-color 0.15s ease, color 0.15s ease',
                  }}
                >
                  {isCleared && (
                    <span
                      aria-label="クリア済み"
                      style={{
                        position: 'absolute',
                        top: '7px',
                        right: '7px',
                        width: '19px',
                        height: '19px',
                        borderRadius: '50%',
                        backgroundColor: '#fff',
                        color: '#2ed573',
                        boxShadow: '0 0 10px rgba(255, 255, 255, 0.8)',
                        fontSize: '14px',
                        fontWeight: '900',
                        lineHeight: '19px',
                      }}
                    >
                      !
                    </span>
                  )}
                  <span style={{ fontSize: '28px', fontWeight: '900', lineHeight: 1 }}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    style={{
                      fontSize: '10px',
                      opacity: 0.7,
                      maxWidth: '90px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {stage.title}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
            <button
              onClick={() => setShowStageGrid(false)}
              style={{
                padding: '10px 28px',
                fontSize: '13px',
                fontWeight: 'bold',
                letterSpacing: '2px',
                borderRadius: '6px',
                border: '1px solid #57606f',
                backgroundColor: 'transparent',
                color: '#a4b0be',
                cursor: 'pointer',
              }}
            >
              ← BACK
            </button>
            <button
              onClick={onResetClearedStages}
              style={{
                padding: '10px 18px',
                fontSize: '12px',
                fontWeight: 'bold',
                letterSpacing: '2px',
                borderRadius: '6px',
                border: '1px solid #ff4757',
                backgroundColor: 'transparent',
                color: '#ff6b81',
                cursor: 'pointer',
              }}
            >
              RESET DATA
            </button>
          </div>
        </motion.div>
      )}
      <div
        style={{
          position: 'absolute',
          bottom: '20px',
          left: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '7px 12px 7px 7px',
          borderRadius: '28px',
          border: '1px solid #3a3a45',
          backgroundColor: 'rgba(26, 26, 32, 0.94)',
          zIndex: 10,
        }}
      >
        <motion.button
          onClick={onToggleBgm}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          aria-label={isBgmEnabled ? 'BGMをオフにする' : 'BGMをオンにする'}
          aria-pressed={isBgmEnabled}
          title={isBgmEnabled ? 'BGMをオフにする' : 'BGMをオンにする'}
          style={{
            width: '48px',
            height: '48px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            borderRadius: '50%',
            border: `1px solid ${isBgmEnabled ? '#2ed573' : '#57606f'}`,
            backgroundColor: '#1a1a20',
            color: isBgmEnabled ? '#2ed573' : '#a4b0be',
            cursor: 'pointer',
          }}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M11 5 6 9H3v6h3l8 4V5Z" />
            {isBgmEnabled ? (
              <>
                <path d="M16 9a5 5 0 0 1 0 6" />
                <path d="M19 5a10 10 0 0 1 0 14" />
              </>
            ) : (
              <path d="m17 9 5 6m0-6-5 6" stroke="#ff4757" />
            )}
          </svg>
        </motion.button>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(bgmVolume * 100)}
          onChange={(event) => onBgmVolumeChange(Number(event.target.value) / 100)}
          aria-label="BGM音量"
          title="BGM音量"
          style={{
            width: '112px',
            accentColor: '#2ed573',
            cursor: 'pointer',
          }}
        />
        <span
          aria-hidden="true"
          style={{
            minWidth: '34px',
            color: '#a4b0be',
            fontSize: '12px',
            fontVariantNumeric: 'tabular-nums',
            textAlign: 'right',
          }}
        >
          {Math.round(bgmVolume * 100)}%
        </span>
      </div>
    </div>
  );
};