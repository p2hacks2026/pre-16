import React, { useState, useEffect, useRef } from 'react';
import type { StageProps } from '../../core/types';
import './03UI.css';
import slimeImage from './slime.png';
import goblinImage from './goblin.png';
import orcImage from './orc.png';
import dragonImage from './dragon.png';

interface EnemyData {
  name: string;
  hp: number;
  atk: number;
  exp: number;
  img: string;
}

const ENEMIES: EnemyData[] = [
  { name: 'スライム!', hp: 40, atk: 8, exp: 20, img: slimeImage },
  { name: 'ゴブリン?', hp: 100, atk: 14, exp: 35, img: goblinImage },
  { name: 'オーク', hp: 200, atk: 27, exp: 50, img: orcImage },
  { name: 'ドラゴン', hp: 410, atk: 30, exp: 100, img: dragonImage },
];
const ORC_INDEX = 2;

const WEAPON_DATA: Record<string, { name: string; atk: number }> = {
  '!': { name: '感嘆符の剣（!）', atk: 5 },
  '！': { name: '感嘆符の剣（！）', atk: 5 },
  '‼': { name: '二重感嘆符の剣（‼）', atk: 10 },
  '‼!': { name: '三重感嘆符の剣（‼!）', atk: 15 },
  '‼‼': { name: '四重感嘆符の剣（‼‼）', atk: 20 },
  'ー': { name: '四重感嘆符の剣（ー）', atk: 20 },
  '†': { name: 'ダガー（†）', atk: 12 },
};

const EXCLAMATION_MARKS: Record<string, number> = {
  '!': 1,
  '！': 1,
  '‼': 2,
  '‼!': 3,
  '‼‼': 4,
  'ー': 4,
};

const SHAKE_DISTANCE_THRESHOLD = 10;
const QUESTION_TO_EXCLAMATION_SHAKES = 6;

const isQuestionMark = (char: string): boolean => char === '?' || char === '？';

function getExclamationWeapon(count: number, singleMark: string): string {
  if (count >= 9) return '‼‼';
  if (count >= 5) return '‼!';
  if (count >= 2) return '‼';
  return singleMark === '！' ? '！' : '!';
}

function getMarksUntilNextUpgrade(count: number): number {
  if (count < 2) return 2 - count;
  if (count < 5) return 5 - count;
  if (count < 9) return 9 - count;
  return 0;
}

function getEncounterLogText(enemyName: string, index: number): string {
  const cleanedName = enemyName.replace(/[!！]/g, '');
  if (index === ORC_INDEX) {
    return `${cleanedName} があらわれた。`;
  }
  return `${cleanedName} があらわれた`;
}

