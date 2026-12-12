import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useGameViewport } from '../core/GameViewport';
import type { StageProps } from '../core/types';

type LeftResult = 'none' | 'i' | 'neq';
type RightResult = 'none' | 'fact' | 'neq';

export const Stage04: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const { scale, getDragClientPoint } = useGameViewport();
  // 左の式（2 = -1）の判定用Ref
  const targetIRef = useRef<HTMLDivElement>(null);       // 2の左側（i² = -1）
  const targetLeftNeqRef = useRef<HTMLDivElement>(null); // =の左側（2 != -1）

  // 右の式（4 = 24）の判定用Ref
  const targetFactRef = useRef<HTMLDivElement>(null);    // 4の直後（4! = 24）
  const targetRightNeqRef = useRef<HTMLDivElement>(null);// =の直前（4 != 24）

  // ステージ内のドラッグ可能な「！」自身のRef
  const exclamationRef = useRef<HTMLSpanElement>(null);

  const [isRotated1, setIsRotated1] = useState(false);
  const [used1, setUsed1] = useState(false);
  const isDragging1Ref = useRef(false);

  const [leftState, setLeftState] = useState<LeftResult>('none');
  const [rightState, setRightState] = useState<RightResult>('none');

  useEffect(() => {
    setHint('記号が1つ足りませんか？画面の「一番左上」をよく見てみてください。クリックで回転できます。');
  }, [setHint]);

  // クリア判定：虚数「i」を使わずにクリアした場合のみ別解メッセージを出す
  useEffect(() => {
    if (leftState !== 'none' && rightState !== 'none') {
      const usedImaginary = leftState === 'i';
      const timer = setTimeout(() => {
        if (!usedImaginary) {
          onClear(
            '別解クリア！プログラマー発想の「!=（ノットイコール）」も大正解です！\n（※実は「！」をクリックで回転させる別の解き方もあります）'
          );
        } else {
          onClear();
        }
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [leftState, rightState, onClear]);

  // ターゲット矩形との重なり＋中心距離を計算するヘルパー
  const evaluateTarget = useCallback(
    (
      targetRef: React.RefObject<HTMLDivElement | null>,
      point: { x: number; y: number },
      dragRect: DOMRect | null,
      padX = 32,
      padY = 48
    ): { hit: boolean; distance: number } => {
      if (!targetRef.current) return { hit: false, distance: Infinity };
      const tRect = targetRef.current.getBoundingClientRect();
      const tCenterX = tRect.left + tRect.width / 2;
      const tCenterY = tRect.top + tRect.height / 2;
      const scaledPadX = padX * scale;
      const scaledPadY = padY * scale;

      // 1. ドラッグ要素の矩形がある場合、要素同士の交差でも判定（端を掴んでいてもOKにする）
      let rectHit = false;
      let refX = point.x;
      let refY = point.y;

      if (dragRect) {
        refX = dragRect.left + dragRect.width / 2;
        refY = dragRect.top + dragRect.height / 2;
        rectHit =
          dragRect.right + scaledPadX * 0.5 >= tRect.left &&
          dragRect.left - scaledPadX * 0.5 <= tRect.right &&
          dragRect.bottom + scaledPadY * 0.5 >= tRect.top &&
          dragRect.top - scaledPadY * 0.5 <= tRect.bottom;
      }

      // 2. ポインタ座標（または要素中心）による近傍判定
      const pointHit =
        point.x >= tRect.left - scaledPadX &&
        point.x <= tRect.right + scaledPadX &&
        point.y >= tRect.top - scaledPadY &&
        point.y <= tRect.bottom + scaledPadY;

      const hit = rectHit || pointHit;
      const distance = Math.hypot(refX - tCenterX, refY - tCenterY);
      return { hit, distance };
    },
    [scale]
  );

  // ステージ内の「！」とヘッダー左上の「！」の共通ドロップ判定
  const tryInsertSymbol = useCallback(
    (point: { x: number; y: number }, isInverted: boolean, dragRect: DOMRect | null = null): boolean => {
      // 1. 左の式（2 = -1）
      if (leftState === 'none') {
        if (isInverted) {
          const resI = evaluateTarget(targetIRef, point, dragRect, 40, 50);
          if (resI.hit) {
            setLeftState('i');
            return true;
          }
        } else {
          const resLeftNeq = evaluateTarget(targetLeftNeqRef, point, dragRect, 34, 50);
          if (resLeftNeq.hit) {
            setLeftState('neq');
            return true;
          }
        }
      }

      // 2. 右の式（4 = 24）：隣接する 4! と 4 != 24 は両方ヒットした場合に近い方を優先
      if (rightState === 'none' && !isInverted) {
        const resFact = evaluateTarget(targetFactRef, point, dragRect, 28, 50);
        const resRightNeq = evaluateTarget(targetRightNeqRef, point, dragRect, 28, 50);

        if (resFact.hit && resRightNeq.hit) {
          if (resFact.distance <= resRightNeq.distance) {
            setRightState('fact');
          } else {
            setRightState('neq');
          }
          return true;
        }
        if (resFact.hit) {
          setRightState('fact');
          return true;
        }
        if (resRightNeq.hit) {
          setRightState('neq');
          return true;
        }
      }

      return false;
    },
    [evaluateTarget, leftState, rightState]
  );

  // App.tsx（ヘッダー左上の「！」）に当たり判定を登録
  useEffect(() => {
    if (!onHeaderExclamationDrop) return;
    onHeaderExclamationDrop((point, isRotated) => tryInsertSymbol(point, isRotated, null));
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop, tryInsertSymbol]);

  const leftSolved = leftState !== 'none';
  const rightSolved = rightState !== 'none';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '72px',
      }}
    >
      {/* 問題文エリア */}
      <div style={{ fontSize: '42px', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
        <span>2つの式を同時に成り立たせろ</span>
        {!used1 && (
          <motion.span
            ref={exclamationRef}
            drag
            dragMomentum={false}
            onDragStart={() => {
              isDragging1Ref.current = true;
            }}
            onClick={() => {
              if (!isDragging1Ref.current) {
                setIsRotated1((prev) => !prev);
              }
            }}
            animate={{ rotate: isRotated1 ? 180 : 0 }}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 50 }}
            onDragEnd={(e, info) => {
              const dragRect = exclamationRef.current?.getBoundingClientRect() ?? null;
              const dropPoint = getDragClientPoint(e, info.point);
              if (tryInsertSymbol(dropPoint, isRotated1, dragRect)) {
                setUsed1(true);
              }
              setTimeout(() => {
                isDragging1Ref.current = false;
              }, 50);
            }}
            style={{
              display: 'inline-block',
              marginLeft: '8px',
              padding: '0 10px',
              color: isRotated1 ? '#70a1ff' : '#ff6b81',
              fontFamily: 'serif',
              fontStyle: isRotated1 ? 'italic' : 'normal',
              userSelect: 'none',
            }}
          >
            !
          </motion.span>
        )}
      </div>

      {/* 数式エリア */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '120px', fontSize: '92px', fontWeight: 'bold' }}>
        {/* 左の式： 2 = -1 → i² = -1 または 2 != -1 */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* i 判定ゾーン（2の左側） */}
          <div
            ref={targetIRef}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: leftState === 'i' ? '46px' : '32px',
              height: '110px',
              transition: 'all 0.25s ease',
            }}
          >
            {leftState === 'i' && (
              <motion.span
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                style={{
                  color: '#2ed573',
                  fontFamily: 'serif',
                  fontStyle: 'italic',
                  marginRight: '4px',
                }}
              >
                i
              </motion.span>
            )}
          </div>

          <motion.span
            animate={
              leftState === 'i'
                ? { fontSize: '48px', y: -32, color: '#2ed573' }
                : { fontSize: '92px', y: 0, color: leftSolved ? '#2ed573' : '#ffffff' }
            }
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            2
          </motion.span>

          {/* != 判定ゾーン（=の直前） */}
          <div
            ref={targetLeftNeqRef}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: leftState === 'neq' ? '42px' : '32px',
              height: '110px',
              marginLeft: '14px',
              transition: 'all 0.25s ease',
            }}
          >
            {leftState === 'neq' && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#2ed573' }}>
                !
              </motion.span>
            )}
          </div>

          <span style={{ color: leftSolved ? '#2ed573' : '#ffffff' }}>= -1</span>
        </div>

        {/* 右の式： 4 = 24 → 4! = 24 または 4 != 24 */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <span style={{ color: rightSolved ? '#2ed573' : '#ffffff' }}>4</span>

          {/* 4! 判定ゾーン（4のすぐ右） */}
          <div
            ref={targetFactRef}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: rightState === 'fact' ? '44px' : '30px',
              height: '110px',
              transition: 'all 0.25s ease',
            }}
          >
            {rightState === 'fact' && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#2ed573' }}>
                !
              </motion.span>
            )}
          </div>

          {/* != 判定ゾーン（=のすぐ左・4!とは明確に間隔を空ける） */}
          <div
            ref={targetRightNeqRef}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: rightState === 'neq' ? '44px' : '30px',
              height: '110px',
              marginLeft: '16px',
              transition: 'all 0.25s ease',
            }}
          >
            {rightState === 'neq' && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ color: '#2ed573' }}>
                !
              </motion.span>
            )}
          </div>

          <span style={{ color: rightSolved ? '#2ed573' : '#ffffff' }}>= 24</span>
        </div>
      </div>
    </div>
  );
};