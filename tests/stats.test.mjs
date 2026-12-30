// Do the stats and the strategy calls change real throws? node --test tests/stats.test.mjs
// Every throw here goes through the same release, physics and marking as a match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameRules } from './load-game.mjs';

loadGameRules();

const run = (code) => (0, globalThis.eval)(code);
const T = run('({ SHEET, RULES, STONE_RADIUS, STRATEGIES, TEAMS, ROLES, HEAT, RELEASE, SWEEP })');
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

function place(match, team, x, y) {
  const stone = createStone(team, x, y);
  match.stones.push(stone);
  return stone;
}

function slide(match, sweeping = false) {
  while (match.phase === 'slide') stepMatch(match, sweeping);
  return match.delivered;
}

// A match with `team` on both sides, so either side may throw.
const fresh = (team, seed = 1) => createMatch(seed, team, team);

test('the six teams: ratings, rosters and invented names', () => {
  assert.deepEqual(T.TEAMS.map((team) => overallRating(team)), [94, 92, 91, 88, 85, 84]);
  const names = T.TEAMS.flatMap((team) => team.players.map((player) => player.name));
  assert.equal(new Set(names).size, 24);
  assert.equal(new Set(T.TEAMS.map((team) => team.rink.name)).size, 6);
});

function meanMiss(team, tries) {
  const shot = aimShotAt(126, 0, 126, 1);
  const perfect = fresh(team);
  throwStone(perfect, limitShot(shot, { maxReach: 240, power: 1 }), 0);
  const goal = slide(perfect);
  const across = [];
  const along = [];
  for (let seed = 1; seed <= tries; seed++) {
    const match = fresh(team, seed * 977);
    const thrower = seed % 4;
    throwStone(match, releaseWithError(shot, throwProfile(match, 'yellow', thrower), match.random, 1), thrower);
    const stone = slide(match);
    across.push(Math.abs(stone.y - goal.y));
    along.push(Math.abs(stone.x - goal.x));
  }
  return { across: mean(across), along: mean(along) };
}

test('ACC: Aurora (98) lands closer to the line than Han (84)', () => {
  const high = meanMiss('aurora', 300);
  const low = meanMiss('han', 300);
  console.log(`  ACC: mean sideways miss, Aurora ${high.across.toFixed(2)} ft, Han ${low.across.toFixed(2)} ft (300 draws each)`);
  assert.ok(low.across > high.across * 1.5);
});

test('WGT: Sakura (97) stops closer to the called length than Highland (78)', () => {
  const high = meanMiss('sakura', 300);
  const low = meanMiss('highland', 300);
  console.log(`  WGT: mean length miss, Sakura ${high.along.toFixed(2)} ft, Highland ${low.along.toFixed(2)} ft (300 draws each)`);
  assert.ok(low.along > high.along * 1.5);
});

// How far a struck stone travels, on a sheet with no back line in the way: a gentle nose hit from the guard zone.
function pushOf(team) {
  const match = fresh(team);
  match.thrown = 8;
  const target = place(match, 'red', 108, 0);
  const profile = throwProfile(match, 'yellow', 1);
  throwStone(match, limitShot({ angle: 0, reach: 122, curl: 0 }, profile), 1);
  slide(match);
  return { feet: target.x - 108, maxReach: profile.maxReach };
}

test('POW: Maple (98) drives a struck stone farther than Sakura (68), and can throw harder', () => {
  const high = pushOf('maple');
  const low = pushOf('sakura');
  console.log(`  POW: struck stone travels ${high.feet.toFixed(1)} ft for Maple, ${low.feet.toFixed(1)} ft for Sakura; heaviest weight ${high.maxReach.toFixed(0)} ft against ${low.maxReach.toFixed(0)} ft`);
  assert.ok(high.feet > low.feet * 1.2);
  assert.ok(high.maxReach > low.maxReach + 20);
});

