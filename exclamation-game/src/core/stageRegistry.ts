import type { StageDefinition } from './types';
import { Stage01_Sample } from '../stages/Stage01_Sample';
import { Stage02_Template } from '../stages/Stage02_Template';
import { Stage04 } from '../stages/Stage04';

export const STAGES: StageDefinition[] = [
  {
    id: 'stage-01',
    title: 'Stage 1: 階乗の証明',
    author: 'Sample',
    component: Stage01_Sample,
  },
  {
    id: 'stage-02',
    title: 'Stage 2: テンプレート',
    author: 'Member',
    component: Stage02_Template,
  },
  {
    id: 'stage-04',
    title: 'Stage 4: ステージタイトル',
    author: 'あなたの名前',
    component: Stage04,
  },
];