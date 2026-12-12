import React, { useEffect, useState } from 'react';
import type { StageProps } from '../core/types';

const INCOMING_SEQUENCE = [
  { char: 'オ', code: '・－・・・' },
  { char: 'ウ', code: '・・－' },
  { char: 'ト', code: '・・－・・' },
  { char: 'ウ', code: '・・－' },
  { char: 'セ', code: '・－－－・' },
  { char: 'ヨ', code: '－－' },
];

const TARGET_SEQUENCE = [
  { char: 'モ', code: '－・・' },
  { char: 'シ', code: '－・－' },
  { char: 'モ', code: '－・・' },
  { char: 'シ', code: '－・－' },
];

export const Stage02: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  const [incomingCharIndex, setIncomingCharIndex] = useState(0);
  const [incomingCodeIndex, setIncomingCodeIndex] = useState(0);
  const [answerCharIndex, setAnswerCharIndex] = useState(0);
  const [answerCurrentCode, setAnswerCurrentCode] = useState('');
  const [activePart, setActivePart] = useState<'－' | '・' | null>(null);
  const [isCursorLit, setIsCursorLit] = useState(true);

  useEffect(() => {
    setHint('モは－・・、シは－・－');
  }, [setHint]);

  // 「オウトウセヨ」が完了したらそのまま停止する
  useEffect(() => {
    if (incomingCharIndex >= INCOMING_SEQUENCE.length) {
      return;
    }

    const current = INCOMING_SEQUENCE[incomingCharIndex];
    const complete = incomingCodeIndex >= current.code.length;
    const timer = setTimeout(() => {
      if (complete) {
        setIncomingCharIndex((prev) => prev + 1);
        setIncomingCodeIndex(0);
      } else {
        setIncomingCodeIndex((prev) => prev + 1);
      }
    }, complete ? 420 : 220);

    return () => clearTimeout(timer);
  }, [incomingCharIndex, incomingCodeIndex]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIsCursorLit((prev) => !prev);
    }, 420);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const pushSymbol = (symbol: '－' | '・') => {
    if (answerCharIndex >= TARGET_SEQUENCE.length) return;

    setActivePart(symbol);
    setTimeout(() => setActivePart(null), 120);

    const target = TARGET_SEQUENCE[answerCharIndex];
    const next = answerCurrentCode + symbol;

    if (!target.code.startsWith(next)) {
      setAnswerCurrentCode(next);
      setTimeout(() => onFail(), 150);
      return;
    }

    if (next === target.code) {
      const nextCharIndex = answerCharIndex + 1;
      setAnswerCharIndex(nextCharIndex);
      setAnswerCurrentCode('');

      if (nextCharIndex === TARGET_SEQUENCE.length) {
        setTimeout(() => onClear(), 300);
      }
      return;
    }

    setAnswerCurrentCode(next);
  };

  const handleReset = () => {
    setAnswerCharIndex(0);
    setAnswerCurrentCode('');
  };

  const incomingCurrentCode =
    incomingCharIndex < INCOMING_SEQUENCE.length
      ? INCOMING_SEQUENCE[incomingCharIndex].code.slice(0, incomingCodeIndex)
      : '';

  const answeredText = TARGET_SEQUENCE.slice(0, answerCharIndex)
    .map((item) => item.char)
    .join('');
  const isAnswerComplete = answerCharIndex >= TARGET_SEQUENCE.length;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '28px',
        userSelect: 'none',
      }}
    >
      {/* 受信モールス → オウトウセヨが大きく表示される */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          gap: '10px',
          minHeight: '72px',
          fontSize: '56px',
          fontWeight: 'bold',
          letterSpacing: '6px',
        }}
      >
        {INCOMING_SEQUENCE.slice(0, incomingCharIndex).map((item, index) => (
          <span key={index} style={{ color: '#70a1ff' }}>
            {item.char}
          </span>
        ))}
        {incomingCurrentCode && (
          <span style={{ color: '#eccc68', fontSize: '36px', letterSpacing: '3px', fontFamily: 'monospace' }}>
            {incomingCurrentCode}
          </span>
        )}
      </div>

      <p style={{ margin: 0, fontSize: '20px', color: '#a4b0be' }}>返信: モシモシ</p>

      {/* 問題文エリア：「！」をテキストに馴染む白いパーツに擬態 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '40px', fontWeight: 'bold', color: '#ffffff' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
          <span>答えろ</span>
          <span
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              height: '42px',
              width: '16px',
              transform: 'translateY(2px)',
            }}
          >
            <button
              onClick={() => pushSymbol('－')}
              style={{
                width: '7px',
                height: '25px',
                borderRadius: '2px',
                border: 'none',
                backgroundColor: activePart === '－' ? '#ffa502' : '#ffffff',
                cursor: 'pointer',
                padding: 0,
                transform: activePart === '－' ? 'scale(0.92)' : 'scale(1)',
                transition: 'transform 0.1s, background-color 0.1s',
              }}
              aria-label="答えろ! の棒部分"
            />
            <button
              onClick={() => pushSymbol('・')}
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                border: 'none',
                backgroundColor: activePart === '・' ? '#ffa502' : '#ffffff',
                cursor: 'pointer',
                padding: 0,
                transform: activePart === '・' ? 'scale(0.9)' : 'scale(1)',
                transition: 'transform 0.1s, background-color 0.1s',
              }}
              aria-label="答えろ! の丸部分"
            />
          </span>
        </span>
      </div>

      {/* 返信表示：確定文字と入力中モールスを1行で表示 */}
      <div style={{ fontSize: '26px', minHeight: '38px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ color: '#a4b0be' }}>返信：</span>
        <span style={{ minWidth: '340px', fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: '2px' }}>
          {answeredText && <span style={{ color: '#7bed9f' }}>{answeredText}</span>}
          {answerCurrentCode && (
            <span style={{ color: '#eccc68', marginLeft: answeredText ? '8px' : '0' }}>{answerCurrentCode}</span>
          )}
          {!answeredText && !answerCurrentCode && (
            <span style={{ color: '#57606f', fontSize: '20px', fontWeight: 'normal' }}>（未入力）</span>
          )}
          {!isAnswerComplete && (
            <span
              style={{
                display: 'inline-block',
                marginLeft: answeredText || answerCurrentCode ? '8px' : '6px',
                color: isCursorLit ? '#f6e58d' : '#57606f',
                textShadow: isCursorLit ? '0 0 10px rgba(246, 229, 141, 0.95)' : 'none',
                transition: 'color 0.18s ease, text-shadow 0.18s ease',
              }}
            >
              _
            </span>
          )}
        </span>
      </div>

      <button
        onClick={handleReset}
        style={{
          marginTop: '4px',
          padding: '8px 14px',
          borderRadius: '8px',
          border: '1px solid #57606f',
          backgroundColor: '#2f3542',
          color: '#fff',
          cursor: 'pointer',
        }}
      >
        入力リセット
      </button>
    </div>
  );
};