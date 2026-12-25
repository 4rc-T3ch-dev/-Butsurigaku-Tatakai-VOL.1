/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLeaderboard, purchaseUpgrade, submitScore, syncProfile } from './api/client';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal, StatusModal, UpgradesModal } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { AnimeFighterEngine, type HudSnapshot } from './game/animeEngine';
import {
  DEFAULT_UPGRADES,
  ROUND_TIME_SECONDS,
  validateUsername,
  type CharacterId,
  type LeaderboardEntry,
  type PlayerProfile,
  type StageId,
  type UpgradeKey,
} from './game/rules';

const STORAGE_USER_KEY = 'gvs_username';
const STORAGE_CHAR_KEY = 'gvs_character';
const STORAGE_STAGE_KEY = 'gvs_stage';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  playerHp: 1050,
  playerMaxHp: 1050,
  rivalHp: 950,
  rivalMaxHp: 950,
  meter: 100,
  roundTimer: ROUND_TIME_SECONDS,
  round: 1,
  playerWins: 0,
  rivalWins: 0,
  score: 0,
  comboHits: 0,
  maxCombo: 1,
  cooldowns: { light: 0, heavy: 0, ex: 0, pull: 0, ult: 0, dash: 0 },
  callout: null,
  playerChar: 'newton',
  rivalChar: 'einstein',
  stageId: 'colonnade',
  muted: false,
  impactFlash: false,
  speedLines: 0,
  timeDilated: false,
  trainWarning: false,
  blocking: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AnimeFighterEngine | null>(null);

  const [username, setUsername] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_USER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [character, setCharacter] = useState<CharacterId>(() => {
    try {
      return localStorage.getItem(STORAGE_CHAR_KEY) === 'einstein' ? 'einstein' : 'newton';
    } catch {
      return 'newton';
    }
  });
  const [stageId, setStageId] = useState<StageId>(() => {
    try {
      const s = localStorage.getItem(STORAGE_STAGE_KEY);
      if (s === 'colonnade' || s === 'station' || s === 'viaduct' || s === 'sundial') return s;
      return 'colonnade';
    } catch {
      return 'colonnade';
    }
  });

  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [error, setError] = useState<string | null>(null);
  const [busyStart, setBusyStart] = useState(false);
  const [showLab, setShowLab] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [buyingKey, setBuyingKey] = useState<UpgradeKey | null>(null);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [pointsEarned, setPointsEarned] = useState<number | null>(null);

  const activeUserRef = useRef(username);
  const activeCharRef = useRef(character);
  const activeStageRef = useRef(stageId);
  activeUserRef.current = username;
  activeCharRef.current = character;
  activeStageRef.current = stageId;

  const handleMatchEnd = useCallback(
    async (won: boolean, score: number, roundsCleared: number, maxCombo: number) => {
      const check = validateUsername(activeUserRef.current);
      if (!check.ok) return;
      try {
        const res = await submitScore({
          username: check.username,
          character: activeCharRef.current,
          score,
          roundsCleared,
          maxCombo,
          won,
        });
        setProfile(res.profile);
        setLeaderboard(res.leaderboard);
        setPointsEarned(res.pointsEarned);
      } catch {
        // Keep UI smooth if offline
      }
    },
    []
  );

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    document.body.dataset.state = 'title';

    const engine = new AnimeFighterEngine(
      mount,
      activeCharRef.current,
      activeStageRef.current,
      DEFAULT_UPGRADES,
      (snap) => setHud(snap),
      handleMatchEnd
    );
    engineRef.current = engine;

    fetchLeaderboard()
      .then((entries) => setLeaderboard(entries))
      .catch(() => {});

    const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';
    const check = validateUsername(activeUserRef.current);
    if (check.ok) {
      syncProfile(check.username, activeCharRef.current)
        .then((res) => {
          setProfile(res.profile);
          setLeaderboard(res.leaderboard);
          engine.setSelection(activeCharRef.current, activeStageRef.current, res.profile.upgrades);
          if (autostart) {
            engine.startNewMatch(activeCharRef.current, activeStageRef.current, res.profile.upgrades);
          }
        })
        .catch(() => {
          if (autostart) engine.startNewMatch(activeCharRef.current, activeStageRef.current, DEFAULT_UPGRADES);
        });
    } else if (autostart) {
      const demo = 'Fighter_01';
      setUsername(demo);
      activeUserRef.current = demo;
      engine.startNewMatch(activeCharRef.current, activeStageRef.current, DEFAULT_UPGRADES);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMatchEnd]);

  const handleCharacterChange = (next: CharacterId) => {
    setCharacter(next);
    try {
      localStorage.setItem(STORAGE_CHAR_KEY, next);
    } catch {
      // ignore
    }
    engineRef.current?.setSelection(next, stageId, profile?.upgrades ?? DEFAULT_UPGRADES);
  };

  const handleStageChange = (next: StageId) => {
    setStageId(next);
    try {
      localStorage.setItem(STORAGE_STAGE_KEY, next);
    } catch {
      // ignore
    }
    engineRef.current?.setSelection(character, next, profile?.upgrades ?? DEFAULT_UPGRADES);
  };

  const handleStart = async () => {
    const check = validateUsername(username);
    if (!check.ok) {
      setError(check.error ?? 'Enter a valid username.');
      return;
    }
    setError(null);
    setBusyStart(true);
    setPointsEarned(null);
    try {
      localStorage.setItem(STORAGE_USER_KEY, check.username);
      localStorage.setItem(STORAGE_CHAR_KEY, character);
      localStorage.setItem(STORAGE_STAGE_KEY, stageId);
    } catch {
      // ignore
    }
    setUsername(check.username);

    try {
      const res = await syncProfile(check.username, character);
      setProfile(res.profile);
      setLeaderboard(res.leaderboard);
      engineRef.current?.startNewMatch(character, stageId, res.profile.upgrades);
    } catch {
      engineRef.current?.startNewMatch(character, stageId, profile?.upgrades ?? DEFAULT_UPGRADES);
    } finally {
      setBusyStart(false);
    }
  };

  const handleOpenLab = async () => {
    setUpgradeError(null);
    const check = validateUsername(username);
    if (check.ok && !profile) {
      try {
        const res = await syncProfile(check.username, character);
        setProfile(res.profile);
        setLeaderboard(res.leaderboard);
      } catch {
        // ignore
      }
    }
    setShowLab(true);
  };

  const handleOpenBoard = async () => {
    try {
      const entries = await fetchLeaderboard();
      setLeaderboard(entries);
    } catch {
      // ignore
    }
    setShowBoard(true);
  };

  const handleBuyUpgrade = async (key: UpgradeKey) => {
    const check = validateUsername(username || profile?.username || '');
    if (!check.ok) {
      setUpgradeError('Enter a username first.');
      return;
    }
    setBuyingKey(key);
    setUpgradeError(null);
    try {
      const res = await purchaseUpgrade(check.username, key);
      setProfile(res.profile);
      engineRef.current?.setSelection(character, stageId, res.profile.upgrades);
    } catch (err) {
      setUpgradeError(err instanceof Error ? err.message : 'Upgrade failed.');
    } finally {
      setBuyingKey(null);
    }
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#14101a]">
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 h-full w-full"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          username={username}
          character={character}
          stageId={stageId}
          error={error}
          profile={profile}
          busy={busyStart}
          onUsernameChange={(val) => {
            setUsername(val);
            if (error) setError(null);
          }}
          onCharacterChange={handleCharacterChange}
          onStageChange={handleStageChange}
          onStart={handleStart}
          onOpenUpgrades={handleOpenLab}
          onOpenLeaderboard={handleOpenBoard}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HudOverlay
          hud={hud}
          username={profile?.username || username}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTogglePause={() => engineRef.current?.togglePause()}
          onTriggerMove={(slot) => engineRef.current?.triggerMoveFromUi(slot)}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'defeat') &&
        !showLab &&
        !showBoard && (
          <StatusModal
            mode={hud.phase}
            score={hud.score}
            round={hud.round}
            maxCombo={hud.maxCombo}
            pointsEarned={pointsEarned}
            onPrimary={() => {
              setPointsEarned(null);
              if (hud.phase === 'paused') engineRef.current?.togglePause();
              else engineRef.current?.startNewMatch(character, stageId, profile?.upgrades ?? DEFAULT_UPGRADES);
            }}
            onRestart={() =>
              engineRef.current?.startNewMatch(character, stageId, profile?.upgrades ?? DEFAULT_UPGRADES)
            }
            onOpenLab={handleOpenLab}
            onOpenBoard={handleOpenBoard}
            onTitle={() => engineRef.current?.returnToTitle()}
          />
        )}

      {showLab && (
        <UpgradesModal
          profile={profile}
          busyKey={buyingKey}
          error={upgradeError}
          onBuy={handleBuyUpgrade}
          onClose={() => setShowLab(false)}
        />
      )}

      {showBoard && (
        <LeaderboardModal
          entries={leaderboard}
          activeUsername={profile?.username || username}
          onClose={() => setShowBoard(false)}
        />
      )}
    </main>
  );
}
