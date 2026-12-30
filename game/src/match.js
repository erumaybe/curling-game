// The rules of the match: throwing order, hammer, hog line, free guard zone, scoring and stats.

const REEL_TICKS = 4; // a replay frame is kept this often

function createMatch(seed, homeId, awayId) {
  const match = {
    seed,
    sides: { red: createSide(findTeam(homeId || 'aurora')), yellow: createSide(findTeam(awayId || 'alpine')) },
    brooms: null,
    thrower: 0,
    intent: null,
    lastThrow: null,
    throwerStop: null, // where the thrower stopped sliding, { x, y } in sheet feet
    reel: [],
    random: makeSeededRandom(seed),
    grooves: createGrooveField(),
    stones: [],
    delivered: null,
    sweeping: false,
    end: 0,
    thrown: 0,
    hammer: RULES.firstHammer,
    ends: [],
    phase: 'aim',
    tick: 0,
    events: [],
    impacts: [],
    brushMarks: [],
    beforeThrow: [],
    lastEnd: null,
    winner: null,
    note: '',
    stats: {
      throws: { red: 0, yellow: 0 },
      longestRide: { feet: 0, team: null, end: 0, rider: null },
      rides: { red: 0, yellow: 0 },
      carves: { red: 0, yellow: 0 },
      scoredThroughGroove: { red: 0, yellow: 0 },
      hogged: 0,
      hits: 0,
    },
  };
  beginEnd(match);
  return match;
}

function beginEnd(match) {
  match.end++;
  match.thrown = 0;
  match.stones = [];
  match.delivered = null;
  match.brushMarks = [];
  match.phase = 'aim';
  match.note = '';
  match.reel = [];
  restSide(match.sides.red);
  restSide(match.sides.yellow);
  match.brooms = match.sides[teamToThrow(match)].brooms;
}

function teamToThrow(match) {
  return match.thrown % 2 === 0 ? otherTeam(match.hammer) : match.hammer;
}

function stonesLeft(match, team) {
  const first = Math.ceil(match.thrown / 2);
  const second = Math.floor(match.thrown / 2);
  return RULES.stonesPerTeam - (team === match.hammer ? second : first);
}

// The classic order: two stones each for the lead, the second, the vice-skip and the skip.
function classicThrower(match) {
  return Math.min(3, Math.floor(match.thrown / 4));
}

function throwStone(match, shot, thrower = classicThrower(match), intent = null) {
  const team = teamToThrow(match);
  const side = match.sides[team];
  match.thrower = thrower;
  match.intent = intent;
  match.brooms = side.brooms;
  pickUpBrooms(side, thrower);
  side.thrownBy[thrower]++;
  match.beforeThrow = match.stones.filter((s) => s.inPlay).map(copyStone);
  match.stones = match.stones.filter((s) => s.inPlay);
  match.delivered = launchStone(team, shot);
  match.delivered.onFire = isOnFire(side);
  match.throwerStop = null;
  if (intent && intent.strategy === 'carve') match.delivered.carveDeep = true;
  match.stones.push(match.delivered);
  match.reel.push({
    team, thrower, intent, end: match.end, throwNumber: match.thrown + 1, delivered: match.stones.length - 1,
    onFire: match.delivered.onFire, teams: match.stones.map((s) => s.team), frames: [], removed: 0, signed: 0, grade: null,
  });
  match.stats.throws[team]++;
  match.impacts = [];
  match.brushMarks = [];
  match.phase = 'slide';
  match.note = '';
}

function canSweep(match) {
  const stone = match.delivered;
  return match.phase === 'slide' && stone !== null && isMoving(stone) && !stone.touched && stone.x > SHEET.nearHogX && match.brooms.left > 0;
}

function recordReelFrame(match) {
  const clip = match.reel[match.reel.length - 1];
  const frame = new Float32Array(match.stones.length * 4);
  match.stones.forEach((stone, i) => frame.set([stone.x, stone.y, stone.turn, stone.inPlay ? 1 : 0], i * 4));
  clip.frames.push(frame);
}

function layBrushMark(match) {
  const stone = match.delivered;
  const speed = Math.hypot(stone.vx, stone.vy);
  const last = match.brushMarks[match.brushMarks.length - 1];
  const ahead = 1.05;
  const x = stone.x + (stone.vx / speed) * ahead;
  const y = stone.y + (stone.vy / speed) * ahead;
  if (last && x - last.x < 0.3) return;
  match.brushMarks.push({ x, y, side: last ? -last.side : 1, tick: match.tick });
}

