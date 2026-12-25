import { FlaskConical, Play, Trophy } from 'lucide-react';
import { STAGES, type CharacterId, type PlayerProfile, type StageId } from '../game/rules';

interface TitleOverlayProps {
  username: string;
  character: CharacterId;
  stageId: StageId;
  error: string | null;
  profile: PlayerProfile | null;
  busy: boolean;
  onUsernameChange: (val: string) => void;
  onCharacterChange: (char: CharacterId) => void;
  onStageChange: (stage: StageId) => void;
  onStart: () => void;
  onOpenUpgrades: () => void;
  onOpenLeaderboard: () => void;
}

export function TitleOverlay({
  username,
  character,
  stageId,
  error,
  profile,
  busy,
  onUsernameChange,
  onCharacterChange,
  onStageChange,
  onStart,
  onOpenUpgrades,
  onOpenLeaderboard,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Sharp Modern Anime Title Crest */}
      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 760 112"
          className="w-[min(92vw,560px)] drop-shadow-[0_6px_0_#0b0812]"
          role="img"
          aria-label="Gravity vs Spacetime"
        >
          <polygon points="18,48 160,18 148,72 52,86" fill="#FF7A18" />
          <polygon points="742,48 600,18 612,72 708,86" fill="#2BE4FF" />
          <polygon
            points="96,10 664,10 640,94 120,94"
            fill="#14101A"
            stroke="#D9A441"
            strokeWidth="4"
          />
          <line x1="115" y1="74" x2="635" y2="74" stroke="#2BE4FF" strokeWidth="2.5" opacity="0.7" />
          <text
            x="380"
            y="63"
            textAnchor="middle"
            fontFamily="Bangers, sans-serif"
            fontSize="54"
            letterSpacing="3"
            fill="#F7F4EC"
          >
            GRAVITY <tspan fill="#FF7A18">VS.</tspan> <tspan fill="#2BE4FF">SPACETIME</tspan>
          </text>
          <text
            x="380"
            y="88"
            textAnchor="middle"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="14"
            letterSpacing="5"
            fill="#D9A441"
          >
            NEWTON  ·  EINSTEIN  ·  ANIME ARENA FIGHTER
          </text>
        </svg>
      </div>

      {/* Bottom Compact Dark-Obsidian Battle Select Dock leaving the tall hero clash clear */}
      <div className="flex flex-col items-center gap-2.5">
        <div className="pointer-events-auto anime-panel w-[min(95vw,680px)] rounded-md px-4 py-3 text-[#f4f1ea]">
          <div className="grid grid-cols-1 md:grid-cols-[1.1fr_1fr] gap-3 items-end">
            {/* Left column: Username + Fighter Select */}
            <div className="flex flex-col gap-2">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label
                    htmlFor="player-username"
                    className="font-hud mb-0.5 block text-[11px] font-extrabold tracking-widest uppercase text-[#d9a441]"
                  >
                    Challenger Name
                  </label>
                  <input
                    id="player-username"
                    type="text"
                    maxLength={16}
                    value={username}
                    onChange={(e) => onUsernameChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onStart();
                      }
                    }}
                    placeholder="Enter username..."
                    className="w-full rounded border-2 border-[#3c3654] bg-[#0b0912] px-2.5 py-1.5 text-sm font-bold text-white outline-none placeholder:text-slate-500 focus:border-[#2be4ff]"
                  />
                </div>
                {profile && (
                  <div className="slash-plate-sm bg-[#272038] border border-[#d9a441] px-2.5 py-1 text-right">
                    <span className="font-hud block text-[9px] font-bold uppercase text-[#d9a441] leading-none">
                      PTS
                    </span>
                    <span className="font-hud tabular-nums text-base font-extrabold leading-tight text-white">
                      {profile.points}
                    </span>
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="text-[11px] font-bold text-[#ff6b6b]">
                  {error}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onCharacterChange('newton')}
                  aria-pressed={character === 'newton'}
                  className={`anime-btn slash-plate-sm flex flex-col items-start px-3 py-1.5 text-left ${
                    character === 'newton'
                      ? 'bg-[#ff7a18] text-[#14101a]'
                      : 'bg-[#1f1a2e] text-[#cfc8dc]'
                  }`}
                >
                  <span className="font-anime text-lg leading-none">ISAAC NEWTON</span>
                  <span className="font-hud text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                    1050 HP · Rushdown
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onCharacterChange('einstein')}
                  aria-pressed={character === 'einstein'}
                  className={`anime-btn slash-plate-sm flex flex-col items-start px-3 py-1.5 text-left ${
                    character === 'einstein'
                      ? 'bg-[#2be4ff] text-[#14101a]'
                      : 'bg-[#1f1a2e] text-[#cfc8dc]'
                  }`}
                >
                  <span className="font-anime text-lg leading-none">ALBERT EINSTEIN</span>
                  <span className="font-hud text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                    950 HP · Speed / Time
                  </span>
                </button>
              </div>
            </div>

            {/* Right column: 4-Stage Selector + Fight CTA */}
            <div className="flex flex-col gap-2">
              <div>
                <span className="font-hud mb-0.5 block text-[11px] font-extrabold tracking-widest uppercase text-[#2be4ff]">
                  Arena Stage
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {STAGES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onStageChange(st.id)}
                      aria-pressed={stageId === st.id}
                      className={`anime-btn rounded px-2 py-1 text-left font-hud text-xs font-extrabold uppercase tracking-wide truncate ${
                        stageId === st.id
                          ? 'bg-[#d9a441] text-[#14101a]'
                          : 'bg-[#1d182b] text-[#b8b0cc]'
                      }`}
                    >
                      {st.shortName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-start="true"
                  disabled={busy}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onStart();
                  }}
                  className="anime-btn slash-plate-sm flex flex-1 items-center justify-center gap-1.5 bg-[#d63838] py-2 font-anime text-2xl tracking-widest text-white"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>{busy ? 'LOADING' : 'FIGHT!'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenUpgrades}
                  aria-label="Open Theory Lab upgrades"
                  className="anime-btn flex h-[42px] items-center gap-1 rounded bg-[#5b2eff] px-2.5 font-hud text-xs font-extrabold uppercase text-white"
                >
                  <FlaskConical className="h-4 w-4" />
                  <span>Lab</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  aria-label="Open Scoreboard"
                  className="anime-btn flex h-[42px] items-center gap-1 rounded bg-[#d9a441] px-2.5 font-hud text-xs font-extrabold uppercase text-[#14101a]"
                >
                  <Trophy className="h-4 w-4" />
                  <span>Rank</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <p className="font-hud rounded bg-[#0c0914]/88 px-3 py-0.5 text-[11px] font-bold tracking-widest uppercase text-[#e4e7ec]">
          A/D Move · W Jump · Mouse Aim · LMB/J Melee Combo · RMB/L Heavy Law · Q/U EX · F/K Pull · E/I Ultimate · Space Flash Step · Shift Guard
        </p>
      </div>
    </div>
  );
}
