import { drawAnimeFighter, type FighterAnim } from './animeSprite';
import {
  drawBeamStream,
  drawClashStarburst,
  drawClockSphere,
  drawDustPlume,
  drawFloorCrack,
  drawLightningBolt,
  drawMarbleDebris,
  drawRadialSpeedLines,
  drawSpark,
  type DebrisShard,
  type DustPuff,
  type EnergySpark,
  type FloorCrack,
} from './animeVfx';
import { SoundEngine } from './audio';
import {
  CHARACTERS,
  MAX_METER,
  MOVES,
  ROUNDS_TO_WIN,
  ROUND_TIME_SECONDS,
  computeComboMultiplier,
  computeHitDamage,
  computeRivalConfig,
  deriveStats,
  type CharacterId,
  type DerivedStats,
  type MoveSlot,
  type StageId,
  type UpgradeLevels,
} from './rules';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface CalloutData {
  id: number;
  text: string;
  equation: string;
  caption: string;
  color: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  playerHp: number;
  playerMaxHp: number;
  rivalHp: number;
  rivalMaxHp: number;
  meter: number;
  roundTimer: number;
  round: number;
  playerWins: number;
  rivalWins: number;
  score: number;
  comboHits: number;
  maxCombo: number;
  cooldowns: Record<MoveSlot, number>;
  callout: CalloutData | null;
  playerChar: CharacterId;
  rivalChar: CharacterId;
  stageId: StageId;
  muted: boolean;
  impactFlash: boolean;
  speedLines: number;
  timeDilated: boolean;
  trainWarning: boolean;
  blocking: boolean;
}

interface FighterBody {
  id: CharacterId;
  x: number; // logical world width 0..1440 (stage spans 120..1320)
  y: number; // offset <= 0 above ground (0 = on floor)
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  meter: number;
  anim: FighterAnim;
  animTimer: number;
  animDuration: number;
  comboStep: number;
  comboWindow: number;
  cooldowns: Record<MoveSlot, number>;
  hitstun: number;
  hitFlash: number;
  invuln: number;
  blocking: boolean;
  activeBeamTimer: number;
  activeBeamTheme: 'violet' | 'amber';
  activeBeamAngle: number;
  attackChecked: boolean;
  dashTimer: number;
}

interface Afterimage {
  id: CharacterId;
  x: number;
  y: number;
  facing: 1 | -1;
  anim: FighterAnim;
  progress: number;
  life: number;
  maxLife: number;
}

const LOGICAL_W = 1440;
const LOGICAL_H = 900;
const GROUND_Y = 748;
const STAGE_LEFT = 128;
const STAGE_RIGHT = 1312;
const GRAVITY = 2150;

