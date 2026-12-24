import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildArena, type ArenaHandles } from './arenas';
import { SoundEngine } from './audio';
import { createFighterRig, type AnimState, type FighterRig } from './characters';
import {
  CHARACTERS,
  MAX_METER,
  MOVES,
  ROUND_TIME_SECONDS,
  ROUNDS_TO_WIN,
  STAGE_MAP,
  clampToArena,
  computeHitDamage,
  computeRivalConfig,
  deriveStats,
  type CharacterId,
  type DerivedStats,
  type MoveSlot,
  type StageId,
  type UpgradeLevels,
} from './rules';
import { addInkOutline, createAnimeToonMaterial, SUN_DIR } from './toonShader';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface HudSnapshot {
  phase: GamePhase;
  playerHp: number;
  playerMaxHp: number;
  rivalHp: number;
  rivalMaxHp: number;
  meter: number; // 0..300 (3 bars!)
  roundTimer: number;
  round: number;
  playerWins: number;
  rivalWins: number;
  score: number;
  comboHits: number;
  maxCombo: number;
  cooldowns: Record<MoveSlot, number>;
  callout: { id: number; text: string; equation: string; caption: string; color: string } | null;
  playerChar: CharacterId;
  rivalChar: CharacterId;
  stageId: StageId;
  muted: boolean;
  impactFlash: boolean;
  speedLines: number; // 0..1
  timeDilated: boolean;
  trainWarning: boolean;
  blocking: boolean;
}

interface FighterState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  hp: number;
  maxHp: number;
  meter: number;
  blocking: boolean;
  invulnTimer: number;
  hitstunTimer: number;
  hitFlash: number;
  animState: AnimState;
  animTimer: number;
  animDuration: number;
  comboStep: number;
  comboResetTimer: number;
  cd: Record<MoveSlot, number>;
  rig: FighterRig;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  life: number;
  kind: 'beam' | 'star' | 'vortex' | 'wave';
  pullStrength: number;
}

interface Afterimage {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 220;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class AnimeFighterEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onMatchEnd: (won: boolean, score: number, roundsCleared: number, maxCombo: number) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private arena!: ArenaHandles;
  private sound = new SoundEngine();
  private isSoftwareGl: boolean;

  private playerChar: CharacterId = 'newton';
  private rivalChar: CharacterId = 'einstein';
  private stageId: StageId = 'sundial';
  private stats: DerivedStats;
  private phase: GamePhase = 'title';
  private round = 1;
  private playerWins = 0;
  private rivalWins = 0;
  private roundTimer = ROUND_TIME_SECONDS;
  private score = 0;
  private comboHits = 0;
  private comboDropTimer = 0;
  private maxCombo = 1;

  private player!: FighterState;
  private rival!: FighterState;
  private projectiles: Projectile[] = [];
  private afterimages: Afterimage[] = [];

  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private pCursor = 0;

  // Shared VFX geometries
  private ghostGeo = new THREE.CapsuleGeometry(0.45, 2.0, 4, 8);
  private beamGeo = new THREE.CylinderGeometry(0.65, 0.95, 16, 12);
  private starGeo = new THREE.SphereGeometry(1.7, 16, 14);
  private vortexGeo = new THREE.TorusGeometry(2.8, 0.45, 10, 28);
  private waveGeo = new THREE.TorusGeometry(2.0, 0.25, 8, 24);

  // Inputs (Keyboard + Mouse!)
  private keys = new Set<string>();
  private mouseYawOffset = 0;
  private mousePitchOffset = 0;
  private moveBuffer: { slot: MoveSlot; timer: number } | null = null;

  // Timing & anime VFX feedback
  private frameId = 0;
  private lastTs = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private hitstopTimer = 0;
  private impactFlashTimer = 0;
  private speedLines = 0;
  private trauma = 0;
  private timeDilationTimer = 0;
  private aiTimer = 1.1;
  private aiStrafeDir = 1;
  private aiStrafeSwap = 2.0;
  private calloutId = 0;
  private activeCallout: HudSnapshot['callout'] = null;
  private calloutTimer = 0;
  private disposed = false;

