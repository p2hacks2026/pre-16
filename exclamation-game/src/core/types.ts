import React from 'react';

// 各ステージコンポーネントが親（App.tsx）から受け取る共通機能
export interface StageProps {
  onClear: () => void;           // クリア条件達成時に呼ぶ
  onFail: () => void;            // ミス時に呼ぶ
  setHint: (hint: string) => void; // 画面上部のヒント文を更新する
}

// ステージ登録リスト用のデータ型
export interface StageDefinition {
  id: string;
  title: string;
  author: string; // 担当者名
  component: React.FC<StageProps>;
}