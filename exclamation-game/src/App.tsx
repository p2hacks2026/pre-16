import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { GameViewport, useGameViewport } from './core/GameViewport';
import { STAGES } from './core/stageRegistry';
import { StartScreen } from './components/StartScreen';
import { notifyStageAdvanced, subscribeStageAdvanced } from './realtime/stageProgress';

const CLEARED_STAGES_STORAGE_KEY = 'exclamation-game-cleared-stages';
const BGM_ENABLED_STORAGE_KEY = 'exclamation-game-bgm-enabled';
const BGM_VOLUME_STORAGE_KEY = 'exclamation-game-bgm-volume';
const DEFAULT_BGM_VOLUME = 0.5;

interface AppContentProps {
  setIsHeaderDragging: (isDragging: boolean) => void;
  isBgmEnabled: boolean;
  bgmVolume: number;
  onBgmPlaybackChange: (shouldPlay: boolean) => void;
  onToggleBgm: () => void;
  onBgmVolumeChange: (volume: number) => void;
}

function AppContent({
  setIsHeaderDragging,
  isBgmEnabled,
  bgmVolume,
  onBgmPlaybackChange,
  onToggleBgm,
  onBgmVolumeChange,
}: AppContentProps) {
  const { getDragClientPoint } = useGameViewport();
  const isDev = import.meta.env.DEV;
  const [isStarted, setIsStarted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [clearedStageIds, setClearedStageIds] = useState<string[]>(() => {
    try {
      const savedStageIds: unknown = JSON.parse(
        window.localStorage.getItem(CLEARED_STAGES_STORAGE_KEY) ?? '[]'
      );
      if (!Array.isArray(savedStageIds)) return [];
      return [...new Set(savedStageIds.filter(
        (id): id is string => typeof id === 'string' && STAGES.some((stage) => stage.id === id)
      ))];
    } catch (error) {
      console.error('[stage-progress] Failed to load cleared stages:', error);
      return [];
    }
  });
  const [status, setStatus] = useState<'playing' | 'clear' | 'fail'>('playing');
  const [clearMessage, setClearMessage] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [remoteStageNotice, setRemoteStageNotice] = useState<string | null>(null);

  // ヘッダー左上の「！」の状態管理
  const [headerUsed, setHeaderUsed] = useState(false);
  const [headerRotated, setHeaderRotated] = useState(false);
  const isDraggingRef = useRef(false);
  const playerNameRef = useRef(import.meta.env.VITE_PLAYER_NAME?.trim() || 'anonymous');
  const noticeTimerRef = useRef<number | null>(null);
  const previousStageIndexRef = useRef(0);
  const dropHandlerRef = useRef<((point: { x: number; y: number }, isRotated: boolean) => boolean) | null>(null);

  const currentStage = STAGES[currentIndex];
  const StageComponent = currentStage.component;

  const resetHeaderExclamation = () => {
    setHeaderUsed(false);
    setHeaderRotated(false);
    setIsHeaderDragging(false);
    isDraggingRef.current = false;
  };

  const handleStartGame = (stageIndex = 0) => {
    onBgmPlaybackChange(isBgmEnabled && STAGES[stageIndex].backgroundMusic !== false);
    setCurrentIndex(stageIndex);
    setStatus('playing');
    setClearMessage(null);
    setShowHint(false);
    resetHeaderExclamation();
    setRetryKey((prev) => prev + 1);
    setIsStarted(true);
  };

  const handleReturnToTitle = () => {
    onBgmPlaybackChange(isBgmEnabled);
    setStatus('playing');
    setClearMessage(null);
    setShowHint(false);
    resetHeaderExclamation();
    dropHandlerRef.current = null;
    setIsStarted(false);
  };

  const handleClear = (subMessage?: string) => {
    const nextClearedStageIds = [...new Set([...clearedStageIds, currentStage.id])];
    try {
      window.localStorage.setItem(CLEARED_STAGES_STORAGE_KEY, JSON.stringify(nextClearedStageIds));
    } catch (error) {
      console.error('[stage-progress] Failed to save cleared stage:', error);
    }
    setClearedStageIds(nextClearedStageIds);
    setClearMessage(subMessage ?? null);
    setStatus('clear');
  };

  const handleResetClearedStages = () => {
    try {
      window.localStorage.removeItem(CLEARED_STAGES_STORAGE_KEY);
    } catch (error) {
      console.error('[stage-progress] Failed to reset cleared stages:', error);
    }
    setClearedStageIds([]);
  };

  const handleFail = () => {
    setStatus('fail');
  };

  const handleRetry = () => {
    setStatus('playing');
    setClearMessage(null);
    setShowHint(false);
    resetHeaderExclamation();
    setRetryKey((prev) => prev + 1);
  };

  const jumpToStage = (index: number) => {
    onBgmPlaybackChange(isBgmEnabled && STAGES[index].backgroundMusic !== false);
    setStatus('playing');
    setClearMessage(null);
    setShowHint(false);
    resetHeaderExclamation();
    setCurrentIndex(index);
    setRetryKey((prev) => prev + 1);
  };

  const handleNext = () => {
    const nextIndex = (currentIndex + 1) % STAGES.length;
    onBgmPlaybackChange(isBgmEnabled && STAGES[nextIndex].backgroundMusic !== false);
    setStatus('playing');
    setClearMessage(null);
    setShowHint(false);
    resetHeaderExclamation();
    setCurrentIndex(nextIndex);
  };

  const handleStageSelect = (event: ChangeEvent<HTMLSelectElement>) => {
    const selectedIndex = Number(event.target.value);
    if (Number.isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= STAGES.length) return;
    jumpToStage(selectedIndex);
  };

  const registerDropHandler = useCallback(
    (handler: ((point: { x: number; y: number }, isRotated: boolean) => boolean) | null) => {
      dropHandlerRef.current = handler;
    },
    []
  );

  useEffect(() => {
    const unsubscribe = subscribeStageAdvanced((payload) => {
      console.log('ステージ進行:', payload);
      setRemoteStageNotice(`${payload.playerName} が Stage ${payload.stage} に進みました`);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => {
        setRemoteStageNotice(null);
        noticeTimerRef.current = null;
      }, 3000);
    });

    return () => {
      unsubscribe();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (previousStageIndexRef.current === currentIndex) return;
    previousStageIndexRef.current = currentIndex;

    void notifyStageAdvanced(playerNameRef.current, currentIndex + 1).catch((error: unknown) => {
      console.error('[stage-progress] Failed to send stage_advanced:', error);
    });
  }, [currentIndex]);

  if (!isStarted) {
    return (
      <StartScreen
        onStartGame={handleStartGame}
        clearedStageIds={clearedStageIds}
        onResetClearedStages={handleResetClearedStages}
        isBgmEnabled={isBgmEnabled}
        onToggleBgm={onToggleBgm}
        bgmVolume={bgmVolume}
        onBgmVolumeChange={onBgmVolumeChange}
      />
    );
  }

  return (
    <>
      {/* 上部ステータスバー */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '64px',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'rgba(0, 0, 0, 0.4)',
          borderBottom: '1px solid #3a3a45',
          zIndex: 100,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* 左上のアイコン「！」：クリックで回転＆ステージ内にドラッグ可能 */}
          <div style={{ width: '24px', display: 'flex', justifyContent: 'center' }}>
            {!headerUsed && (
              <motion.span
                key={`header-excl-${currentStage.id}-${retryKey}`}
                drag
                dragMomentum={false}
                onDragStart={() => {
                  isDraggingRef.current = true;
                  setIsHeaderDragging(true);
                }}
                onClick={() => {
                  if (!isDraggingRef.current) {
                    setHeaderRotated((prev) => !prev);
                  }
                }}
                animate={{ rotate: headerRotated ? 180 : 0 }}
                whileHover={{ scale: 1.35, cursor: 'grab' }}
                whileDrag={{ scale: 1.5, cursor: 'grabbing', zIndex: 300 }}
                onDragEnd={(e, info) => {
                  if (dropHandlerRef.current) {
                    const dropPoint = getDragClientPoint(e, info.point);
                    const accepted = dropHandlerRef.current(dropPoint, headerRotated);
                    if (accepted) {
                      setHeaderUsed(true);
                    }
                  }
                  setIsHeaderDragging(false);
                  setTimeout(() => {
                    isDraggingRef.current = false;
                  }, 50);
                }}
                style={{
                  display: 'inline-block',
                  fontWeight: 'bold',
                  fontSize: '22px',
                  color: headerRotated ? '#70a1ff' : '#ff6b81',
                  fontFamily: 'serif',
                  fontStyle: headerRotated ? 'italic' : 'normal',
                  padding: '0 6px',
                  userSelect: 'none',
                }}
              >
                !
              </motion.span>
            )}
          </div>

          <span style={{ fontSize: '18px', fontWeight: 'bold' }}>{currentStage.title}</span>
          <span style={{ fontSize: '14px', color: '#747d8c' }}>by {currentStage.author}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {remoteStageNotice && (
            <span style={{ color: '#70a1ff', fontSize: '13px', marginRight: '8px' }}>📡 {remoteStageNotice}</span>
          )}
          {showHint && <span style={{ color: '#eccc68', fontSize: '15px', marginRight: '8px' }}>💡 {hint}</span>}
          {isDev && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#a4b0be', fontSize: '14px' }}>
              Stage
              <select
                value={currentIndex}
                onChange={handleStageSelect}
                style={{
                  padding: '6px 10px',
                  borderRadius: '4px',
                  border: '1px solid #57606f',
                  backgroundColor: '#1e2330',
                  color: '#fff',
                }}
              >
                {STAGES.map((stage, index) => (
                  <option key={stage.id} value={index}>
                    {stage.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            onClick={() => setShowHint(!showHint)}
            style={{ padding: '6px 14px', backgroundColor: '#2f3542', color: '#fff', border: '1px solid #57606f', borderRadius: '4px', cursor: 'pointer' }}
          >
            ヒント
          </button>
          <button
            onClick={handleRetry}
            style={{ padding: '6px 14px', backgroundColor: '#2f3542', color: '#fff', border: '1px solid #57606f', borderRadius: '4px', cursor: 'pointer' }}
          >
            やり直す (R)
          </button>
          <button
            onClick={handleReturnToTitle}
            style={{ padding: '6px 14px', backgroundColor: '#2f3542', color: '#a4b0be', border: '1px solid #57606f', borderRadius: '4px', cursor: 'pointer' }}
          >
            タイトル
          </button>
        </div>
      </div>

      {/* ステージ本体の描画エリア */}
      <div style={{ width: '100%', height: '100%', paddingTop: '64px' }}>
        <StageComponent
          key={`${currentStage.id}-${retryKey}`}
          onClear={handleClear}
          onFail={handleFail}
          setHint={setHint}
          onHeaderExclamationDrop={registerDropHandler}
        />
      </div>

      {/* クリア・失敗時のオーバーレイ演出 */}
      {status !== 'playing' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.78)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
            padding: '0 40px',
            textAlign: 'center',
          }}
        >
          <h1 style={{ fontSize: '72px', margin: '0 0 16px 0', color: status === 'clear' ? '#2ed573' : '#ff4757' }}>
            {status === 'clear' ? 'STAGE CLEAR!' : 'FAILED...'}
          </h1>

          {/* ▼ 別解ルートなどでクリアした時のメッセージ表示 */}
          {status === 'clear' && clearMessage && (
            <p
              style={{
                fontSize: '20px',
                color: '#eccc68',
                backgroundColor: 'rgba(236, 204, 104, 0.12)',
                border: '1px solid rgba(236, 204, 104, 0.4)',
                borderRadius: '8px',
                padding: '12px 24px',
                margin: '0 0 28px 0',
                lineHeight: 1.6,
                whiteSpace: 'pre-line',
              }}
            >
              {clearMessage}
            </p>
          )}

          <div style={{ display: 'flex', gap: '16px', marginTop: clearMessage ? '0' : '8px' }}>
            <button
              onClick={handleRetry}
              style={{ padding: '12px 28px', fontSize: '20px', fontWeight: 'bold', cursor: 'pointer', borderRadius: '6px', border: 'none' }}
            >
              もう一度遊ぶ
            </button>
            {status === 'clear' && (
              <button
                onClick={handleNext}
                style={{ padding: '12px 28px', fontSize: '20px', fontWeight: 'bold', cursor: 'pointer', borderRadius: '6px', border: 'none', backgroundColor: '#2ed573', color: '#111' }}
              >
                次のステージへ →
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function App() {
  const [isHeaderDragging, setIsHeaderDragging] = useState(false);
  const [isBgmEnabled, setIsBgmEnabled] = useState(() => {
    try {
      return window.localStorage.getItem(BGM_ENABLED_STORAGE_KEY) !== 'false';
    } catch (error) {
      console.error('[background-music] Failed to load BGM preference:', error);
      return true;
    }
  });
  const [bgmVolume, setBgmVolume] = useState(() => {
    try {
      const savedVolume = window.localStorage.getItem(BGM_VOLUME_STORAGE_KEY);
      if (savedVolume === null) return DEFAULT_BGM_VOLUME;

      const parsedVolume = Number(savedVolume);
      if (!Number.isFinite(parsedVolume)) {
        console.error('[background-music] Invalid saved BGM volume:', savedVolume);
        return DEFAULT_BGM_VOLUME;
      }

      return Math.max(0, Math.min(1, parsedVolume));
    } catch (error) {
      console.error('[background-music] Failed to load BGM volume:', error);
      return DEFAULT_BGM_VOLUME;
    }
  });
  const bgmRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (bgmRef.current) {
      bgmRef.current.volume = bgmVolume;
    }
  }, [bgmVolume]);

  const handleBgmPlaybackChange = useCallback((shouldPlay: boolean) => {
    const audio = bgmRef.current;
    if (!audio) return;
    if (!shouldPlay) {
      audio.pause();
      return;
    }

    void audio.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'NotAllowedError') return;
      console.error('[background-music] Failed to play BGM:', error);
    });
  }, []);

  useEffect(() => {
    handleBgmPlaybackChange(isBgmEnabled);
  }, [handleBgmPlaybackChange, isBgmEnabled]);

  const handleToggleBgm = () => {
    if (isBgmEnabled && bgmRef.current?.paused) {
      handleBgmPlaybackChange(true);
      return;
    }

    const nextIsBgmEnabled = !isBgmEnabled;
    setIsBgmEnabled(nextIsBgmEnabled);
    try {
      window.localStorage.setItem(BGM_ENABLED_STORAGE_KEY, String(nextIsBgmEnabled));
    } catch (error) {
      console.error('[background-music] Failed to save BGM preference:', error);
    }
    handleBgmPlaybackChange(nextIsBgmEnabled);
  };

  const handleBgmVolumeChange = (volume: number) => {
    if (!Number.isFinite(volume)) {
      console.error('[background-music] Ignored invalid BGM volume:', volume);
      return;
    }

    const nextVolume = Math.max(0, Math.min(1, volume));
    setBgmVolume(nextVolume);
    if (bgmRef.current) {
      bgmRef.current.volume = nextVolume;
    }
    try {
      window.localStorage.setItem(BGM_VOLUME_STORAGE_KEY, String(nextVolume));
    } catch (error) {
      console.error('[background-music] Failed to save BGM volume:', error);
    }
  };

  return (
    <GameViewport isDragging={isHeaderDragging}>
      <AppContent
        setIsHeaderDragging={setIsHeaderDragging}
        isBgmEnabled={isBgmEnabled}
        bgmVolume={bgmVolume}
        onBgmPlaybackChange={handleBgmPlaybackChange}
        onToggleBgm={handleToggleBgm}
        onBgmVolumeChange={handleBgmVolumeChange}
      />
      <audio
        ref={bgmRef}
        src="/audio/Arranging_the_Pieces.mp3"
        loop
        preload="auto"
        style={{ display: 'none' }}
      />
    </GameViewport>
  );
}

export default App;