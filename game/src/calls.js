// Calling the shot: the six strategies, who should throw them, what a call was meant to do, how it
// is marked out of 4, and how a release turns a call into the stone that leaves the hand.

const STRATEGIES = [
  { id: 'draw', name: 'Draw', reach: 126, wants: { acc: 0.4, wgt: 0.6, pow: 0 } },
  { id: 'guard', name: 'Guard', reach: 115, wants: { acc: 0.4, wgt: 0.6, pow: 0 } },
  { id: 'takeout', name: 'Takeout', reach: 155, wants: { acc: 0.6, wgt: 0, pow: 0.4 } },
  { id: 'freeze', name: 'Freeze', reach: 124, wants: { acc: 0.45, wgt: 0.55, pow: 0 } },
  { id: 'raise', name: 'Raise', reach: 134, wants: { acc: 0.6, wgt: 0.3, pow: 0.1 } },
  { id: 'blank', name: 'Blank', reach: 215, wants: { acc: 0.3, wgt: 0, pow: 0.7 } },
  { id: 'ride', name: 'Ride', reach: 126, wants: { acc: 0.5, wgt: 0.5, pow: 0 }, blurb: 'ride a groove' },
  { id: 'carve', name: 'Carve', reach: GROOVE.carveReach, wants: { acc: 0.4, wgt: 0.4, pow: 0.2 }, blurb: 'cut a groove' },
];

function findStrategy(id) {
  return STRATEGIES.find((strategy) => strategy.id === id);
}

// The bot and the computer weigh the classic order against who suits the call and who is tired.
function pickThrower(match, sideName, strategyId) {
  const side = match.sides[sideName];
  const { wants } = findStrategy(strategyId);
  const classic = classicThrower(match);
  let best = classic;
  let bestWorth = -Infinity;
  for (let player = 0; player < 4; player++) {
    const { acc, wgt, pow } = side.team.players[player];
    const usual = player === classic ? 4 : 0;
    const spare = Math.max(0, side.thrownBy[player] - 1) * 12;
    const savedForLater = player > classic ? (player - classic) * 2.5 : 0;
    const worth = acc * wants.acc + wgt * wants.wgt + pow * wants.pow + usual - spare - savedForLater;
    if (worth > bestWorth) {
      bestWorth = worth;
      best = player;
    }
  }
  return best;
}

// Writes down what a call is meant to do, by playing the perfect release forward.
function readIntent(match, sideName, strategy, shot, label) {
  const before = match.stones.filter((s) => s.inPlay);
  const world = forecastThrow(match, sideName, shot, null);
  const { x, y, inPlay } = world.delivered;
  let target = null;
  let farthest = -1;
  if (strategy === 'takeout' || strategy === 'raise') {
    before.forEach((stone, i) => {
      const wanted = (stone.team === sideName) === (strategy === 'raise');
      if (!wanted || !world.stones[i].touched) return;
      const moved = world.stones[i].inPlay ? Math.hypot(world.stones[i].x - stone.x, world.stones[i].y - stone.y) : 99;
      if (moved <= farthest) return;
      farthest = moved;
      target = stone;
    });
  } else if (strategy === 'freeze') {
    let nearest = 4;
    for (const stone of before) {
      const gap = Math.hypot(stone.x - x, stone.y - y);
      if (gap < nearest) {
        nearest = gap;
        target = stone;
      }
    }
  }
  return {
    strategy, shot, label: label || findStrategy(strategy).name, target,
    targetWas: target ? { x: target.x, y: target.y } : null,
    spot: { x, y, inPlay },
  };
}

function gradeByDistance(feet, steps) {
  for (let i = 0; i < steps.length; i++) if (feet <= steps[i]) return 4 - i;
  return 0;
}

// Did the stone do what the skip called? 4 is perfect, 0 is a miss.
function gradeThrow(match, intent, stone) {
  const { target, targetWas, spot } = intent;
  const landed = stone.inPlay ? Math.hypot(stone.x - spot.x, stone.y - spot.y) : Infinity;
  if (intent.strategy === 'ride') {
    if (!stone.inPlay) return 1;
    if (stone.rideFeet < 20) return 2; // never caught the groove it was aimed at
    const grade = gradeByDistance(landed, [1, 2, 3.4, 5.5]);
    return isInHouse(stone) && distanceToButton(stone) <= distanceToButton(spot) ? Math.max(3, grade) : grade;
  }
  if (intent.strategy === 'carve') {
    // A carve is marked on the channel it cut, not on where the stone ended up — the stone is
    // thrown through the house on purpose, so it cannot score.
    const groove = match.grooves.grooves.find((g) => g.carve && g.team === stone.team && g.end === match.end);
    if (!groove) return 1;
    const length = grooveLength(groove);
    const depth = averageGrooveDepth(groove);
    if (length >= 40 && depth >= 0.5) return 4;
    if (length >= 30 && depth >= 0.35) return 3;
    if (length >= 15) return 2;
    return 1;
  }
  if (intent.strategy === 'takeout' && target) {
    if (!target.inPlay) return isInHouse(stone) ? 4 : 3;
    if (!target.touched) return 0;
    return isInHouse(target) ? 1 : 2;
  }
  if (intent.strategy === 'raise' && target) {
    if (!target.inPlay || !target.touched) return 0;
    const now = distanceToButton(target);
    const closer = now < Math.hypot(targetWas.x - SHEET.teeX, targetWas.y);
    if (closer && now <= HOUSE_RADII.four + STONE_RADIUS) return 4;
    if (closer && isInHouse(target)) return 3;
    return closer ? 2 : 1;
  }
  if (intent.strategy === 'freeze' && target && stone.inPlay && target.inPlay) {
    const gap = Math.hypot(stone.x - target.x, stone.y - target.y) - STONE_RADIUS * 2;
    return gradeByDistance(gap, [0.4, 1.1, 2.2, 4]);
  }
  if (intent.strategy === 'blank') {
    const score = scoreHouse(match.stones);
    if (score.points === 0) return 4;
    if (score.team !== stone.team) return stone.touched ? 1 : 0;
    return stone.inPlay ? 1 : 3;
  }
  if (intent.strategy === 'guard') {
    if (!isFreeGuard(stone)) return stone.inPlay ? 1 : 0;
    return Math.max(2, gradeByDistance(landed, [1.3, 2.8]));
  }
  if (!spot.inPlay) return stone.inPlay ? 2 : 1;
  const grade = gradeByDistance(landed, [1, 2, 3.4, 5.5]);
  // Closer to the button than the skip asked for is never a worse draw.
  return isInHouse(stone) && distanceToButton(stone) <= distanceToButton(spot) ? Math.max(3, grade) : grade;
}

