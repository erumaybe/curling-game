// Rule tests: node --test tests/rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGameRules } from './load-game.mjs';

loadGameRules();

const run = (code) => (0, globalThis.eval)(code);
const T = run('({ SHEET, RULES, GROOVE, STONE_RADIUS })');

function place(match, team, x, y) {
  const stone = createStone(team, x, y);
  match.stones.push(stone);
  return stone;
}

function slide(match, shot, sweeping = false) {
  throwStone(match, shot);
  const stone = match.delivered;
  while (match.phase === 'slide') stepMatch(match, sweeping);
  return stone;
}

test('scoring counts only stones closer than the opponent\'s closest', () => {
  const match = createMatch(1);
  place(match, 'red', 126, 0.5);
  place(match, 'red', 126, -1.5);
  place(match, 'yellow', 126, 3);
  place(match, 'red', 126, 4.5);
  place(match, 'yellow', 115, 0);
  const score = scoreHouse(match.stones);
  assert.equal(score.team, 'red');
  assert.equal(score.points, 2);
});

test('an empty house is a blank end, and a stone biting the 12-foot counts', () => {
  assert.equal(scoreHouse([]).points, 0);
  assert.equal(scoreHouse([createStone('red', T.SHEET.teeX - 6.4, 0)]).points, 1);
  assert.equal(scoreHouse([createStone('red', T.SHEET.teeX - 6.6, 0)]).points, 0);
});

test('a stone short of the far hog line is removed, one past it stays', () => {
  const short = createMatch(1);
  const hogged = slide(short, { angle: 0, reach: 100, curl: 1 });
  assert.ok(hogged.x < T.SHEET.farHogX);
  assert.equal(hogged.inPlay, false);
  const long = createMatch(1);
  assert.equal(slide(long, { angle: 0, reach: 112, curl: 1 }).inPlay, true);
});

test('a stone through the back line or off the side is out of play', () => {
  assert.equal(slide(createMatch(1), { angle: 0, reach: 180, curl: 1 }).inPlay, false);
  assert.equal(slide(createMatch(1), { angle: 0.08, reach: 126, curl: 1 }).inPlay, false);
});

test('hammer: first to Red, lost by the team that scores, kept on a blank', () => {
  const match = createMatch(1);
  assert.equal(match.hammer, 'red');
  assert.equal(teamToThrow(match), 'yellow');
  assert.equal(nextHammer('red', 'red'), 'yellow');
  assert.equal(nextHammer('red', 'yellow'), 'red');
  assert.equal(nextHammer('red', null), 'red');
  match.thrown = 15;
  assert.equal(teamToThrow(match), 'red');
});

test('sixteen alternate throws make an end', () => {
  const match = createMatch(3);
  const order = [];
  for (let i = 0; i < 16; i++) {
    order.push(teamToThrow(match));
    slide(match, { angle: (i - 8) * 0.004, reach: 118 + (i % 5) * 2, curl: i % 2 ? 1 : -1 });
  }
  assert.equal(match.phase, 'scoring');
  assert.equal(match.ends.length, 1);
  assert.deepEqual(order.slice(0, 4), ['yellow', 'red', 'yellow', 'red']);
});

test('the free guard zone puts a knocked-out guard back before the sixth stone', () => {
  const match = createMatch(1);
  place(match, 'red', 116, 0);
  match.thrown = 2;
  slide(match, aimShotAt(116, 0, 200, 1));
  assert.equal(match.stones.length, 1);
  assert.equal(match.stones[0].x, 116);
  match.thrown = 8;
  slide(match, aimShotAt(116, 0, 200, 1));
  assert.equal(match.stones[0].inPlay, false);
});

test('a take-out removes the target and a freeze-weight touch does not', () => {
  const match = createMatch(1);
  match.thrown = 8;
  const target = place(match, 'red', 126, 1);
  slide(match, aimShotAt(126, 1, 184, 1));
  assert.equal(target.inPlay, false);
  const soft = createMatch(1);
  soft.thrown = 8;
  const held = place(soft, 'red', 126, 1);
  slide(soft, aimShotAt(125, 1, 125.4, 1));
  assert.equal(held.inPlay, true);
});