export class AnimeFighterEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio = new SoundEngine();

  private bgColonnade = new Image();
  private bgClash = new Image();
  private bgColonnadeLoaded = false;
  private bgClashLoaded = false;

  private phase: GamePhase = 'title';
  private playerChar: CharacterId;
  private rivalChar: CharacterId;
  private stageId: StageId;
  private upgrades: UpgradeLevels;
  private playerStats: DerivedStats;

  private onHud: (snap: HudSnapshot) => void;
  private onMatchEnd: (won: boolean, score: number, roundsCleared: number, maxCombo: number) => void;

  private player: FighterBody;
  private rival: FighterBody;

  private rafId = 0;
  private lastTs = 0;
  private time = 0;
  private hudAccum = 0;
  private round = 1;
  private roundTimer = ROUND_TIME_SECONDS;
  private playerWins = 0;
  private rivalWins = 0;
  private score = 0;
  private comboHits = 0;
  private maxCombo = 1;
  private comboDecay = 0;
  private hitstop = 0;
  private impactFlashTimer = 0;
  private speedLines = 0;
  private shake = 0;
  private clashArtTimer = 0; // blends full image_71ee0c31.png during huge attacks/ULTs!
  private timeDilationTimer = 0;
  private timeDilationPos = { x: 720, y: 600 };
  private trainTimer = 7.5;
  private trainX = -520;
  private trainActive = false;
  private trainWarning = false;
  private trainHitCooldown = 0;
  private roundTransition = 0;
  private calloutId = 0;
  private callout: CalloutData | null = null;
  private calloutTimer = 0;
  private rivalAiTimer = 0.9;
  private titleShowClash = true;
  private pointerAimY = 0;

  private dust: DustPuff[] = [];
  private debris: DebrisShard[] = [];
  private ambientShards: DebrisShard[] = [];
  private cracks: FloorCrack[] = [];
  private sparks: EnergySpark[] = [];
  private ghosts: Afterimage[] = [];

  private keys = new Set<string>();
  private keyDownBound: (e: KeyboardEvent) => void;
  private keyUpBound: (e: KeyboardEvent) => void;
  private resizeBound: () => void;
  private mouseDownBound: (e: MouseEvent) => void;
  private mouseMoveBound: (e: MouseEvent) => void;
  private ctxMenuBound: (e: MouseEvent) => void;

  constructor(
    container: HTMLElement,
    playerChar: CharacterId,
    stageId: StageId,
    upgrades: UpgradeLevels,
    onHud: (snap: HudSnapshot) => void,
    onMatchEnd: (won: boolean, score: number, roundsCleared: number, maxCombo: number) => void
  ) {
    this.container = container;
    this.playerChar = playerChar;
    this.rivalChar = playerChar === 'newton' ? 'einstein' : 'newton';
    this.stageId = stageId;
    this.upgrades = { ...upgrades };
    this.playerStats = deriveStats(playerChar, upgrades);
    this.onHud = onHud;
    this.onMatchEnd = onMatchEnd;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'block h-full w-full';
    this.canvas.style.touchAction = 'none';
    this.container.appendChild(this.canvas);
    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('2D Canvas context unavailable');
    this.ctx = context;

    // Preload the exact user-provided hand-painted anime artwork
    this.bgColonnade.onload = () => {
      this.bgColonnadeLoaded = true;
    };
    this.bgColonnade.src = '/assets/aistudio/colonnade_stage.png';

    this.bgClash.onload = () => {
      this.bgClashLoaded = true;
    };
    this.bgClash.src = '/assets/aistudio/image_71ee0c31.png';

    this.player = this.createFighter(playerChar, 520, 1, this.playerStats.maxHp);
    const rCfg = computeRivalConfig(1, this.rivalChar);
    this.rival = this.createFighter(this.rivalChar, 920, -1, rCfg.maxHp);

    // Ambient floating dust/debris is already richly painted into colonnade_stage.png

    this.keyDownBound = (e) => this.handleKeyDown(e);
    this.keyUpBound = (e) => this.keys.delete(e.code);
    this.resizeBound = () => this.resize();
    this.mouseDownBound = (e) => this.handleMouseDown(e);
    this.mouseMoveBound = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerAimY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.55) * 0.45;
    };
    this.ctxMenuBound = (e) => {
      if (this.phase === 'playing') e.preventDefault();
    };

    window.addEventListener('keydown', this.keyDownBound);
    window.addEventListener('keyup', this.keyUpBound);
    window.addEventListener('resize', this.resizeBound);
    this.canvas.addEventListener('mousedown', this.mouseDownBound);
    window.addEventListener('mousemove', this.mouseMoveBound);
    this.canvas.addEventListener('contextmenu', this.ctxMenuBound);

    this.resize();
    this.emitHud();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private createFighter(id: CharacterId, x: number, facing: 1 | -1, maxHp: number): FighterBody {
    return {
      id,
      x,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      hp: maxHp,
      maxHp,
      meter: 100,
      anim: 'idle',
      animTimer: 0,
      animDuration: 0.4,
      comboStep: 0,
      comboWindow: 0,
      cooldowns: { light: 0, heavy: 0, ex: 0, pull: 0, ult: 0, dash: 0 },
      hitstun: 0,
      hitFlash: 0,
      invuln: 0,
      blocking: false,
      activeBeamTimer: 0,
      activeBeamTheme: id === 'newton' ? 'amber' : 'violet',
      activeBeamAngle: 0,
      attackChecked: false,
      dashTimer: 0,
    };
  }

  private resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(w * dpr));
    this.canvas.height = Math.max(1, Math.round(h * dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  setSelection(char: CharacterId, stage: StageId, upgrades: UpgradeLevels) {
    this.playerChar = char;
    this.rivalChar = char === 'newton' ? 'einstein' : 'newton';
    this.stageId = stage;
    this.upgrades = { ...upgrades };
    this.playerStats = deriveStats(char, upgrades);
    this.titleShowClash = stage === 'colonnade' || stage === 'sundial';
    this.player.id = char;
    this.rival.id = this.rivalChar;
    this.emitHud();
  }

  startNewMatch(char: CharacterId, stage: StageId, upgrades: UpgradeLevels) {
    this.audio.unlock();
    this.playerChar = char;
    this.rivalChar = char === 'newton' ? 'einstein' : 'newton';
    this.stageId = stage;
    this.upgrades = { ...upgrades };
    this.playerStats = deriveStats(char, upgrades);

    this.round = 1;
    this.playerWins = 0;
    this.rivalWins = 0;
    this.score = 0;
    this.maxCombo = 1;
    this.comboHits = 0;
    this.comboDecay = 0;
    this.resetRound();
    this.setPhase('playing');
  }

  private resetRound() {
    const rCfg = computeRivalConfig(this.round, this.rivalChar);
    this.player = this.createFighter(this.playerChar, 520, 1, this.playerStats.maxHp);
    this.rival = this.createFighter(this.rivalChar, 920, -1, rCfg.maxHp);
    this.roundTimer = ROUND_TIME_SECONDS;
    this.timeDilationTimer = 0;
    this.clashArtTimer = 0;
    this.impactFlashTimer = 0;
    this.speedLines = 0;
    this.hitstop = 0;
    this.trainTimer = 7.5;
    this.trainX = -520;
    this.trainActive = false;
    this.trainWarning = false;
    this.roundTransition = 0;
    this.rivalAiTimer = 1.65;
    this.dust = [];
    this.debris = [];
    this.cracks = [];
    this.sparks = [];
    this.ghosts = [];
    this.pushCallout(
      `ROUND ${this.round}!`,
      this.stageId === 'station' ? 'p = mv' : this.stageId === 'sundial' ? "Δt' = γΔt" : 'F = ma',
      'FIGHT!',
      '#FFD166'
    );
  }

  returnToTitle() {
    this.setPhase('title');
    this.titleShowClash = true;
    this.emitHud();
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  togglePause() {
    if (this.phase === 'playing') this.setPhase('paused');
    else if (this.phase === 'paused') this.setPhase('playing');
  }

  triggerMoveFromUi(slot: MoveSlot) {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.performMove(this.player, this.rival, slot, true);
  }

  private setPhase(p: GamePhase) {
    this.phase = p;
    document.body.dataset.state = p;
    this.emitHud();
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }
    if (this.phase !== 'playing') return;
    this.keys.add(e.code);
    this.audio.unlock();

    if (e.repeat) return;
    if (e.code === 'KeyJ') this.performMove(this.player, this.rival, 'light', true);
    else if (e.code === 'KeyL') this.performMove(this.player, this.rival, 'heavy', true);
    else if (e.code === 'KeyQ' || e.code === 'KeyU') this.performMove(this.player, this.rival, 'ex', true);
    else if (e.code === 'KeyF' || e.code === 'KeyK') this.performMove(this.player, this.rival, 'pull', true);
    else if (e.code === 'KeyE' || e.code === 'KeyI') this.performMove(this.player, this.rival, 'ult', true);
    else if (e.code === 'Space') {
      e.preventDefault();
      this.performMove(this.player, this.rival, 'dash', true);
    } else if ((e.code === 'KeyW' || e.code === 'ArrowUp') && this.player.y >= -1 && this.player.hitstun <= 0) {
      this.player.vy = -860;
      this.spawnDustBurst(this.player.x, GROUND_Y, 4, 24);
    }
  }

  private handleMouseDown(e: MouseEvent) {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (e.button === 0) this.performMove(this.player, this.rival, 'light', true);
    else if (e.button === 2) {
      e.preventDefault();
      this.performMove(this.player, this.rival, 'heavy', true);
    }
  }

  private pushCallout(text: string, equation: string, caption: string, color: string) {
    this.calloutId += 1;
    this.callout = { id: this.calloutId, text, equation, caption, color };
    this.calloutTimer = 1.45;
  }

  private spawnDustBurst(x: number, y: number, count: number, baseR = 26) {
    for (let i = 0; i < count; i++) {
      this.dust.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - Math.random() * 14,
        vx: (Math.random() - 0.5) * 210,
        vy: -40 - Math.random() * 110,
        radius: baseR * (0.7 + Math.random() * 0.7),
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        seed: Math.random() * 10,
        tint: '#EFE5D0',
      });
    }
  }

  private spawnDebrisBurst(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      this.debris.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 20 - Math.random() * 80,
        vx: (Math.random() - 0.5) * 560,
        vy: -220 - Math.random() * 420,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        size: 8 + Math.random() * 12,
        life: 0.8 + Math.random() * 0.6,
        maxLife: 1.4,
      });
    }
  }

  private spawnSparks(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 280 + Math.random() * 540;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        len: 14 + Math.random() * 26,
        color,
        life: 0.2 + Math.random() * 0.24,
        maxLife: 0.44,
      });
    }
  }

  private performMove(attacker: FighterBody, target: FighterBody, slot: MoveSlot, isPlayer: boolean) {
    if (attacker.hitstun > 0 || attacker.anim === 'ko' || this.roundTransition > 0) return;
    const def = MOVES[attacker.id][slot];
    if (attacker.cooldowns[slot] > 0) return;
    if (attacker.meter < def.meterCost) return;

    const cdMult = isPlayer ? this.playerStats.cooldownMult : 1.0;
    attacker.cooldowns[slot] = def.cooldown * cdMult;
    attacker.meter = Math.max(0, attacker.meter - def.meterCost);
    attacker.attackChecked = false;
    attacker.facing = target.x >= attacker.x ? 1 : -1;

    if (slot === 'dash') {
      attacker.anim = 'dash';
      attacker.animTimer = 0.24;
      attacker.animDuration = 0.24;
      attacker.dashTimer = 0.24;
      attacker.invuln = 0.26;
      const dir = isPlayer
        ? (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? -1 : this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : attacker.facing)
        : attacker.facing;
      attacker.vx = dir * 940;
      attacker.meter = Math.min(MAX_METER, attacker.meter + def.meterGain);
      this.spawnDustBurst(attacker.x, GROUND_Y, 5, 28);
      this.audio.playDash();
      return;
    }

    if (slot === 'light') {
      const step = attacker.comboWindow > 0 ? (attacker.comboStep + 1) % 4 : 0;
      attacker.comboStep = step;
      attacker.comboWindow = 0.72;
      attacker.anim = (`light${step}` as FighterAnim);
      attacker.animDuration = step === 3 ? 0.34 : 0.22;
      attacker.animTimer = attacker.animDuration;
      attacker.vx = attacker.facing * (step === 2 ? 260 : 320);
      this.audio.playImpact(step >= 2);
    } else if (slot === 'heavy') {
      attacker.anim = 'heavy';
      attacker.animDuration = 0.44;
      attacker.animTimer = 0.44;
      attacker.activeBeamTimer = 0.36;
      attacker.activeBeamTheme = attacker.id === 'newton' ? 'amber' : 'violet';
      attacker.activeBeamAngle = isPlayer ? this.pointerAimY : 0;
      this.speedLines = Math.max(this.speedLines, 0.85);
      this.spawnDustBurst(attacker.x + attacker.facing * 50, GROUND_Y, 5, 32);
      if (isPlayer) this.pushCallout(def.callout, def.equation, def.caption, def.color);
      if (attacker.id === 'newton') this.audio.playInertiaLock();
      else this.audio.playLorentzBeam();
    } else if (slot === 'ex') {
      attacker.anim = 'ex';
      attacker.animDuration = 0.56;
      attacker.animTimer = 0.56;
      this.speedLines = 1.0;
      this.impactFlashTimer = 0.09;
      this.clashArtTimer = 0.58;
      if (attacker.id === 'einstein') {
        this.timeDilationTimer = 4.2;
        this.timeDilationPos = { x: target.x, y: GROUND_Y - 120 };
        this.audio.playTimeDilation();
      } else {
        this.cracks.push({ x: attacker.x, y: GROUND_Y + 4, radius: 195, life: 1.5, maxLife: 1.5, color: '#FF7A18', seed: Math.random() });
        this.spawnDebrisBurst(attacker.x, GROUND_Y - 20, 10);
        this.audio.playInertiaLock();
      }
      this.spawnDustBurst(attacker.x, GROUND_Y, 7, 36);
      if (isPlayer) this.pushCallout(def.callout, def.equation, def.caption, def.color);
    } else if (slot === 'pull') {
      attacker.anim = 'pull';
      attacker.animDuration = 0.48;
      attacker.animTimer = 0.48;
      this.speedLines = 0.92;
      this.impactFlashTimer = 0.07;
      this.spawnSparks(target.x, GROUND_Y - 120, 14, def.color);
      if (isPlayer) this.pushCallout(def.callout, def.equation, def.caption, def.color);
      if (attacker.id === 'newton') this.audio.playInertiaLock();
      else this.audio.playTimeDilation();
    } else if (slot === 'ult') {
      attacker.anim = 'ult';
      attacker.animDuration = 0.92;
      attacker.animTimer = 0.92;
      attacker.activeBeamTimer = 0.86;
      attacker.activeBeamTheme = attacker.id === 'newton' ? 'amber' : 'violet';
      attacker.activeBeamAngle = 0;
      this.speedLines = 1.0;
      this.impactFlashTimer = 0.14;
      this.clashArtTimer = 1.35; // Full jaw-dropping image_71ee0c31.png clash art burst!
      this.shake = 22;
      this.spawnDebrisBurst((attacker.x + target.x) * 0.5, GROUND_Y - 40, 16);
      this.spawnDustBurst(attacker.x, GROUND_Y, 8, 42);
      this.cracks.push({
        x: (attacker.x + target.x) * 0.5,
        y: GROUND_Y + 4,
        radius: 240,
        life: 2.0,
        maxLife: 2.0,
        color: attacker.id === 'newton' ? '#FF7A18' : '#5B2EFF',
        seed: Math.random(),
      });
      if (isPlayer) this.pushCallout(def.callout, def.equation, def.caption, def.color);
      this.audio.playUltimate(attacker.id === 'newton');
    }
  }

  private resolveAttackHit(attacker: FighterBody, target: FighterBody, slot: MoveSlot, isPlayer: boolean) {
    const def = MOVES[attacker.id][slot];
    const dist = Math.abs(attacker.x - target.x);
    const vDist = Math.abs(attacker.y - target.y);

    // Map GDD ranges onto crisp 2D stage pixels (melee ~190px, beams/ults span full stage)
    const maxPx = slot === 'light' ? 215 : slot === 'heavy' ? (attacker.id === 'einstein' ? 1150 : 340) : slot === 'ex' ? 600 : slot === 'pull' ? 920 : 1280;
    if (dist > maxPx || (slot === 'light' && vDist > 160)) return;
    if (target.invuln > 0) return;

    const dmgMult = isPlayer ? this.playerStats.damageMult : computeRivalConfig(this.round, this.rivalChar).damageScale;
    const dmg = computeHitDamage(def.damage, dmgMult, isPlayer ? this.comboHits : 1, target.blocking, attacker.comboStep);
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 0.22;

    if (!target.blocking) {
      target.hitstun = slot === 'light' ? 0.22 : slot === 'ult' ? 0.55 : 0.34;
      target.anim = 'hitstun';
      target.animTimer = target.hitstun;
      const kbDir = def.knockback < 0 ? -attacker.facing : attacker.facing;
      target.vx = kbDir * Math.min(720, Math.abs(def.knockback) * 26);
      if (slot === 'light' && attacker.comboStep === 2) target.vy = -520;
      else if (slot === 'heavy' || slot === 'ult') target.vy = -260;
    }

    const hitX = (attacker.x + target.x) * 0.5;
    const hitY = GROUND_Y + target.y - 118;
    const sparkColor = attacker.id === 'newton' ? '#FFD166' : '#3CE6FF';
    this.spawnSparks(hitX, hitY, slot === 'ult' ? 22 : slot === 'heavy' ? 14 : 8, sparkColor);
    this.spawnDustBurst(target.x, GROUND_Y, slot === 'light' ? 2 : 5, slot === 'ult' ? 38 : 26);
    if (slot === 'heavy' || slot === 'ult' || slot === 'ex') {
      this.spawnDebrisBurst(target.x, GROUND_Y - 20, slot === 'ult' ? 10 : 5);
      this.cracks.push({ x: target.x, y: GROUND_Y + 4, radius: slot === 'ult' ? 170 : 105, life: 1.4, maxLife: 1.4, color: def.color, seed: Math.random() });
      this.shake = Math.max(this.shake, slot === 'ult' ? 20 : 12);
      this.impactFlashTimer = Math.max(this.impactFlashTimer, slot === 'ult' ? 0.12 : 0.06);
    } else {
      this.shake = Math.max(this.shake, 5.5);
    }

    this.hitstop = Math.max(this.hitstop, def.hitstop);
    attacker.meter = Math.min(MAX_METER, attacker.meter + def.meterGain * (isPlayer ? this.playerStats.meterGainMult : 1));
    target.meter = Math.min(MAX_METER, target.meter + 10);

    if (isPlayer) {
      this.comboHits += 1;
      this.comboDecay = 2.0;
      if (this.comboHits > this.maxCombo) this.maxCombo = this.comboHits;
      const mult = computeComboMultiplier(this.comboHits);
      this.score += Math.round(dmg * mult * this.playerStats.scoreMult * 0.85);
    }

    this.audio.playImpact(slot !== 'light');

    if (target.hp <= 0 && this.roundTransition <= 0) {
      target.anim = 'ko';
      this.hitstop = 0.2;
      this.impactFlashTimer = 0.16;
      this.clashArtTimer = 0.9;
      this.shake = 26;
      this.roundTransition = 1.85;
      if (isPlayer) {
        this.playerWins += 1;
        this.audio.playVictory();
        this.pushCallout('K.O.!', 'ΣF ≠ 0', 'ROUND VICTORY', '#FFD166');
      } else {
        this.rivalWins += 1;
        this.audio.playDefeat();
        this.pushCallout('DEFEATED', 'Δt → ∞', 'RIVAL TAKES ROUND', '#FF6B6B');
      }
    }
  }

  private loop = (ts: number) => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.time += rawDt;

    if (this.phase === 'playing') {
      this.stepSimulation(rawDt);
    } else if (this.phase === 'title') {
      // Gentle ambient sparks & dust on title screen
      if (Math.random() < rawDt * 10) {
        this.sparks.push({
          x: LOGICAL_W * (0.48 + (Math.random() - 0.5) * 0.12),
          y: LOGICAL_H * (0.46 + (Math.random() - 0.5) * 0.18),
          vx: (Math.random() - 0.5) * 520,
          vy: (Math.random() - 0.5) * 380,
          len: 16 + Math.random() * 24,
          color: Math.random() < 0.5 ? '#FFD166' : '#3CE6FF',
          life: 0.45,
          maxLife: 0.45,
        });
      }
      this.updateParticles(rawDt);
    }

    this.render();

    this.hudAccum += rawDt;
    if (this.hudAccum >= 0.06) {
      this.hudAccum = 0;
      this.emitHud();
    }
  };

  private stepSimulation(dt: number) {
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.callout = null;
    }
    this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
    this.clashArtTimer = Math.max(0, this.clashArtTimer - dt);
    this.speedLines = Math.max(0, this.speedLines - dt * 1.4);
    this.shake = Math.max(0, this.shake - dt * 36);
    if (this.timeDilationTimer > 0) this.timeDilationTimer = Math.max(0, this.timeDilationTimer - dt);

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.updateParticles(dt * 0.25);
      return;
    }

    if (this.comboDecay > 0) {
      this.comboDecay -= dt;
      if (this.comboDecay <= 0) this.comboHits = 0;
    }

    if (this.roundTransition > 0) {
      this.roundTransition -= dt;
      this.updateParticles(dt);
      if (this.roundTransition <= 0) {
        if (this.playerWins >= ROUNDS_TO_WIN) {
          this.setPhase('victory');
          this.onMatchEnd(true, this.score, this.round, this.maxCombo);
        } else if (this.rivalWins >= ROUNDS_TO_WIN) {
          this.setPhase('defeat');
          this.onMatchEnd(false, this.score, this.round - 1, this.maxCombo);
        } else {
          this.round += 1;
          this.resetRound();
        }
      }
      return;
    }

    // Round Clock
    this.roundTimer = Math.max(0, this.roundTimer - dt);
    if (this.roundTimer <= 0) {
      const playerWon = this.player.hp >= this.rival.hp;
      if (playerWon) this.playerWins += 1;
      else this.rivalWins += 1;
      this.roundTransition = 1.6;
      this.pushCallout('TIME!', 't = 0s', playerWon ? 'DECISION WIN' : 'RIVAL DECISION', '#FFD166');
    }

    // Stage 2: Victorian Station Steam Train Hazard!
    if (this.stageId === 'station') {
      this.trainTimer -= dt;
      this.trainHitCooldown = Math.max(0, this.trainHitCooldown - dt);
      if (this.trainTimer <= 3.0 && this.trainTimer > 0) {
        this.trainWarning = true;
      } else if (this.trainTimer <= 0) {
        this.trainWarning = false;
        this.trainActive = true;
        this.trainX += dt * 1120;
        // Grounded fighters near center get clipped if they don't Jump (W) or Guard (Shift)!
        for (const f of [this.player, this.rival]) {
          if (f.y > -120 && Math.abs(f.x - (this.trainX + 190)) < 210 && this.trainHitCooldown <= 0 && !f.blocking && f.invuln <= 0) {
            f.hp = Math.max(1, f.hp - 65);
            f.vy = -480;
            f.vx = 480;
            f.hitstun = 0.35;
            f.hitFlash = 0.25;
            this.spawnDebrisBurst(f.x, GROUND_Y - 40, 8);
            this.shake = 16;
            this.trainHitCooldown = 1.2;
          }
        }
        if (this.trainX > LOGICAL_W + 460) {
          this.trainActive = false;
          this.trainX = -520;
          this.trainTimer = 15.0;
        }
      }
    }

    // Player Movement & Guard
    const p = this.player;
    const r = this.rival;
    const pSpeed = CHARACTERS[p.id].speed * 42 * this.playerStats.speedMult;
    p.blocking = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (p.hitstun <= 0 && p.dashTimer <= 0 && p.animTimer <= 0) {
      let moveDir = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveDir -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveDir += 1;
      p.vx = p.blocking ? 0 : moveDir * pSpeed;
      if (p.y >= -1) {
        if (p.blocking) p.anim = 'guard';
        else if (Math.abs(moveDir) > 0) p.anim = 'run';
        else p.anim = 'idle';
      } else {
        p.anim = 'jump';
      }
      p.facing = r.x >= p.x ? 1 : -1;
    }

    // Rival AI (slowed by Time Dilation!)
    const aiDt = this.timeDilationTimer > 0 ? dt * 0.45 : dt;
    const rCfg = computeRivalConfig(this.round, this.rivalChar);
    this.rivalAiTimer -= aiDt;
    if (r.hitstun <= 0 && r.dashTimer <= 0 && r.animTimer <= 0) {
      const dist = r.x - p.x;
      r.facing = dist >= 0 ? -1 : 1;
      r.blocking = false;
      const openingStandoff = this.roundTimer > ROUND_TIME_SECONDS - 0.9;
      if (openingStandoff) {
        r.vx *= 0.8;
        if (r.y >= -1) r.anim = 'idle';
      } else if (Math.abs(dist) > 210) {
        r.vx = r.facing * rCfg.speed * 33;
        if (r.y >= -1) r.anim = 'run';
      } else {
        r.vx *= 0.8;
        if (r.y >= -1) r.anim = 'idle';
      }
      if (this.rivalAiTimer <= 0) {
        this.rivalAiTimer = rCfg.attackInterval * (0.75 + Math.random() * 0.5);
        if (r.meter >= 300 && Math.random() < 0.35) this.performMove(r, p, 'ult', false);
        else if (Math.abs(dist) < 235) {
          this.performMove(r, p, Math.random() < 0.65 ? 'light' : 'heavy', false);
        } else if (Math.abs(dist) > 420 && r.meter >= 100 && Math.random() < 0.4) {
          this.performMove(r, p, 'pull', false);
        } else {
          this.performMove(r, p, Math.random() < 0.5 ? 'heavy' : 'dash', false);
        }
      }
    }

    this.updateFighterPhysics(p, r, dt, true);
    this.updateFighterPhysics(r, p, aiDt, false);

    // Push fighters apart so they never stack on top of each other
    const sep = r.x - p.x;
    if (Math.abs(sep) < 128) {
      const push = (128 - Math.abs(sep)) * 0.5;
      const sign = sep >= 0 ? 1 : -1;
      p.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, p.x - sign * push));
      r.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, r.x + sign * push));
    }

    this.updateParticles(dt);
  }

  private updateFighterPhysics(f: FighterBody, other: FighterBody, dt: number, isPlayer: boolean) {
    for (const k of Object.keys(f.cooldowns) as MoveSlot[]) {
      f.cooldowns[k] = Math.max(0, f.cooldowns[k] - dt);
    }
    f.hitstun = Math.max(0, f.hitstun - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    f.invuln = Math.max(0, f.invuln - dt);
    f.comboWindow = Math.max(0, f.comboWindow - dt);
    f.activeBeamTimer = Math.max(0, f.activeBeamTimer - dt);
    if (f.dashTimer > 0) {
      f.dashTimer -= dt;
      if (Math.random() < 0.65) {
        this.ghosts.push({
          id: f.id,
          x: f.x,
          y: GROUND_Y + f.y,
          facing: f.facing,
          anim: f.anim,
          progress: 0.5,
          life: 0.22,
          maxLife: 0.22,
        });
      }
    }

    if (f.animTimer > 0) {
      f.animTimer -= dt;
      const prog = 1 - f.animTimer / Math.max(0.01, f.animDuration);
      if (!f.attackChecked && prog >= 0.32 && (f.anim.startsWith('light') || f.anim === 'heavy' || f.anim === 'ex' || f.anim === 'pull' || f.anim === 'ult')) {
        f.attackChecked = true;
        const slot: MoveSlot = f.anim.startsWith('light') ? 'light' : (f.anim as MoveSlot);
        this.resolveAttackHit(f, other, slot, isPlayer);
      }
    }

    // Horizontal & vertical integration
    f.x += f.vx * dt;
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
    if (f.hitstun > 0 || f.dashTimer <= 0 && (f.anim.startsWith('light') || f.anim === 'heavy')) {
      f.vx *= Math.pow(0.04, dt);
    }

    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= 0) {
      if (f.vy > 360) this.spawnDustBurst(f.x, GROUND_Y, 3, 22);
      f.y = 0;
      f.vy = 0;
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      if (p.life <= 0) this.dust.splice(i, 1);
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vy += 1280 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (d.y > GROUND_Y + 8) {
        d.y = GROUND_Y + 8;
        d.vy *= -0.35;
        d.vx *= 0.7;
      }
      if (d.life <= 0) this.debris.splice(i, 1);
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      this.cracks[i].life -= dt;
      if (this.cracks[i].life <= 0) this.cracks.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }
    for (const a of this.ambientShards) {
      a.rot += a.vrot * dt;
    }
  }

  private drawCoverImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, scale = 1, panX = 0, panY = 0) {
    const iw = img.naturalWidth || 1344;
    const ih = img.naturalHeight || 756;
    const ratio = Math.max(LOGICAL_W / iw, LOGICAL_H / ih) * scale;
    const dw = iw * ratio;
    const dh = ih * ratio;
    const dx = (LOGICAL_W - dw) * 0.5 + panX;
    const dy = (LOGICAL_H - dh) * 0.5 + panY;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  private render() {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14101A';
    ctx.fillRect(0, 0, cw, ch);

    // Map 1440x900 logical arena space seamlessly to cover viewport
    const scale = Math.max(cw / LOGICAL_W, ch / LOGICAL_H);
    const ox = (cw - LOGICAL_W * scale) * 0.5;
    const oy = (ch - LOGICAL_H * scale) * 0.5;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Camera shake
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    if (this.phase === 'title') {
      this.renderTitleScene(ctx);
      ctx.restore();
      return;
    }

    // Active Arena Painted Backdrop
    const midX = (this.player.x + this.rival.x) * 0.5;
    const panX = (LOGICAL_W * 0.5 - midX) * 0.08;
    const zoom = 1.05 + Math.min(0.05, Math.max(0, (520 - Math.abs(this.player.x - this.rival.x)) / 5000));

    if (this.bgColonnadeLoaded) {
      ctx.save();
      this.drawCoverImage(ctx, this.bgColonnade, zoom, panX, -14);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      grad.addColorStop(0, '#1e4a7a');
      grad.addColorStop(0.65, '#89b8d4');
      grad.addColorStop(1, '#d9cdb2');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    // Subtle atmospheric stage grading per arena mood
    if (this.stageId === 'station') {
      ctx.fillStyle = 'rgba(20, 18, 38, 0.42)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      // Warm amber gaslight glow at top corners
      const g1 = ctx.createRadialGradient(180, 320, 20, 180, 320, 320);
      g1.addColorStop(0, 'rgba(255, 195, 105, 0.32)');
      g1.addColorStop(1, 'rgba(255, 195, 105, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      // Rails strip
      ctx.fillStyle = 'rgba(30, 24, 34, 0.55)';
      ctx.fillRect(0, GROUND_Y - 12, LOGICAL_W, 18);
      ctx.fillStyle = '#D9A441';
      ctx.fillRect(0, GROUND_Y - 8, LOGICAL_W, 3);
      if (this.trainWarning) {
        ctx.fillStyle = `rgba(255, 165, 20, ${0.22 + Math.abs(Math.sin(this.time * 14)) * 0.25})`;
        ctx.fillRect(0, GROUND_Y - 220, LOGICAL_W, 230);
      }
      if (this.trainActive) {
        this.renderSteamTrain(ctx, this.trainX, GROUND_Y);
      }
    } else if (this.stageId === 'viaduct') {
      ctx.fillStyle = 'rgba(28, 130, 198, 0.14)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      // Surging white anime ocean spray plumes at rear edge
      for (let i = 0; i < 6; i++) {
        const sx = 180 + i * 220;
        const sh = 60 + Math.sin(this.time * 3.5 + i) * 32;
        ctx.fillStyle = 'rgba(240, 250, 255, 0.65)';
        ctx.beginPath();
        ctx.moveTo(sx - 44, GROUND_Y - 40);
        ctx.quadraticCurveTo(sx, GROUND_Y - 40 - sh, sx + 44, GROUND_Y - 40);
        ctx.closePath();
        ctx.fill();
      }
    } else if (this.stageId === 'sundial') {
      ctx.fillStyle = 'rgba(26, 16, 52, 0.44)';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      // Giant hand-inked rotating golden/cyan astrolabe rings behind fighters
      ctx.save();
      ctx.translate(LOGICAL_W * 0.5, 410);
      ctx.rotate(this.time * 0.18);
      ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 275, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(43, 228, 255, 0.48)';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 16]);
      ctx.beginPath();
      ctx.arc(0, 0, 325, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Floating ambient cracked marble shards drifting lazily
    for (const s of this.ambientShards) {
      drawMarbleDebris(ctx, {
        ...s,
        y: s.y + Math.sin(this.time * 1.4 + (s.phase ?? 0)) * 14,
      });
    }

    // Floor cracks under heavy impacts
    for (const c of this.cracks) drawFloorCrack(ctx, c);

    // Optional full-key-art Clash Cut-In overlay during EX / ULT / KO!
    if (this.clashArtTimer > 0 && this.bgClashLoaded) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.68, this.clashArtTimer * 0.72);
      this.drawCoverImage(ctx, this.bgClash, 1.08 + Math.sin(this.time * 24) * 0.015, 0, 0);
      ctx.restore();
    }

    // Time Dilation Clock Sphere
    if (this.timeDilationTimer > 0) {
      drawClockSphere(ctx, this.timeDilationPos.x, this.timeDilationPos.y, 185, this.time);
    }

    // Afterimage Dash Ghosts
    for (const g of this.ghosts) {
      drawAnimeFighter({
        ctx,
        id: g.id,
        x: g.x,
        y: g.y,
        facing: g.facing,
        scale: 1.38,
        time: this.time,
        anim: g.anim,
        progress: g.progress,
        vx: 0,
        meterRatio: 0,
        hitFlash: 0,
        ghostAlpha: (g.life / g.maxLife) * 0.4,
      });
    }

    // Hand-inked Fighters (heroic commanding scale matching the sunlit colonnade)
    const pProg = this.player.animDuration > 0 ? 1 - this.player.animTimer / this.player.animDuration : 0;
    const rProg = this.rival.animDuration > 0 ? 1 - this.rival.animTimer / this.rival.animDuration : 0;

    drawAnimeFighter({
      ctx,
      id: this.rival.id,
      x: this.rival.x,
      y: GROUND_Y + this.rival.y,
      facing: this.rival.facing,
      scale: 1.38,
      time: this.time,
      anim: this.rival.anim,
      progress: rProg,
      vx: this.rival.vx,
      meterRatio: this.rival.meter / MAX_METER,
      hitFlash: this.rival.hitFlash > 0 ? 1 : 0,
    });

    drawAnimeFighter({
      ctx,
      id: this.player.id,
      x: this.player.x,
      y: GROUND_Y + this.player.y,
      facing: this.player.facing,
      scale: 1.42,
      time: this.time,
      anim: this.player.anim,
      progress: pProg,
      vx: this.player.vx,
      meterRatio: this.player.meter / MAX_METER,
      hitFlash: this.player.hitFlash > 0 ? 1 : 0,
    });

    // Roaring Energy Beams & Starburst Clashes (exact image_71ee0c31.png visual language!)
    for (const f of [this.player, this.rival]) {
      if (f.activeBeamTimer > 0) {
        const startX = f.x + f.facing * 126;
        const startY = GROUND_Y + f.y - 196;
        const endX = startX + f.facing * 760;
        const endY = startY + f.activeBeamAngle * 240;
        drawBeamStream(
          ctx,
          startX,
          startY,
          endX,
          endY,
          f.activeBeamTheme,
          f.anim === 'ult' ? 105 : 62,
          this.time,
          Math.min(1, f.activeBeamTimer * 4)
        );
      }
    }

    if (this.player.activeBeamTimer > 0 && this.rival.activeBeamTimer > 0) {
      drawClashStarburst(ctx, (this.player.x + this.rival.x) * 0.5, GROUND_Y - 196, 138, this.time);
    } else if (this.clashArtTimer > 0.2) {
      drawClashStarburst(ctx, (this.player.x + this.rival.x) * 0.5, GROUND_Y - 196, 108, this.time);
    }

    // Hand-inked dust plumes, flying marble debris, sparks
    for (const p of this.dust) drawDustPlume(ctx, p);
    for (const d of this.debris) drawMarbleDebris(ctx, d);
    for (const s of this.sparks) drawSpark(ctx, s);

    // Radial Anime Speed Lines around action center
    if (this.speedLines > 0.05) {
      drawRadialSpeedLines(ctx, LOGICAL_W, LOGICAL_H, midX, GROUND_Y - 160, this.speedLines, '#FFFFFF', this.time);
    }

    ctx.restore();
  }

  private renderSteamTrain(ctx: CanvasRenderingContext2D, x: number, groundY: number) {
    ctx.save();
    ctx.translate(x, groundY);
    // Blazing headlight cone
    const hg = ctx.createLinearGradient(340, -100, 680, -100);
    hg.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
    hg.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(350, -110);
    ctx.lineTo(720, -230);
    ctx.lineTo(720, 0);
    ctx.closePath();
    ctx.fill();

    // Locomotive body
    ctx.fillStyle = '#1C1722';
    ctx.strokeStyle = '#D9A441';
    ctx.lineWidth = 3;
    ctx.fillRect(0, -155, 360, 125);
    ctx.strokeRect(0, -155, 360, 125);
    ctx.fillStyle = '#9A2525';
    ctx.fillRect(-10, -45, 380, 32);
    ctx.fillRect(20, -210, 120, 65);
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(352, -105, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderTitleScene(ctx: CanvasRenderingContext2D) {
    const breath = 1.03 + Math.sin(this.time * 0.45) * 0.018;
    const driftX = Math.sin(this.time * 0.3) * 14;

    if (this.titleShowClash && this.bgClashLoaded) {
      this.drawCoverImage(ctx, this.bgClash, breath, driftX, 0);
      // Live animated lightning crackling across the epic painted beam clash!
      drawLightningBolt(ctx, 340, 365, 720, 392, '#FFD166', 3.4, 34, 8, this.time * 12);
      drawLightningBolt(ctx, 1100, 395, 720, 392, '#3CE6FF', 3.4, 34, 8, this.time * 13 + 2);
      drawClashStarburst(ctx, 720 + driftX * 0.5, 396, 48 + Math.sin(this.time * 9) * 10, this.time);
    } else if (this.bgColonnadeLoaded) {
      this.drawCoverImage(ctx, this.bgColonnade, breath, driftX, 0);
      if (this.stageId === 'station') {
        ctx.fillStyle = 'rgba(20, 18, 38, 0.36)';
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      } else if (this.stageId === 'viaduct') {
        ctx.fillStyle = 'rgba(28, 130, 198, 0.14)';
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }
      // Pose both hand-inked anime fighters facing off across the sunlit colonnade!
      drawAnimeFighter({
        ctx,
        id: 'newton',
        x: 420,
        y: GROUND_Y,
        facing: 1,
        scale: 1.15,
        time: this.time,
        anim: 'idle',
        progress: 0,
        vx: 0,
        meterRatio: 0.7,
        hitFlash: 0,
      });
      drawAnimeFighter({
        ctx,
        id: 'einstein',
        x: 1020,
        y: GROUND_Y,
        facing: -1,
        scale: 1.15,
        time: this.time,
        anim: 'idle',
        progress: 0,
        vx: 0,
        meterRatio: 0.7,
        hitFlash: 0,
      });
    }

    // Only draw extra drifting ambient shards when not showing the already-painted clash art
    if (!this.titleShowClash) {
      for (const s of this.ambientShards) {
        drawMarbleDebris(ctx, { ...s, y: s.y + Math.sin(this.time * 1.3 + (s.phase ?? 0)) * 12 });
      }
    }
    for (const s of this.sparks) drawSpark(ctx, s);

    // Subtle dark vignette at bottom only so title select dock stays razor-legible
    const scrim = ctx.createLinearGradient(0, LOGICAL_H * 0.62, 0, LOGICAL_H);
    scrim.addColorStop(0, 'rgba(14, 10, 20, 0)');
    scrim.addColorStop(1, 'rgba(14, 10, 20, 0.72)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, LOGICAL_H * 0.62, LOGICAL_W, LOGICAL_H * 0.38);
  }

  private emitHud() {
    this.onHud({
      phase: this.phase,
      playerHp: Math.round(this.player.hp),
      playerMaxHp: Math.round(this.player.maxHp),
      rivalHp: Math.round(this.rival.hp),
      rivalMaxHp: Math.round(this.rival.maxHp),
      meter: Math.round(this.player.meter),
      roundTimer: Math.ceil(this.roundTimer),
      round: this.round,
      playerWins: this.playerWins,
      rivalWins: this.rivalWins,
      score: Math.round(this.score),
      comboHits: this.comboHits,
      maxCombo: this.maxCombo,
      cooldowns: { ...this.player.cooldowns },
      callout: this.callout,
      playerChar: this.playerChar,
      rivalChar: this.rivalChar,
      stageId: this.stageId,
      muted: this.audio.isMuted(),
      impactFlash: this.impactFlashTimer > 0,
      speedLines: this.speedLines,
      timeDilated: this.timeDilationTimer > 0,
      trainWarning: this.trainWarning,
      blocking: this.player.blocking,
    });
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.keyDownBound);
    window.removeEventListener('keyup', this.keyUpBound);
    window.removeEventListener('resize', this.resizeBound);
    this.canvas.removeEventListener('mousedown', this.mouseDownBound);
    window.removeEventListener('mousemove', this.mouseMoveBound);
    this.canvas.removeEventListener('contextmenu', this.ctxMenuBound);
    this.canvas.remove();
  }
}
