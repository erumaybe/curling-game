// The six teams, all invented, and what their stats do to a throw. A match keeps calling its two
// sides 'red' and 'yellow'; this file dresses those sides in a team's name, colours and players.

const STAT_NAMES = [
  ['acc', 'ACC', 'Accuracy'], ['pow', 'POW', 'Power'], ['swp', 'SWP', 'Sweeping'],
  ['wgt', 'WGT', 'Weight'], ['str', 'STR', 'Strategy'], ['clu', 'CLU', 'Clutch'],
];
const ROLES = ['Lead', 'Second', 'Vice-Skip', 'Skip'];

const TEAMS = [
  {
    id: 'aurora', name: 'Aurora Dynasty', style: 'Precision dynasty',
    stats: { acc: 98, pow: 90, swp: 90, wgt: 95, str: 97, clu: 94 },
    colors: { main: '#7a4fd8', dark: '#3d2385', light: '#c3a8ff', ink: '#ffffff' },
    flag: ['#1d2f6f', '#5ff0c0', '#7a4fd8'],
    players: [
      { name: 'Tuva Ekdahl', acc: 90, pow: 84, wgt: 93, swp: 97 },
      { name: 'Sara Lindqvist', acc: 92, pow: 97, wgt: 90, swp: 94 },
      { name: 'Jorunn Vikanes', acc: 96, pow: 92, wgt: 95, swp: 86 },
      { name: 'Erik Halvorsen', acc: 99, pow: 86, wgt: 98, swp: 72 },
    ],
    rink: {
      name: 'THE POLAR CATHEDRAL', scene: 'aurora', wall: ['#0a1238', '#1c2f66'], board: '#27336e', rings: ['#178f8b', '#f2f8fb', '#4a3a9e', '#ffffff'],
      ice: ['#cfe0f2', '#f0f6fc'], crowd: ['#5ff0c0', '#7a4fd8', '#c9d8ff', '#33407f'], prop: 'lantern',
    },
  },
  {
    id: 'alpine', name: 'Alpine Wall', style: 'Defensive wall',
    stats: { acc: 92, pow: 94, swp: 90, wgt: 95, str: 93, clu: 88 },
    colors: { main: '#2f78c4', dark: '#173f70', light: '#9bd0ff', ink: '#ffffff' },
    flag: ['#ffffff', '#2f78c4', '#6c7a88'],
    players: [
      { name: 'Reto Brunnthal', acc: 86, pow: 92, wgt: 92, swp: 96 },
      { name: 'Livia Casagrande', acc: 89, pow: 96, wgt: 93, swp: 92 },
      { name: 'Matthis Oberholz', acc: 92, pow: 95, wgt: 96, swp: 88 },
      { name: 'Selina Graubach', acc: 96, pow: 88, wgt: 97, swp: 75 },
    ],
    rink: {
      name: 'THE STONE VAULT', scene: 'peaks', wall: ['#5d6b7a', '#a9bccb'], board: '#56626e', rings: ['#3c5f8a', '#f5f8fa', '#b23a3f', '#ffffff'],
      ice: ['#d5e4ec', '#f4f9fb'], crowd: ['#ffffff', '#2f78c4', '#c33a3a', '#46525e'], prop: 'bell',
    },
  },
  {
    id: 'maple', name: 'Maple Thunder', style: 'Power hitters',
    stats: { acc: 88, pow: 98, swp: 90, wgt: 86, str: 87, clu: 97 },
    colors: { main: '#cf2836', dark: '#7f111b', light: '#ff8b86', ink: '#ffffff' },
    flag: ['#cf2836', '#fff3df', '#26303a'],
    players: [
      { name: 'Owen Tremblewood', acc: 82, pow: 94, wgt: 84, swp: 97 },
      { name: 'Josie Larkwood', acc: 85, pow: 99, wgt: 82, swp: 93 },
      { name: 'Bryce Kettleman', acc: 88, pow: 98, wgt: 86, swp: 87 },
      { name: 'Margot Dufresnoy', acc: 95, pow: 93, wgt: 91, swp: 74 },
    ],
    rink: {
      name: 'THE BASEMENT', scene: 'planks', wall: ['#4a2a17', '#7b4a2a'], board: '#5b3a24', rings: ['#b5303a', '#faf6ee', '#28415f', '#ffffff'],
      ice: ['#dbe5e8', '#f8fafa'], crowd: ['#cf2836', '#fff3df', '#3d6b4c', '#30404f'], prop: 'toque',
    },
  },
  {
    id: 'highland', name: 'Highland Blaze', style: 'Young and reckless',
    stats: { acc: 86, pow: 95, swp: 94, wgt: 78, str: 85, clu: 90 },
    colors: { main: '#f0761a', dark: '#94400a', light: '#ffbd7c', ink: '#2c1503' },
    flag: ['#f0761a', '#20372f', '#f0761a'],
    players: [
      { name: 'Fergus Dunmorrow', acc: 78, pow: 93, wgt: 72, swp: 99 },
      { name: 'Isla Strathkellan', acc: 84, pow: 97, wgt: 76, swp: 95 },
      { name: 'Callum Breckonridge', acc: 86, pow: 96, wgt: 80, swp: 92 },
      { name: 'Rhona Kilbrannan', acc: 93, pow: 90, wgt: 85, swp: 80 },
    ],
    rink: {
      name: 'THE EMBER HALL', scene: 'embers', wall: ['#1c1512', '#4d2616'], board: '#23402f', rings: ['#2f6a4c', '#f6f4ec', '#bf4a17', '#ffffff'],
      ice: ['#dde1e0', '#f8f7f3'], crowd: ['#f0761a', '#2f6a4c', '#d9c9a4', '#5a2a18'], prop: 'torch',
    },
  },
  {
    id: 'han', name: 'Han Sweepers', style: 'Underdog brooms',
    stats: { acc: 84, pow: 70, swp: 98, wgt: 83, str: 82, clu: 93 },
    colors: { main: '#f4c21c', dark: '#a5780a', light: '#ffe788', ink: '#2b2205' },
    flag: ['#12224a', '#f4c21c', '#12224a'],
    players: [
      { name: 'Baek Dosan', acc: 77, pow: 74, wgt: 80, swp: 99 },
      { name: 'Seo Harin', acc: 82, pow: 76, wgt: 81, swp: 98 },
      { name: 'Noh Jiwoon', acc: 85, pow: 71, wgt: 85, swp: 95 },
      { name: 'Ryu Sebyeok', acc: 93, pow: 66, wgt: 90, swp: 84 },
    ],
    rink: {
      name: 'THE RIVER MARKET', scene: 'neon', wall: ['#0d1530', '#25305c'], board: '#1b2447', rings: ['#2747a8', '#f3f6fb', '#d23c5c', '#ffffff'],
      ice: ['#d2dcee', '#f1f5fc'], crowd: ['#f4c21c', '#4fd2ff', '#ff6b9a', '#2a3563'], prop: 'stick',
    },
  },
  {
    id: 'sakura', name: 'Sakura Draw', style: 'Draw specialists',
    stats: { acc: 88, pow: 68, swp: 83, wgt: 97, str: 86, clu: 82 },
    colors: { main: '#ef7fae', dark: '#a03a67', light: '#ffc6dc', ink: '#3b0e22' },
    flag: ['#ffffff', '#ef7fae', '#ffffff'],
    players: [
      { name: 'Hotaru Minekawa', acc: 82, pow: 70, wgt: 94, swp: 91 },
      { name: 'Kaede Shirasato', acc: 85, pow: 75, wgt: 95, swp: 87 },
      { name: 'Renji Asagiri', acc: 89, pow: 69, wgt: 97, swp: 82 },
      { name: 'Tsubaki Amamori', acc: 95, pow: 64, wgt: 99, swp: 70 },
    ],
    rink: {
      name: 'THE BLOSSOM PAVILION', scene: 'blossom', wall: ['#3f2a44', '#a9688a'], board: '#6e3148', rings: ['#5b8f77', '#fdf8f8', '#a03a67', '#ffffff'],
      ice: ['#e6e2ec', '#fbf8fb'], crowd: ['#ef7fae', '#ffffff', '#7fb59a', '#5a3350'], prop: 'fan',
    },
  },
];

