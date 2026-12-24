import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_UPGRADES,
  UPGRADE_DEFS,
  computeMatchPointsAward,
  getUpgradeCost,
  validateUsername,
  type CharacterId,
  type LeaderboardEntry,
  type PlayerProfile,
  type UpgradeKey,
} from './src/game/rules';

interface StoreData {
  players: Record<string, PlayerProfile>;
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const SEED_PLAYERS: PlayerProfile[] = [
  {
    username: 'Principia_1687',
    character: 'newton',
    highScore: 4280,
    points: 620,
    wins: 6,
    matches: 8,
    maxCombo: 5,
    bestRound: 4,
    upgrades: { force: 3, momentum: 2, dilation: 1, potential: 2, relativity: 2 },
    updatedAt: '2026-12-20T10:15:00.000Z',
  },
  {
    username: 'Relativity_1905',
    character: 'einstein',
    highScore: 3940,
    points: 540,
    wins: 5,
    matches: 7,
    maxCombo: 5,
    bestRound: 4,
    upgrades: { force: 2, momentum: 3, dilation: 3, potential: 1, relativity: 2 },
    updatedAt: '2026-12-21T14:40:00.000Z',
  },
  {
    username: 'EmmyNoether',
    character: 'einstein',
    highScore: 3120,
    points: 380,
    wins: 4,
    matches: 6,
    maxCombo: 4,
    bestRound: 3,
    upgrades: { force: 2, momentum: 2, dilation: 2, potential: 1, relativity: 1 },
    updatedAt: '2026-12-22T09:20:00.000Z',
  },
  {
    username: 'Euler_Drift',
    character: 'newton',
    highScore: 2490,
    points: 260,
    wins: 3,
    matches: 5,
    maxCombo: 4,
    bestRound: 3,
    upgrades: { force: 1, momentum: 2, dilation: 1, potential: 1, relativity: 1 },
    updatedAt: '2026-12-22T18:05:00.000Z',
  },
  {
    username: 'MarieCurieLab',
    character: 'einstein',
    highScore: 1850,
    points: 180,
    wins: 2,
    matches: 4,
    maxCombo: 3,
    bestRound: 2,
    upgrades: { force: 1, momentum: 1, dilation: 1, potential: 1, relativity: 0 },
    updatedAt: '2026-12-23T12:10:00.000Z',
  },
];

function ensureStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial: StoreData = { players: {} };
      for (const p of SEED_PLAYERS) {
        initial.players[p.username.toLowerCase()] = p;
      }
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!parsed || typeof parsed.players !== 'object') {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const fallback: StoreData = { players: {} };
    for (const p of SEED_PLAYERS) {
      fallback.players[p.username.toLowerCase()] = p;
    }
    return fallback;
  }
}

let store: StoreData = ensureStore();

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

function getOrCreateProfile(username: string, character?: CharacterId): PlayerProfile {
  const key = username.toLowerCase();
  const existing = store.players[key];
  if (existing) {
    if (character === 'newton' || character === 'einstein') {
      existing.character = character;
    }
    return existing;
  }
  const profile: PlayerProfile = {
    username,
    character: character === 'einstein' ? 'einstein' : 'newton',
    highScore: 0,
    points: 180, // Starting research grant so players can test upgrades early
    wins: 0,
    matches: 0,
    maxCombo: 1,
    bestRound: 1,
    upgrades: { ...DEFAULT_UPGRADES },
    updatedAt: new Date().toISOString(),
  };
  store.players[key] = profile;
  saveStore();
  return profile;
}

function buildLeaderboard(limit = 15): LeaderboardEntry[] {
  return Object.values(store.players)
    .sort((a, b) => b.highScore - a.highScore || b.wins - a.wins)
    .slice(0, limit)
    .map((p, idx) => ({
      rank: idx + 1,
      username: p.username,
      character: p.character,
      highScore: p.highScore,
      wins: p.wins,
      maxCombo: p.maxCombo,
      bestRound: p.bestRound,
      updatedAt: p.updatedAt,
    }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/leaderboard', (_req, res) => {
    res.json({ entries: buildLeaderboard(20) });
  });

  app.post('/api/profile', (req, res) => {
    const check = validateUsername(String(req.body?.username ?? ''));
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const char: CharacterId | undefined =
      req.body?.character === 'einstein'
        ? 'einstein'
        : req.body?.character === 'newton'
        ? 'newton'
        : undefined;
    const profile = getOrCreateProfile(check.username, char);
    saveStore();
    res.json({ profile, leaderboard: buildLeaderboard(20) });
  });

  app.post('/api/score', (req, res) => {
    const check = validateUsername(String(req.body?.username ?? ''));
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const rawScore = Number(req.body?.score);
    const rawRounds = Number(req.body?.roundsCleared);
    const rawCombo = Number(req.body?.maxCombo);
    const won = Boolean(req.body?.won);
    const char: CharacterId = req.body?.character === 'einstein' ? 'einstein' : 'newton';

    if (!Number.isFinite(rawScore) || rawScore < 0) {
      res.status(400).json({ error: 'Invalid score value.' });
      return;
    }
    const score = Math.min(250000, Math.round(rawScore));
    const roundsCleared = Math.max(0, Math.min(50, Math.floor(Number.isFinite(rawRounds) ? rawRounds : 0)));
    const maxCombo = Math.max(1, Math.min(5, Math.floor(Number.isFinite(rawCombo) ? rawCombo : 1)));

    const profile = getOrCreateProfile(check.username, char);
    const pointsEarned = computeMatchPointsAward(score, roundsCleared, won);
    profile.points = Math.min(999999, profile.points + pointsEarned);
    profile.matches += 1;
    if (won) profile.wins += 1;
    if (score > profile.highScore) profile.highScore = score;
    if (maxCombo > profile.maxCombo) profile.maxCombo = maxCombo;
    if (roundsCleared + 1 > profile.bestRound) profile.bestRound = roundsCleared + 1;
    profile.updatedAt = new Date().toISOString();
    saveStore();

    res.json({
      profile,
      pointsEarned,
      leaderboard: buildLeaderboard(20),
    });
  });

  app.post('/api/upgrade', (req, res) => {
    const check = validateUsername(String(req.body?.username ?? ''));
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    const key = String(req.body?.key ?? '') as UpgradeKey;
    const def = UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) {
      res.status(400).json({ error: 'Unknown theory upgrade.' });
      return;
    }
    const profile = getOrCreateProfile(check.username);
    const currentLevel = profile.upgrades[key] ?? 0;
    if (currentLevel >= def.maxLevel) {
      res.status(400).json({ error: 'Theory already at maximum level.' });
      return;
    }
    const cost = getUpgradeCost(key, currentLevel);
    if (profile.points < cost) {
      res.status(400).json({ error: `Need ${cost} pts for this upgrade.` });
      return;
    }
    profile.points -= cost;
    profile.upgrades[key] = currentLevel + 1;
    profile.updatedAt = new Date().toISOString();
    saveStore();

    res.json({
      profile,
      spent: cost,
      key,
      newLevel: profile.upgrades[key],
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gravity vs. Spacetime server listening on http://localhost:${PORT}`);
  });
}

startServer();
