// The computer skip. It lists real shots (draw, guard, freeze, take-out, and rides down grooves
// already in the ice), plays each one forward, and calls the one that leaves the best end even
// when the release is a little off.

const curlTables = new Map();

// Sideways drift on clean ice of a stone thrown straight with this reach, at distance x.
function curlDriftAt(reach, x) {
  const key = Math.round(reach / 4) * 4;
  let table = curlTables.get(key);
  if (!table) {
    table = [];
    const cleanIce = { stones: [], grooves: createGrooveField() };
    forecastThrow(cleanIce, 'red', { angle: 0, reach: key, curl: 1 }, table);
    curlTables.set(key, table);
  }
  for (let i = 2; i < table.length; i += 2) {
    if (table[i] < x) continue;
    const span = table[i] - table[i - 2] || 1;
    return table[i - 1] + ((x - table[i - 2]) / span) * (table[i + 1] - table[i - 1]);
  }
  return table[table.length - 1];
}

function aimShotAt(x, y, reach, curl) {
  const drift = curl * curlDriftAt(reach, x - 0.2);
  return { angle: Math.atan2(y - drift, x), reach, curl };
}

function listDraws(calls) {
  const spots = [
    ['Draw to the button', 126, 0], ['Draw to the top four', 124.2, 0],
    ['Draw to the wing', 125.4, -2.6], ['Draw to the wing', 125.4, 2.6],
    ['Draw behind the tee', 127.6, 0.9], ['Draw behind the tee', 127.6, -0.9],
  ];
  for (const [label, x, y] of spots) {
    for (const curl of [1, -1]) calls.push({ kind: 'draw', label, shot: aimShotAt(x, y, x, curl) });
  }
}

function listGuards(calls) {
  for (const [x, y] of [[115, 0], [117.5, 0], [116, 2.6], [116, -2.6]]) {
    for (const curl of [1, -1]) calls.push({ kind: 'guard', label: y ? 'Corner guard' : 'Centre guard', shot: aimShotAt(x, y, x, curl) });
  }
}

function listFreezes(calls, stones) {
  const near = stones.filter(isInHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  for (const stone of near.slice(0, 3)) {
    const x = stone.x - STONE_RADIUS * 2 - 0.05;
    for (const curl of [1, -1]) calls.push({ kind: 'freeze', label: 'Freeze', shot: aimShotAt(x, stone.y, x + 0.2, curl) });
  }
}

function listTakeouts(calls, stones, team) {
  const targets = stones
    .filter((s) => s.team !== team)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 4);
  for (const target of targets) {
    for (const reach of [152, 184]) {
      for (const curl of [1, -1]) {
        for (const side of [-0.4, 0, 0.4]) {
          calls.push({ kind: 'takeout', label: 'Take-out', shot: aimShotAt(target.x, target.y + side, reach, curl) });
        }
      }
    }
  }
}

// Throw down a groove the way it was carved, with less weight because the groove runs faster.
function listGrooveRides(calls, field) {
  const routes = [];
  for (const groove of field.grooves) {
    if (!groove.shot || grooveLength(groove) < 30) continue;
    const tail = groove.points[groove.points.length - 1];
    if (tail.x < 112) continue;
    const miss = Math.hypot(tail.x - SHEET.teeX, tail.y);
    routes.push({ groove, worth: averageGrooveDepth(groove) * 4 - miss * 0.4 });
  }
  routes.sort((a, b) => b.worth - a.worth);
  for (const { groove } of routes.slice(0, 5)) {
    for (const lighter of [2, 7, 12, 17, 22]) {
      const shot = { angle: groove.shot.angle, reach: Math.max(AIM.minReach, Math.min(130, groove.shot.reach) - lighter), curl: groove.shot.curl };
      const label = `Ride groove ${groove.number}`;
      calls.push({ kind: 'ride', label, shot });
    }
  }
}

function listCalls(match, team) {
  const stones = match.stones.filter((s) => s.inPlay);
  const calls = [];
  listDraws(calls);
  if (match.thrown < 11) listGuards(calls);
  listFreezes(calls, stones);
  listTakeouts(calls, stones, team);
  listGrooveRides(calls, match.grooves);
  return calls;
}

