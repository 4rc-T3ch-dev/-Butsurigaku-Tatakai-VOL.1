export type CharacterId = 'newton' | 'einstein';

export type StageId = 'colonnade' | 'station' | 'viaduct' | 'sundial';

export type UpgradeKey =
  | 'force'
  | 'momentum'
  | 'dilation'
  | 'potential'
  | 'relativity';

export type UpgradeLevels = Record<UpgradeKey, number>;

export interface UpgradeDef {
  key: UpgradeKey;
  title: string;
  equation: string;
  description: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  color: string;
  effectLabel: (level: number) => string;
}

export interface PlayerProfile {
  username: string;
  character: CharacterId;
  highScore: number;
  points: number;
  wins: number;
  matches: number;
  maxCombo: number;
  bestRound: number;
  upgrades: UpgradeLevels;
  updatedAt: string;
}

export interface LeaderboardEntry {
  rank?: number;
  username: string;
  character: CharacterId;
  highScore: number;
  wins: number;
  maxCombo: number;
  bestRound: number;
  updatedAt: string;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  era: string;
  hp: number;
  speed: number;
  weight: number;
  quoteIntro: string;
  palette: {
    primary: string;
    secondary: string;
    energy: string;
    accent: string;
    primaryHex: number;
    secondaryHex: number;
    energyHex: number;
    accentHex: number;
  };
}

export interface StageConfig {
  id: StageId;
  name: string;
  shortName: string;
  radius: number;
  hazard: string;
  fogColor: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  shadowTint: number;
}

export type MoveSlot = 'light' | 'heavy' | 'ex' | 'pull' | 'ult' | 'dash';

export interface MoveDef {
  slot: MoveSlot;
  keyLabel: string;
  name: string;
  equation: string;
  callout: string;
  caption: string;
  meterCost: number; // 0..300
  meterGain: number;
  cooldown: number;
  damage: number;
  range: number;
  knockback: number;
  hitstop: number;
  color: string;
}

export const ARENA_RADIUS = 24.0;
export const ROUND_TIME_SECONDS = 99;
export const MAX_METER = 300;
export const ROUNDS_TO_WIN = 2;

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  newton: {
    id: 'newton',
    name: 'Isaac Newton',
    title: 'Master of Classical Mechanics',
    era: '1643–1727',
    hp: 1050,
    speed: 11.4,
    weight: 1.2,
    quoteIntro: 'Every action meets its equal reaction.',
    palette: {
      primary: '#1E1A2B',
      secondary: '#D9A441',
      energy: '#FF7A18',
      accent: '#D63838',
      primaryHex: 0x1e1a2b,
      secondaryHex: 0xd9a441,
      energyHex: 0xff7a18,
      accentHex: 0xd63838,
    },
  },
  einstein: {
    id: 'einstein',
    name: 'Albert Einstein',
    title: 'Architect of Spacetime',
    era: '1879–1955',
    hp: 950,
    speed: 13.4,
    weight: 0.9,
    quoteIntro: 'Time is merely a stubborn illusion.',
    palette: {
      primary: '#4A4E59',
      secondary: '#E4E7EC',
      energy: '#2BE4FF',
      accent: '#5B2EFF',
      primaryHex: 0x4a4e59,
      secondaryHex: 0xe4e7ec,
      energyHex: 0x2be4ff,
      accentHex: 0x5b2eff,
    },
  },
};

