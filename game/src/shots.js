// Screenshot mode, ?shot=<name>&seed=<n>: the self-play bot plays a real match on the real rules
// until the named moment comes up, and the game holds still there. Nothing is staged.

function stonesInPlay(match) {
  return match.stones.filter((stone) => stone.inPlay).length;
}

// A stone squarely in a curved groove that runs unbroken from the hog line to the button.
function isGrooveRideMoment(match) {
  const stone = match.delivered;
  if (match.end < 2 || !stone.rideId || stone.touched) return false;
  if (stone.x < 114 || stone.x > 119.5 || stone.rideFeet < 60 || stonesInPlay(match) < 6) return false;
  const { points } = match.grooves.grooves.find((groove) => groove.id === stone.rideId);
  const tail = points[points.length - 1];
  const start = points.find((point) => point.x > 104);
  if (!start || start.x > 106 || tail.depth <= 0 || distanceToButton(tail) > 2) return false;
  const centred = points.some((point) => Math.hypot(point.x - stone.x, point.y - stone.y) < 0.27);
  const bend = Math.abs(start.dirY / start.dirX - tail.dirY / tail.dirX);
  return centred && bend > 0.06;
}

// Just after a thrown stone has driven an opponent's stone out of the house.
function isTakeoutMoment(match) {
  const shooter = match.delivered;
  if (match.end < 2 || !shooter.touched || stonesInPlay(match) < 6) return false;
  const target = match.stones.find((s) => s.inPlay && s.team !== shooter.team && s.touched && s.vx > 6);
  if (!target || target.x > 131) return false;
  const apart = Math.hypot(target.x - shooter.x, target.y - shooter.y);
  return apart > 1.5 && apart < 3;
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

const SHOT_MOMENTS = {
  groove: isGrooveRideMoment,
  takeout: isTakeoutMoment,
  sweep: isSweepingMoment,
  final: null,
};

function requestedShot() {
  const query = new URLSearchParams(location.search);
  const name = query.get('shot');
  if (!(name in SHOT_MOMENTS)) return null;
  return { name, seed: Number(query.get('seed')) || 1 };
}

function playToShotMoment(shot) {
  const match = createMatch(shot.seed);
  const found = botPlayUntil(match, SHOT_MOMENTS[shot.name]);
  document.title = found || shot.name === 'final' ? 'shot ready' : 'shot not found';
  return match;
}
