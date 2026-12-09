import React, { useEffect, useMemo, useState } from 'react';
import type { StageProps } from '../../core/types';
import slimeImg from './slime.png';
import goblinImg from './goblin.png';
import orcImg from './orc.png';
import dragonImg from './dragon.png';

type EnemyTemplate = {
  name: string;
  hp: number;
  atk: number;
  exp: number;
  img: string;
};

type EnemyState = EnemyTemplate & {
  maxHp: number;
};

type PlayerState = {
  lv: number;
  hp: number;
  maxHp: number;
  baseAtk: number;
  weaponAtk: number;
  weaponCount: number;
  exp: number;
  nextExp: number;
};

const ENEMIES: EnemyTemplate[] = [
  { name: 'スライム!', hp: 40, atk: 8, exp: 20, img: slimeImg },
  { name: 'ゴブリン?', hp: 100, atk: 14, exp: 35, img: goblinImg },
  { name: 'オーク', hp: 200, atk: 27, exp: 50, img: orcImg },
  { name: 'ドラゴン', hp: 410, atk: 30, exp: 100, img: dragonImg },
];

const INITIAL_PLAYER: PlayerState = {
  lv: 1,
  hp: 100,
  maxHp: 100,
  baseAtk: 0,
  weaponAtk: 0,
  weaponCount: 0,
  exp: 0,
  nextExp: 30,
};

const isQuestion = (char: string) => char === '?' || char === '？';
const hasStealableMark = (text: string) => /[!?！？]/.test(text);

function createEnemy(index: number): EnemyState {
  const enemy = ENEMIES[index];
  return {
    ...enemy,
    maxHp: enemy.hp,
  };
}