export const STAGES: StageConfig[] = [
  {
    id: 'colonnade',
    name: 'Classical Colonnade Courtyard',
    shortName: 'Colonnade',
    radius: 25,
    hazard: 'Destructible Benches',
    fogColor: 0xc2d4e8,
    skyTop: '#16315e',
    skyMid: '#3c71b0',
    skyHorizon: '#f2dcc0',
    sunColor: 0xfff0cc,
    sunIntensity: 1.65,
    hemiSky: 0x7cb8f0,
    hemiGround: 0x5a4c3f,
    hemiIntensity: 0.78,
    shadowTint: 0x263152,
  },
  {
    id: 'station',
    name: 'Victorian Grand Train Station',
    shortName: 'Train Station',
    radius: 27,
    hazard: 'Speeding Steam Train',
    fogColor: 0x252c3f,
    skyTop: '#0d1221',
    skyMid: '#1e2c47',
    skyHorizon: '#4f3a2e',
    sunColor: 0xffb86c,
    sunIntensity: 1.45,
    hemiSky: 0x4da6bd,
    hemiGround: 0x3b2a22,
    hemiIntensity: 0.65,
    shadowTint: 0x16192c,
  },
  {
    id: 'viaduct',
    name: 'Oceanic Stone Viaduct',
    shortName: 'Ocean Viaduct',
    radius: 28,
    hazard: 'Reactive Ocean Plumes',
    fogColor: 0x8cc6eb,
    skyTop: '#0d4a8e',
    skyMid: '#2a80cf',
    skyHorizon: '#cfe9fa',
    sunColor: 0xffffff,
    sunIntensity: 1.72,
    hemiSky: 0x99dcff,
    hemiGround: 0x185b8a,
    hemiIntensity: 0.82,
    shadowTint: 0x1b3661,
  },
  {
    id: 'sundial',
    name: 'Gravitational Sundial Platform',
    shortName: 'Sundial Core',
    radius: 22,
    hazard: 'Rotating Time Vortex',
    fogColor: 0x231d3d,
    skyTop: '#09091a',
    skyMid: '#241b4e',
    skyHorizon: '#c97c36',
    sunColor: 0xffcb74,
    sunIntensity: 1.65,
    hemiSky: 0x6f5aff,
    hemiGround: 0x4a2c24,
    hemiIntensity: 0.72,
    shadowTint: 0x181330,
  },
];

export const STAGE_MAP: Record<StageId, StageConfig> = {
  colonnade: STAGES[0],
  station: STAGES[1],
  viaduct: STAGES[2],
  sundial: STAGES[3],
};