function sweptGain(team) {
  const shot = { angle: 0, reach: 112, curl: 1 };
  const [alone, swept] = [false, true].map((sweeping) => {
    const match = fresh(team);
    throwStone(match, shot, 3);
    return slide(match, sweeping);
  });
  return { feet: swept.x - alone.x, straighter: alone.y - swept.y };
}

test('SWP: Han (98) carries a stone farther and straighter than Sakura (83)', () => {
  const high = sweptGain('han');
  const low = sweptGain('sakura');
  console.log(`  SWP: sweeping adds ${high.feet.toFixed(1)} ft and takes out ${high.straighter.toFixed(1)} ft of curl for Han; ${low.feet.toFixed(1)} ft and ${low.straighter.toFixed(1)} ft for Sakura`);
  assert.ok(high.feet > low.feet * 1.1);
  assert.ok(high.straighter > low.straighter);
});

test('SWP: a late sweep is worth more per foot of broom, and the brooms run out', () => {
  const gainPerFoot = (from, to) => {
    const shot = { angle: 0, reach: 116, curl: 0 };
    const alone = fresh('han');
    throwStone(alone, shot, 3);
    const swept = fresh('han');
    throwStone(swept, shot, 3);
    slide(alone);
    while (swept.phase === 'slide') stepMatch(swept, swept.delivered.x > from && swept.delivered.x < to);
    return (swept.delivered.x - alone.delivered.x) / (T.SWEEP.feetPerEnd - swept.brooms.left);
  };
  const early = gainPerFoot(35, 55);
  const late = gainPerFoot(92, 112);
  console.log(`  a foot of late sweeping adds ${late.toFixed(3)} ft, a foot of early sweeping ${early.toFixed(3)} ft`);
  assert.ok(late > early * 1.3);
  const match = fresh('han');
  const swept = [];
  for (let i = 0; i < 12; i++) {
    match.stones = [];
    throwStone(match, { angle: 0.03 * (i % 3 - 1), reach: 118, curl: 0 }, 3);
    slide(match, true);
    swept.push(match.brushMarks.length);
  }
  assert.ok(match.sides.yellow.brooms.left === 0);
  assert.equal(swept[10], 0);
});

test('STR: a wise skip draws a truer line, and wins more of the same matches of judgement', () => {
  const bend = (team) => mean(Array.from({ length: 200 }, (_, i) => {
    const match = fresh(team, i + 1);
    const shot = aimShotAt(126, 0, 126, 1);
    return Math.abs(misreadShot(match, 'yellow', shot).angle - shot.angle) * 126;
  }));
  const wise = bend('aurora');
  const poor = bend('han');
  console.log(`  STR: the drawn line is off by ${wise.toFixed(2)} ft for Aurora, ${poor.toFixed(2)} ft for Han`);
  assert.ok(poor > wise * 3);

  // Value each skip's choice by an all-knowing judge: how often is it the true best call?
  const quality = (team) => mean(Array.from({ length: 12 }, (_, i) => {
    const position = () => {
      const match = fresh(team, i + 1);
      place(match, 'red', 124 + (i % 4), (i % 3) - 1);
      place(match, 'yellow', 116, (i % 5) - 2);
      place(match, 'red', 127, 2 - (i % 4));
      match.thrown = 10;
      return match;
    };
    const match = position();
    const { call } = planShotNow(match, 'yellow', false);
    return judgeOutcome(match, 'yellow', forecastThrow(match, 'yellow', call.shot, null));
  }));
  const wiseCalls = quality('aurora');
  const poorCalls = quality('han');
  console.log(`  STR: the shots chosen are worth ${wiseCalls.toFixed(2)} points for Aurora, ${poorCalls.toFixed(2)} for Han`);
  assert.ok(wiseCalls > poorCalls);
});