function stepMatch(match, wantsSweep) {
  match.tick++;
  if (match.phase !== 'slide') return;
  match.sweeping = wantsSweep && canSweep(match);
  if (match.sweeping) layBrushMark(match);
  const eventsBefore = match.events.length;
  const wasRiding = match.delivered ? match.delivered.rideId : 0;
  stepStones(match, TICK, true);
  const stone = match.delivered;
  // The thrower slides with the stone out of the hack and stops about fifteen feet out.
  if (stone && !match.throwerStop && stone.x >= 17) match.throwerStop = { x: 15, y: stone.y };
  // The moment a stone catches a groove: one event for the callout and the crowd, not a hit.
  if (stone && stone.rideId && !wasRiding && !stone.touched) {
    match.events.push({ type: 'ride', groove: stone.rideId, x: stone.x, y: stone.y });
  }
  for (const hit of match.events.slice(eventsBefore)) {
    if (hit.type !== 'hit') continue;
    match.stats.hits++;
    match.impacts.push({ x: hit.x, y: hit.y, force: hit.force, tick: match.tick });
  }
  const stopped = !anyStoneMoving(match.stones);
  if (stopped || match.tick % REEL_TICKS === 0) recordReelFrame(match);
  if (stopped) settleThrow(match);
}

function isHogged(stone) {
  return stone.inPlay && !stone.touched && stone.x - STONE_RADIUS < SHEET.farHogX;
}

function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

function isInHouse(stone) {
  return stone.inPlay && distanceToButton(stone) <= HOUSE_RADII.twelve + STONE_RADIUS;
}

function isFreeGuard(stone) {
  return stone.inPlay && stone.x < SHEET.teeX && stone.x > SHEET.farHogX && !isInHouse(stone);
}

// Until the sixth stone of an end, an opponent's guard may be moved but not knocked out of play.
function breaksFreeGuardZone(before, after, thrown, team) {
  if (thrown >= RULES.freeGuardStones) return false;
  for (let i = 0; i < before.length; i++) {
    if (before[i].team !== team && isFreeGuard(before[i]) && !after[i].inPlay) return true;
  }
  return false;
}

function settleThrow(match) {
  const stone = match.delivered;
  match.sweeping = false;
  let broken = false;
  if (isHogged(stone)) {
    stone.inPlay = false;
    match.stats.hogged++;
    match.note = 'Hogged! The stone is removed';
  } else if (breaksFreeGuardZone(match.beforeThrow, match.stones, match.thrown, stone.team)) {
    match.stones = match.beforeThrow;
    broken = true;
    match.note = 'Free guard zone: the guard goes back';
  } else if (stone.rideFeet >= GROOVE.countedRide) {
    match.note = `Rode a groove for ${Math.round(stone.rideFeet)} ft`;
  } else if (stone.touched) {
    match.note = stone.inPlay ? 'Contact, and the shooter stays' : 'Contact, and rolled out';
  } else if (!stone.inPlay) {
    match.note = 'Through the house';
  }
  recordRide(match, stone);
  recordThrow(match, stone, broken);
  if (match.intent && match.intent.strategy === 'carve') match.stats.carves[stone.team]++;
  numberNewGrooves(match.grooves);
  match.thrown++;
  match.phase = match.thrown >= RULES.stonesPerEnd ? 'scoring' : 'aim';
  if (match.phase === 'scoring') finishEnd(match);
}

// Marks the throw out of 4 against what was called, and feeds the player's record and the streak.
function recordThrow(match, stone, broken) {
  const side = match.sides[stone.team];
  const clip = match.reel[match.reel.length - 1];
  const score = scoreHouse(match.stones);
  clip.signed = score.team === null ? 0 : score.team === 'red' ? score.points : -score.points;
  if (!broken) {
    match.beforeThrow.forEach((before, i) => {
      if (before.team !== stone.team && !match.stones[i].inPlay) clip.removed++;
    });
  }
  if (!match.intent) return;
  const grade = broken ? 0 : gradeThrow(match, match.intent, stone);
  clip.grade = grade;
  match.lastThrow = { team: stone.team, thrower: match.thrower, grade, accuracy: stone.shot.accuracy, strategy: match.intent.strategy };
  side.shooting[match.thrower].throws++;
  side.shooting[match.thrower].points += grade;
  const wasOnFire = isOnFire(side);
  if (grade < 3) side.heat = 0;
  else side.heat = Math.min(HEAT.full, side.heat + (grade === 4 ? HEAT.perfect : HEAT.good));
  if (!wasOnFire && isOnFire(side)) side.fires++;
}