export const MOVES: Record<CharacterId, Record<MoveSlot, MoveDef>> = {
  newton: {
    light: {
      slot: 'light',
      keyLabel: 'LMB / J',
      name: 'Infinite Acceleration',
      equation: 'F = ma',
      callout: 'F = ma!',
      caption: 'Rapid melee combo barrage — force scales with velocity',
      meterCost: 0,
      meterGain: 16,
      cooldown: 0.24,
      damage: 42,
      range: 4.8,
      knockback: 5.5,
      hitstop: 0.036,
      color: '#FF7A18',
    },
    heavy: {
      slot: 'heavy',
      keyLabel: 'RMB / L',
      name: 'Inertia Lock',
      equation: 'ΣF = 0',
      callout: 'INERTIA LOCK!',
      caption: 'Objects keep moving until an unbalanced force strikes',
      meterCost: 0,
      meterGain: 28,
      cooldown: 0.92,
      damage: 105,
      range: 6.2,
      knockback: 18,
      hitstop: 0.078,
      color: '#D9A441',
    },
    ex: {
      slot: 'ex',
      keyLabel: 'Q / U',
      name: 'Action & Reaction',
      equation: 'F₁ = −F₂',
      callout: 'ACTION & REACTION!',
      caption: 'Counter-shockwave launches both fighters apart',
      meterCost: 100,
      meterGain: 0,
      cooldown: 1.8,
      damage: 130,
      range: 8.5,
      knockback: 26,
      hitstop: 0.085,
      color: '#D63838',
    },
    pull: {
      slot: 'pull',
      keyLabel: 'F / K',
      name: 'Gravity Collapse',
      equation: 'F = Gm₁m₂/r²',
      callout: 'GRAVITY COLLAPSE!',
      caption: 'Pulls target straight in for a crushing slam',
      meterCost: 100,
      meterGain: 0,
      cooldown: 2.2,
      damage: 135,
      range: 18,
      knockback: -22,
      hitstop: 0.085,
      color: '#FF7A18',
    },
    ult: {
      slot: 'ult',
      keyLabel: 'E / I',
      name: 'Binary Stars',
      equation: 'F = G·M₁M₂/r²',
      callout: 'BINARY STARS!',
      caption: 'Twin orbiting stars fire across the battlefield',
      meterCost: 300,
      meterGain: 0,
      cooldown: 4.5,
      damage: 320,
      range: 36,
      knockback: 34,
      hitstop: 0.115,
      color: '#FF7A18',
    },
    dash: {
      slot: 'dash',
      keyLabel: 'SPACE',
      name: 'Momentum Step',
      equation: 'p = mv',
      callout: 'FLASH STEP!',
      caption: 'Invulnerable burst dash along velocity vector',
      meterCost: 0,
      meterGain: 8,
      cooldown: 0.65,
      damage: 0,
      range: 0,
      knockback: 0,
      hitstop: 0,
      color: '#D9A441',
    },
  },
  einstein: {
    light: {
      slot: 'light',
      keyLabel: 'LMB / J',
      name: 'Photon Strike',
      equation: 'E = hf',
      callout: 'PHOTON CHAIN!',
      caption: 'High-speed palm strike combo charged with light energy',
      meterCost: 0,
      meterGain: 18,
      cooldown: 0.21,
      damage: 38,
      range: 4.8,
      knockback: 4.5,
      hitstop: 0.032,
      color: '#2BE4FF',
    },
    heavy: {
      slot: 'heavy',
      keyLabel: 'RMB / L',
      name: 'Lorentz Contraction',
      equation: 'L = L₀/γ',
      callout: 'LORENTZ CONTRACTION!',
      caption: 'Compresses space with a blazing cyan relativistic beam',
      meterCost: 0,
      meterGain: 30,
      cooldown: 1.0,
      damage: 112,
      range: 28,
      knockback: 20,
      hitstop: 0.082,
      color: '#2BE4FF',
    },
    ex: {
      slot: 'ex',
      keyLabel: 'Q / U',
      name: 'Time Dilation',
      equation: "Δt' = γΔt",
      callout: 'TIME DILATION!',
      caption: 'Spawns a clock-sphere slowing rival to 45% speed',
      meterCost: 100,
      meterGain: 0,
      cooldown: 2.0,
      damage: 65,
      range: 14,
      knockback: 8,
      hitstop: 0.07,
      color: '#5B2EFF',
    },
    pull: {
      slot: 'pull',
      keyLabel: 'F / K',
      name: 'Gravity Time Freeze',
      equation: 'g₀₀ = 1 − 2GM/rc²',
      callout: 'TIME FREEZE!',
      caption: 'Freezes rival frame momentarily and detonates shock ring',
      meterCost: 100,
      meterGain: 0,
      cooldown: 2.3,
      damage: 120,
      range: 16,
      knockback: 12,
      hitstop: 0.09,
      color: '#2BE4FF',
    },
    ult: {
      slot: 'ult',
      keyLabel: 'E / I',
      name: 'Spacetime Warp',
      equation: 'Gμν = 8πG/c⁴ Tμν',
      callout: 'SPACETIME WARP!',
      caption: 'Tears open a cosmic black hole pulling the arena inward',
      meterCost: 300,
      meterGain: 0,
      cooldown: 4.5,
      damage: 340,
      range: 34,
      knockback: 36,
      hitstop: 0.12,
      color: '#5B2EFF',
    },
    dash: {
      slot: 'dash',
      keyLabel: 'SPACE',
      name: 'Relative Step',
      equation: 'γ = 1/√(1−v²/c²)',
      callout: 'PHASE STEP!',
      caption: 'Light-speed blink leaving cyan & violet afterimages',
      meterCost: 0,
      meterGain: 8,
      cooldown: 0.58,
      damage: 0,
      range: 0,
      knockback: 0,
      hitstop: 0,
      color: '#2BE4FF',
    },
  },
};

export const DEFAULT_UPGRADES: UpgradeLevels = {
  force: 0,
  momentum: 0,
  dilation: 0,
  potential: 0,
  relativity: 0,
};

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'force',
    title: 'Force Coefficient',
    equation: 'F = ma',
    description: 'Boosts damage of all strikes, beams, and supers.',
    baseCost: 120,
    costScale: 1.55,
    maxLevel: 6,
    color: '#FF7A18',
    effectLabel: (lvl) => `+${lvl * 12}% DMG`,
  },
  {
    key: 'momentum',
    title: 'Momentum Step',
    equation: 'p = mv',
    description: 'Raises footwork speed, lunge reach, and dash energy.',
    baseCost: 110,
    costScale: 1.5,
    maxLevel: 6,
    color: '#2BE4FF',
    effectLabel: (lvl) => `+${lvl * 7}% SPD`,
  },
  {
    key: 'dilation',
    title: 'Time Constant',
    equation: "Δt' = γΔt",
    description: 'Speeds up Super Meter gain and reduces cooldowns.',
    baseCost: 140,
    costScale: 1.6,
    maxLevel: 6,
    color: '#5B2EFF',
    effectLabel: (lvl) => `+${lvl * 12}% METER`,
  },
  {
    key: 'potential',
    title: 'Potential Guard',
    equation: 'U = mgh',
    description: 'Raises maximum battle integrity (HP) each round.',
    baseCost: 100,
    costScale: 1.5,
    maxLevel: 6,
    color: '#D9A441',
    effectLabel: (lvl) => `+${lvl * 85} MAX HP`,
  },
  {
    key: 'relativity',
    title: 'Mass-Energy Yield',
    equation: 'E = mc²',
    description: 'Multiplies combo score and research points earned.',
    baseCost: 160,
    costScale: 1.65,
    maxLevel: 6,
    color: '#D63838',
    effectLabel: (lvl) => `+${lvl * 18}% SCORE`,
  },
];