  private camPos = new THREE.Vector3(0, 4.0, 14);
  private camLook = new THREE.Vector3(0, 2.5, 0);
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialChar: CharacterId,
    initialStage: StageId,
    upgrades: UpgradeLevels,
    onHudUpdate: (snap: HudSnapshot) => void,
    onMatchEnd: (won: boolean, score: number, roundsCleared: number, maxCombo: number) => void
  ) {
    this.container = container;
    this.playerChar = initialChar;
    this.rivalChar = initialChar === 'newton' ? 'einstein' : 'newton';
    this.stageId = initialStage;
    this.stats = deriveStats(initialChar, upgrades);
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x6f5aff, 0x4a2c24, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcb74, 1.65);
    this.sunLight.position.copy(SUN_DIR).multiplyScalar(55);
    this.scene.add(this.sunLight);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    // Lower dramatic anime FOV (wider cinematic framing behind the fighter!)
    this.camera = new THREE.PerspectiveCamera(52, w / Math.max(1, h), 0.3, 360);

    // Pooled particle InstancedMesh
    const pGeo = new THREE.OctahedronGeometry(0.28, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat.makeTranslation(0, -999, 0);
      this.particleMesh.setMatrixAt(i, _mat);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.scene.add(this.particleMesh);

    this.beamGeo.rotateX(Math.PI / 2);

    this.loadArena(this.stageId);
    this.buildFighters();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input listeners (Keyboard + Mouse attacks + Mouse look offset!)
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mousemove', this.onMouseMove);

    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);

    this.lastTs = performance.now();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private loadArena(stageId: StageId) {
    this.stageId = stageId;
    if (this.arena) {
      this.scene.remove(this.arena.root);
      this.arena.dispose();
    }
    const cfg = STAGE_MAP[stageId];
    this.scene.background = new THREE.Color(cfg.fogColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, stageId === 'station' ? 0.011 : 0.0068);
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.arena = buildArena(stageId);
    this.scene.add(this.arena.root);
    if (this.player) this.player.rig.setFog(cfg.fogColor, stageId === 'station' ? 0.011 : 0.0068);
    if (this.rival) this.rival.rig.setFog(cfg.fogColor, stageId === 'station' ? 0.011 : 0.0068);
  }

  private makeEmptyCd(): Record<MoveSlot, number> {
    return { light: 0, heavy: 0, ex: 0, pull: 0, ult: 0, dash: 0 };
  }

  private buildFighters() {
    if (this.player) this.scene.remove(this.player.rig.root);
    if (this.rival) this.scene.remove(this.rival.rig.root);

    const pRig = createFighterRig(this.playerChar);
    const rRig = createFighterRig(this.rivalChar);
    const cfg = STAGE_MAP[this.stageId];
    pRig.setFog(cfg.fogColor, this.stageId === 'station' ? 0.011 : 0.0068);
    rRig.setFog(cfg.fogColor, this.stageId === 'station' ? 0.011 : 0.0068);
    this.scene.add(pRig.root, rRig.root);

    const rCfg = computeRivalConfig(this.round, this.rivalChar);

    this.player = {
      x: 0,
      z: 6.5,
      vx: 0,
      vz: 0,
      heading: Math.PI,
      hp: this.stats.maxHp,
      maxHp: this.stats.maxHp,
      meter: 100, // Start with 1 EX bar ready for immediate stylized action!
      blocking: false,
      invulnTimer: 0,
      hitstunTimer: 0,
      hitFlash: 0,
      animState: 'idle',
      animTimer: 0,
      animDuration: 0.25,
      comboStep: 0,
      comboResetTimer: 0,
      cd: this.makeEmptyCd(),
      rig: pRig,
    };

    this.rival = {
      x: 0,
      z: -6.5,
      vx: 0,
      vz: 0,
      heading: 0,
      hp: rCfg.maxHp,
      maxHp: rCfg.maxHp,
      meter: 60,
      blocking: false,
      invulnTimer: 0,
      hitstunTimer: 0,
      hitFlash: 0,
      animState: 'idle',
      animTimer: 0,
      animDuration: 0.25,
      comboStep: 0,
      comboResetTimer: 0,
      cd: this.makeEmptyCd(),
      rig: rRig,
    };
    this.syncTransforms();
  }

  private clearVfx() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const a of this.afterimages) this.scene.remove(a.mesh);
    this.afterimages = [];
  }

  public setSelection(character: CharacterId, stageId: StageId, upgrades: UpgradeLevels) {
    const charChanged = character !== this.playerChar;
    const stageChanged = stageId !== this.stageId;
    this.playerChar = character;
    this.rivalChar = character === 'newton' ? 'einstein' : 'newton';
    this.stats = deriveStats(character, upgrades);
    if (stageChanged) this.loadArena(stageId);
    if (this.phase === 'title' && (charChanged || stageChanged)) {
      this.buildFighters();
      this.emitHud();
    }
  }

  public startNewMatch(character: CharacterId, stageId: StageId, upgrades: UpgradeLevels) {
    this.sound.unlock();
    this.playerChar = character;
    this.rivalChar = character === 'newton' ? 'einstein' : 'newton';
    this.stats = deriveStats(character, upgrades);
    this.round = 1;
    this.playerWins = 0;
    this.rivalWins = 0;
    this.score = 0;
    this.comboHits = 0;
    this.maxCombo = 1;
    this.beginRound();
  }

  public beginRound() {
    this.roundTimer = ROUND_TIME_SECONDS;
    this.hitstopTimer = 0;
    this.impactFlashTimer = 0;
    this.speedLines = 0.6;
    this.trauma = 0;
    this.timeDilationTimer = 0;
    this.aiTimer = 1.1;
    this.moveBuffer = null;
    this.keys.clear();
    this.clearVfx();
    this.loadArena(this.stageId);
    this.buildFighters();
    this.setPhase('playing');
    this.triggerCallout(
      `ROUND ${this.round}`,
      `${CHARACTERS[this.playerChar].name.toUpperCase()} VS ${CHARACTERS[this.rivalChar].name.toUpperCase()}`,
      CHARACTERS[this.playerChar].quoteIntro,
      CHARACTERS[this.playerChar].palette.energy
    );
    this.sound.playComboTier(3);
  }

  public togglePause() {
    if (this.phase === 'playing') this.setPhase('paused');
    else if (this.phase === 'paused') {
      this.lastTs = performance.now();
      this.setPhase('playing');
    }
  }

  public returnToTitle() {
    this.clearVfx();
    this.timeDilationTimer = 0;
    this.activeCallout = null;
    this.buildFighters();
    this.setPhase('title');
  }

  public toggleMute(): boolean {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.emitHud();
    return next;
  }

  public triggerMoveFromUi(slot: MoveSlot) {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.moveBuffer = { slot, timer: 0.16 };
  }

  private setPhase(p: GamePhase) {
    this.phase = p;
    document.body.dataset.state = p === 'victory' || p === 'defeat' ? 'gameover' : p;
    this.sound.updateContinuous(0, false, false);
    this.emitHud();
  }

  private triggerCallout(text: string, equation: string, caption: string, color: string) {
    this.calloutId += 1;
    this.activeCallout = { id: this.calloutId, text, equation, caption, color };
    this.calloutTimer = 1.25;
    this.emitHud();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }
    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'paused') this.togglePause();
      return;
    }
    if (this.phase === 'playing' && !e.repeat) {
      if (code === 'KeyJ') this.moveBuffer = { slot: 'light', timer: 0.16 };
      if (code === 'KeyL') this.moveBuffer = { slot: 'heavy', timer: 0.16 };
      if (code === 'KeyQ' || code === 'KeyU') this.moveBuffer = { slot: 'ex', timer: 0.16 };
      if (code === 'KeyF' || code === 'KeyK') this.moveBuffer = { slot: 'pull', timer: 0.16 };
      if (code === 'KeyE' || code === 'KeyI') this.moveBuffer = { slot: 'ult', timer: 0.16 };
      if (code === 'Space') this.moveBuffer = { slot: 'dash', timer: 0.16 };
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);
  private onBlur = () => this.keys.clear();
  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (e.button === 0) {
      // Left Click = Hand-to-Hand Combo Chain!
      this.moveBuffer = { slot: 'light', timer: 0.16 };
    } else if (e.button === 2) {
      // Right Click = Heavy / Law Signature Strike!
      this.moveBuffer = { slot: 'heavy', timer: 0.16 };
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    this.mouseYawOffset = nx * 0.42;
    this.mousePitchOffset = ny * 0.85;
  };

  private onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 10, scale = 1) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.pCursor];
      this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.9);
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(a) * s;
      p.vy = (Math.random() * 0.8 + 0.25) * s * 0.7;
      p.vz = Math.sin(a) * s;
      p.life = 0.28 + Math.random() * 0.36;
      p.maxLife = p.life;
      p.scale = scale * (0.65 + Math.random() * 0.7);
      p.color.setHex(colorHex);
    }
  }

  private spawnAfterimage(actor: FighterState, colorHex: number) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ghostGeo, mat);
    mesh.position.set(actor.x, 1.75, actor.z);
    mesh.rotation.y = actor.heading;
    this.scene.add(mesh);
    this.afterimages.push({ mesh, life: 0.36, maxLife: 0.36 });
  }

  private spawnProjectile(opts: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    radius: number;
    damage: number;
    fromPlayer: boolean;
    life: number;
    color: number;
    kind: Projectile['kind'];
    pullStrength: number;
  }) {
    const geo =
      opts.kind === 'beam'
        ? this.beamGeo
        : opts.kind === 'star'
        ? this.starGeo
        : opts.kind === 'vortex'
        ? this.vortexGeo
        : this.waveGeo;
    const mat = createAnimeToonMaterial({
      color: opts.kind === 'vortex' ? 0x100b22 : opts.color,
      emissive: opts.color,
      emissiveStrength: 1.15,
      rimColor: 0xffffff,
      rimStrength: 1.0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(opts.x, 2.0, opts.z);
    if (opts.kind === 'beam') {
      mesh.rotation.y = Math.atan2(opts.vx, opts.vz);
    } else if (opts.kind === 'wave' || opts.kind === 'vortex') {
      mesh.rotation.x = Math.PI / 2;
    }
    addInkOutline(mesh, 1.08);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      x: opts.x,
      y: 2.0,
      z: opts.z,
      vx: opts.vx,
      vz: opts.vz,
      radius: opts.radius,
      damage: opts.damage,
      fromPlayer: opts.fromPlayer,
      life: opts.life,
      kind: opts.kind,
      pullStrength: opts.pullStrength,
    });
  }

  private executeMove(actor: FighterState, target: FighterState, charId: CharacterId, slot: MoveSlot, isPlayer: boolean): boolean {
    const def = MOVES[charId][slot];
    if (actor.cd[slot] > 0 || actor.hitstunTimer > 0) return false;
    if (isPlayer && actor.meter < def.meterCost) return false;

    if (isPlayer) {
      actor.meter = Math.max(0, actor.meter - def.meterCost);
      actor.cd[slot] = def.cooldown * this.stats.cooldownMult;
    } else {
      actor.cd[slot] = def.cooldown * 1.15;
    }

    // Face opponent sharply before every strike!
    const dx = target.x - actor.x;
    const dz = target.z - actor.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist;
    const nz = dz / dist;
    actor.heading = Math.atan2(nx, nz);

    const dmgScale = isPlayer ? this.stats.damageMult : computeRivalConfig(this.round, charId).damageScale;
    const pal = CHARACTERS[charId].palette;

    if (slot === 'dash') {
      // High-speed anime Flash Step / Relative Step with 3 colored afterimages!
      this.sound.playDash();
      actor.invulnTimer = 0.24;
      actor.animState = 'dash';
      actor.animTimer = 0.24;
      actor.animDuration = 0.24;
      const moveX = isPlayer ? (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) : nx;
      const moveZ = isPlayer ? (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) : nz;
      const fx = moveX !== 0 || moveZ !== 0 ? moveX : nx;
      const fz = moveX !== 0 || moveZ !== 0 ? moveZ : nz;
      const fl = Math.hypot(fx, fz) || 1;
      const stepColors = charId === 'einstein' ? [0x2be4ff, 0xe879f9, 0x5b2eff] : [0xff7a18, 0xd9a441, 0xd63838];
      for (let i = 0; i < 3; i++) {
        this.spawnAfterimage(actor, stepColors[i]);
        actor.x += (fx / fl) * 2.1;
        actor.z += (fz / fl) * 2.1;
      }
      const c = clampToArena(actor.x, actor.z, this.arena.radius - 1.2);
      actor.x = c.x;
      actor.z = c.z;
      if (isPlayer) {
        actor.meter = Math.min(MAX_METER, actor.meter + def.meterGain * this.stats.meterGainMult);
        this.speedLines = Math.max(this.speedLines, 0.85);
      }
      return true;
    }

    if (slot === 'light') {
      // 4-hit Hand-to-Hand Combo Chain with magnetic forward lunge!
      const step = actor.comboResetTimer > 0 ? actor.comboStep % 4 : 0;
      actor.comboStep = (step + 1) % 4;
      actor.comboResetTimer = 0.85;
      actor.animState = (`light${step}` as AnimState);
      actor.animTimer = step === 3 ? 0.36 : 0.22;
      actor.animDuration = actor.animTimer;
      // Snappy melee lunge forward
      actor.vx = nx * (dist > 4.2 ? 18 : 8);
      actor.vz = nz * (dist > 4.2 ? 18 : 8);
      this.sound.playImpact(step === 3);
      this.spawnParticles(actor.x + nx * 1.6, 2.0, actor.z + nz * 1.6, step === 3 ? 16 : 8, pal.energyHex, 11, 0.85);

      if (dist <= def.range + (step === 3 ? 1.5 : 0.5)) {
        const hitDmg = computeHitDamage(def.damage, dmgScale, isPlayer ? this.comboHits : 1, target.blocking, step);
        this.applyHit(target, actor, hitDmg, nx * (step === 3 ? 19 : def.knockback), nz * (step === 3 ? 19 : def.knockback), def.hitstop, !isPlayer, def.color);
        if (isPlayer) {
          actor.meter = Math.min(MAX_METER, actor.meter + def.meterGain * this.stats.meterGainMult);
          if (step === 3) this.triggerCallout(def.callout, def.equation, def.caption, def.color);
        }
      }
      this.breakBenchNear(actor.x + nx * 2.2, actor.z + nz * 2.2, 3.6, 45);
      return true;
    }

    if (slot === 'heavy') {
      actor.animState = 'heavy';
      actor.animTimer = 0.42;
      actor.animDuration = 0.42;
      this.speedLines = Math.max(this.speedLines, 0.9);
      if (isPlayer) {
        actor.meter = Math.min(MAX_METER, actor.meter + def.meterGain * this.stats.meterGainMult);
        this.triggerCallout(def.callout, def.equation, def.caption, def.color);
      }

      if (charId === 'newton') {
        // Inertia Lock shattering lunge-palm + shockwave!
        this.sound.playInertiaLock();
        actor.vx = nx * 26;
        actor.vz = nz * 26;
        this.spawnAfterimage(actor, 0xd9a441);
        this.spawnProjectile({
          x: actor.x + nx * 2.2,
          z: actor.z + nz * 2.2,
          vx: nx * 32,
          vz: nz * 32,
          radius: 2.0,
          damage: computeHitDamage(def.damage, dmgScale, isPlayer ? this.comboHits : 1, target.blocking, 2),
          fromPlayer: isPlayer,
          life: 0.72,
          color: 0xff7a18,
          kind: 'wave',
          pullStrength: 0,
        });
      } else {
        // Lorentz Contraction high-velocity cyan relativistic beam!
        this.sound.playLorentzBeam();
        this.spawnProjectile({
          x: actor.x + nx * 5.0,
          z: actor.z + nz * 5.0,
          vx: nx * 44,
          vz: nz * 44,
          radius: 2.2,
          damage: computeHitDamage(def.damage, dmgScale, isPlayer ? this.comboHits : 1, target.blocking, 2),
          fromPlayer: isPlayer,
          life: 0.95,
          color: 0x2be4ff,
          kind: 'beam',
          pullStrength: 0,
        });
      }
      this.breakBenchNear(actor.x + nx * 3.0, actor.z + nz * 3.0, 5.2, 90);
      return true;
    }

    if (slot === 'ex') {
      actor.animState = 'ex';
      actor.animTimer = 0.45;
      actor.animDuration = 0.45;
      this.impactFlashTimer = 0.055;
      this.speedLines = 1.0;
      if (isPlayer) this.triggerCallout(def.callout, def.equation, def.caption, def.color);

      if (charId === 'newton') {
        // Action & Reaction shockwave burst!
        this.sound.playUltimate(true);
        this.spawnParticles(actor.x, 2.0, actor.z, 28, 0xd63838, 18, 1.3);
        if (dist <= def.range) {
          this.applyHit(target, actor, computeHitDamage(def.damage, dmgScale, 1, target.blocking), nx * 26, nz * 26, 0.085, !isPlayer, '#D63838');
        }
        actor.vx = -nx * 14;
        actor.vz = -nz * 14;
      } else {
        // Time Dilation slowing sphere!
        this.sound.playTimeDilation();
        if (isPlayer) this.timeDilationTimer = 3.2;
        this.spawnParticles(actor.x, 2.0, actor.z, 28, 0x2be4ff, 16, 1.25);
        this.spawnAfterimage(actor, 0x5b2eff);
        if (dist <= def.range) {
          this.applyHit(target, actor, computeHitDamage(def.damage, dmgScale, 1, target.blocking), nx * 8, nz * 8, 0.065, !isPlayer, '#5B2EFF');
        }
      }
      return true;
    }

    if (slot === 'pull') {
      actor.animState = 'pull';
      actor.animTimer = 0.48;
      actor.animDuration = 0.48;
      this.speedLines = 0.92;
      if (isPlayer) this.triggerCallout(def.callout, def.equation, def.caption, def.color);
      this.sound.playTimeDilation();
      this.spawnParticles(target.x, 2.2, target.z, 22, pal.energyHex, 14, 1.2);
      if (dist <= def.range) {
        const pull = charId === 'newton' ? -26 : 12;
        this.applyHit(target, actor, computeHitDamage(def.damage, dmgScale, 1, target.blocking), nx * pull, nz * pull, 0.09, !isPlayer, def.color);
      }
      return true;
    }

    if (slot === 'ult') {
      // 3-Bar Ultimate Super!
      actor.animState = 'ult';
      actor.animTimer = 0.72;
      actor.animDuration = 0.72;
      this.impactFlashTimer = 0.095;
      this.speedLines = 1.0;
      this.trauma = 0.85;
      this.sound.playUltimate(charId === 'newton');
      if (isPlayer) this.triggerCallout(def.callout, def.equation, def.caption, def.color);

      if (charId === 'newton') {
        // Binary Stars: twin Gold Sun + Red Dwarf spheres blazing forward!
        for (const side of [-1, 1]) {
          const px = -nz * side * 2.8;
          const pz = nx * side * 2.8;
          this.spawnProjectile({
            x: actor.x + nx * 2.5 + px,
            z: actor.z + nz * 2.5 + pz,
            vx: nx * 30,
            vz: nz * 30,
            radius: 2.8,
            damage: Math.round(def.damage * 0.55 * dmgScale),
            fromPlayer: isPlayer,
            life: 2.2,
            color: side === -1 ? 0xd9a441 : 0xd63838,
            kind: 'star',
            pullStrength: 8,
          });
        }
      } else {
        // Spacetime Warp: colossal black hole vortex!
        this.spawnProjectile({
          x: actor.x + nx * 3.8,
          z: actor.z + nz * 3.8,
          vx: nx * 16,
          vz: nz * 16,
          radius: 4.0,
          damage: Math.round(def.damage * 0.9 * dmgScale),
          fromPlayer: isPlayer,
          life: 2.5,
          color: 0x5b2eff,
          kind: 'vortex',
          pullStrength: 24,
        });
      }
      return true;
    }
    return false;
  }

  private breakBenchNear(x: number, z: number, range: number, dmg: number) {
    const broken = this.arena.damageBenchNear(x, z, range, dmg);
    if (broken) {
      this.sound.playImpact(true);
      this.spawnParticles(broken.x, 1.2, broken.z, 26, 0x7c4e2e, 14, 1.2);
      this.score += 120;
    }
  }

  private applyHit(
    target: FighterState,
    attacker: FighterState,
    dmg: number,
    kx: number,
    kz: number,
    hitstop: number,
    targetIsPlayer: boolean,
    _color: string
  ) {
    if (target.invulnTimer > 0) return;

    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 1.0;
    target.vx += kx * (target.blocking ? 0.35 : 1);
    target.vz += kz * (target.blocking ? 0.35 : 1);
    if (!target.blocking) {
      target.hitstunTimer = hitstop >= 0.07 ? 0.34 : 0.2;
      target.animState = 'hitstun';
      target.animTimer = target.hitstunTimer;
      target.animDuration = target.hitstunTimer;
    }

    this.hitstopTimer = hitstop;
    this.trauma = Math.min(1, this.trauma + (hitstop >= 0.07 ? 0.55 : 0.26));
    if (dmg >= 95) {
      this.impactFlashTimer = 0.06;
      this.speedLines = Math.max(this.speedLines, 0.92);
    }

    this.sound.playImpact(dmg >= 90);
    this.spawnParticles(
      target.x,
      2.1,
      target.z,
      dmg >= 90 ? 24 : 10,
      target.blocking ? 0xffffff : targetIsPlayer ? 0xd63838 : CHARACTERS[this.playerChar].palette.energyHex,
      dmg >= 90 ? 18 : 11,
      dmg >= 90 ? 1.25 : 0.85
    );

    if (!targetIsPlayer) {
      this.comboHits += 1;
      this.comboDropTimer = 1.65;
      if (this.comboHits > this.maxCombo) this.maxCombo = this.comboHits;
      this.score += Math.round(dmg * 1.4 * this.stats.scoreMult);
      attacker.meter = Math.min(MAX_METER, attacker.meter + 10 * this.stats.meterGainMult);
    } else {
      target.meter = Math.min(MAX_METER, target.meter + 14);
    }

    if (target.hp <= 0 && this.phase === 'playing') {
      this.finishRound(!targetIsPlayer);
    }
  }

  private finishRound(playerWonRound: boolean) {
    if (playerWonRound) {
      this.playerWins += 1;
      this.rival.animState = 'ko';
      this.score += Math.round(500 * this.round * this.stats.scoreMult);
      this.sound.playVictory();
    } else {
      this.rivalWins += 1;
      this.player.animState = 'ko';
      this.sound.playDefeat();
    }

    if (this.playerWins >= ROUNDS_TO_WIN) {
      this.setPhase('victory');
      this.onMatchEnd(true, Math.round(this.score), this.playerWins, this.maxCombo);
    } else if (this.rivalWins >= ROUNDS_TO_WIN) {
      this.setPhase('defeat');
      this.onMatchEnd(false, Math.round(this.score), this.playerWins, this.maxCombo);
    } else {
      this.round += 1;
      window.setTimeout(() => {
        if (!this.disposed && this.phase === 'playing') this.beginRound();
      }, 1150);
      this.triggerCallout(
        playerWonRound ? 'K.O.!' : 'DOWN!',
        `NEXT: ROUND ${this.round}`,
        playerWonRound ? 'Momentum secured — prepare for clash!' : 'Re-calibrate and counter-attack!',
        playerWonRound ? '#D9A441' : '#D63838'
      );
    }
  }

  private stepSimulation(dt: number) {
    this.elapsed += dt;
    this.arena.update(this.elapsed, dt);

    if (this.phase === 'title') {
      // Dramatic low hero showcase framing BOTH tall anime fighters face-to-face!
      const t = this.elapsed * 0.35;
      this.player.x = -3.6;
      this.player.z = 1.6;
      this.player.heading = Math.PI * 0.42;
      this.rival.x = 3.6;
      this.rival.z = -1.6;
      this.rival.heading = -Math.PI * 0.58;
      this.player.rig.animate(this.elapsed, 'idle', 0, 0.1, 0.5);
      this.rival.rig.animate(this.elapsed + 1.1, 'idle', 0, 0.1, 0.5);
      this.syncTransforms();

      _v1.set(Math.sin(t) * 3.8, 3.6, 12.2 + Math.cos(t) * 1.4);
      _v2.set(0, 2.35, -0.5);
      const k = 1 - Math.exp(-3.0 * dt);
      this.camPos.lerp(_v1, k);
      this.camLook.lerp(_v2, k);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.phase !== 'playing') {
      this.updateParticles(dt * 0.2);
      return;
    }

    // Round Clock
    this.roundTimer = Math.max(0, this.roundTimer - dt);
    if (this.roundTimer <= 0) {
      this.finishRound(this.player.hp >= this.rival.hp);
      return;
    }

    // Decay impact flashes, speed lines & hitstop
    this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
    this.speedLines = Math.max(0, this.speedLines - dt * 2.2);
    this.trauma = Math.max(0, this.trauma - dt * 2.8);
    this.player.hitFlash = Math.max(0, this.player.hitFlash - dt * 5.2);
    this.rival.hitFlash = Math.max(0, this.rival.hitFlash - dt * 5.2);
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.activeCallout = null;
    }
    if (this.comboDropTimer > 0) {
      this.comboDropTimer -= dt;
      if (this.comboDropTimer <= 0) this.comboHits = 0;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraBehindBack(dt);
      return;
    }

    if (this.timeDilationTimer > 0) this.timeDilationTimer = Math.max(0, this.timeDilationTimer - dt);
    const enemyScale = this.timeDilationTimer > 0 ? 0.45 : 1.0;

    // Tick cooldowns & timers
    const tickActor = (a: FighterState, d: number) => {
      for (const k of Object.keys(a.cd) as MoveSlot[]) a.cd[k] = Math.max(0, a.cd[k] - d);
      a.invulnTimer = Math.max(0, a.invulnTimer - d);
      a.hitstunTimer = Math.max(0, a.hitstunTimer - d);
      a.comboResetTimer = Math.max(0, a.comboResetTimer - d);
      if (a.animTimer > 0) a.animTimer = Math.max(0, a.animTimer - d);
    };
    tickActor(this.player, dt);
    tickActor(this.rival, dt * enemyScale);

    // Player camera-relative movement (WASD moves relative to behind-the-back facing!)
    const dxR = this.rival.x - this.player.x;
    const dzR = this.rival.z - this.player.z;
    const distR = Math.hypot(dxR, dzR) || 1;
    const fwdX = dxR / distR;
    const fwdZ = dzR / distR;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    this.player.blocking = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const inFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const inSide = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    const pSpd = CHARACTERS[this.playerChar].speed * this.stats.speedMult * (this.player.blocking ? 0.45 : 1);
    if (this.player.hitstunTimer <= 0 && (inFwd !== 0 || inSide !== 0)) {
      const mx = fwdX * inFwd + rightX * inSide;
      const mz = fwdZ * inFwd + rightZ * inSide;
      const ml = Math.hypot(mx, mz) || 1;
      this.player.vx += (mx / ml) * pSpd * 5.2 * dt;
      this.player.vz += (mz / ml) * pSpd * 5.2 * dt;
    }

    // Soft lock-on heading toward rival
    if (this.player.hitstunTimer <= 0) {
      this.player.heading = Math.atan2(fwdX, fwdZ);
    }

    // Execute buffered attack!
    if (this.moveBuffer) {
      this.moveBuffer.timer -= dt;
      if (this.executeMove(this.player, this.rival, this.playerChar, this.moveBuffer.slot, true)) {
        this.moveBuffer = null;
      } else if (this.moveBuffer.timer <= 0) {
        this.moveBuffer = null;
      }
    }

    // Rival AI
    this.stepRivalAI(dt * enemyScale);

    // Apply velocities & arena clamps
    const stepPos = (a: FighterState, d: number) => {
      a.vx *= Math.exp(-7.5 * d);
      a.vz *= Math.exp(-7.5 * d);
      a.x += a.vx * d;
      a.z += a.vz * d;
      const c = clampToArena(a.x, a.z, this.arena.radius - 1.2);
      a.x = c.x;
      a.z = c.z;
    };
    stepPos(this.player, dt);
    stepPos(this.rival, dt * enemyScale);

    // Physical separation between fighters
    const sdx = this.rival.x - this.player.x;
    const sdz = this.rival.z - this.player.z;
    const sd = Math.hypot(sdx, sdz) || 0.001;
    if (sd < 2.2) {
      const overlap = (2.2 - sd) * 0.5;
      this.player.x -= (sdx / sd) * overlap;
      this.player.z -= (sdz / sd) * overlap;
      this.rival.x += (sdx / sd) * overlap;
      this.rival.z += (sdz / sd) * overlap;
    }

    // Victorian Station speeding train hazard damage!
    if (this.arena.trainHazard.active) {
      for (const isP of [true, false]) {
        const a = isP ? this.player : this.rival;
        if (Math.abs(a.z - this.arena.trainHazard.z) < 2.6 && Math.abs(a.x - this.arena.trainHazard.x) < 12) {
          this.applyHit(a, isP ? this.rival : this.player, 110, 0, a.z < this.arena.trainHazard.z ? -24 : 24, 0.08, isP, '#FF7A18');
        }
      }
    }

    // Projectiles, afterimages, particles
    this.updateProjectiles(dt, enemyScale);
    this.updateAfterimages(dt);
    this.updateParticles(dt);

    // Update fighter animation poses
    const pMoveSpd = Math.hypot(this.player.vx, this.player.vz);
    const rMoveSpd = Math.hypot(this.rival.vx, this.rival.vz);
    const pState: AnimState =
      this.player.animTimer > 0
        ? this.player.animState
        : this.player.blocking
        ? 'guard'
        : pMoveSpd > 2.2
        ? 'run'
        : 'idle';
    const rState: AnimState =
      this.rival.animTimer > 0
        ? this.rival.animState
        : this.rival.blocking
        ? 'guard'
        : rMoveSpd > 2.2
        ? 'run'
        : 'idle';

    const pProg = this.player.animTimer > 0 ? 1 - this.player.animTimer / Math.max(0.01, this.player.animDuration) : 0;
    const rProg = this.rival.animTimer > 0 ? 1 - this.rival.animTimer / Math.max(0.01, this.rival.animDuration) : 0;
    this.player.rig.animate(this.elapsed, pState, pProg, pMoveSpd / 14, this.player.meter / MAX_METER);
    this.rival.rig.animate(this.elapsed * enemyScale, rState, rProg, rMoveSpd / 14, this.rival.meter / MAX_METER);
    this.player.rig.setFlash(this.player.hitFlash);
    this.rival.rig.setFlash(this.rival.hitFlash);
    this.syncTransforms();

    this.updateCameraBehindBack(dt);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.06) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private stepRivalAI(d: number) {
    const cfg = computeRivalConfig(this.round, this.rivalChar);
    this.aiStrafeSwap -= d;
    if (this.aiStrafeSwap <= 0) {
      this.aiStrafeSwap = 1.6 + Math.random() * 1.8;
      this.aiStrafeDir *= -1;
    }

    const dx = this.player.x - this.rival.x;
    const dz = this.player.z - this.rival.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;
    this.rival.heading = Math.atan2(nx, nz);

    if (this.rival.hitstunTimer <= 0) {
      const push = dist > 5.2 ? 0.9 : dist < 3.0 ? -0.4 : 0.1;
      const sx = -nz * this.aiStrafeDir * 0.6;
      const sz = nx * this.aiStrafeDir * 0.6;
      this.rival.vx += (nx * push + sx) * cfg.speed * 4.2 * d;
      this.rival.vz += (nz * push + sz) * cfg.speed * 4.2 * d;
    }

    this.aiTimer -= d;
    if (this.aiTimer <= 0 && this.rival.hitstunTimer <= 0) {
      this.aiTimer = cfg.attackInterval * (0.8 + Math.random() * 0.45);
      if (dist < 5.6 && Math.random() < 0.68) {
        this.executeMove(this.rival, this.player, this.rivalChar, 'light', false);
      } else if (Math.random() < 0.72) {
        this.executeMove(this.rival, this.player, this.rivalChar, 'heavy', false);
      } else {
        this.executeMove(this.rival, this.player, this.rivalChar, 'dash', false);
      }
    }
  }

  private updateProjectiles(dt: number, enemyScale: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const d = p.fromPlayer ? dt : dt * enemyScale;
      p.life -= d;
      p.x += p.vx * d;
      p.z += p.vz * d;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === 'vortex' || p.kind === 'star') p.mesh.rotation.z += d * 9;

      const target = p.fromPlayer ? this.rival : this.player;
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      if (p.pullStrength > 0 && dist < 14) {
        target.vx -= (dx / dist) * p.pullStrength * d * 2.2;
        target.vz -= (dz / dist) * p.pullStrength * d * 2.2;
      }

      if (dist < p.radius + 1.45) {
        this.applyHit(
          target,
          p.fromPlayer ? this.player : this.rival,
          p.damage,
          (dx / dist) * 22,
          (dz / dist) * 22,
          0.085,
          !p.fromPlayer,
          '#2BE4FF'
        );
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || Math.hypot(p.x, p.z) > this.arena.radius + 14) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateAfterimages(dt: number) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      const m = a.mesh.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, (a.life / a.maxLife) * 0.55);
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        m.dispose();
        this.afterimages.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.life <= 0) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        _mat.makeTranslation(0, -999, 0);
        this.particleMesh.setMatrixAt(i, _mat);
        continue;
      }
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.15) {
        p.y = 0.15;
        p.vy *= -0.4;
      }
      const s = p.scale * (p.life / p.maxLife);
      _v1.set(p.x, p.y, p.z);
      _scale.set(s, s, s);
      _mat.compose(_v1, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private syncTransforms() {
    this.player.rig.root.position.set(this.player.x, 0, this.player.z);
    this.player.rig.root.rotation.y = this.player.heading;
    this.rival.rig.root.position.set(this.rival.x, 0, this.rival.z);
    this.rival.rig.root.rotation.y = this.rival.heading;
  }

  /**
   * Low, cinematic over-the-shoulder behind-the-back 3D anime fighter camera!
   * Anchored behind the player's right shoulder looking straight past them at the rival.
   */
  private updateCameraBehindBack(dt: number) {
    const dx = this.rival.x - this.player.x;
    const dz = this.rival.z - this.player.z;
    const dist = Math.hypot(dx, dz) || 1;
    const fx = dx / dist;
    const fz = dz / dist;
    const rx = -fz;
    const rz = fx;

    // Slight mouse-aim parallax orbit around the fighter
    const backDist = 7.4;
    const sideOffset = 1.65 + this.mouseYawOffset * 2.2;
    const height = Math.max(2.35, Math.min(4.6, 3.35 - this.mousePitchOffset * 0.7));

    _v1.set(
      this.player.x - fx * backDist + rx * sideOffset,
      height,
      this.player.z - fz * backDist + rz * sideOffset
    );
    _v2.set(
      this.rival.x * 0.7 + this.player.x * 0.3,
      2.3 + this.mousePitchOffset * 0.35,
      this.rival.z * 0.7 + this.player.z * 0.3
    );

    const k = 1 - Math.exp(-7.5 * dt);
    this.camPos.lerp(_v1, k);
    this.camLook.lerp(_v2, k);

    const shake = this.trauma * this.trauma * 0.9;
    this.camera.position.set(
      this.camPos.x + (Math.random() * 2 - 1) * shake,
      this.camPos.y + (Math.random() * 2 - 1) * shake,
      this.camPos.z
    );
    this.camera.lookAt(this.camLook);
  }

  private emitHud() {
    this.onHudUpdate({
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
      cooldowns: {
        light: Number(this.player.cd.light.toFixed(1)),
        heavy: Number(this.player.cd.heavy.toFixed(1)),
        ex: Number(this.player.cd.ex.toFixed(1)),
        pull: Number(this.player.cd.pull.toFixed(1)),
        ult: Number(this.player.cd.ult.toFixed(1)),
        dash: Number(this.player.cd.dash.toFixed(1)),
      },
      callout: this.activeCallout,
      playerChar: this.playerChar,
      rivalChar: this.rivalChar,
      stageId: this.stageId,
      muted: this.sound.isMuted(),
      impactFlash: this.impactFlashTimer > 0,
      speedLines: Number(this.speedLines.toFixed(2)),
      timeDilated: this.timeDilationTimer > 0,
      trainWarning: this.arena.trainHazard.warning,
      blocking: this.player.blocking,
    });
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.resizeObserver.disconnect();
    this.clearVfx();
    this.arena.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
