import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import type { StageProps } from '../core/types';

interface TokenItem {
  id: string;
  char: string;
  isInteractive: boolean;
  isRotated?: boolean;
}

interface QuestionData {
  id: number;
  jpMeaning: string;
  hint: string;
  initialTokens: TokenItem[];
  targetTexts: string[]; 
}

const QUESTIONS: QuestionData[] = [
  {
    id: 1,
    jpMeaning: '意味が通る英文にしよう',
    hint: '「!」はクリックで回転できます（「i」になります）。「?」をドラッグして左右に振ると伸びて「!」になります。',
    initialTokens: [
      { id: 'q1-0', char: '!', isInteractive: true, isRotated: false },
      { id: 'q1-1', char: ' ', isInteractive: false },
      { id: 'q1-2', char: 'l', isInteractive: false },
      { id: 'q1-3', char: 'o', isInteractive: false },
      { id: 'q1-4', char: 'v', isInteractive: false },
      { id: 'q1-5', char: 'e', isInteractive: false },
      { id: 'q1-6', char: ' ', isInteractive: false },
      { id: 'q1-7', char: 'y', isInteractive: false },
      { id: 'q1-8', char: 'o', isInteractive: false },
      { id: 'q1-9', char: 'u', isInteractive: false },
      { id: 'q1-10', char: '?', isInteractive: true, isRotated: false },
    ],
    targetTexts: ['i love you!'],
  },
  {
    id: 2,
    jpMeaning: '意味が通る英文にしよう',
    hint: '「?」を振って「!」にしたあと、クリックで回転できます（「i」になります）。',
    initialTokens: [
      { id: 'q2-0', char: '!', isInteractive: true, isRotated: false },
      { id: 'q2-1', char: 't', isInteractive: false },
      { id: 'q2-2', char: ' ', isInteractive: false },
      { id: 'q2-3', char: '?', isInteractive: true, isRotated: false },
      { id: 'q2-4', char: 's', isInteractive: false },
      { id: 'q2-5', char: ' ', isInteractive: false },
      { id: 'q2-6', char: 'f', isInteractive: false },
      { id: 'q2-7', char: '!', isInteractive: true, isRotated: false },
      { id: 'q2-8', char: 'n', isInteractive: false },
      { id: 'q2-9', char: 'e', isInteractive: false },
      { id: 'q2-10', char: '?', isInteractive: true, isRotated: false },
    ],
    targetTexts: ['it is fine!'],
  },
  {
    id: 3,
    jpMeaning: '意味が通る英文にしよう',
    hint: '2つ並んだ「!」のうち、どちらを反転させてどちらを感嘆符として残すか考えよう！',
    initialTokens: [
      { id: 'q3-0', char: 'w', isInteractive: false },
      { id: 'q3-1', char: 'h', isInteractive: false },
      { id: 'q3-2', char: 'o', isInteractive: false },
      { id: 'q3-3', char: ' ', isInteractive: false },
      { id: 'q3-4', char: 'a', isInteractive: false },
      { id: 'q3-5', char: 'm', isInteractive: false },
      { id: 'q3-6', char: ' ', isInteractive: false },
      { id: 'q3-7', char: '!', isInteractive: true, isRotated: false },
      { id: 'q3-8', char: '?', isInteractive: true, isRotated: false }, // ← 初期を「?」にするとどちらでもクリア可能に
    ],
    targetTexts: ['who am i!', 'who am i?'], // ← どちらも正解にする
  },
];

