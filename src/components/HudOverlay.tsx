import { Pause, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { HudSnapshot } from '../game/engine';
import { CHARACTERS, MOVES, type MoveSlot } from '../game/rules';

interface HudOverlayProps {
  hud: HudSnapshot;
  username: string;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onTriggerMove: (slot: MoveSlot) => void;
}

const ACTION_SLOTS: MoveSlot[] = ['light', 'heavy', 'ex', 'pull', 'ult', 'dash'];

export function HudOverlay({
  hud,
  username,
  onToggleMute,
  onTogglePause,
  onTriggerMove,
}: HudOverlayProps) {
  const [pGhost, setPGhost] = useState(hud.playerHp);
  const [rGhost, setRGhost] = useState(hud.rivalHp);

  useEffect(() => {
    const id = window.setTimeout(() => setPGhost(hud.playerHp), 260);
    return () => window.clearTimeout(id);
  }, [hud.playerHp]);

  useEffect(() => {
    const id = window.setTimeout(() => setRGhost(hud.rivalHp), 260);
    return () => window.clearTimeout(id);
  }, [hud.rivalHp]);

  const pPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const pGhostPct = Math.max(pPct, Math.min(100, (pGhost / Math.max(1, hud.playerMaxHp)) * 100));
  const rPct = Math.max(0, Math.min(100, (hud.rivalHp / Math.max(1, hud.rivalMaxHp)) * 100));
  const rGhostPct = Math.max(rPct, Math.min(100, (rGhost / Math.max(1, hud.rivalMaxHp)) * 100));

  const pPal = CHARACTERS[hud.playerChar].palette;
  const rPal = CHARACTERS[hud.rivalChar].palette;
  const moves = MOVES[hud.playerChar];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 overflow-hidden">
      {/* Crisp Anime Impact Flash Frame on Heavy Hits & Ultimates (behind HUD & callouts) */}
      {hud.impactFlash && (
        <div
          className="fixed inset-0 z-0 bg-white/42"
          style={{ mixBlendMode: 'screen' }}
        />
      )}

      {/* Radial Modern Anime Speed Lines Overlay */}
      {hud.speedLines > 0.08 && (
        <svg
          className="fixed inset-0 h-full w-full z-0"
          viewBox="0 0 1000 600"
          preserveAspectRatio="none"
          style={{ opacity: Math.min(0.85, hud.speedLines * 0.72) }}
        >
          <g stroke={hud.timeDilated ? '#2BE4FF' : '#FFFFFF'} strokeWidth="2.5">
            {Array.from({ length: 28 }).map((_, i) => {
              const a = (i / 28) * Math.PI * 2;
              const x1 = 500 + Math.cos(a) * 280;
              const y1 = 300 + Math.sin(a) * 195;
              const x2 = 500 + Math.cos(a) * 620;
              const y2 = 300 + Math.sin(a) * 440;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={i % 3 === 0 ? 4 : 2} />;
            })}
          </g>
        </svg>
      )}

      {/* Subtle Time Dilation Edge Glow */}
      {hud.timeDilated && (
        <div
          className="fixed inset-0 z-0 border-[4px] border-[#2be4ff]/70"
          style={{ boxShadow: 'inset 0 0 90px rgba(91, 46, 255, 0.35)' }}
        />
      )}

      {/* TOP SYMMETRICAL FIGHTING BAR + TINY ALWAYS-OPEN CONTROL GUIDE */}
      <div className="relative z-10 flex flex-col gap-1.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
          {/* Player Health Bar (Left) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between px-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="font-anime ink-stroke-sm text-lg sm:text-2xl leading-none tracking-wide truncate"
                  style={{ color: pPal.energy }}
                >
                  {username || CHARACTERS[hud.playerChar].name}
                </span>
                <div className="flex gap-1">
                  {[0, 1].map((i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rotate-45 border border-[#14101a] ${
                        i < hud.playerWins ? 'bg-[#d9a441]' : 'bg-[#2a243b]'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <span className="font-hud tabular-nums text-xs sm:text-sm font-extrabold text-white ink-stroke-sm">
                {hud.playerHp}
              </span>
            </div>
            <div className="slash-plate relative h-4 sm:h-5 w-full overflow-hidden border-2 border-[#14101a] bg-[#1b1628]">
              <div
                className="absolute inset-y-0 left-0 bg-[#fde68a] transition-all duration-300"
                style={{ width: `${pGhostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 transition-all duration-75"
                style={{ width: `${pPct}%`, backgroundColor: pPal.energy }}
              />
            </div>
          </div>

          {/* Central Brass 99s Round Clock */}
          <div className="anime-panel flex flex-col items-center justify-center rounded px-3 py-1 min-w-[68px]">
            <span className="font-hud text-[9px] font-extrabold uppercase tracking-widest text-[#d9a441] leading-none">
              R{hud.round}
            </span>
            <span className="font-anime tabular-nums text-3xl leading-none text-white">
              {hud.roundTimer}
            </span>
          </div>

          {/* Rival Health Bar (Right) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between px-1">
              <span className="font-hud tabular-nums text-xs sm:text-sm font-extrabold text-white ink-stroke-sm">
                {hud.rivalHp}
              </span>
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex gap-1">
                  {[0, 1].map((i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rotate-45 border border-[#14101a] ${
                        i < hud.rivalWins ? 'bg-[#d63838]' : 'bg-[#2a243b]'
                      }`}
                    />
                  ))}
                </div>
                <span
                  className="font-anime ink-stroke-sm text-lg sm:text-2xl leading-none tracking-wide truncate"
                  style={{ color: rPal.energy }}
                >
                  {CHARACTERS[hud.rivalChar].name.toUpperCase()}
                </span>
              </div>
            </div>
            <div className="slash-plate relative h-4 sm:h-5 w-full overflow-hidden border-2 border-[#14101a] bg-[#1b1628]">
              <div
                className="absolute inset-y-0 right-0 bg-[#fca5a5] transition-all duration-300"
                style={{ width: `${rGhostPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 transition-all duration-75"
                style={{ width: `${rPct}%`, backgroundColor: rPal.energy }}
              />
            </div>
          </div>
        </div>

        {/* Sub-row: Score/Combo Badge (Left) + Always-Open Tiny Control Guide & Utility Buttons (Right) */}
        <div className="flex items-start justify-between pt-0.5">
          <div className="flex items-center gap-2">
            <div className="anime-panel-dark slash-plate-sm flex items-baseline gap-1.5 px-2.5 py-0.5">
              <span className="font-hud text-[10px] font-bold uppercase text-[#d9a441]">SCORE</span>
              <span
                data-testid="hud-score"
                className="font-hud tabular-nums text-lg font-extrabold leading-none text-white"
              >
                {hud.score}
              </span>
            </div>
            {hud.comboHits >= 2 && (
              <div className="slash-plate-sm border border-[#14101a] bg-[#ff7a18] px-2.5 py-0.5">
                <span className="font-anime text-xl leading-none text-[#14101a]">
                  {hud.comboHits} HIT!
                </span>
              </div>
            )}
            {hud.blocking && (
              <div className="slash-plate-sm bg-[#2be4ff] px-2 py-0.5 font-hud text-xs font-extrabold uppercase text-[#14101a]">
                GUARD
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="anime-btn flex h-7 w-7 items-center justify-center rounded bg-[#1d182b] text-[#f4f1ea]"
              >
                {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause game"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                className="anime-btn flex h-7 w-7 items-center justify-center rounded bg-[#d9a441] text-[#14101a]"
              >
                <Pause className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>

            {/* Always-Open Tiny Control Guide (Top Right) */}
            <aside
              aria-label="Controls guide"
              data-testid="control-guide"
              className="anime-panel-dark rounded px-2.5 py-1.5 text-[10px] leading-tight text-[#e4e7ec] w-[166px]"
            >
              <div className="font-hud mb-0.5 border-b border-[#d9a441]/40 pb-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#d9a441]">
                Controls
              </div>
              <div className="grid grid-cols-[54px_1fr] gap-x-1 gap-y-0.5 font-hud text-[10.5px]">
                <kbd className="font-extrabold text-[#2be4ff]">WASD</kbd>
                <span>Move · Mouse Aim</span>
                <kbd className="font-extrabold text-[#ff7a18]">LMB / J</kbd>
                <span>Melee Combo</span>
                <kbd className="font-extrabold text-[#ff7a18]">RMB / L</kbd>
                <span>{moves.heavy.name.split(' ')[0]} Law</span>
                <kbd className="font-extrabold text-[#d9a441]">Q / U</kbd>
                <span>EX (100%)</span>
                <kbd className="font-extrabold text-[#a78bfa]">F / K</kbd>
                <span>Pull / Freeze</span>
                <kbd className="font-extrabold text-[#f43f5e]">E / I</kbd>
                <span>ULT (300%)</span>
                <kbd className="font-extrabold text-[#e4e7ec]">SPACE</kbd>
                <span>Flash Step</span>
                <kbd className="font-extrabold text-[#2be4ff]">SHIFT</kbd>
                <span>Guard</span>
                <kbd className="font-extrabold text-[#d9a441]">ESC / P</kbd>
                <span>Pause</span>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Train Hazard Warning Banner (Stage 2) */}
      {hud.trainWarning && (
        <div className="fixed left-1/2 top-[22%] -translate-x-1/2 slash-plate bg-[#ff7a18] border-2 border-[#14101a] px-4 py-1 z-20">
          <span className="font-anime text-2xl tracking-widest text-[#14101a]">
            ⚠ FREIGHT TRAIN INCOMING!
          </span>
        </div>
      )}

      {/* Angled Anime Law Callout + Physics Micro-Caption */}
      {hud.callout && (
        <div
          key={hud.callout.id}
          className="animate-callout fixed left-1/2 top-[18%] z-20 flex flex-col items-center pointer-events-none"
        >
          <span
            className="font-anime ink-stroke text-4xl sm:text-5xl leading-none tracking-wider"
            style={{ color: hud.callout.color }}
          >
            {hud.callout.text}
          </span>
          <div className="mt-1 flex items-center gap-2 rounded border border-[#d9a441] bg-[#14101a]/92 px-2.5 py-0.5">
            <span className="font-hud text-xs font-extrabold tracking-widest text-[#2be4ff]">
              {hud.callout.equation}
            </span>
            <span className="hidden sm:inline font-hud text-[11px] font-semibold text-[#e4e7ec]">
              · {hud.callout.caption}
            </span>
          </div>
        </div>
      )}

      {/* BOTTOM BAR: 3-Bar Segmented Super Meter + Clickable Stylized Moves */}
      <div className="relative z-10 flex flex-col items-center gap-1.5">
        {/* 3-Bar Super Meter (0..300%) */}
        <div className="flex items-center gap-1.5 w-[min(92vw,390px)]">
          <span className="font-hud text-[10px] font-extrabold uppercase tracking-tight text-[#d9a441] ink-stroke-sm shrink-0">
            SUPER
          </span>
          <div className="grid flex-1 grid-cols-3 gap-1">
            {[0, 1, 2].map((barIdx) => {
              const fill = Math.max(0, Math.min(100, hud.meter - barIdx * 100));
              return (
                <div
                  key={barIdx}
                  className="slash-plate-sm h-3 overflow-hidden border border-[#d9a441]/80 bg-[#14101a]"
                >
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      width: `${fill}%`,
                      backgroundColor: fill >= 100 ? (barIdx === 2 ? '#d63838' : pPal.energy) : '#5b2eff',
                    }}
                  />
                </div>
              );
            })}
          </div>
          <span className="font-hud tabular-nums text-xs font-extrabold text-white ink-stroke-sm w-9 text-right">
            {hud.meter}%
          </span>
        </div>

        {/* Action Move Strip */}
        <div className="pointer-events-auto flex flex-wrap justify-center gap-1.5">
          {ACTION_SLOTS.map((slot) => {
            const m = moves[slot];
            const cd = hud.cooldowns[slot];
            const locked = hud.meter < m.meterCost;
            const ready = cd <= 0 && !locked;
            return (
              <button
                key={slot}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerMove(slot);
                }}
                aria-label={`${m.name} (${m.keyLabel})`}
                className={`anime-btn slash-plate-sm flex flex-col items-start px-2.5 py-1 text-left min-w-[78px] sm:min-w-[96px] ${
                  ready ? 'bg-[#171224] text-[#f4f1ea]' : 'bg-[#0e0b16] text-[#7c748f]'
                }`}
                style={{ borderTop: `2.5px solid ${ready ? m.color : '#322b45'}` }}
              >
                <div className="flex w-full items-center justify-between gap-1 text-[9px] font-hud font-extrabold">
                  <span style={{ color: m.color }}>{m.keyLabel}</span>
                  <span className="tabular-nums">
                    {cd > 0 ? `${cd.toFixed(1)}s` : m.meterCost > 0 ? `${m.meterCost}%` : ''}
                  </span>
                </div>
                <span className="font-hud text-[11px] font-extrabold leading-tight truncate max-w-[92px]">
                  {m.name.split(' ')[0]} {m.slot === 'ult' ? 'ULT' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
