// Every number the game is tuned by. Distances are real feet, measured from the hack (x = 0)
// along the sheet; y = 0 is the centre line. Time runs about 3.5 times faster than a real slide.

const SHEET = {
  startX: -3,
  endX: 139,
  halfWidth: 7.1,
  hackX: 0,
  nearHogX: 33,
  farHogX: 105,
  teeX: 126,
  backX: 132,
};

const HOUSE_RADII = { twelve: 6, eight: 4, four: 2, button: 0.5 };

const STONE_RADIUS = 0.48;

const RULES = {
  ends: 8,
  stonesPerTeam: 8,
  stonesPerEnd: 16,
  extraEnds: 2,
  freeGuardStones: 5,
  firstHammer: 'red',
};

const TICK = 1 / 120;

const PHYSICS = {
  friction: 5.1,
  curlPull: 0.78, // sideways feet per second squared, just before a stone stops
  curlAtFullSpeed: 0.2, // share of that pull at draw speed, so stones break late
  fullSpeed: 36,
  restitution: 0.94,
  stopSpeed: 0.06,
  sweepFriction: 0.88,
  sweepCurl: 0.4,
};

const GROOVE = {
  spacing: 0.5,
  halfWidth: 0.42, // feet from the centre line at which the wall lets go
  grip: 3.3, // how hard the wall steers at full depth
  damping: 1.3,
  slipSpeed: 16, // at this speed the wall holds half as well
  glide: 0.26, // share of friction a full-depth groove takes away
  minDepth: 0.07,
  freshDepth: 0.16,
  slowDepth: 0.3,
  rideWear: 0.035, // depth lost under an unswept ride
  sweepDeepen: 0.2, // depth gained under a swept ride
  sweepFlatten: 0.11, // depth the broom takes from grooves beside the stone
  broomHalfWidth: 0.9, // feet the broom reaches either side
  countedLength: 6, // shorter marks are scratches, not grooves
  struckShare: 0.5, // knocked stones cut half as deep as thrown ones
  countedRide: 50, // feet in grooves before a throw counts as a ride
};

const AIM = {
  minReach: 100,
  drawReach: 134,
  maxReach: 235,
  maxOffset: 6.6,
};

// How far a named weight would carry on clean ice, in feet from the hack.
const WEIGHTS = [
  { name: 'Guard', reach: 112 },
  { name: 'Draw', reach: 121 },
  { name: 'Hack', reach: 134 },
  { name: 'Board', reach: 148 },
  { name: 'Control', reach: 168 },
  { name: 'Normal', reach: 195 },
  { name: 'Peel', reach: 220 },
];

const SKILL = {
  yellow: { angleError: 0.0026, reachError: 1.9 },
  red: { angleError: 0.0016, reachError: 1.2 },
};

const TEAM_NAMES = { red: 'Red', yellow: 'Yellow' };
const TEAM_COLORS = {
  red: { main: '#d5343b', dark: '#8d1a22', light: '#ff7f78' },
  yellow: { main: '#f2b61f', dark: '#a8720a', light: '#ffe07a' },
};

const VIEW = {
  width: 1280,
  height: 720,
  rink: { x: 0, y: 96, w: 1070, h: 464, scale: 30.5 },
  strip: { x: 15, y: 592, w: 1040, h: 108 },
  panel: { x: 1070, y: 96, w: 210, h: 624 },
};

function otherTeam(team) {
  return team === 'red' ? 'yellow' : 'red';
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function reachToSpeed(reach) {
  return Math.sqrt(2 * PHYSICS.friction * reach);
}

function nameWeight(reach) {
  let name = 'Light';
  for (const weight of WEIGHTS) if (reach >= weight.reach - 4) name = weight.name;
  return name;
}

function makeSeededRandom(seed) {
  let state = (seed * 2654435761) >>> 0 || 1;
  return function nextRandom() {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

function gaussian(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}