export const Stage08: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  const [qIndex, setQIndex] = useState(0);
  const [tokens, setTokens] = useState<TokenItem[]>(QUESTIONS[0].initialTokens);
  const [feedback, setFeedback] = useState<string>('');
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // ドラッグ直後の誤クリック防止用
  const isDraggingRef = useRef(false);

  const dragStateRef = useRef({
    id: '',
    char: '',
    lastX: 0,
    lastDir: 0,
    shakeCount: 0,
    transformed: false,
  });

  const currentQuestion = QUESTIONS[qIndex];

  useEffect(() => {
    setHint(currentQuestion.hint);
  }, [currentQuestion, setHint]);

  // ドラッグ中の左右の「振り」を監視して「?」→「!」に変化させる
  useEffect(() => {
    const handleGlobalDragOver = (event: DragEvent) => {
      event.preventDefault();
      const ds = dragStateRef.current;

      if (ds.id && ds.char === '?' && !ds.transformed) {
        const dx = event.clientX - ds.lastX;

        if (Math.abs(dx) > 15) {
          const currentDir = dx > 0 ? 1 : -1;

          if (ds.lastDir !== 0 && currentDir !== ds.lastDir) {
            ds.shakeCount += 1;

            if (ds.shakeCount >= 8) {
              ds.char = '!';
              ds.transformed = true;

              setTokens((prev) =>
                prev.map((t) =>
                  t.id === ds.id ? { ...t, char: '!', isRotated: false } : t
                )
              );
              setFeedback('激しく振ったことで「?」が伸びて「!」に変化した！');
            }
          }
          ds.lastDir = currentDir;
          ds.lastX = event.clientX;
        }
      }
    };

    document.addEventListener('dragover', handleGlobalDragOver);
    return () => {
      document.removeEventListener('dragover', handleGlobalDragOver);
    };
  }, []);

  // クリックで「!」を180度回転させて「i」にする（Stage04方式）
  const handleCharClick = (token: TokenItem) => {
    if (!token.isInteractive || isSolved || isDraggingRef.current) return;

    if (token.char === '!') {
      const nextRotated = !token.isRotated;
      setTokens((prev) =>
        prev.map((t) => (t.id === token.id ? { ...t, isRotated: nextRotated } : t))
      );
      setFeedback(
        nextRotated
          ? '「!」を180度回転させて「i」にした！'
          : '回転を元に戻して「!」にした！'
      );
    } else if (token.char === '?') {
      setFeedback('「?」はクリックでは回転しないようだ。ドラッグして左右に振ってみよう！');
    }
  };

  // ドラッグ開始
  const handleDragStart = (event: React.DragEvent, token: TokenItem) => {
    if (!token.isInteractive || isSolved) {
      event.preventDefault();
      return;
    }

    isDraggingRef.current = true;
    setDraggingId(token.id);
    dragStateRef.current = {
      id: token.id,
      char: token.char,
      lastX: event.clientX,
      lastDir: 0,
      shakeCount: 0,
      transformed: false,
    };
    event.dataTransfer.setData('text/plain', token.char);
  };

  // ドラッグ終了
  const handleDragEnd = () => {
    setDraggingId(null);
    dragStateRef.current.id = '';
    setTimeout(() => {
      isDraggingRef.current = false;
    }, 50);
  };

  // 現在のトークン配列を判定用の文字列に変換（回転した「!」は「i」として扱う）
  const buildEvaluatedSentence = () => {
    return tokens
      .map((t) => {
        if (t.char === '!' && t.isRotated) return 'i';
        return t.char;
      })
      .join('');
  };

  // 回答判定
  const handleCheckAnswer = () => {
    const currentSentence = buildEvaluatedSentence();
    // ▼ 複数の正解リストに含まれていればクリア！
    if (currentQuestion.targetTexts.includes(currentSentence)) {
      setIsSolved(true);
      if (qIndex < QUESTIONS.length - 1) {
        setFeedback(`正解！「${currentSentence}」が完成した！次の問題へ進もう。`);
      } else {
        setFeedback(`全問正解！「${currentSentence}」が完成した！ステージクリア！`);
        setTimeout(() => {
          onClear();
        }, 1000);
      }
    } else {
      setFeedback(`「${currentSentence}」ではまだ文章が成り立たないようだ…`);
    }
  };

  // 次の問題へ
  const handleNextQuestion = () => {
    const nextIdx = qIndex + 1;
    setQIndex(nextIdx);
    setTokens(QUESTIONS[nextIdx].initialTokens);
    setIsSolved(false);
    setFeedback('');
  };

  // 現在の問題をリセット
  const handleResetQuestion = () => {
    setTokens(currentQuestion.initialTokens);
    setIsSolved(false);
    setFeedback('文字を元の状態に戻しました。');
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
        gap: '24px',
        padding: '24px',
        color: '#ffffff',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <span
          style={{
            backgroundColor: '#3742fa',
            padding: '4px 14px',
            borderRadius: '999px',
            fontSize: '14px',
            fontWeight: 'bold',
            letterSpacing: '2px',
          }}
        >
          QUESTION {currentQuestion.id} / {QUESTIONS.length}
        </span>
        <h2 style={{ fontSize: '30px', marginTop: '12px' }}>
          {currentQuestion.jpMeaning}
        </h2>
        <p style={{ color: '#a4b0be', fontSize: '15px', marginTop: '6px' }}>
          ※「！」は<strong>クリックで回転できます</strong>、「？」は<strong>ドラッグして左右に振る</strong>と変化します
        </p>
      </div>

      {/* メインの文字パネルエリア */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '4px',
          backgroundColor: '#1e272e',
          border: '3px solid #485460',
          borderRadius: '16px',
          padding: '32px 40px',
          minWidth: '520px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
        }}
      >
        {tokens.map((token) => {
          if (token.char === ' ') {
            return <div key={token.id} style={{ width: '28px' }} />;
          }

          const isBeingDragged = draggingId === token.id;
          const isInvertedI = token.char === '!' && Boolean(token.isRotated);

          return (
            <div
              key={token.id}
              draggable={token.isInteractive && !isSolved}
              onDragStart={(e) => handleDragStart(e, token)}
              onDragEnd={handleDragEnd}
              onClick={() => handleCharClick(token)}
              title={
                token.isInteractive
                  ? token.char === '?'
                    ? 'ドラッグして左右に振ろう！'
                    : 'クリックで回転できます。'
                  : undefined
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '52px',
                height: '72px',
                borderRadius: '10px',
                userSelect: 'none',
                cursor: token.isInteractive && !isSolved ? 'pointer' : 'default',
                // ▼ 背景色：ドラッグ中だけ薄く光り、普段はすべて透明にする
                backgroundColor: isBeingDragged
                  ? 'rgba(255, 255, 255, 0.15)'
                  : 'transparent',
                // ▼ 点線枠：すべて消す
                border: 'none',
              }}
            >
              <motion.span
                animate={{ rotate: isInvertedI ? 180 : 0 }}
                whileHover={token.isInteractive && !isSolved ? { scale: 1.2 } : undefined}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                style={{
                  display: 'inline-block',
                  fontSize: '48px',
                  fontWeight: 'bold',
                  lineHeight: 1,
                  color: '#f1f2f6',
                  fontFamily: isInvertedI
                    ? 'serif'
                    : '"Courier New", Consolas, monospace',
                  fontStyle: isInvertedI ? 'italic' : 'normal',
                }}
              >
                {token.char}
              </motion.span>
            </div>
          );
        })}
      </div>

      {/* フィードバック表示 */}
      <div
        style={{
          minHeight: '28px',
          fontSize: '18px',
          fontWeight: 'bold',
          color: isSolved ? '#2ed573' : '#ffdd59',
        }}
      >
        {feedback}
      </div>

      {/* 操作ボタンエリア */}
      <div style={{ display: 'flex', gap: '16px' }}>
        {!isSolved ? (
          <>
            <button
              onClick={handleCheckAnswer}
              style={{
                padding: '12px 28px',
                fontSize: '20px',
                fontWeight: 'bold',
                cursor: 'pointer',
                backgroundColor: '#2ed573',
                color: '#1e272e',
                border: 'none',
                borderRadius: '8px',
              }}
            >
              文章を決定する
            </button>
            <button
              onClick={handleResetQuestion}
              style={{
                padding: '12px 20px',
                fontSize: '16px',
                cursor: 'pointer',
                backgroundColor: '#57606f',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
              }}
            >
              やり直す
            </button>
          </>
        ) : (
          qIndex < QUESTIONS.length - 1 && (
            <button
              onClick={handleNextQuestion}
              style={{
                padding: '12px 28px',
                fontSize: '20px',
                fontWeight: 'bold',
                cursor: 'pointer',
                backgroundColor: '#1e90ff',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
              }}
            >
              次の問題へ進む ▶
            </button>
          )
        )}

        <button
          onClick={onFail}
          style={{
            padding: '12px 20px',
            fontSize: '16px',
            cursor: 'pointer',
            backgroundColor: '#ff4757',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
          }}
        >
          ギブアップ
        </button>
      </div>
    </div>
  );
};