// How good a finished picture is for `team`, in points or so.
function judgeHouse(stones, team, stonesToCome, hasHammer) {
  const score = scoreHouse(stones);
  const signed = score.team === null ? 0 : score.team === team ? score.points : -score.points;
  if (stonesToCome === 0) {
    if (signed === 1 && hasHammer) return 0.7;
    if (signed === 0) return hasHammer ? 0.45 : 0.2;
    return signed;
  }
  const lateness = 1 - stonesToCome / RULES.stonesPerEnd;
  let value = signed * (0.32 + 0.63 * lateness);
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const mine = stone.team === team ? 1 : -1;
    if (isInHouse(stone)) value += mine * 0.45 * (1 - distanceToButton(stone) / 7);
    else if (stone.x > 109 && stone.x < 121) value += mine * (Math.abs(stone.y) < 1.5 === !hasHammer ? 0.18 : 0.08) * Math.min(1, stonesToCome / 8);
  }
  return value;
}

function judgeOutcome(match, team, world) {
  const thrower = world.delivered;
  if (isHogged(thrower)) thrower.inPlay = false;
  const before = match.stones.filter((s) => s.inPlay);
  if (match.phase === 'aim' && breaksFreeGuardZone(before, world.stones, match.thrown, team)) return -5;
  const toCome = RULES.stonesPerEnd - match.thrown - 1;
  return judgeHouse(world.stones, team, toCome, team === match.hammer);
}

// A generator, so the page can think a few milliseconds a frame without a stutter.
function* planShot(match, team) {
  const skill = SKILL[team];
  const calls = listCalls(match, team);
  const deepest = findDeepestGroove(match.grooves);
  for (const call of calls) {
    const world = forecastThrow(match, team, call.shot, null);
    call.value = judgeOutcome(match, team, world);
    call.spot = { x: world.delivered.x, y: world.delivered.y, inPlay: world.delivered.inPlay };
    // A rail forgives a poor release, so between equal shots take the groove.
    if (call.kind === 'ride' && world.delivered.rideFeet > 40) call.value += 0.15;
    // Early channels pay for the rest of the match, so a route to the button is worth carving.
    if (call.kind === 'draw' && distanceToButton(call.spot) < 2 && (!deepest || deepest.depth < 0.45)) call.value += 0.2;
    yield;
  }
  calls.sort((a, b) => b.value - a.value);
  const finalists = calls.slice(0, 7);
  const misses = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.6, -0.8], [-0.6, 0.8]];
  for (const call of finalists) {
    let total = call.value * 1.5;
    for (const [sideways, long] of misses) {
      const shot = {
        angle: call.shot.angle + sideways * skill.angleError,
        reach: call.shot.reach + long * skill.reachError,
        curl: call.shot.curl,
      };
      total += judgeOutcome(match, team, forecastThrow(match, team, shot, null));
      yield;
    }
    call.value = total / (misses.length + 1.5);
  }
  finalists.sort((a, b) => b.value - a.value);
  return finalists[0];
}

function planShotNow(match, team) {
  const thinking = planShot(match, team);
  for (;;) {
    const step = thinking.next();
    if (step.done) return step.value;
  }
}

function releaseWithError(shot, team, random) {
  const skill = SKILL[team];
  return {
    angle: shot.angle + clamp(gaussian(random), -2.5, 2.5) * skill.angleError,
    reach: shot.reach + clamp(gaussian(random), -2.5, 2.5) * skill.reachError,
    curl: shot.curl,
  };
}

// Would the brooms leave a better picture than leaving the stone alone?
function decideSweep(match, call) {
  if (!canSweep(match)) return false;
  const team = match.delivered.team;
  const worth = (sweeping) => {
    const world = forecastSlide(match, sweeping);
    const stone = world.delivered;
    const miss = call.spot.inPlay ? Math.hypot(stone.x - call.spot.x, stone.y - call.spot.y) : 0;
    return judgeOutcome(match, team, world) - Math.min(miss, 12) * 0.12;
  };
  // Sweeping a ride also deepens the channel, so it wins when the two are close.
  // Brooms already down stay down unless leaving the stone alone is clearly better.
  const margin = (match.delivered.rideId ? -0.06 : 0.04) - (match.sweeping ? 0.06 : 0);
  return worth(true) > worth(false) + margin;
}