export interface DerivedStats {
  maxHp: number;
  damageMult: number;
  speedMult: number;
  meterGainMult: number;
  cooldownMult: number;
  scoreMult: number;
}

export function deriveStats(char: CharacterId, upgrades?: Partial<UpgradeLevels>): DerivedStats {
  const u: UpgradeLevels = { ...DEFAULT_UPGRADES, ...(upgrades ?? {}) };
  const baseHp = CHARACTERS[char].hp;
  return {
    maxHp: baseHp + u.potential * 85,
    damageMult: 1 + u.force * 0.12,
    speedMult: 1 + u.momentum * 0.07,
    meterGainMult: 1 + u.dilation * 0.12,
    cooldownMult: Math.max(0.45, 1 - u.dilation * 0.07),
    scoreMult: 1 + u.relativity * 0.18,
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const def = UPGRADE_DEFS.find((d) => d.key === key);
  if (!def) return 999999;
  const clamped = Math.max(0, Math.min(currentLevel, def.maxLevel));
  return Math.round(def.baseCost * Math.pow(def.costScale, clamped));
}

export function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_\- ]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 16);
}

export function validateUsername(raw: string): { ok: boolean; username: string; error?: string } {
  const username = sanitizeUsername(raw);
  if (username.length < 2) {
    return { ok: false, username, error: 'Enter at least 2 letters or numbers.' };
  }
  return { ok: true, username };
}

export function computeComboMultiplier(comboHits: number): number {
  if (comboHits >= 12) return 4;
  if (comboHits >= 7) return 3;
  if (comboHits >= 4) return 2;
  return 1;
}

export function computeHitDamage(
  baseDamage: number,
  damageMult: number,
  comboHits: number,
  blocking: boolean,
  comboStep = 0
): number {
  // Subtle combo scaling like modern fighters so combos stay exciting and fair
  const stepBonus = 1 + Math.min(0.45, comboStep * 0.12);
  const scaling = Math.max(0.55, 1 - Math.max(0, comboHits - 4) * 0.04);
  const raw = baseDamage * damageMult * stepBonus * scaling;
  return Math.max(1, Math.round(blocking ? raw * 0.22 : raw));
}

export function computeMatchPointsAward(score: number, roundsCleared: number, won: boolean): number {
  const fromScore = Math.floor(Math.max(0, score) / 28);
  const fromRounds = Math.max(0, roundsCleared) * 60;
  const winBonus = won ? 110 : 30;
  return Math.min(1200, fromScore + fromRounds + winBonus);
}

export function computeRivalConfig(round: number, char: CharacterId): {
  maxHp: number;
  speed: number;
  attackInterval: number;
  damageScale: number;
} {
  const r = Math.max(1, Math.floor(round));
  return {
    maxHp: Math.round(CHARACTERS[char].hp * (1.0 + (r - 1) * 0.12)),
    speed: CHARACTERS[char].speed * Math.min(1.22, 0.86 + (r - 1) * 0.08),
    attackInterval: Math.max(0.85, 1.85 - (r - 1) * 0.18),
    damageScale: Math.min(1.65, 0.85 + (r - 1) * 0.14),
  };
}

export function clampToArena(
  x: number,
  z: number,
  radius: number = ARENA_RADIUS
): { x: number; z: number; hitWall: boolean; nx: number; nz: number } {
  const distSq = x * x + z * z;
  if (distSq <= radius * radius) {
    return { x, z, hitWall: false, nx: 0, nz: 0 };
  }
  const dist = Math.sqrt(distSq) || 1;
  const nx = x / dist;
  const nz = z / dist;
  return {
    x: nx * radius,
    z: nz * radius,
    hitWall: true,
    nx,
    nz,
  };
}
