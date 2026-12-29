// The rules of the match: throwing order, hammer, hog line, free guard zone, scoring and stats.

function createMatch(seed) {
  const match = {
    seed,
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
      longestRide: { feet: 0, team: null, end: 0 },
      rides: { red: 0, yellow: 0 },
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
}

function teamToThrow(match) {
  return match.thrown % 2 === 0 ? otherTeam(match.hammer) : match.hammer;
}

function stonesLeft(match, team) {
  const first = Math.ceil(match.thrown / 2);
  const second = Math.floor(match.thrown / 2);
  return RULES.stonesPerTeam - (team === match.hammer ? second : first);
}

function throwStone(match, shot) {
  const team = teamToThrow(match);
  match.beforeThrow = match.stones.filter((s) => s.inPlay).map(copyStone);
  match.stones = match.stones.filter((s) => s.inPlay);
  match.delivered = launchStone(team, shot);
  match.stones.push(match.delivered);
  match.stats.throws[team]++;
  match.impacts = [];
  match.brushMarks = [];
  match.phase = 'slide';
  match.note = '';
}

function canSweep(match) {
  const stone = match.delivered;
  return match.phase === 'slide' && stone !== null && isMoving(stone) && !stone.touched && stone.x > SHEET.nearHogX;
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
  stepStones(match, TICK, true);
  for (const hit of match.events.slice(eventsBefore)) {
    match.stats.hits++;
    match.impacts.push({ x: hit.x, y: hit.y, force: hit.force, tick: match.tick });
  }
  if (!anyStoneMoving(match.stones)) settleThrow(match);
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
  if (isHogged(stone)) {
    stone.inPlay = false;
    match.stats.hogged++;
    match.note = 'Hogged! The stone is removed';
  } else if (breaksFreeGuardZone(match.beforeThrow, match.stones, match.thrown, stone.team)) {
    match.stones = match.beforeThrow;
    match.note = 'Free guard zone: the guard goes back';
  } else if (stone.rideFeet >= GROOVE.countedRide) {
    match.note = `Rode a groove for ${Math.round(stone.rideFeet)} ft`;
  } else if (stone.touched) {
    match.note = stone.inPlay ? 'Contact, and the shooter stays' : 'Contact, and rolled out';
  } else if (!stone.inPlay) {
    match.note = 'Through the house';
  }
  recordRide(match, stone);
  numberNewGrooves(match.grooves);
  match.thrown++;
  match.phase = match.thrown >= RULES.stonesPerEnd ? 'scoring' : 'aim';
  if (match.phase === 'scoring') finishEnd(match);
}

function recordRide(match, stone) {
  if (stone.rideFeet < GROOVE.countedRide) return;
  match.stats.rides[stone.team]++;
  if (stone.rideFeet > match.stats.longestRide.feet) {
    match.stats.longestRide = { feet: stone.rideFeet, team: stone.team, end: match.end };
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
  };
  match.ends.push(match.lastEnd);
  match.hammer = nextHammer(match.hammer, result.team);
  if (!isMatchOver(match)) return;
  const red = totalScore(match, 'red');
  const yellow = totalScore(match, 'yellow');
  match.winner = red === yellow ? 'tie' : red > yellow ? 'red' : 'yellow';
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
