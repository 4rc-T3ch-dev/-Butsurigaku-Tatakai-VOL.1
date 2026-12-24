import { ArrowUpCircle, FlaskConical, Play, RotateCcw, Trophy, X } from 'lucide-react';
import {
  UPGRADE_DEFS,
  getUpgradeCost,
  type LeaderboardEntry,
  type PlayerProfile,
  type UpgradeKey,
} from '../game/rules';

interface UpgradesModalProps {
  profile: PlayerProfile | null;
  busyKey: UpgradeKey | null;
  error: string | null;
  onBuy: (key: UpgradeKey) => void;
  onClose: () => void;
}

export function UpgradesModal({ profile, busyKey, error, onBuy, onClose }: UpgradesModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#09070e]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Theory Lab Upgrades"
    >
      <div className="anime-panel w-[min(95vw,560px)] max-h-[88vh] overflow-y-auto rounded-md p-5 text-[#f4f1ea]">
        <div className="flex items-center justify-between border-b-2 border-[#d9a441]/50 pb-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-6 w-6 text-[#2be4ff]" />
            <h2 className="font-anime text-3xl leading-none tracking-wider text-white">THEORY LAB</h2>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="slash-plate-sm bg-[#272038] border border-[#d9a441] px-3 py-1">
              <span className="font-hud text-[11px] font-bold uppercase text-[#d9a441]">PTS </span>
              <span className="font-hud tabular-nums text-lg font-extrabold text-white">
                {profile?.points ?? 0}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Theory Lab"
              className="anime-btn flex h-8 w-8 items-center justify-center rounded bg-[#272038] text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!profile && (
          <p className="mt-4 rounded border border-[#d9a441] bg-[#241e33] p-3 text-sm font-bold text-[#f7d894]">
            Enter a username on the Title Screen to unlock persistent theory upgrades.
          </p>
        )}

        {error && (
          <p role="alert" className="mt-3 text-xs font-bold text-[#ff6b6b]">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {UPGRADE_DEFS.map((def) => {
            const level = profile?.upgrades[def.key] ?? 0;
            const maxed = level >= def.maxLevel;
            const cost = getUpgradeCost(def.key, level);
            const canAfford = Boolean(profile) && !maxed && (profile?.points ?? 0) >= cost;

            return (
              <div
                key={def.key}
                className="flex items-center justify-between gap-3 rounded border border-[#3c3654] bg-[#1a1529] px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="slash-plate-sm px-2 py-0.5 font-hud text-xs font-extrabold text-[#14101a]"
                      style={{ backgroundColor: def.color }}
                    >
                      {def.equation}
                    </span>
                    <span className="font-hud text-base font-extrabold uppercase tracking-wide text-white">
                      {def.title}
                    </span>
                    <span className="font-hud text-xs font-bold text-[#94a3b8]">
                      LV {level}/{def.maxLevel} · {def.effectLabel(level)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#b8b0cc]">{def.description}</p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford || busyKey === def.key}
                  onClick={() => onBuy(def.key)}
                  className="anime-btn slash-plate-sm flex shrink-0 items-center gap-1.5 bg-[#d9a441] px-3 py-2 font-hud text-sm font-extrabold uppercase text-[#14101a]"
                >
                  <ArrowUpCircle className="h-4 w-4" />
                  <span>{maxed ? 'MAX' : `${cost} PTS`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  activeUsername: string;
  onClose: () => void;
}

export function LeaderboardModal({ entries, activeUsername, onClose }: LeaderboardModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#09070e]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global Scoreboard"
    >
      <div className="anime-panel w-[min(95vw,540px)] max-h-[85vh] overflow-y-auto rounded-md p-5 text-[#f4f1ea]">
        <div className="flex items-center justify-between border-b-2 border-[#d9a441]/50 pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-[#d9a441]" />
            <h2 className="font-anime text-3xl leading-none tracking-wider text-white">SCOREBOARD</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Scoreboard"
            className="anime-btn flex h-8 w-8 items-center justify-center rounded bg-[#272038] text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <table className="mt-3 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#d9a441]/40 font-hud text-xs uppercase tracking-wider text-[#d9a441]">
              <th className="py-1.5 pr-2">#</th>
              <th className="py-1.5 pr-2">Scientist</th>
              <th className="py-1.5 pr-2">Fighter</th>
              <th className="py-1.5 pr-2 text-right">Round</th>
              <th className="py-1.5 text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, i) => {
              const isMe =
                activeUsername &&
                entry.username.toLowerCase() === activeUsername.toLowerCase();
              return (
                <tr
                  key={entry.username}
                  className={`border-b border-white/10 ${isMe ? 'bg-[#d9a441]/15 font-bold' : ''}`}
                >
                  <td className="py-2 pr-2 font-hud tabular-nums font-extrabold text-[#d9a441]">
                    {entry.rank ?? i + 1}
                  </td>
                  <td className="py-2 pr-2 font-bold text-white truncate max-w-[160px]">
                    {entry.username}
                  </td>
                  <td className="py-2 pr-2">
                    <span
                      className={`slash-plate-sm px-2 py-0.5 font-hud text-[10px] font-extrabold uppercase text-[#14101a] ${
                        entry.character === 'newton' ? 'bg-[#ff7a18]' : 'bg-[#2be4ff]'
                      }`}
                    >
                      {entry.character}
                    </span>
                  </td>
                  <td className="py-2 pr-2 text-right font-hud tabular-nums font-bold text-[#cfc8dc]">
                    R{entry.bestRound}
                  </td>
                  <td className="py-2 text-right font-hud tabular-nums text-base font-extrabold text-white">
                    {entry.highScore}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface StatusModalProps {
  mode: 'paused' | 'victory' | 'defeat';
  score: number;
  round: number;
  maxCombo: number;
  pointsEarned: number | null;
  onPrimary: () => void;
  onRestart: () => void;
  onOpenLab: () => void;
  onOpenBoard: () => void;
  onTitle: () => void;
}

export function StatusModal({
  mode,
  score,
  round,
  maxCombo,
  pointsEarned,
  onPrimary,
  onRestart,
  onOpenLab,
  onOpenBoard,
  onTitle,
}: StatusModalProps) {
  const title =
    mode === 'paused' ? 'PAUSED' : mode === 'victory' ? 'VICTORY' : 'DEFEATED';
  const bannerColor =
    mode === 'paused' ? '#d9a441' : mode === 'victory' ? '#2be4ff' : '#d63838';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#09070e]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="anime-panel w-[min(92vw,420px)] rounded-md p-5 text-[#f4f1ea]">
        <div
          className="slash-plate mb-4 py-2 text-center"
          style={{ backgroundColor: bannerColor }}
        >
          <h2 className="font-anime ink-stroke-sm text-4xl leading-none tracking-widest text-white">
            {title}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-[#3c3654] bg-[#1a1529] p-2">
            <div className="font-hud text-[10px] font-bold uppercase text-[#d9a441]">Score</div>
            <div className="font-hud tabular-nums text-2xl font-extrabold text-white">{score}</div>
          </div>
          <div className="rounded border border-[#3c3654] bg-[#1a1529] p-2">
            <div className="font-hud text-[10px] font-bold uppercase text-[#2be4ff]">Round</div>
            <div className="font-hud tabular-nums text-2xl font-extrabold text-white">R{round}</div>
          </div>
          <div className="rounded border border-[#3c3654] bg-[#1a1529] p-2">
            <div className="font-hud text-[10px] font-bold uppercase text-[#ff7a18]">Max Combo</div>
            <div className="font-hud tabular-nums text-2xl font-extrabold text-white">{maxCombo}x</div>
          </div>
        </div>

        {mode !== 'paused' && pointsEarned !== null && (
          <div className="mt-3 rounded border border-[#d9a441] bg-[#272038] py-1.5 text-center font-hud text-sm font-extrabold uppercase tracking-wider text-[#d9a441]">
            +{pointsEarned} Research Points Earned
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onPrimary}
            className="anime-btn slash-plate-sm flex items-center justify-center gap-2 bg-[#d63838] py-2.5 font-anime text-2xl tracking-widest text-white"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>
              {mode === 'paused' ? 'RESUME' : 'REMATCH'}
            </span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onOpenLab}
              className="anime-btn flex items-center justify-center gap-1 rounded bg-[#5b2eff] py-2 font-hud text-xs font-extrabold uppercase text-white"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Lab</span>
            </button>
            <button
              type="button"
              onClick={onOpenBoard}
              className="anime-btn flex items-center justify-center gap-1 rounded bg-[#d9a441] py-2 font-hud text-xs font-extrabold uppercase text-[#14101a]"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Rank</span>
            </button>
            <button
              type="button"
              onClick={mode === 'paused' ? onRestart : onTitle}
              className="anime-btn flex items-center justify-center gap-1 rounded bg-[#272038] py-2 font-hud text-xs font-extrabold uppercase text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{mode === 'paused' ? 'Restart' : 'Title'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
