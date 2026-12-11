import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { StageProps } from '../core/types';

// 分解後やヘッダーから取り込んだ自由移動パーツのデータ型
interface FloatingPart {
  id: string;
  type: 'exclamation' | 'bar' | 'dot';
  label: string;
  initialX: number;
  initialY: number;
  used: boolean;
}

export const Stage09: React.FC<StageProps> = ({
  onClear,
  setHint,
  onHeaderExclamationDrop,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const leftBarTargetRef = useRef<HTMLDivElement>(null);
  const rightBarTargetRef = useRef<HTMLDivElement>(null);

  const [hasLeftBar, setHasLeftBar] = useState(false);
  const [hasRightBar, setHasRightBar] = useState(false);

  // 問題文末尾の「！」がすでに分解されたかどうか
  const [titleExclSplit, setTitleExclSplit] = useState(false);

  // 画面上を自由に動かせるパーツ群（分解後の | や ・、ヘッダーから持ってきた ！ など）
  const [parts, setParts] = useState<FloatingPart[]>([]);

  useEffect(() => {
    setHint('負の数を正の数に変える記号といえば？「！」をダブルクリックすると縦棒と点に分解できます（左上も忘れずに）。');
  }, [setHint]);

  // 左右両方の縦棒が入ったら |-3| + 1 = 4 が成立してクリア
  useEffect(() => {
    if (hasLeftBar && hasRightBar) {
      const timer = setTimeout(() => {
        onClear();
      }, 850);
      return () => clearTimeout(timer);
    }
  }, [hasLeftBar, hasRightBar, onClear]);

  const checkHit = (ref: React.RefObject<HTMLDivElement | null>, point: { x: number; y: number }) => {
    if (!ref.current) return false;
    const rect = ref.current.getBoundingClientRect();
    return (
      point.x >= rect.left - 35 &&
      point.x <= rect.right + 35 &&
      point.y >= rect.top - 45 &&
      point.y <= rect.bottom + 45
    );
  };

  // 縦棒「|」を -3 の左右に差し込む判定
  const tryInsertBar = useCallback(
    (point: { x: number; y: number }): boolean => {
      if (!hasLeftBar && checkHit(leftBarTargetRef, point)) {
        setHasLeftBar(true);
        return true;
      }
      if (!hasRightBar && checkHit(rightBarTargetRef, point)) {
        setHasRightBar(true);
        return true;
      }
      return false;
    },
    [hasLeftBar, hasRightBar]
  );

  // クリックされた画面座標を、ステージ中央基準の相対座標 (x, y) に変換するヘルパー
  const toStageCenterOffset = (clientX: number, clientY: number) => {
    if (!containerRef.current) {
      return { x: clientX - window.innerWidth / 2, y: clientY - window.innerHeight / 2 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    return {
      x: clientX - (rect.left + rect.width / 2),
      y: clientY - (rect.top + rect.height / 2),
    };
  };

  // ヘッダー左上の「！」をステージ内に引き込んだとき、分解可能なパーツとして取り込む
  useEffect(() => {
    if (!onHeaderExclamationDrop) return;
    onHeaderExclamationDrop((point) => {
      const pos = toStageCenterOffset(point.x, point.y);
      setParts((prev) => [
        ...prev,
        {
          id: `header-excl-${Date.now()}`,
          type: 'exclamation',
          label: '！',
          initialX: pos.x,
          initialY: pos.y,
          used: false,
        },
      ]);
      return true;
    });
    return () => onHeaderExclamationDrop(null);
  }, [onHeaderExclamationDrop]);

  // 問題文末尾の「！」をダブルクリックで分解する処理
  const handleTitleExclSplit = (e: React.MouseEvent) => {
    if (titleExclSplit) return;
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setTitleExclSplit(true);
    setParts((prev) => [
      ...prev,
      {
        id: 'title-bar',
        type: 'bar',
        label: '|',
        initialX: pos.x - 22,
        initialY: pos.y + 10,
        used: false,
      },
      {
        id: 'title-dot',
        type: 'dot',
        label: '・',
        initialX: pos.x + 22,
        initialY: pos.y + 38,
        used: false,
      },
    ]);
  };

  // 自由移動中の「！」をダブルクリックで分解する処理
  const handleFloatingExclSplit = (id: string, e: React.MouseEvent) => {
    const pos = toStageCenterOffset(e.clientX, e.clientY);
    setParts((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target || target.type !== 'exclamation') return prev;
      const others = prev.filter((p) => p.id !== id);
      return [
        ...others,
        {
          id: `${id}-bar`,
          type: 'bar',
          label: '|',
          initialX: pos.x - 22,
          initialY: pos.y - 10,
          used: false,
        },
        {
          id: `${id}-dot`,
          type: 'dot',
          label: '・',
          initialX: pos.x + 22,
          initialY: pos.y + 28,
          used: false,
        },
      ];
    });
  };

  const isSolved = hasLeftBar && hasRightBar;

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
      {/* 問題文エリア（テキストのすぐ隣にインラインで「！」を配置して位置ずれを防止） */}
      <div
        style={{
          fontSize: '42px',
          fontWeight: 'bold',
          marginBottom: '88px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <span>数式を正しく成り立たせろ</span>
        {!titleExclSplit && (
          <motion.span
            drag
            dragMomentum={false}
            whileHover={{ scale: 1.25, cursor: 'grab' }}
            whileDrag={{ scale: 1.35, cursor: 'grabbing', zIndex: 80 }}
            onDoubleClick={handleTitleExclSplit}
            style={{
              display: 'inline-block',
              marginLeft: '4px',
              padding: '0 6px',
              color: '#ff6b81',
            }}
          >
            ！
          </motion.span>
        )}
      </div>

      {/* 数式エリア： -3 + 1 = 4 → |-3| + 1 = 4 */}
      <div
        style={{
          fontSize: '92px',
          fontWeight: 'bold',
          display: 'flex',
          alignItems: 'center',
          color: isSolved ? '#2ed573' : '#ffffff',
        }}
      >
        {/* 絶対値の左の縦棒スロット（枠線なし） */}
        <div
          ref={leftBarTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasLeftBar ? '34px' : '24px',
            height: '110px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasLeftBar && (
            <motion.span
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ color: isSolved ? '#2ed573' : '#70a1ff', fontWeight: 'normal' }}
            >
              |
            </motion.span>
          )}
        </div>

        <span>-3</span>

        {/* 絶対値の右の縦棒スロット（枠線なし） */}
        <div
          ref={rightBarTargetRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: hasRightBar ? '34px' : '24px',
            height: '110px',
            transition: 'all 0.2s ease',
          }}
        >
          {hasRightBar && (
            <motion.span
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ color: isSolved ? '#2ed573' : '#70a1ff', fontWeight: 'normal' }}
            >
              |
            </motion.span>
          )}
        </div>

        <span style={{ marginLeft: '20px' }}>+ 1 = 4</span>
      </div>

      {/* 操作ガイド */}
      <div style={{ marginTop: '72px', fontSize: '15px', color: '#747d8c' }}>
        ※「！」はダブルクリックで分解できます
      </div>

      {/* 分解後・およびヘッダーから持ってきた自由移動パーツ群 */}
      {parts.map(
        (part) =>
          !part.used && (
            <motion.div
              key={part.id}
              drag
              dragMomentum={false}
              initial={{ x: part.initialX, y: part.initialY, scale: 0.8 }}
              animate={{ scale: 1 }}
              whileHover={{ scale: 1.3, cursor: 'grab' }}
              whileDrag={{ scale: 1.4, cursor: 'grabbing', zIndex: 80 }}
              onDoubleClick={(e) => {
                if (part.type === 'exclamation') {
                  handleFloatingExclSplit(part.id, e);
                }
              }}
              onDragEnd={(_e, info) => {
                if (part.type === 'bar' && tryInsertBar(info.point)) {
                  setParts((prev) =>
                    prev.map((p) => (p.id === part.id ? { ...p, used: true } : p))
                  );
                }
              }}
              style={{
                position: 'absolute',
                fontSize: part.type === 'bar' ? '76px' : '54px',
                fontWeight: part.type === 'bar' ? 'normal' : 'bold',
                color: part.type === 'bar' ? '#70a1ff' : part.type === 'dot' ? '#a4b0be' : '#ff6b81',
                padding: '4px 12px',
                lineHeight: 1,
              }}
            >
              {part.label}
            </motion.div>
          )
      )}
    </div>
  );
};