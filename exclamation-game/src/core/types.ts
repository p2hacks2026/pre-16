import React from 'react';

// 各ステージコンポーネントが親（App.tsx）から受け取る共通機能
export interface StageProps {
  onClear: (subMessage?: string) => void; // クリア条件達成時に呼ぶ（任意で別解メッセージを渡せる）
  onFail: () => void;            // ミス時に呼ぶ
  setHint: (hint: string) => void; // 画面上部のヒント文を更新する
  // ▼ 追加：ヘッダー左上の「！」をステージ側から受け取るための連携機能
  onHeaderExclamationDrop?: (
    handler: ((point: { x: number; y: number }, isRotated: boolean) => boolean) | null
  ) => void;
}

// ステージ登録リスト用のデータ型
export interface StageDefinition {
  id: string;
  title: string;
  author: string; // 担当者名
  component: React.FC<StageProps>;
  backgroundMusic?: boolean;
}