// ---- the release ----

function limitShot(shot, profile) {
  // A carving stone keeps its peel weight even for a player who cannot throw that heavy — the
  // weight IS the cost of the carve, and it is what keeps the stone from scoring.
  if (shot.carve) return { ...shot, power: profile.power };
  return { ...shot, reach: Math.min(shot.reach, profile.maxReach), power: profile.power };
}

// The computer's release: its aim and weight scatter by as much as the player's stats allow.
function releaseWithError(shot, profile, random, slack) {
  const angleMiss = clamp(gaussian(random), -2.5, 2.5) * profile.angleError * slack;
  const reachMiss = clamp(gaussian(random), -2.5, 2.5) * profile.reachError * slack;
  const limited = limitShot(shot, profile);
  const accuracy = Math.round(10.4 - 2.6 * Math.hypot(angleMiss / 0.0026, reachMiss / 2));
  return { ...limited, angle: limited.angle + angleMiss, reach: limited.reach + reachMiss, accuracy: clamp(accuracy, 1, 10) };
}

// The person's release: `timing` runs 0 to 1 along the meter. Inside the green the hand is steady;
// outside it an early release comes up light, a late one heavy, and both spray.
function releaseByHand(shot, profile, timing, random) {
  const off = timing - RELEASE.centre;
  const inGreen = Math.min(1, Math.abs(off) / profile.greenHalf);
  const beyond = clamp((Math.abs(off) - profile.greenHalf) / 0.22, 0, 1);
  const loose = 0.25 + inGreen * 0.3 + beyond * 2.2;
  const limited = limitShot(shot, profile);
  const accuracy = beyond > 0 ? Math.round(7 - 6 * beyond) : Math.round(10 - 2 * inGreen);
  return {
    ...limited,
    angle: limited.angle + clamp(gaussian(random), -2, 2) * profile.angleError * loose,
    reach: limited.reach + clamp(gaussian(random), -2, 2) * profile.reachError * loose * 0.6 + Math.sign(off) * beyond * profile.reachError * 3.5,
    accuracy: clamp(accuracy, 1, 10),
  };
}

// The line the skip draws for a person: the true shot, bent by however poorly the team reads ice.
function misreadShot(match, sideName, shot) {
  const wrong = blend(ABILITY.lineBend, statShare(match.sides[sideName].team.stats.str));
  const random = makeSeededRandom(match.seed * 7 + match.end * 131 + match.thrown * 17 + 3);
  for (let i = 0; i < 4; i++) random();
  const sideways = random() * 2 - 1;
  const long = random() * 2 - 1;
  return { ...shot, angle: shot.angle + sideways * wrong * 0.016, reach: shot.reach + long * wrong * 9 };
}

// ---- the skip's voice while a stone slides ----

function skipCallsWeight(match) {
  const stone = match.delivered;
  if (match.phase !== 'slide' || !match.intent || stone.touched || !isMoving(stone) || stone.x < SHEET.nearHogX + 6) return null;
  const { spot, shot, strategy } = match.intent;
  let long;
  if (spot.inPlay && strategy !== 'takeout' && strategy !== 'blank') long = forecastSlide(match, false).delivered.x - spot.x;
  else {
    // On hit weight, compare the speed left in the stone with the weight that was called.
    const speed = Math.hypot(stone.vx, stone.vy);
    long = (stone.x + (speed * speed) / (2 * PHYSICS.friction) - shot.reach) / 3;
  }
  if (match.sweeping && stone.rideId && long <= 1.8) return { text: 'Sweep! Cut that groove!', tone: 'light' };
  if (long < -4.5) return { text: 'Light! Sweep!', tone: 'light' };
  if (long < -1.6) return { text: 'A touch light', tone: 'light' };
  if (long <= 1.8) return { text: 'Right on. Leave it', tone: 'good' };
  return { text: 'Heavy. Leave it!', tone: 'heavy' };
}