test('groove steering: the same shot curves more, and runs farther, inside a curved groove', () => {
  const carving = { angle: 0, reach: 124, curl: 1 };
  const straight = { angle: 0, reach: 116, curl: 0 };
  const clean = slide(createMatch(1), straight);
  const match = createMatch(1);
  const carver = slide(match, carving);
  for (let i = 0; i < 3; i++) {
    match.stones = [];
    const swept = true;
    slide(match, carving, swept);
  }
  match.stones = [];
  const rider = slide(match, straight);
  console.log(`  carver ended y=${carver.y.toFixed(2)}; straight shot: clean x=${clean.x.toFixed(1)} y=${clean.y.toFixed(2)}, in groove x=${rider.x.toFixed(1)} y=${rider.y.toFixed(2)}, rode ${rider.rideFeet.toFixed(0)} ft`);
  assert.ok(Math.abs(clean.y) < 0.01);
  assert.ok(rider.y > 1.5, 'the groove bends it');
  assert.ok(rider.x > clean.x + 3, 'the groove keeps its speed');
  assert.ok(rider.rideFeet > 50);
});

test('groove ride: a stone that catches follows the groove centreline', () => {
  const carving = { angle: 0, reach: 124, curl: 1 };
  const match = createMatch(1);
  slide(match, carving);
  for (let i = 0; i < 3; i++) {
    match.stones = [];
    slide(match, carving, true);
  }
  match.stones = [];
  const groove = match.grooves.grooves[0];
  throwStone(match, { angle: 0, reach: 116, curl: 0 });
  const stone = match.delivered;
  const deviations = [];
  while (match.phase === 'slide') {
    stepMatch(match, false);
    if (stone.rideId) {
      let best = null;
      for (const point of groove.points) {
        if (!best || Math.abs(point.x - stone.x) < Math.abs(best.x - stone.x)) best = point;
      }
      deviations.push(Math.abs(stone.y - best.y));
    }
  }
  const mean = deviations.reduce((sum, value) => sum + value, 0) / deviations.length;
  const max = Math.max(...deviations);
  console.log(`  rode ${stone.rideFeet.toFixed(0)} ft, mean ${mean.toFixed(2)} ft off the centreline, max ${max.toFixed(2)} ft over ${deviations.length} ticks`);
  assert.ok(stone.rideFeet > 50);
  assert.ok(mean < 0.6, 'stays on the centreline');
  assert.ok(max < 1.0);
});

test('groove ride: a stone facing across a groove does not catch it', () => {
  const match = createMatch(1);
  slide(match, { angle: 0, reach: 124, curl: 1 });
  const groove = match.grooves.grooves[0];
  const point = groove.points.find((p) => p.x > 80);
  const stone = createStone('red', point.x, point.y);
  const contact = {};
  // Sliding across the groove, not along it.
  assert.equal(findGrooveUnderStone(match.grooves, stone, Math.cos(1.2), Math.sin(1.2), contact), false);
  // Facing along the groove catches it.
  assert.equal(findGrooveUnderStone(match.grooves, stone, point.dirX, point.dirY, contact), true);
  assert.equal(contact.point.groove, groove);
});

test('carve: a carving stone cuts a measurably deeper groove than a normal slide', () => {
  const depthOf = (carving) => {
    const match = createMatch(1);
    const intent = carving ? { strategy: 'carve', spot: { x: 126, y: 0 } } : { strategy: 'draw', spot: { x: 124, y: 0 } };
    throwStone(match, { angle: 0, reach: carving ? GROOVE.carveReach : 124, curl: 1 }, 0, intent);
    while (match.phase === 'slide') stepMatch(match, false);
    return averageGrooveDepth(match.grooves.grooves[0]);
  };
  const normal = depthOf(false);
  const carved = depthOf(true);
  console.log(`  normal slide groove depth ${normal.toFixed(3)}, carve depth ${carved.toFixed(3)}`);
  assert.ok(carved > normal * 1.5, 'a carve cuts deeper');
  assert.ok(carved >= 0.5, 'deep enough to hold a stone');
});