function findTeam(id) {
  const team = TEAMS.find((candidate) => candidate.id === id);
  if (!team) throw new Error(`no team called ${id}`);
  return team;
}

function overallRating(team) {
  let total = 0;
  for (const [key] of STAT_NAMES) total += team.stats[key];
  return Math.round(total / STAT_NAMES.length);
}

function skipOf(team) {
  return team.players[3];
}

function dressSides(match) {
  for (const side of ['red', 'yellow']) {
    TEAM_NAMES[side] = match.sides[side].team.name;
    TEAM_COLORS[side] = match.sides[side].team.colors;
  }
}

// One side of a match: its team, its streak, its brooms and every player's shooting record.
function createSide(team) {
  return {
    team,
    heat: 0,
    fires: 0,
    brooms: { left: SWEEP.feetPerEnd, cut: 0, curl: 1 },
    thrownBy: [0, 0, 0, 0],
    shooting: team.players.map(() => ({ throws: 0, points: 0 })),
  };
}

function restSide(side) {
  side.brooms.left = SWEEP.feetPerEnd;
  side.thrownBy = [0, 0, 0, 0];
}

function isOnFire(side) {
  return side.heat >= HEAT.full;
}

function statShare(stat) {
  return clamp((stat - 60) / 40, 0, 1);
}