export const Stage03: React.FC<StageProps> = ({ onClear, onFail, setHint }) => {
  const [player, setPlayer] = useState<PlayerState>(INITIAL_PLAYER);
  const [enemyIndex, setEnemyIndex] = useState(0);
  const [enemy, setEnemy] = useState<EnemyState>(() => createEnemy(0));
  const [battleLog, setBattleLog] = useState('スライム! があらわれた！');
  const [status, setStatus] = useState('');
  const [showNextEnemy, setShowNextEnemy] = useState(false);
  const [dragonCrafted, setDragonCrafted] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    setHint('敵名やログから「! / ?」を奪って武器を強化し、全ての敵を倒そう。');
  }, [setHint]);

  const totalAtk = player.baseAtk + player.weaponAtk;
  const canAct = player.hp > 0 && enemy.hp > 0 && !showNextEnemy && !isFinished;
  const nextUpgradeRemain = useMemo(() => {
    if (player.weaponCount < 2) return 2 - player.weaponCount;
    if (player.weaponCount < 5) return 5 - player.weaponCount;
    if (player.weaponCount < 9) return 9 - player.weaponCount;
    return 0;
  }, [player.weaponCount]);

  const addWeaponMarks = (count: number) => {
    if (count <= 0) return;
    setPlayer((prev) => ({
      ...prev,
      weaponCount: prev.weaponCount + count,
      weaponAtk: prev.weaponAtk + count * 5,
    }));
  };

  const applyEnemyRetaliation = (baseText: string, attackerAtk: number) => {
    if (enemy.hp <= 0 || isFinished) {
      setStatus(baseText);
      setBattleLog(baseText);
      return;
    }

    const enemyDamage = Math.max(1, attackerAtk + Math.floor(Math.random() * 5) - 2);
    const nextHp = Math.max(0, player.hp - enemyDamage);
    const retaliationText = `${baseText} ／ ${enemy.name}の反撃！ ${enemyDamage} のダメージを受けた！`;

    setPlayer((prev) => ({ ...prev, hp: nextHp }));
    setStatus(retaliationText);
    setBattleLog(retaliationText);

    if (nextHp === 0) {
      setIsFinished(true);
      setTimeout(() => onFail(), 250);
    }
  };

  const handleAttack = () => {
    if (!canAct) return;

    const damage = Math.max(1, totalAtk);
    const nextEnemyHp = Math.max(0, enemy.hp - damage);
    const attackText = `主人公の攻撃！ ${enemy.name}に ${damage} のダメージ！`;

    setEnemy((prev) => ({ ...prev, hp: nextEnemyHp }));

    if (nextEnemyHp === 0) {
      const gainedExp = enemy.exp;
      let nextPlayer = { ...player, exp: player.exp + gainedExp };
      let levelUpText = '';

      while (nextPlayer.exp >= nextPlayer.nextExp) {
        nextPlayer.exp -= nextPlayer.nextExp;
        nextPlayer.lv += 1;
        nextPlayer.nextExp = Math.floor(nextPlayer.nextExp * 1.5);
        nextPlayer.maxHp += 30;
        nextPlayer.baseAtk += 5;
        nextPlayer.hp = nextPlayer.maxHp;
        levelUpText = `${levelUpText} ★レベルアップ！ Lv.${nextPlayer.lv}になった！`;
      }

      setPlayer(nextPlayer);

      if (enemyIndex === ENEMIES.length - 1) {
        const clearText = `${attackText} ▶ ${enemy.name}を倒した！（経験値 +${gainedExp}）${levelUpText} 🎉 すべての敵を倒した！`;
        setStatus(clearText);
        setBattleLog(clearText);
        setIsFinished(true);
        setTimeout(() => onClear(), 300);
        return;
      }

      const victoryText = `${attackText} ▶ ${enemy.name}を倒した！（経験値 +${gainedExp}）${levelUpText}`;
      setStatus(victoryText);
      setBattleLog(victoryText);
      setShowNextEnemy(true);
      return;
    }

    applyEnemyRetaliation(attackText, enemy.atk);
  };

  const handleStealFromEnemy = () => {
    if (!canAct) return;

    const stealIndex = enemy.name.search(/[!?！？]/);
    if (stealIndex < 0) {
      const message = '敵の名前からは奪える記号が見つからない。';
      setStatus(message);
      setBattleLog(message);
      return;
    }

    const mark = enemy.name[stealIndex];
    const nextName = enemy.name.slice(0, stealIndex) + enemy.name.slice(stealIndex + 1);
    const nextEnemyAtk = Math.max(1, enemy.atk - 3);
    const convertedMark = isQuestion(mark) ? '!' : mark;

    setEnemy((prev) => ({
      ...prev,
      name: nextName || prev.name,
      atk: nextEnemyAtk,
    }));

    addWeaponMarks(1);
    const message = isQuestion(mark)
      ? '敵名から奪った「?」を振るって「!」に変えた。武器が強化された！'
      : '敵名から「!」を奪い、武器に組み込んだ！';
    applyEnemyRetaliation(message, nextEnemyAtk);

    if (convertedMark !== mark) {
      setStatus(`${message}（変化: ${mark} → ${convertedMark}）`);
    }
  };

  const handleStealFromLog = () => {
    if (!canAct) return;
    const stealIndex = battleLog.search(/[!?！？]/);
    if (stealIndex < 0) {
      const message = 'ログからは奪える記号が見つからない。';
      setStatus(message);
      return;
    }

    const mark = battleLog[stealIndex];
    const nextLog = battleLog.slice(0, stealIndex) + battleLog.slice(stealIndex + 1);
    addWeaponMarks(1);

    const message = isQuestion(mark)
      ? 'ログから奪った「?」を振り回して「!」に変化させた。'
      : 'ログから「!」を引き抜いて武器にした。';
    setBattleLog(nextLog);
    applyEnemyRetaliation(message, enemy.atk);
  };

  const handleDragonCraft = () => {
    if (!canAct || dragonCrafted || enemyIndex !== ENEMIES.length - 1) return;
    const nextEnemyAtk = Math.max(1, enemy.atk - 6);
    setEnemy((prev) => ({ ...prev, atk: nextEnemyAtk }));
    setDragonCrafted(true);
    addWeaponMarks(4);
    applyEnemyRetaliation('ドラゴン素材を合成して、感嘆符4個分の力を得た！', nextEnemyAtk);
  };

  const handleNextEnemy = () => {
    if (!showNextEnemy) return;
    const nextIndex = enemyIndex + 1;
    const nextEnemy = createEnemy(nextIndex);
    setEnemyIndex(nextIndex);
    setEnemy(nextEnemy);
    setShowNextEnemy(false);
    setDragonCrafted(false);
    const message = `${nextEnemy.name.replace(/[!！]/g, '')} があらわれた！`;
    setBattleLog(message);
    setStatus('');
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '22px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '1120px',
          backgroundColor: 'rgba(35, 35, 50, 0.85)',
          border: '3px solid rgba(255,255,255,0.25)',
          borderRadius: '14px',
          padding: '20px',
          display: 'grid',
          gridTemplateRows: 'auto 1fr auto',
          gap: '16px',
        }}
      >
        <header style={{ textAlign: 'center', borderBottom: '2px solid rgba(255,255,255,0.18)', paddingBottom: '10px' }}>
          <h2 style={{ fontSize: '26px', letterSpacing: '6px', color: '#ffdd00' }}>文字奪取RPG</h2>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: '18px' }}>
          <section
            style={{
              background: 'radial-gradient(circle, #282846 0%, #090912 85%)',
              border: '3px solid #fff',
              borderRadius: '10px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ marginBottom: '10px' }}>▼ ENEMY ▼</span>
            <div
              style={{
                width: '220px',
                height: '220px',
                border: '2px dashed rgba(255,255,255,0.35)',
                borderRadius: '12px',
                backgroundColor: 'rgba(0,0,0,0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                marginBottom: '12px',
              }}
            >
              <img src={enemy.img} alt={enemy.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div style={{ fontSize: '42px', fontWeight: 'bold', marginBottom: '4px' }}>{enemy.name}</div>
            <div style={{ fontSize: '18px', color: '#ff9999' }}>
              HP: {enemy.hp} / {enemy.maxHp}
            </div>
          </section>

          <section
            style={{
              border: '3px solid #fff',
              borderRadius: '10px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '8px 14px',
                backgroundColor: '#16162a',
                padding: '10px 16px',
                borderRadius: '8px',
                fontSize: '16px',
              }}
            >
              <strong style={{ color: '#4facfe' }}>【主人公】</strong>
              <span>Lv: {player.lv}</span>
              <span>
                HP: {player.hp} / {player.maxHp}
              </span>
              <span>攻撃力: {totalAtk}</span>
              <span>
                EXP: {player.exp} / {player.nextExp}
              </span>
            </div>

            <div
              style={{
                minHeight: '82px',
                border: '2px dashed #4facfe',
                borderRadius: '8px',
                padding: '10px 12px',
                backgroundColor: 'rgba(79,172,254,0.12)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: '4px',
              }}
            >
              <span style={{ fontSize: '13px', color: '#d6e8ff' }}>装備スロット</span>
              {player.weaponCount > 0 ? (
                <span style={{ color: '#7cc0ff', fontWeight: 'bold' }}>
                  感嘆符の剣（!） ×{player.weaponCount}（+{player.weaponAtk}）
                  {nextUpgradeRemain > 0 ? ` / 次の強化まであと${nextUpgradeRemain}個` : ' / 最大強化'}
                </span>
              ) : (
                <span style={{ color: '#7cc0ff' }}>なし</span>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              <button
                onClick={handleAttack}
                disabled={!canAct}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: '2px solid #ffffff',
                  backgroundColor: canAct ? '#090912' : '#2d2d3f',
                  color: '#fff',
                  cursor: canAct ? 'pointer' : 'not-allowed',
                  fontWeight: 'bold',
                }}
              >
                たたかう
              </button>
              <button
                onClick={handleStealFromEnemy}
                disabled={!canAct || !hasStealableMark(enemy.name)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '8px',
                  border: '2px solid #ffffff',
                  backgroundColor: canAct && hasStealableMark(enemy.name) ? '#090912' : '#2d2d3f',
                  color: '#fff',
                  cursor: canAct && hasStealableMark(enemy.name) ? 'pointer' : 'not-allowed',
                  fontWeight: 'bold',
                }}
              >
                敵名から奪う
              </button>
              <button
                onClick={handleStealFromLog}
                disabled={!canAct || !hasStealableMark(battleLog)}
                style={{
                  padding: '10px 16px',
                  borderRadius: '8px',
                  border: '2px solid #ffffff',
                  backgroundColor: canAct && hasStealableMark(battleLog) ? '#090912' : '#2d2d3f',
                  color: '#fff',
                  cursor: canAct && hasStealableMark(battleLog) ? 'pointer' : 'not-allowed',
                  fontWeight: 'bold',
                }}
              >
                ログから奪う
              </button>
              <button
                onClick={handleDragonCraft}
                disabled={!canAct || enemyIndex !== ENEMIES.length - 1 || dragonCrafted}
                style={{
                  padding: '10px 16px',
                  borderRadius: '8px',
                  border: '2px solid #2ecc71',
                  backgroundColor: canAct && enemyIndex === ENEMIES.length - 1 && !dragonCrafted ? '#090912' : '#2d2d3f',
                  color: '#2ecc71',
                  cursor: canAct && enemyIndex === ENEMIES.length - 1 && !dragonCrafted ? 'pointer' : 'not-allowed',
                  fontWeight: 'bold',
                }}
              >
                ドラゴン素材合成
              </button>
              {showNextEnemy && (
                <button
                  onClick={handleNextEnemy}
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    border: '2px solid #2ecc71',
                    backgroundColor: '#2ecc71',
                    color: '#090912',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                  }}
                >
                  次の敵へ進む
                </button>
              )}
            </div>
          </section>
        </div>

        <section
          style={{
            border: '3px solid #fff',
            borderRadius: '10px',
            padding: '12px 16px',
            minHeight: '108px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <p style={{ fontSize: '20px', fontWeight: 'bold', borderBottom: '1px dashed rgba(255,255,255,0.25)', paddingBottom: '5px' }}>
            {battleLog}
          </p>
          <p style={{ fontSize: '14px', color: '#cccccc' }}>{status}</p>
        </section>
      </div>
    </div>
  );
};
