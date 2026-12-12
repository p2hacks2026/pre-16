import type { StageDefinition } from './types';
import { Stage01_Sample } from '../stages/Stage01_Sample';
import { Stage02 } from '../stages/Stage02';
import { Stage03 } from '../stages/Stage03/Stage03_RPG';
import { Stage04 } from '../stages/Stage04';
import { Stage05 } from '../stages/Stage05';
import { Stage06 } from '../stages/Stage06';
import { Stage07 } from '../stages/Stage07';
import { Stage08 } from '../stages/Stage08';
import { Stage09 } from '../stages/Stage09';
import { Stage10 } from '../stages/Stage10';
import { Stage11 } from '../stages/Stage11';
import { Stage12 } from '../stages/Stage12';
import { Stage13 } from '../stages/Stage13';
import { Stage14 } from '../stages/Stage14';
import { Stage15 } from '../stages/Stage15';
import { Stage16 } from '../stages/Stage16';
import { Stage17 } from '../stages/Stage17';

export const STAGES: StageDefinition[] = [
  {
    id: 'stage-01',
    title: 'Stage 1: 階乗の証明',
    author: 'Sample',
    component: Stage01_Sample,
  },
  {
    id: 'stage-02',
    title: 'Stage 2: 答えろ!',
    author: 'Member',
    component: Stage02,
  },
  {
    id: 'stage-03',
    title: 'Stage 3: 文字奪取RPG',
    author: 'Member',
    component: Stage03,
  },
  {
    id: 'stage-04',
    title: 'Stage 4: 虚数と階乗の謎',
    author: 'koyamuti',
    component: Stage04,
  },
  {
    id: 'stage-05',
    title: 'Stage 5: 間違い探し',
    author: 'koyamauti',
    component: Stage05,
  },
  {
    id: 'stage-06',
    title: 'Stage 6: 傾いた天秤',
    author: 'koyamauti',
    component: Stage06,
  },
  {
    id: 'stage-07',
    title: 'Stage 7: 2Dゲーム',
    author: 'Yu-ya',
    component: Stage07,
  },
  {
    id: 'stage-08',
    title: 'Stage 8: 文章修正',
    author: 'Eita',
    component: Stage08,
  },
  {
    id: 'stage-09',
    title: 'Stage 9: 分解と絶対値',
    author: 'koyamauti',
    component: Stage09,
  },
  {
    id: 'stage-10',
    title: 'Stage 10: 絶対値と階乗と小数点と・・・',
    author: 'koyamauti',
    component: Stage10,
  },
  {
    id: 'stage-11',
    title: 'Stage 11: 虚数と分数の謎',
    author: 'koyamauti',
    component: Stage11,
  },
  {
    id: 'stage-12',
    title: 'Stage 12: 壊れた電源回路',
    author: 'koyamauti',
    component: Stage12,
  },
  {
    id: 'stage-13',
    title: 'Stage 13: 二重ロックの金庫扉',
    author: 'koyamauti',
    component: Stage13,
  },
  {
  id: 'stage-14',
  title: 'Stage 14: 壊れた時計',
  author: 'koyamauti',
  component: Stage14,
  },
  {
    id: 'stage-15',
    title: 'Stage 15: 鏡と重り',
    author: 'koyamauti',
    component: Stage15,
  },
  {
    id: 'stage-16',
    title: 'Stage 16: モールス信号',
    author: 'koyamauti',
    component: Stage16,
  },
  {
    id: 'stage-17',
    title: 'Stage 17: 壊れた所持数スロット',
    author: 'koyamauti',
    component: Stage17,
  }
];