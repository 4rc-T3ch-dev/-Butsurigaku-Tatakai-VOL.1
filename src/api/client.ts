import type { CharacterId, LeaderboardEntry, PlayerProfile, UpgradeKey } from '../game/rules';

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Request failed');
  }
  return data as T;
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const res = await fetch('/api/leaderboard');
  const data = await parseJson<{ entries: LeaderboardEntry[] }>(res);
  return data.entries;
}

export async function syncProfile(
  username: string,
  character: CharacterId
): Promise<{ profile: PlayerProfile; leaderboard: LeaderboardEntry[] }> {
  const res = await fetch('/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, character }),
  });
  return parseJson(res);
}

export async function submitScore(payload: {
  username: string;
  character: CharacterId;
  score: number;
  roundsCleared: number;
  maxCombo: number;
  won: boolean;
}): Promise<{ profile: PlayerProfile; pointsEarned: number; leaderboard: LeaderboardEntry[] }> {
  const res = await fetch('/api/score', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJson(res);
}

export async function purchaseUpgrade(
  username: string,
  key: UpgradeKey
): Promise<{ profile: PlayerProfile; spent: number; key: UpgradeKey; newLevel: number }> {
  const res = await fetch('/api/upgrade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, key }),
  });
  return parseJson(res);
}