test('CLU: pressure widens the error of Sakura (82), hardly that of Maple (97)', () => {
  const widening = (team) => {
    const match = fresh(team);
    const calm = throwProfile(match, 'yellow', 2).angleError;
    match.end = 8;
    match.ends = [{ team: 'red', points: 2 }];
    return throwProfile(match, 'yellow', 2).angleError / calm;
  };
  const cool = widening('maple');
  const nervous = widening('sakura');
  console.log(`  CLU: error in the last end, two behind: x${cool.toFixed(2)} for Maple, x${nervous.toFixed(2)} for Sakura`);
  assert.equal(cool, 1);
  assert.ok(nervous > 1.4);
});

test('player stats: the skip aims truer than the lead, the lead sweeps better than the skip', () => {
  for (const { id } of T.TEAMS) {
    const match = fresh(id);
    assert.ok(throwProfile(match, 'red', 3).angleError < throwProfile(match, 'red', 0).angleError);
    assert.ok(!pickSweepers(match.sides.red.team, 0).includes(0));
    pickUpBrooms(match.sides.red, 0);
    const withoutLead = match.sides.red.brooms.cut;
    pickUpBrooms(match.sides.red, 3);
    assert.ok(match.sides.red.brooms.cut > withoutLead);
  }
});

test('catch fire: good throws in a row light the stone, a bad one puts it out', () => {
  const match = fresh('aurora');
  const shot = aimShotAt(124, 0, 124, 1);
  const throwFor = (wide) => {
    match.thrown = 1;
    match.phase = 'aim';
    match.stones = [];
    const intent = readIntent(match, 'red', 'draw', shot);
    throwStone(match, wide ? { ...shot, reach: 104 } : shot, 0, intent);
    return slide(match);
  };
  assert.equal(throwFor(false).onFire, false);
  throwFor(false);
  assert.equal(throwFor(false).onFire, true);
  throwFor(true);
  assert.equal(match.sides.red.heat, 0);
  assert.equal(throwFor(false).onFire, false);
});

test('release: green is accurate, and the green is wider for a better ACC', () => {
  const match = fresh('aurora');
  const profile = throwProfile(match, 'yellow', 3);
  const shot = aimShotAt(126, 0, 126, 1);
  const miss = (timing) => mean(Array.from({ length: 200 }, () => Math.abs(releaseByHand(shot, profile, timing, match.random).reach - 126)));
  const green = miss(T.RELEASE.centre);
  const early = miss(0.3);
  console.log(`  release: weight off by ${green.toFixed(2)} ft on green, ${early.toFixed(2)} ft when let go early`);
  assert.ok(early > green * 4);
  assert.equal(releaseByHand(shot, profile, T.RELEASE.centre, match.random).accuracy, 10);
  assert.equal(releaseByHand(shot, profile, 1, match.random).accuracy <= 3, true);
  assert.ok(profile.greenHalf > throwProfile(fresh('han'), 'yellow', 0).greenHalf * 1.3);
});

// ---- strategies ----

// Plays the best call of one strategy, with a real release, on `tries` different throws.
function playStrategy(strategy, tries, setUp, passed) {
  let made = 0;
  let offered = 0;
  for (let seed = 1; seed <= tries; seed++) {
    const match = fresh('aurora', seed);
    match.thrown = 8;
    const extra = setUp(match, seed);
    const plan = planShotNow(match, 'yellow', true);
    const call = plan.byStrategy[strategy];
    if (!call) continue;
    offered++;
    throwCalledShot(match, call);
    slide(match);
    if (passed(match, extra)) made++;
  }
  console.log(`  ${strategy}: ${made} of ${offered} did what was called (offered in ${offered} of ${tries})`);
  return { made, offered };
}

const TRIES = 20;
const spread = (seed, width) => (((seed * 7) % 11) / 10 - 0.5) * width;

test('a Takeout call removes the opponent stone', () => {
  const { made } = playStrategy('takeout', TRIES, (m, s) => place(m, 'red', 125.5 + spread(s, 3), spread(s + 3, 6)), (m, target) => !target.inPlay);
  assert.ok(made >= TRIES * 0.85);
});

