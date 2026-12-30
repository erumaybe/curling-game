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
};

// The brooms have a budget of feet for each end, and a foot swept late is worth more than an early one.
const SWEEP = {
  feetPerEnd: 260,
  earlyWorth: 0.55, // share of the full effect on a stone at draw speed
  lateWorth: 1.5, // share of the full effect just before the stone stops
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
  carveDepth: 3, // a carving stone cuts this many times deeper than a normal slide
  carveReach: 205, // the peel weight a carving stone is thrown with, so it cannot score
};

const AIM = {
  minReach: 100,
  drawReach: 134,
  maxReach: 240,
  maxOffset: 6.6,
};

// How far a named weight would carry on clean ice, in feet from the hack.
const WEIGHTS = [
  { name: 'Short guard', reach: 109 },
  { name: 'Guard', reach: 115 },
  { name: 'Top of house', reach: 121 },
  { name: 'Button', reach: 126 },
  { name: 'Back of house', reach: 130 },
  { name: 'Back line', reach: 134 },
  { name: 'Takeout', reach: 155 },
  { name: 'Hard takeout', reach: 185 },
  { name: 'Peel', reach: 215 },
];

// What the stats buy. Each pair is the value at a stat of 60 and at a stat of 100.
const ABILITY = {
  angleError: [0.0078, 0.001], // ACC: radians of aim error
  greenHalf: [0.035, 0.11], // ACC: half the green zone, as a share of the release meter
  reachError: [6, 0.8], // WGT: feet long or short
  power: [0.8, 1.16], // POW: how hard a struck stone is driven
  maxReach: [170, 240], // POW: the heaviest weight a player can throw
  broomCut: [0.06, 0.17], // SWP: share of friction the brooms take away
  broomCurl: [0.65, 0.22], // SWP: share of curl left under the brooms
  misread: [0.5, 0.03], // STR: how far the computer skip misjudges a shot, in points
  lineBend: [1, 0], // STR: how wrong the drawn trajectory is
  calmFrom: 95, // CLU: from here up, pressure costs nothing
  nerves: 1.6, // CLU: extra error at full pressure for a stat 35 below that
  tired: 0.35, // extra error for each stone past a player's usual two in an end
  fireFocus: 0.8, // share of the usual error while on fire
};

// The person's release has no handicap; the computer rival's is a little rushed.
const RIVAL_SLACK = 1.25;

const RELEASE = { seconds: 1.3, centre: 0.7 };

const HEAT = { full: 100, perfect: 50, good: 34 };

// Filled in from the two teams when a match starts.
const TEAM_NAMES = { red: '', yellow: '' };
const TEAM_COLORS = { red: null, yellow: null };

const VIEW = {
  width: 1280,
  height: 720,
  rink: { x: 0, y: 96, w: 1030, h: 484, scale: 25.5 },
  strip: { x: 15, y: 606, w: 1000, h: 104 },
  panel: { x: 1030, y: 96, w: 250, h: 624 },
};

// Where the ice itself starts and stops on screen at full zoom; the stands fill the rest of the view.
const ICE_TOP = VIEW.rink.y + VIEW.rink.h / 2 - SHEET.halfWidth * VIEW.rink.scale;
const ICE_BOTTOM = VIEW.rink.y + VIEW.rink.h / 2 + SHEET.halfWidth * VIEW.rink.scale;

// Feet of stand shown past either end of the sheet, and the height of the boards in pixels.
const END_ROOM = 2.4;
const BOARD_HEIGHT = 16;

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
  let nearest = WEIGHTS[0];
  for (const weight of WEIGHTS) {
    if (Math.abs(weight.reach - reach) < Math.abs(nearest.reach - reach)) nearest = weight;
  }
  return nearest.name;
}

function blend([low, high], share) {
  return low + (high - low) * share;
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