test('carve: the carving stone cannot score, a draw on the same line can', () => {
  const match = createMatch(1);
  throwStone(match, { angle: 0, reach: GROOVE.carveReach, curl: 0, carve: true }, 0, { strategy: 'carve', spot: { x: 126, y: 0 } });
  const carver = match.delivered;
  while (match.phase === 'slide') stepMatch(match, false);
  const drawn = slide(createMatch(1), { angle: 0, reach: 126, curl: 0 });
  console.log(`  carve ended inPlay=${carver.inPlay} x=${carver.x.toFixed(1)}; draw ended inPlay=${drawn.inPlay} x=${drawn.x.toFixed(1)}`);
  assert.equal(isInHouse(carver), false);
  assert.equal(isInHouse(drawn), true);
});

test('groove ride: catching a groove fires a ride event for the callout and the crowd', () => {
  const carving = { angle: 0, reach: 124, curl: 1 };
  const match = createMatch(1);
  slide(match, carving);
  for (let i = 0; i < 3; i++) {
    match.stones = [];
    slide(match, carving, true);
  }
  match.stones = [];
  match.events.length = 0;
  throwStone(match, { angle: 0, reach: 116, curl: 0 });
  const stone = match.delivered;
  while (match.phase === 'slide') stepMatch(match, false);
  const ride = match.events.find((event) => event.type === 'ride');
  console.log(`  rode ${stone.rideFeet.toFixed(0)} ft, ride event: ${ride ? `groove ${ride.groove} at x=${ride.x.toFixed(1)}` : 'none'}`);
  assert.ok(stone.rideFeet >= GROOVE.countedRide);
  assert.ok(ride, 'a ride event fired when the stone caught the groove');
});

test('sweeping: farther and straighter on clean ice', () => {
  const shot = { angle: 0, reach: 116, curl: 1 };
  const left = slide(createMatch(1), shot, false);
  const swept = slide(createMatch(1), shot, true);
  console.log(`  unswept x=${left.x.toFixed(1)} y=${left.y.toFixed(2)}; swept x=${swept.x.toFixed(1)} y=${swept.y.toFixed(2)}`);
  assert.ok(swept.x > left.x + 5);
  assert.ok(swept.y < left.y - 0.8);
});

test('sweeping deepens the groove being ridden and flattens one beside the stone', () => {
  const shot = { angle: 0, reach: 122, curl: 1 };
  const depthAfter = (sweeping) => {
    const match = createMatch(1);
    slide(match, shot);
    match.stones = [];
    slide(match, shot, sweeping);
    return averageGrooveDepth(match.grooves.grooves[0]);
  };
  assert.ok(depthAfter(true) > depthAfter(false) + 0.05);

  const match = createMatch(1);
  slide(match, { angle: 0, reach: 124, curl: 1 });
  const before = grooveLength(match.grooves.grooves[0]);
  for (let i = 0; i < 3; i++) {
    match.stones = [];
    slide(match, { angle: 0.02, reach: 118, curl: -1 }, true);
  }
  const after = grooveLength(match.grooves.grooves[0]);
  console.log(`  groove 1: ${before} ft before, ${after} ft after three swept stones beside it`);
  assert.ok(after < before);
});

test('grooves outlast the end that carved them', () => {
  const match = createMatch(1);
  slide(match, { angle: 0, reach: 124, curl: 1 });
  finishEnd(match);
  continueAfterEnd(match);
  assert.equal(match.end, 2);
  assert.equal(match.stones.length, 0);
  assert.ok(grooveLength(match.grooves.grooves[0]) > 60);
});

test('tied after eight ends plays an extra end', () => {
  const match = createMatch(1);
  match.ends = Array.from({ length: 8 }, () => ({ team: null, points: 0 }));
  assert.equal(isMatchOver(match), false);
  match.ends[0] = { team: 'red', points: 1 };
  assert.equal(isMatchOver(match), true);
});