// A player's stat counts for as much as the team's.
function playerStat(team, player, key) {
  return (team.stats[key] + team.players[player][key]) / 2;
}

// The two best brooms among the players who are not throwing.
function pickSweepers(team, thrower) {
  return [0, 1, 2, 3]
    .filter((player) => player !== thrower)
    .sort((a, b) => team.players[b].swp - team.players[a].swp)
    .slice(0, 2);
}

function pickUpBrooms(side, thrower) {
  const [first, second] = pickSweepers(side.team, thrower);
  const share = statShare((playerStat(side.team, first, 'swp') + playerStat(side.team, second, 'swp')) / 2);
  side.brooms.cut = blend(ABILITY.broomCut, share);
  side.brooms.curl = blend(ABILITY.broomCurl, share);
}

// 0 in a calm match, up to 1 in the last end or well behind.
function pressureOn(match, sideName) {
  const behind = totalScore(match, otherTeam(sideName)) - totalScore(match, sideName);
  const late = match.end >= RULES.ends ? 0.7 : 0;
  return clamp(late + (behind > 0 ? 0.2 + 0.15 * behind : 0), 0, 1);
}

// Everything the stats decide about one player's throw, right now.
function throwProfile(match, sideName, thrower) {
  const side = match.sides[sideName];
  const accuracy = statShare(playerStat(side.team, thrower, 'acc'));
  const weight = statShare(playerStat(side.team, thrower, 'wgt'));
  const power = statShare(playerStat(side.team, thrower, 'pow'));
  const doubt = clamp((ABILITY.calmFrom - side.team.stats.clu) / 35, 0, 1);
  const nerves = 1 + pressureOn(match, sideName) * doubt * ABILITY.nerves;
  const tired = 1 + ABILITY.tired * Math.max(0, side.thrownBy[thrower] - 1);
  const loose = nerves * tired * (isOnFire(side) ? ABILITY.fireFocus : 1);
  return {
    angleError: blend(ABILITY.angleError, accuracy) * loose,
    reachError: blend(ABILITY.reachError, weight) * loose,
    greenHalf: blend(ABILITY.greenHalf, accuracy) / nerves / tired,
    power: blend(ABILITY.power, power),
    maxReach: blend(ABILITY.maxReach, power),
    nerves,
    tired,
  };
}