export const Stage03: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  // 1. 主人公のデータ
  const [player, setPlayer] = useState({
    lv: 1,
    hp: 100,
    maxHp: 100,
    baseAtk: 0,
    weapon: '',
    weaponAtk: 0,
    weaponCount: 0,
    exp: 0,
    nextExp: 30,
  });

  // 2. 敵とバトル状態のデータ
  const [enemyIndex, setEnemyIndex] = useState(0);
  const [enemy, setEnemy] = useState({ ...ENEMIES[0], maxHp: ENEMIES[0].hp });
  const [pendingDragonStroke, setPendingDragonStroke] = useState(false);
  const [dragonStrokeAvailable, setDragonStrokeAvailable] = useState(true);
  const [dragonDakutenAvailable, setDragonDakutenAvailable] = useState(true);
  const [pendingOrcBar, setPendingOrcBar] = useState(false);
  const [orcDotAvailable, setOrcDotAvailable] = useState(true);
  const [currentLogText, setCurrentLogText] = useState('スライム! があらわれた！');
  const [statusText, setStatusText] = useState('');
  const [phase, setPhase] = useState<'battle' | 'next' | 'clear' | 'gameover'>('battle');

  const [weaponDragOver, setWeaponDragOver] = useState(false);
  const [craftDragOver, setCraftDragOver] = useState(false);

  // ▼ ドラッグ＆「振る」判定用のデータ ▼
  const dragStateRef = useRef({
    char: '',
    originalChar: '',
    source: '',
    charIndex: -1,
    lastX: 0,
    lastDir: 0,
    shakeCount: 0,
    transformed: false,
  });

  useEffect(() => {
    setHint('敵の名前やバトルログから記号をドラッグして武器にしよう！「？」は振ることで「！」に変化。オーク戦では「ー」に「。」を重ねると「！」になる。');
  }, [setHint]);

  const updateStatus = (text: string) => {
    setStatusText(text.replace(/[!！]/g, ''));
  };

  const transformDraggedQuestionMark = (dragState: typeof dragStateRef.current) => {
    if (!isQuestionMark(dragState.char) || dragState.transformed) return;

    dragState.char = dragState.char === '？' ? '！' : '!';
    dragState.transformed = true;

    updateStatus('激しく振ったことで記号が伸びて感嘆符に変化した。そのままスロットへ入れよう。');

    if (dragState.source === 'slot') {
      setPlayer((prev) => ({
        ...prev,
        weapon: dragState.char,
        weaponAtk: WEAPON_DATA[dragState.char].atk,
        weaponCount: 1,
      }));
    }
  };

  // 画面全体でドラッグ中のマウスの動き（振り）を監視
  useEffect(() => {
    const handleGlobalDragOver = (event: DragEvent) => {
      event.preventDefault();
      const ds = dragStateRef.current;

      if (isQuestionMark(ds.char) && !ds.transformed) {
        const dx = event.clientX - ds.lastX;

        if (Math.abs(dx) > SHAKE_DISTANCE_THRESHOLD) {
          const currentDir = dx > 0 ? 1 : -1;

          if (ds.lastDir !== 0 && currentDir !== ds.lastDir) {
            ds.shakeCount++;

            if (ds.shakeCount >= QUESTION_TO_EXCLAMATION_SHAKES) {
              transformDraggedQuestionMark(ds);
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

  const handleDragStart = (
    event: React.DragEvent,
    char: string,
    source: string,
    charIndex = -1
  ) => {
    dragStateRef.current = {
      char,
      originalChar: char,
      source,
      charIndex,
      lastX: event.clientX,
      lastDir: 0,
      shakeCount: 0,
      transformed: false,
    };
    event.dataTransfer.setData('text/plain', char);
  };

  const handleDragEnd = () => {
    dragStateRef.current.char = '';
  };

  const applyEnemyRetaliation = (baseLog: string, targetEnemy = enemy) => {
    if (targetEnemy.hp > 0) {
      const enemyDmg = targetEnemy.atk + Math.floor(Math.random() * 5) - 2;
      const nextHp = Math.max(0, player.hp - enemyDmg);
      setPlayer((prev) => ({ ...prev, hp: nextHp }));
      let log = `${baseLog} ／ ${targetEnemy.name}の反撃！ ${enemyDmg} のダメージを受けた！`;

      if (nextHp === 0) {
        log += ' ……主人公は力尽きた。ゲームオーバー';
        setPhase('gameover');
        onFail();
      }
      return log;
    }
    return baseLog;
  };

  // 合成スペースへのドロップ
  const handleCraftDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setCraftDragOver(false);
    const ds = dragStateRef.current;

    if (player.hp <= 0) return;

    if (enemyIndex === ORC_INDEX) {
      if (ds.source === 'enemy' && ds.char === 'ー' && enemy.name[ds.charIndex] === ds.originalChar) {
        const nextName = enemy.name.slice(0, ds.charIndex) + enemy.name.slice(ds.charIndex + 1);
        const updatedEnemy = {
          ...enemy,
          name: nextName || enemy.name,
          atk: Math.max(1, enemy.atk - 3),
        };
        setEnemy(updatedEnemy);
        setPendingOrcBar(true);

        const logText = applyEnemyRetaliation(
          'オークの名前から伸ばし棒「ー」を引き抜いた。次は「。」を合成しよう。',
          updatedEnemy
        );
        updateStatus(logText);
        return;
      }

      if (ds.source === 'orc-dot') {
        if (!orcDotAvailable) return;
        if (!pendingOrcBar) {
          updateStatus('先にオークの名前から伸ばし棒「ー」を合成スペースへ入れよう。');
          return;
        }

        setOrcDotAvailable(false);
        setPendingOrcBar(false);
        const nextCount = EXCLAMATION_MARKS[player.weapon] > 0 ? player.weaponCount + 1 : 1;
        setPlayer((prev) => {
          if (EXCLAMATION_MARKS[prev.weapon] > 0) {
            return {
              ...prev,
              weaponCount: nextCount,
              weaponAtk: prev.weaponAtk + WEAPON_DATA['!'].atk,
              weapon: getExclamationWeapon(nextCount, prev.weapon),
            };
          }
          return {
            ...prev,
            weapon: '!',
            weaponCount: 1,
            weaponAtk: WEAPON_DATA['!'].atk,
          };
        });

        const logText = applyEnemyRetaliation(
          `伸ばし棒「ー」と「。」を合成して「!」を作った（感嘆符${nextCount}個分）。`,
          enemy
        );
        updateStatus(logText);
        return;
      }

      updateStatus('オーク戦の合成では「ー」と「。」だけ使える。');
      return;
    }

    if (
      enemyIndex !== DRAGON_INDEX ||
      (ds.source !== 'dragon-stroke' && ds.source !== 'dragon-dakuten')
    ) {
      updateStatus('その素材は合成できません。');
      return;
    }

    let logText = '';
    const updatedEnemy = { ...enemy, atk: Math.max(1, enemy.atk - 3) };

    if (ds.source === 'dragon-stroke') {
      if (!dragonStrokeAvailable) return;
      setDragonStrokeAvailable(false);
      setEnemy(updatedEnemy);
      setPendingDragonStroke(true);
      logText = '棒を合成スペースに入れた。次は濁点。';
    } else {
      if (!dragonDakutenAvailable) return;
      if (!pendingDragonStroke) {
        updateStatus('先に棒を合成スペースに入れてください。');
        return;
      }
      setDragonDakutenAvailable(false);
      setEnemy(updatedEnemy);
      setPendingDragonStroke(false);

      const nextCount = EXCLAMATION_MARKS[player.weapon] > 0
        ? player.weaponCount + 4
        : 4;
      setPlayer((prev) => {
        if (EXCLAMATION_MARKS[prev.weapon] > 0) {
          return {
            ...prev,
            weaponCount: nextCount,
            weaponAtk: prev.weaponAtk + 20,
            weapon: getExclamationWeapon(nextCount, prev.weapon),
          };
        }
        return {
          ...prev,
          weapon: '!',
          weaponCount: 4,
          weaponAtk: 20,
        };
      });

      logText = `棒と濁点を合成して、攻撃力+20の感嘆符を作った（感嘆符${nextCount}個分）。`;
    }

    logText = applyEnemyRetaliation(logText, updatedEnemy);
    updateStatus(logText);
  };

  // 装備スロットへのドロップ
  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setWeaponDragOver(false);
    const ds = dragStateRef.current;

    if (player.hp <= 0) return;
    if (ds.source === 'slot') return;

    if (isQuestionMark(ds.char) && !ds.transformed) {
      if (ds.shakeCount >= QUESTION_TO_EXCLAMATION_SHAKES) {
        transformDraggedQuestionMark(ds);
      } else {
        updateStatus(`「${ds.char}」はまだ伸びきっていない。左右に振って感嘆符へ変えよう。`);
        return;
      }
    }

    const finalChar = ds.char;
    const originalChar = ds.originalChar;
    if (!finalChar) return;

    if (ds.source === 'dragon-stroke' || ds.source === 'dragon-dakuten') {
      updateStatus('ドラゴンの素材は合成スペースへ入れてください。');
      return;
    }
    if (ds.source === 'orc-dot') {
      updateStatus('「。」は合成スペースへ入れてください。');
      return;
    }
    if (enemyIndex === ORC_INDEX && finalChar === 'ー') {
      updateStatus('オーク戦では伸ばし棒「ー」を合成スペースへ入れて「!」を作ろう。');
      return;
    }

    if (finalChar === '。') {
      if (player.weapon !== 'ー') {
        updateStatus('「。」だけでは武器にならない。先にオークの「ー」を装備しよう。');
        return;
      }

      if (ds.source === 'log' && currentLogText[ds.charIndex] === originalChar) {
        const remainingSourceText =
          currentLogText.slice(0, ds.charIndex) + currentLogText.slice(ds.charIndex + 1);
        const nextWeapon = '！';
        setCurrentLogText(remainingSourceText);
        setPlayer((prev) => ({
          ...prev,
          weapon: nextWeapon,
        }));
        const logText = applyEnemyRetaliation(
          'メッセージ文章の「。」を重ねて、伸ばし棒を「！」に変化させた。'
        );
        updateStatus(logText);
        return;
      }
    }

    if (WEAPON_DATA[finalChar]) {
      let stolenFrom = '';
      let remainingSourceText = '';
      let updatedEnemy = { ...enemy };

      if (ds.source === 'enemy' && enemy.name[ds.charIndex] === originalChar) {
        const nextName =
          enemy.name.slice(0, ds.charIndex) + enemy.name.slice(ds.charIndex + 1);
        updatedEnemy = {
          ...enemy,
          name: nextName,
          atk: Math.max(1, enemy.atk - 3),
        };
        setEnemy(updatedEnemy);
        stolenFrom = `${nextName}の名前`;
      } else if (ds.source === 'log' && currentLogText[ds.charIndex] === originalChar) {
        remainingSourceText =
          currentLogText.slice(0, ds.charIndex) + currentLogText.slice(ds.charIndex + 1);
        stolenFrom = 'メッセージ文章';
      } else {
        return;
      }

      const incomingCount = EXCLAMATION_MARKS[finalChar] || 0;
      const stackedExclamation =
        incomingCount > 0 && EXCLAMATION_MARKS[player.weapon] > 0;
      const previousWeapon = player.weapon;
      const weaponLabel = WEAPON_DATA[finalChar].name.split('（')[0];

      let nextWeapon = finalChar;
      let nextWeaponCount = incomingCount || 1;
      let nextWeaponAtk = WEAPON_DATA[finalChar].atk;

      if (stackedExclamation) {
        nextWeaponCount = player.weaponCount + incomingCount;
        nextWeaponAtk = player.weaponAtk + WEAPON_DATA[finalChar].atk;
        nextWeapon = getExclamationWeapon(nextWeaponCount, previousWeapon);
      }

      setPlayer((prev) => ({
        ...prev,
        weapon: nextWeapon,
        weaponAtk: nextWeaponAtk,
        weaponCount: nextWeaponCount,
      }));

      const marksUntilNextUpgrade = getMarksUntilNextUpgrade(nextWeaponCount);
      const nextUpgradeLabel = marksUntilNextUpgrade
        ? `次の強化まであと${marksUntilNextUpgrade}個`
        : '最大強化';

      let logText = stackedExclamation
        ? nextWeapon !== previousWeapon
          ? `${stolenFrom}から感嘆符を重ね、${WEAPON_DATA[nextWeapon].name.split('（')[0]}に強化された。攻撃力+${WEAPON_DATA[finalChar].atk}（×${nextWeaponCount}）`
          : `${stolenFrom}から感嘆符を重ね装備した。${nextUpgradeLabel}。攻撃力+${WEAPON_DATA[finalChar].atk}（×${nextWeaponCount}）`
        : ds.transformed
        ? `${stolenFrom}から奪った記号を振り回して「${weaponLabel}」に変化させた。`
        : `${stolenFrom}から記号を引き抜き、「${weaponLabel}」を装備した。`;

      logText = applyEnemyRetaliation(logText, updatedEnemy);
      if (ds.source === 'log') {
        setCurrentLogText(remainingSourceText);
      }
      updateStatus(logText);
    } else {
      updateStatus(`「${finalChar}」は文章にしっかり定着していて奪えない。`);
    }
  };

  // 「たたかう」処理
  const handleAttack = () => {
    const totalAtk = player.baseAtk + player.weaponAtk;
    const nextEnemyHp = Math.max(0, enemy.hp - totalAtk);
    const updatedEnemy = { ...enemy, hp: nextEnemyHp };
    setEnemy(updatedEnemy);

    let logText = `主人公の攻撃！ ${enemy.name}に ${totalAtk} のダメージ！`;

    if (nextEnemyHp === 0) {
      logText += ` ▶ ${enemy.name}を倒した！（経験値 +${enemy.exp}）`;
      let nextExp = player.exp + enemy.exp;
      let nextLv = player.lv;
      let nextReq = player.nextExp;
      let nextMaxHp = player.maxHp;
      let nextBaseAtk = player.baseAtk;
      let nextHp = player.hp;

      if (nextExp >= nextReq) {
        nextLv++;
        nextExp -= nextReq;
        nextReq = Math.floor(nextReq * 1.5);
        nextMaxHp += 30;
        nextBaseAtk += 5;
        nextHp = nextMaxHp;
        logText += ` ★レベルアップ！ Lv.${nextLv}になった！`;
      }

      setPlayer((prev) => ({
        ...prev,
        lv: nextLv,
        exp: nextExp,
        nextExp: nextReq,
        maxHp: nextMaxHp,
        baseAtk: nextBaseAtk,
        hp: nextHp,
      }));

      if (enemyIndex >= DRAGON_INDEX) {
        logText += ' 🎉 すべての敵を倒した！ゲームクリア！';
        setPhase('clear');
        onClear();
      } else {
        setPhase('next');
      }

      updateStatus(logText);
      return;
    }

    logText = applyEnemyRetaliation(logText, updatedEnemy);
    updateStatus(logText);
  };

  // 次の敵へ進む
  const handleNextEnemy = () => {
    const nextIdx = enemyIndex + 1;
    const nextData = ENEMIES[nextIdx];
    setEnemyIndex(nextIdx);
    setEnemy({ ...nextData, maxHp: nextData.hp });
    setPhase('battle');
    setCurrentLogText(getEncounterLogText(nextData.name, nextIdx));
    setStatusText('');
  };

  // 最初からやり直す
  const handleRetry = () => {
    setPlayer({
      lv: 1,
      hp: 100,
      maxHp: 100,
      baseAtk: 0,
      weapon: '',
      weaponAtk: 0,
      weaponCount: 0,
      exp: 0,
      nextExp: 30,
    });
    setEnemyIndex(0);
    setEnemy({ ...ENEMIES[0], maxHp: ENEMIES[0].hp });
    setPendingDragonStroke(false);
    setDragonStrokeAvailable(true);
    setDragonDakutenAvailable(true);
    setPendingOrcBar(false);
    setOrcDotAvailable(true);
    setCurrentLogText('スライム! があらわれた！');
    setStatusText('');
    setPhase('battle');
  };

  // 文字列を1文字ずつドラッグ可能なJSXに変換
  const renderDraggableText = (text: string, source: 'enemy' | 'log') => {
    return text.split('').map((char, index) => {
      if (char === ' ') return <React.Fragment key={index}> </React.Fragment>;

      if (source === 'enemy' && enemyIndex === DRAGON_INDEX && char === 'ド') {
        const displayedChar = dragonDakutenAvailable ? char : 'ト';
        return (
          <span key={index} className="dragon-do-source">
            {displayedChar}
            {dragonStrokeAvailable ? (
              <span
                className="draggable-char dragon-do-hit dragon-do-stroke"
                draggable
                aria-label="一画目"
                onDragStart={(e) => handleDragStart(e, '丨', 'dragon-stroke')}
                onDragEnd={handleDragEnd}
              />
            ) : (
              <span className="dragon-do-mask dragon-do-stroke-mask" />
            )}
            {dragonDakutenAvailable && (
              <span
                className="draggable-char dragon-do-hit dragon-do-dakuten"
                draggable
                aria-label="濁点"
                onDragStart={(e) => handleDragStart(e, '゛', 'dragon-dakuten')}
                onDragEnd={handleDragEnd}
              />
            )}
          </span>
        );
      }

      return (
        <span
          key={index}
          className="draggable-char"
          draggable
          onDragStart={(e) => handleDragStart(e, char, source, index)}
          onDragEnd={handleDragEnd}
        >
          {char}
        </span>
      );
    });
  };

  // 装備スロット内の表示
  const renderWeaponSlot = () => {
    if (!player.weapon) return 'なし（ここにドラッグ）';
    const isExclamation = EXCLAMATION_MARKS[player.weapon] > 0;
    const countLabel = isExclamation ? ` ×${player.weaponCount}` : '';
    const marksUntilNext = getMarksUntilNextUpgrade(player.weaponCount);
    const progressLabel = isExclamation
      ? marksUntilNext > 0
        ? `（次の強化まであと${marksUntilNext}個）`
        : '（最大強化）'
      : '';

    return (
      <span
        className="draggable-char"
        draggable
        onDragStart={(e) => handleDragStart(e, player.weapon, 'slot')}
        onDragEnd={handleDragEnd}
      >
        {WEAPON_DATA[player.weapon].name}
        {countLabel}
        {progressLabel}
      </span>
    );
  };

  const isOrcBattle = phase === 'battle' && enemyIndex === ORC_INDEX;
  const isDragonBattle = phase === 'battle' && enemyIndex === DRAGON_INDEX;

  return (
    <div className="stage03-root" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div className="game-container">
        <header className="game-header">
          <h2 className="game-title">文字奪取RPG</h2>
        </header>

        {/* メインエリア（左右2カラムの横長レイアウト） */}
        <div className="battle-main-grid">
          {/* 左カラム：① 敵のイラスト＆ステータス */}
          <section className="enemy-area window-box">
            <span className="enemy-label">▼ ENEMY ▼</span>

            <div className="enemy-image-box">
              <img id="e-img" src={enemy.img} alt={enemy.name} />
            </div>

            <div id="e-name">{renderDraggableText(enemy.name, 'enemy')}</div>
            <div className="enemy-hp-box">
              HP: <span id="e-hp">{enemy.hp}</span> / <span id="e-maxhp">{enemy.maxHp}</span>
            </div>
          </section>

          {/* 右カラム：② 主人公ステータス＆スロット ＋ ③ 行動コマンド */}
          <div className="right-column">
            <section className="player-area window-box">
              <div className="status-bar">
                <strong>【主人公】</strong>
                <span>Lv: <span id="p-lv">{player.lv}</span></span>
                <span>HP: <span id="p-hp">{player.hp}</span> / <span id="p-maxhp">{player.maxHp}</span></span>
                <span>攻撃力: <span id="p-atk">{player.baseAtk + player.weaponAtk}</span></span>
                <span>EXP: <span id="p-exp">{player.exp}</span> / <span id="p-nextexp">{player.nextExp}</span></span>
              </div>

              <div className="slots-grid">
                <div className="slot-group">
                  <span className="slot-label">装備スロット：</span>
                  <div
                    id="weapon-slot"
                    className={weaponDragOver ? 'drag-over' : ''}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setWeaponDragOver(true);
                    }}
                    onDragLeave={() => setWeaponDragOver(false)}
                    onDrop={handleDrop}
                  >
                    {renderWeaponSlot()}
                  </div>
                </div>

                <div className="slot-group">
                  <span className="slot-label">合成スペース：</span>
                  <div
                    id="craft-slot"
                    className={craftDragOver ? 'drag-over' : ''}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setCraftDragOver(true);
                    }}
                    onDragLeave={() => setCraftDragOver(false)}
                    onDrop={handleCraftDrop}
                  >
                    {isOrcBattle
                      ? pendingOrcBar
                        ? '伸ばし棒をセット済み（「。」をここにドラッグ）'
                        : 'オークの「ー」をここにドラッグ'
                      : pendingDragonStroke
                        ? '棒をセット済み（濁点をここにドラッグ）'
                        : '素材をここにドラッグ'}
                  </div>
                  {isOrcBattle && (
                    <div className="material-pool">
                      <span className="slot-label">オーク用素材：</span>
                      {orcDotAvailable ? (
                        <span
                          className="draggable-char material-token"
                          draggable
                          onDragStart={(e) => handleDragStart(e, '。', 'orc-dot')}
                          onDragEnd={handleDragEnd}
                        >
                          。
                        </span>
                      ) : (
                        <span className="material-used">（「。」は使用済み）</span>
                      )}
                    </div>
                  )}
                  {isDragonBattle && (
                    <span className="slot-label">※ ドラゴン戦は「ド」の棒と濁点を合成する</span>
                  )}
                </div>
              </div>
            </section>

            {/* 行動コマンド */}
            <section className="command-area window-box">
              {phase === 'battle' && (
                <div id="commands">
                  <button className="rpg-btn" onClick={handleAttack}>
                    たたかう
                  </button>
                </div>
              )}
              {phase === 'next' && (
                <button id="next-btn" className="rpg-btn next-btn" onClick={handleNextEnemy}>
                  次の敵へ進む
                </button>
              )}
              {(phase === 'clear' || phase === 'gameover') && (
                <button id="retry-btn" className="rpg-btn" onClick={handleRetry}>
                  最初からやり直す
                </button>
              )}
            </section>
          </div>
        </div>

        {/* 下部（横幅いっぱい）：④ バトルログ */}
        <section className="log-area window-box">
          <p id="log">{renderDraggableText(currentLogText, 'log')}</p>
          <p id="status">{statusText}</p>
        </section>
      </div>
    </div>
  );
};