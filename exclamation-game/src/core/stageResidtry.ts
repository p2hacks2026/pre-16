import type { StageDefinition } from './types';
import { Stage01_Sample } from '../stages/Stage01_Sample.tsx';
import { Stage02_Template } from '../stages/Stage02_Template.tsx';
import { Stage03 } from '../stages/Stage03/Stage03_RPG.tsx';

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
    id: 'stage-03',
    title: 'Stage 3: 文字奪取RPG',
    author: 'Member',
    component: Stage03,
  }
];