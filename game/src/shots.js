// Screenshot mode, ?shot=<name>&seed=<n>: the self-play bot plays a real match on the real rules
// until the named moment comes up, and the game holds still there. Nothing is staged.

function stonesInPlay(match) {
  return match.stones.filter((stone) => stone.inPlay).length;
}

// A stone squarely in a curved groove that runs unbroken from the hog line to the button.
function isGrooveRideMoment(match) {
  const stone = match.delivered;
  if (match.end < 2 || !stone.rideId || stone.touched) return false;
  if (stone.x < 114 || stone.x > 119.5 || stone.rideFeet < 60 || stonesInPlay(match) < 4) return false;
  if (!['draw', 'ride'].includes(match.intent.strategy) || distanceToButton(match.intent.spot) > 3) return false;
  const words = skipCallsWeight(match);
  if (!words || words.tone === 'heavy') return false;
  const { points } = match.grooves.grooves.find((groove) => groove.id === stone.rideId);
  const tail = points[points.length - 1];
  const start = points.find((point) => point.x > 104);
  if (!start || start.x > 106 || tail.depth <= 0 || distanceToButton(tail) > 2) return false;
  const centred = points.some((point) => Math.hypot(point.x - stone.x, point.y - stone.y) < 0.27);
  const bend = Math.abs(start.dirY / start.dirX - tail.dirY / tail.dirX);
  return centred && bend > 0.06;
}

// The thrower mid-slide with the stone, sweepers ahead, channels already cut into the ice.
function isSlideMoment(match) {
  const stone = match.delivered;
  if (match.phase !== 'slide' || !stone || !isMoving(stone)) return false;
  if (match.end < 2 || stone.x < 9 || stone.x > 17 || stonesInPlay(match) < 4) return false;
  return match.grooves.grooves.length >= 3;
}

// Just after a thrown stone has driven an opponent's stone out of the house.
function isTakeoutMoment(match) {
  const shooter = match.delivered;
  if (match.end < 2 || !shooter.touched || stonesInPlay(match) < 6) return false;
  const target = match.stones.find((s) => s.inPlay && s.team !== shooter.team && s.touched && s.vx > 6);
  if (!target || target.x > 131) return false;
  // Late enough for the stands to have seen it, early enough for the flash to be there still.
  const sinceHit = (match.tick - match.impacts[0].tick) * TICK;
  return match.impacts[0].force > 9 && sinceHit > 0.17 && sinceHit < 0.25;
}

// Brooms hard at work, with a long trail behind and a clear difference to where the stone will stop.
function isSweepingMoment(match) {
  const stone = match.delivered;
  if (match.end < 2 || !match.sweeping || stone.x < 107 || stone.x > 118 || stonesInPlay(match) < 4) return false;
  if (match.brushMarks.filter((mark) => mark.x > stone.x - 8).length < 18) return false;
  const alone = forecastSlide(match, false).delivered;
  const swept = forecastSlide(match, true).delivered;
  return swept.inPlay && !swept.touched && !alone.touched && swept.x - alone.x > 0.8 && Math.abs(swept.y - alone.y) > 0.3;
}

// Early in the match, the home side to throw, no deep channel cut yet: a clean shot of the
// carve call on the panel.
function isCarveMoment(match) {
  if (match.end > 2 || match.thrown < 2 || match.thrown > 8) return false;
  if (teamToThrow(match) !== 'red' || stonesInPlay(match) < 2) return false;
  const deepest = findDeepestGroove(match.grooves);
  return !deepest || deepest.depth < 0.45;
}

// The bot has just thrown, the home side is next, and there is a real choice to make.
function isCallMoment(match) {
  if (match.end < 2 || teamToThrow(match) !== 'red' || match.thrown < 7 || match.thrown > 13) return false;
  const sides = new Set(match.stones.filter(isInHouse).map((stone) => stone.team));
  return stonesInPlay(match) >= 5 && sides.size === 2;
}

const SHOT_MOMENTS = {
  groove: isGrooveRideMoment,
  takeout: isTakeoutMoment,
  sweep: isSweepingMoment,
  slide: isSlideMoment,
  call: isCallMoment, // between throws
  carve: isCarveMoment, // between throws
  teams: null,
  final: null,
};

function requestedShot() {
  const query = new URLSearchParams(location.search);
  const name = query.get('shot');
  if (!(name in SHOT_MOMENTS)) return null;
  return { name, seed: Number(query.get('seed')) || 1 };
}

// The crowd and the ice chips follow every step, exactly as they do in front of a player.
function playEffectsStep(match) {
  watchSlide(match);
  shaveIce(match, TICK);
  updateCrowd(TICK);
  updateEffects(TICK);
}

function playToShotMoment(shot, homeId, awayId) {
  const match = createMatch(shot.seed, homeId, awayId);
  const isMoment = SHOT_MOMENTS[shot.name];
  const watch = isMoment && ((played) => {
    playEffectsStep(played);
    return isMoment(played);
  });
  const found = ['call', 'carve'].includes(shot.name) ? botPlayToTurn(match, isMoment) : botPlayUntil(match, watch);
  document.title = found || shot.name === 'final' ? 'shot ready' : 'shot not found';
  return match;
}
