import { useState } from 'react';
import { GameViewport } from './core/GameViewport';
import { STAGES } from './core/stageRegistry';

export function App() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [status, setStatus] = useState<'playing' | 'clear' | 'fail'>('playing');
  const [hint, setHint] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [retryKey, setRetryKey] = useState(0); // リトライ時にステージを再マウントさせる用

  const currentStage = STAGES[currentIndex];
  const StageComponent = currentStage.component;

  const handleClear = () => {
    setStatus('clear');
  };

  const handleFail = () => {
    setStatus('fail');
  };

  const handleRetry = () => {
    setStatus('playing');
    setShowHint(false);
    setRetryKey((prev) => prev + 1);
  };

  const handleNext = () => {
    setStatus('playing');
    setShowHint(false);
    setCurrentIndex((prev) => (prev + 1) % STAGES.length);
  };

  return (
    <GameViewport>
      {/* 上部ステータスバー（ステージ名・ヒント・リトライボタン） */}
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
          <span style={{ fontWeight: 'bold', fontSize: '20px', color: '#ff6b81' }}>!</span>
          <span style={{ fontSize: '18px', fontWeight: 'bold' }}>{currentStage.title}</span>
          <span style={{ fontSize: '14px', color: '#747d8c' }}>by {currentStage.author}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {showHint && <span style={{ color: '#eccc68', fontSize: '15px', marginRight: '8px' }}>💡 {hint}</span>}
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
        </div>
      </div>

      {/* ステージ本体の描画エリア */}
      <div style={{ width: '100%', height: '100%', paddingTop: '64px' }}>
        <StageComponent key={`${currentStage.id}-${retryKey}`} onClear={handleClear} onFail={handleFail} setHint={setHint} />
      </div>

      {/* クリア・失敗時のオーバーレイ演出 */}
      {status !== 'playing' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
          }}
        >
          <h1 style={{ fontSize: '72px', margin: '0 0 24px 0', color: status === 'clear' ? '#2ed573' : '#ff4757' }}>
            {status === 'clear' ? 'STAGE CLEAR!' : 'FAILED...'}
          </h1>
          <div style={{ display: 'flex', gap: '16px' }}>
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
    </GameViewport>
  );
}

export default App;