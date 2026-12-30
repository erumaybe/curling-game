// The computer skip. It lists real shots (draw, guard, freeze, take-out, raise, blank, and rides
// down grooves already in the ice), plays each one forward, and calls the one that leaves the best
// end even when the release is a little off. A team's STR decides how well it judges them.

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

// Strike one of our own stones on the side facing away from the button, so it is pushed there.
function listRaises(calls, stones, team) {
  const own = stones
    .filter((s) => s.team === team && s.x < SHEET.teeX + 1 && distanceToButton(s) > 1.5)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 3);
  for (const stone of own) {
    const away = distanceToButton(stone);
    const x = stone.x - ((SHEET.teeX - stone.x) / away) * STONE_RADIUS * 2;
    const y = stone.y + (stone.y / away) * STONE_RADIUS * 2;
    for (const extra of [0.5, 3]) {
      for (const curl of [1, -1]) calls.push({ kind: 'raise', label: 'Raise', shot: aimShotAt(x, y, stone.x + away * 1.1 + extra, curl) });
    }
  }
}

// Nothing left behind: a peel at the closest rival stone, or a stone thrown wide through the house.
function listBlanks(calls, stones, team) {
  const rival = stones.filter((s) => s.team !== team && isInHouse(s)).sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  for (const curl of [1, -1]) {
    if (rival) for (const side of [-0.6, 0.6]) calls.push({ kind: 'blank', label: 'Peel for the blank', shot: aimShotAt(rival.x, rival.y + side, 215, curl) });
    calls.push({ kind: 'blank', label: 'Throw it through', shot: aimShotAt(126, curl * 5.2, 175, curl) });
  }
}

// Throw down a groove the way it was carved, with less weight because the groove runs faster.
function listGrooveRides(calls, field) {
  for (const { groove } of usableGrooves(field).slice(0, 5)) {
    for (const lighter of [2, 7, 12, 17, 22]) {
      const shot = { angle: groove.shot.angle, reach: Math.max(AIM.minReach, Math.min(130, groove.shot.reach) - lighter), curl: groove.shot.curl };
      const label = `Ride groove ${groove.number}`;
      calls.push({ kind: 'ride', label, shot, groove });
    }
  }
}

// Cut a new channel for later stones: peel weight along a line to the button, so the stone
// itself can never score. Worth it only while the sheet has no deep channel yet.
function listCarves(calls, match, team) {
  for (const y of [-3, -1.5, 0, 1.5, 3]) {
    for (const curl of [1, -1]) {
      calls.push({ kind: 'carve', label: 'Carve a groove', shot: { angle: Math.atan2(y, SHEET.teeX), reach: GROOVE.carveReach, curl, carve: true } });
    }
  }
}

function listCalls(match, team) {
  const stones = match.stones.filter((s) => s.inPlay);
  const calls = [];
  listDraws(calls);
  listGuards(calls);
  listFreezes(calls, stones);
  listTakeouts(calls, stones, team);
  listRaises(calls, stones, team);
  listBlanks(calls, stones, team);
  listGrooveRides(calls, match.grooves);
  listCarves(calls, match, team);
  return calls;
}

// Does the played-out call do what its name says? A "take-out" that touches nothing does not.
function fitsCall(match, team, call, world) {
  const before = match.stones.filter((s) => s.inPlay);
  const thrown = world.delivered;
  if (call.strategy === 'ride') return thrown.rideFeet >= GROOVE.countedRide;
  if (call.strategy === 'carve') return !thrown.inPlay; // the peel weight carried it through the house
  if (call.strategy === 'draw') return isInHouse(thrown);
  if (call.strategy === 'guard') return isFreeGuard(thrown) && !thrown.touched;
  if (call.strategy === 'blank') return !thrown.inPlay;
  if (call.strategy === 'takeout') return before.some((s, i) => s.team !== team && !world.stones[i].inPlay);
  if (call.strategy === 'raise') return before.some((s, i) => s.team === team && world.stones[i].touched && distanceToButton(world.stones[i]) < Math.min(HOUSE_RADII.eight, distanceToButton(s)));
  return before.some((s, i) => world.stones[i].inPlay && Math.hypot(world.stones[i].x - thrown.x, world.stones[i].y - thrown.y) < STONE_RADIUS * 2 + 0.8);
}