function recordRide(match, stone) {
  if (stone.rideFeet < GROOVE.countedRide) return;
  match.stats.rides[stone.team]++;
  if (stone.rideFeet > match.stats.longestRide.feet) {
    match.stats.longestRide = { feet: stone.rideFeet, team: stone.team, end: match.end, rider: match.thrower };
  }
}

// Count the stones closer to the button than the other team's closest one.
function scoreHouse(stones) {
  const inHouse = stones.filter(isInHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const team = inHouse[0].team;
  const counting = [];
  for (const stone of inHouse) {
    if (stone.team !== team) break;
    counting.push(stone);
  }
  return { team, points: counting.length, counting };
}

// The team that scored gives up the hammer; a blank end keeps it where it is.
function nextHammer(hammer, scoringTeam) {
  return scoringTeam === null ? hammer : otherTeam(scoringTeam);
}

function totalScore(match, team) {
  return match.ends.reduce((sum, end) => sum + (end.team === team ? end.points : 0), 0);
}

function finishEnd(match) {
  const result = scoreHouse(match.stones);
  const throughGroove = result.counting.filter((s) => s.rideFeet >= GROOVE.countedRide).length;
  if (result.team) match.stats.scoredThroughGroove[result.team] += throughGroove;
  match.lastEnd = {
    number: match.end,
    team: result.team,
    points: result.points,
    throughGroove,
    hammerWas: match.hammer,
    counting: result.counting,
    highlights: pickHighlights(match.reel, result.team, match.hammer),
  };
  match.ends.push(match.lastEnd);
  match.hammer = nextHammer(match.hammer, result.team);
  if (!isMatchOver(match)) return;
  const red = totalScore(match, 'red');
  const yellow = totalScore(match, 'yellow');
  match.winner = red === yellow ? 'tie' : red > yellow ? 'red' : 'yellow';
}

// The throws worth seeing again: the biggest take-out, and always the stone that decided the end.
function pickHighlights(reel, scoringTeam, hammer) {
  if (reel.length === 0) return [];
  let deciding = reel[reel.length - 1];
  for (let i = 1; i < reel.length; i++) if (reel[i].signed !== reel[i - 1].signed) deciding = reel[i];
  let biggest = null;
  for (const clip of reel) if (clip.removed > (biggest ? biggest.removed : 0)) biggest = clip;
  const stolen = scoringTeam !== null && scoringTeam !== hammer;
  const picks = [{ clip: deciding, title: stolen ? 'The steal' : 'The deciding stone' }];
  if (biggest && biggest !== deciding) picks.push({ clip: biggest, title: biggest.removed > 1 ? 'The big take-out' : 'The take-out' });
  return picks.sort((a, b) => a.clip.throwNumber - b.clip.throwNumber);
}

function shootingPercent(record) {
  return record.throws ? Math.round((record.points / (record.throws * 4)) * 100) : null;
}

function teamShooting(side) {
  const total = { throws: 0, points: 0 };
  for (const record of side.shooting) {
    total.throws += record.throws;
    total.points += record.points;
  }
  return shootingPercent(total);
}

// Hammer: ends with it that scored two or more. Force: ends without it that held the rival to one.
// Steal: ends without it that scored.
function endEfficiency(match, team) {
  const withHammer = match.ends.filter((end) => end.hammerWas === team);
  const without = match.ends.filter((end) => end.hammerWas !== team);
  const part = (ends, test) => ({ made: ends.filter(test).length, of: ends.length });
  return {
    hammer: part(withHammer, (end) => end.team === team && end.points >= 2),
    force: part(without, (end) => end.team !== null && end.team !== team && end.points === 1),
    steal: part(without, (end) => end.team === team),
  };
}

function isMatchOver(match) {
  if (match.ends.length < RULES.ends) return false;
  const tied = totalScore(match, 'red') === totalScore(match, 'yellow');
  return !tied || match.ends.length >= RULES.ends + RULES.extraEnds;
}

function continueAfterEnd(match) {
  if (match.winner) match.phase = 'final';
  else beginEnd(match);
}