test('a Guard call leaves a stone in front of the house', () => {
  const { made } = playStrategy('guard', TRIES, () => null, (m) => isFreeGuard(m.delivered));
  assert.ok(made >= TRIES * 0.85);
});

test('a Draw call lands in the house', () => {
  const { made } = playStrategy('draw', TRIES, (m, s) => place(m, 'red', 116, spread(s, 5)), (m) => isInHouse(m.delivered));
  assert.ok(made >= TRIES * 0.85);
});

test('a Freeze call stops against a stone', () => {
  const { made } = playStrategy('freeze', TRIES, (m, s) => place(m, 'red', 125.8, spread(s, 5)), (m, target) => target.inPlay && m.delivered.inPlay && Math.hypot(target.x - m.delivered.x, target.y - m.delivered.y) < T.STONE_RADIUS * 2 + 1.5);
  assert.ok(made >= TRIES * 0.6);
});

test('a Raise call pushes our own stone closer to the button', () => {
  const { made, offered } = playStrategy('raise', TRIES, (m, s) => {
    const guard = place(m, 'yellow', 116, spread(s, 3));
    return { guard, was: distanceToButton(guard) };
  }, (m, { guard, was }) => guard.inPlay && distanceToButton(guard) < was && isInHouse(guard));
  assert.ok(offered >= TRIES * 0.7 && made >= offered * 0.6);
});

test('a Blank call leaves nobody counting', () => {
  const { made } = playStrategy('blank', TRIES, () => null, (m) => scoreHouse(m.stones).points === 0);
  assert.ok(made >= TRIES * 0.9);
});

test('a Ride call follows a groove home', () => {
  const { made, offered } = playStrategy('ride', TRIES, (m) => {
    // Carve a channel to the button first, the way a match would.
    for (let i = 0; i < 4; i++) {
      m.stones = [];
      throwStone(m, { angle: 0, reach: 124, curl: 1 }, 0);
      slide(m, i > 0);
    }
    m.stones = [];
    return null;
  }, (m) => m.delivered.rideFeet >= GROOVE.countedRide);
  assert.ok(offered >= TRIES * 0.5, 'ride is offered when a groove exists');
  assert.ok(made >= offered * 0.6);
});

test('a Carve call cuts a deep groove and sacrifices the stone', () => {
  const { made, offered } = playStrategy('carve', TRIES, () => null, (m) => {
    const groove = m.grooves.grooves.find((g) => g.carve);
    return groove && grooveLength(groove) >= 30 && averageGrooveDepth(groove) >= 0.35 && !isInHouse(m.delivered);
  });
  assert.ok(offered >= TRIES * 0.9, 'carve is always offered');
  assert.ok(made >= offered * 0.8);
});

test('the bot rides grooves and carves them in real matches', () => {
  let rides = 0;
  let carves = 0;
  for (const seed of [11, 22, 33]) {
    const match = botPlayFullMatch(seed, 'aurora', 'maple');
    rides += match.stats.rides.red + match.stats.rides.yellow;
    carves += match.stats.carves.red + match.stats.carves.yellow;
  }
  console.log(`  3 matches: ${rides} rides, ${carves} carves`);
  assert.ok(rides > 0, 'the bot rides grooves');
  assert.ok(carves > 0, 'the bot carves grooves');
});

test('end efficiencies count hammer, force and steal ends', () => {
  const match = fresh('aurora');
  match.ends = [
    { team: 'red', points: 2, hammerWas: 'red' }, { team: 'yellow', points: 1, hammerWas: 'yellow' },
    { team: 'yellow', points: 1, hammerWas: 'red' }, { team: 'red', points: 1, hammerWas: 'yellow' },
  ];
  assert.deepEqual(endEfficiency(match, 'red'), { hammer: { made: 1, of: 2 }, force: { made: 1, of: 2 }, steal: { made: 1, of: 2 } });
});