// How good a finished picture is for `team`, in points or so.
function judgeHouse(stones, team, stonesToCome, hasHammer, standing) {
  const score = scoreHouse(stones);
  const signed = score.team === null ? 0 : score.team === team ? score.points : -score.points;
  if (stonesToCome === 0) {
    if (standing.lastEnd) return Math.sign(standing.lead + signed) * 3 + signed * 0.1;
    // Taking one with the hammer gives it away. A wise skip who is not ahead would sooner blank the
    // seventh end and keep the hammer for the eighth.
    if (signed === 1 && hasHammer) return 0.7;
    if (signed === 0) return hasHammer ? 0.45 + (standing.keepHammer ? 0.4 * standing.wisdom : 0) : 0.2;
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
  const lead = totalScore(match, team) - totalScore(match, otherTeam(team));
  const standing = {
    lead,
    lastEnd: match.end >= RULES.ends,
    keepHammer: match.end === RULES.ends - 1 && lead <= 0,
    wisdom: statShare(match.sides[team].team.stats.str),
  };
  return judgeHouse(world.stones, team, toCome, team === match.hammer, standing);
}

// A generator, so the page can think a few milliseconds a frame without a stutter.
// It returns { call, byStrategy }: the shot to play, and the best shot found for every strategy
// that has one. `thorough` also tests the runners-up of each strategy, for the call panel.
function* planShot(match, team, thorough) {
  const wisdom = statShare(match.sides[team].team.stats.str);
  const calls = listCalls(match, team);
  const deepest = findDeepestGroove(match.grooves);
  const throwers = {};
  for (const { id } of STRATEGIES) {
    const player = pickThrower(match, team, id);
    throwers[id] = { player, profile: throwProfile(match, team, player) };
  }
  for (const call of calls) {
    call.strategy = call.kind;
    call.thrower = throwers[call.strategy].player;
    call.shot = limitShot(call.shot, throwers[call.strategy].profile);
    if (call.kind === 'carve') call.shot.reach = GROOVE.carveReach;
    call.misread = gaussian(match.random) * blend(ABILITY.misread, wisdom);
    const world = forecastThrow(match, team, call.shot, null);
    call.fits = fitsCall(match, team, call, world);
    call.value = judgeOutcome(match, team, world);
    call.spot = { x: world.delivered.x, y: world.delivered.y, inPlay: world.delivered.inPlay };
    // A rail forgives a poor release, so between equal shots take the groove.
    if (call.kind === 'ride' && world.delivered.rideFeet > 40) call.value += 0.15;
    // A channel cut now pays for every stone after it, so carving early is worth a stone that
    // cannot score — but only while the sheet has no deep channel yet.
    if (call.kind === 'carve' && (!deepest || deepest.depth < 0.45)) {
      call.value += match.thrown < 6 ? 0.55 : match.thrown < 10 ? 0.25 : 0;
    }
    // Early channels pay for the rest of the match, so a route to the button is worth carving.
    if (call.kind === 'draw' && distanceToButton(call.spot) < 2 && (!deepest || deepest.depth < 0.45)) call.value += 0.2;
    // Blanking is for the hammer team, late in an end; any earlier it only throws stones away.
    if (call.kind === 'blank' && (team !== match.hammer || match.thrown < 12)) call.value -= 0.8;
    call.value += call.misread;
    yield;
  }
  calls.sort((a, b) => b.value - a.value);
  const finalists = calls.slice(0, Math.round(blend([4, 8], wisdom)));
  const runnersUp = new Set();
  for (const { id } of STRATEGIES) {
    const suited = calls.filter((call) => call.strategy === id && call.fits);
    for (const call of suited.slice(0, thorough ? 3 : 1)) if (!finalists.includes(call)) runnersUp.add(call);
  }
  const misses = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.6, -0.8], [-0.6, 0.8]];
  for (const call of thorough ? [...finalists, ...runnersUp] : finalists) {
    const skill = throwers[call.strategy].profile;
    let total = call.value * 1.5;
    for (const [sideways, long] of misses) {
      const shot = {
        angle: call.shot.angle + sideways * skill.angleError,
        reach: call.shot.reach + long * skill.reachError,
        curl: call.shot.curl,
        power: call.shot.power,
      };
      total += judgeOutcome(match, team, forecastThrow(match, team, shot, null));
      yield;
    }
    call.value = total / (misses.length + 1.5) + call.misread * 0.6;
  }
  finalists.sort((a, b) => b.value - a.value);
  const byStrategy = {};
  for (const call of [...finalists, ...runnersUp].sort((a, b) => b.value - a.value)) {
    if (call.fits && !byStrategy[call.strategy]) byStrategy[call.strategy] = call;
  }
  // Carve is a standing offer, not an outcome to win: the player can always cut a channel,
  // even when no carve call made the finalists.
  if (!byStrategy.carve) {
    const carve = calls.filter((call) => call.kind === 'carve').sort((a, b) => b.value - a.value)[0];
    if (carve) byStrategy.carve = carve;
  }
  return { call: finalists[0], byStrategy };
}

function planShotNow(match, team, thorough) {
  const thinking = planShot(match, team, thorough);
  for (;;) {
    const step = thinking.next();
    if (step.done) return step.value;
  }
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
  // The brooms have to last the end, so spending ahead of schedule needs a better reason.
  const planned = (stonesLeft(match, team) - 1) / RULES.stonesPerTeam;
  const overspent = Math.max(0, planned - match.brooms.left / SWEEP.feetPerEnd);
  const margin = (match.delivered.rideId ? -0.06 : 0.04) - (match.sweeping ? 0.06 : 0) + overspent * 0.6;
  return worth(true) > worth(false) + margin;
}
