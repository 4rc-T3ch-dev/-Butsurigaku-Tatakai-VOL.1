import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_RADIUS,
  CHARACTERS,
  STAGES,
  clampToArena,
  computeComboMultiplier,
  computeHitDamage,
  computeMatchPointsAward,
  computeRivalConfig,
  deriveStats,
  getUpgradeCost,
  sanitizeUsername,
  validateUsername,
} from './rules';

test('character configs match design document HP and palettes', () => {
  assert.equal(CHARACTERS.newton.hp, 1050);
  assert.equal(CHARACTERS.einstein.hp, 950);
  assert.ok(CHARACTERS.einstein.speed > CHARACTERS.newton.speed);
  assert.equal(STAGES.length, 4);
});

test('username sanitization and validation', () => {
  assert.equal(sanitizeUsername('  Marie<Curie>!  '), 'MarieCurie');
  assert.equal(validateUsername('x').ok, false);
  assert.equal(validateUsername('Einstein_05').ok, true);
});

test('combo multiplier tiers scale smoothly', () => {
  assert.equal(computeComboMultiplier(1), 1);
  assert.equal(computeComboMultiplier(4), 2);
  assert.equal(computeComboMultiplier(7), 3);
  assert.equal(computeComboMultiplier(12), 4);
});

test('hit damage accounts for blocking, combo step, and scaling', () => {
  const unblocked = computeHitDamage(100, 1, 1, false, 0);
  const blocked = computeHitDamage(100, 1, 1, true, 0);
  const finisher = computeHitDamage(100, 1.2, 2, false, 3);
  assert.equal(unblocked, 100);
  assert.ok(blocked < unblocked * 0.3);
  assert.ok(finisher > unblocked);
});

test('deriveStats respects character base HP and upgrades', () => {
  const baseN = deriveStats('newton');
  const upN = deriveStats('newton', { potential: 2, force: 3, dilation: 2 });
  assert.equal(baseN.maxHp, 1050);
  assert.equal(upN.maxHp, 1220);
  assert.ok(upN.damageMult > baseN.damageMult);
  assert.ok(upN.meterGainMult > baseN.meterGainMult);
  assert.ok(getUpgradeCost('force', 2) > getUpgradeCost('force', 0));
});

test('match points and rival scaling are bounded', () => {
  assert.ok(computeMatchPointsAward(900, 2, true) > computeMatchPointsAward(300, 0, false));
  assert.ok(computeMatchPointsAward(999999, 50, true) <= 1200);
  const r1 = computeRivalConfig(1, 'einstein');
  const r3 = computeRivalConfig(3, 'einstein');
  assert.ok(r3.maxHp > r1.maxHp);
  assert.ok(r3.attackInterval < r1.attackInterval);
});

test('arena boundary clamping works cleanly', () => {
  const inside = clampToArena(3, -4);
  assert.equal(inside.hitWall, false);
  const out = clampToArena(ARENA_RADIUS + 8, 0);
  assert.equal(out.hitWall, true);
  assert.ok(Math.abs(out.x - ARENA_RADIUS) < 0.001);
});
