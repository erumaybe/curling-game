// The spectators. Each one follows a side or neither, and the stands answer what happens on the ice:
// a hit, a stone riding a groove home, a caught fire, a miss, and above all a steal.

const POSES = { sit: 0, clap: 1, up: 2, wave: 3, dismay: 4 };
const POSE_COUNT = 5;
const LOOKS = 4; // different people for each following
const SPRITE = { unit: 20, w: 56, h: 68, midX: 28, midY: 42 }; // pixels in the sprite sheet
const NEAR_SEAT = 13; // size of a spectator beside the ice, in pixels
const CALM = { kind: 'calm', side: null, power: 0, start: 0, seconds: 0, words: '' };

const crowd = {
  time: 0,
  mood: CALM,
  sprites: null,
  near: [], // seats round the ice, placed on the sheet
  far: [], // seats of the wide view, placed on the screen
  watching: null, // the delivered stone being followed
  hitsSeen: 0,
  cheeredHit: false,
  cheeredRide: false,
  rose: false,
  firesWere: 0,
};

// ---- filling the seats ----

function fillStands(match, arenaRows) {
  const random = makeSeededRandom(63);
  crowd.sprites = paintSpectators(match);
  crowd.near = [];
  crowd.far = [];
  crowd.mood = CALM;
  crowd.watching = null;
  const { scale } = VIEW.rink;
  const wall = SHEET.halfWidth * scale + BOARD_HEIGHT;
  const left = -END_ROOM * scale;
  const right = (SHEET.endX - SHEET.startX + END_ROOM) * scale;
  // The upper stand from its back row forward, then the two ends, then the lower stand.
  for (let row = 3; row >= 0; row--) seatRow(crowd.near, left, right, -wall - 18 - row * 17, NEAR_SEAT, false, random);
  for (let y = 24 - wall; y < wall - 6; y += 19) {
    for (const x of [left + 10, left + 32, right - 34, right - 12]) crowd.near.push(takeSeat(x + random() * 5, y, NEAR_SEAT, false, random));
  }
  for (let row = 0; row < 4; row++) seatRow(crowd.near, left, right, wall + 20 + row * 17, NEAR_SEAT, true, random);
  for (const { y, size, back } of arenaRows) seatRow(crowd.far, 0, VIEW.rink.w, y, size, back, random);
}

function seatRow(seats, from, to, y, size, back, random) {
  for (let x = from + random() * size; x < to; x += size * 1.65) seats.push(takeSeat(x + random() * size * 0.4, y + random() * 2, size, back, random));
}

function takeSeat(x, y, size, back, random) {
  const follows = random();
  const side = follows < 0.5 ? 'red' : follows < 0.8 ? 'yellow' : null;
  const group = side === 'red' ? 0 : side === 'yellow' ? 1 : 2;
  return {
    x, y, size, side,
    sheetRow: (group * LOOKS + Math.floor(random() * LOOKS)) * 2 + (back ? 1 : 0),
    phase: random() * Math.PI * 2, delay: random() * 0.22, rank: random(), keen: random(),
  };
}

// ---- one sheet of everybody, in every pose, seen from the front and from behind ----

function paintSpectators(match) {
  const rows = 3 * LOOKS * 2;
  const canvas = makeCanvas(SPRITE.w * POSE_COUNT, SPRITE.h * rows);
  const c = canvas.getContext('2d');
  const { rink } = match.sides.red.team;
  for (let row = 0; row < rows; row++) {
    const group = Math.floor(row / (LOOKS * 2));
    const look = Math.floor(row / 2) % LOOKS;
    const colors = group < 2 ? match.sides[group === 0 ? 'red' : 'yellow'].team.colors : null;
    const clothes = colors
      ? { coat: look % 2 ? colors.main : colors.dark, hat: look % 2 ? colors.light : colors.main, scarf: colors.light, flag: colors.main }
      : { coat: rink.crowd[look % rink.crowd.length], hat: ['#46525e', '#e8e2d2', '#7d5a48', '#6b7f8c'][look], scarf: '#e8e2d2', flag: null };
    for (let pose = 0; pose < POSE_COUNT; pose++) {
      c.save();
      c.translate(pose * SPRITE.w + SPRITE.midX, row * SPRITE.h + SPRITE.midY);
      c.scale(SPRITE.unit, SPRITE.unit);
      paintSpectator(c, clothes, look, pose, row % 2 === 1);
      c.restore();
    }
  }
  return canvas;
}

function paintSpectator(c, clothes, look, pose, back) {
  const skin = SKINS[look % SKINS.length];
  const drop = pose === POSES.dismay ? 0.12 : 0;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.beginPath();
  c.ellipse(0.08, 0.72, 0.86, 0.56, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = clothes.coat;
  c.beginPath();
  c.ellipse(0, 0.62, 0.76, 0.6, 0, 0, Math.PI * 2);
  c.fill();
  if (back && pose !== POSES.sit) paintArms(c, clothes, skin, pose);
  dot(c, skin, 0, -0.26 + drop, 0.45);
  if (back) {
    c.fillStyle = HAIR[look % HAIR.length];
    c.beginPath();
    c.arc(0, -0.24 + drop, 0.46, 0, Math.PI * 2);
    c.fill();
  } else paintSpectatorFace(c, pose, drop);
  c.fillStyle = clothes.hat;
  c.beginPath();
  c.arc(0, -0.36 + drop, 0.47, Math.PI, 0);
  c.fill();
  dot(c, clothes.scarf, 0, -0.84 + drop, 0.12);
  c.strokeStyle = clothes.scarf;
  c.lineWidth = 0.17;
  c.beginPath();
  c.moveTo(-0.36, 0.2 + drop);
  c.quadraticCurveTo(0, 0.38 + drop, 0.36, 0.2 + drop);
  c.stroke();
  if (!back && pose !== POSES.sit) paintArms(c, clothes, skin, pose);
}

function paintSpectatorFace(c, pose, drop) {
  const ink = '#22272e';
  dot(c, ink, -0.16, -0.24 + drop, 0.06);
  dot(c, ink, 0.16, -0.24 + drop, 0.06);
  if (pose === POSES.up || pose === POSES.wave) {
    c.fillStyle = '#7a1f24';
    c.beginPath();
    c.ellipse(0, -0.01, 0.17, 0.13, 0, 0, Math.PI * 2);
    c.fill();
  } else if (pose === POSES.dismay) dot(c, '#5a2a2a', 0, 0.03 + drop, 0.08);
  else curve(c, '#8c4a3a', 0.06, [-0.12, -0.04], [0, 0.05], [0.12, -0.04]);
}

function paintArms(c, clothes, skin, pose) {
  const arm = (points) => {
    c.strokeStyle = clothes.coat;
    c.lineWidth = 0.3;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    const [x, y] = points[points.length - 1];
    dot(c, skin, x, y, 0.18);
  };
  if (pose === POSES.clap) {
    arm([[-0.6, 0.5], [-0.12, 0.42]]);
    arm([[0.6, 0.5], [0.12, 0.42]]);
  } else if (pose === POSES.dismay) {
    arm([[-0.55, 0.4], [-0.98, -0.12], [-0.42, -0.42]]);
    arm([[0.55, 0.4], [0.98, -0.12], [0.42, -0.42]]);
  } else if (pose === POSES.up) {
    arm([[-0.55, 0.35], [-0.78, -1.12]]);
    arm([[0.55, 0.35], [0.78, -1.12]]);
  } else {
    arm([[-0.55, 0.35], [-1.08, -0.7]]);
    if (clothes.flag) {
      c.strokeStyle = '#f0e6cc';
      c.lineWidth = 0.09;
      c.beginPath();
      c.moveTo(0.56, -0.8);
      c.lineTo(0.62, -1.95);
      c.stroke();
      shape(c, clothes.flag, [[0.62, -1.95], [1.34, -1.68], [0.6, -1.36]]);
    }
    arm([[0.55, 0.35], [0.56, -1.05]]);
  }
}

// ---- what the stands feel ----

function shortTeamName(side) {
  return TEAM_NAMES[side].split(' ')[0].toUpperCase();
}

function isCrowdBusy() {
  return crowd.time < crowd.mood.start + crowd.mood.seconds;
}

function setMood(kind, side, power, seconds, words) {
  const { mood } = crowd;
  // Nothing smaller interrupts the biggest roars.
  if (isCrowdBusy() && mood.power > power + 0.15) return;
  crowd.mood = { kind, side, power, start: crowd.time, seconds, words };
  if (kind === 'groan') playGroan(power);
  else playCheer(power);
}

function cheerFor(side, power, words) {
  setMood('cheer', side, power, 1.6 + power * 2, words || `GO ${shortTeamName(side)}!`);
}

// Everybody in the building, whoever they follow.
function goWild(side, words) {
  setMood('wild', side, 1.3, 5.5, words);
}

function groanFor(side, power) {
  setMood('groan', side, power, 1.3 + power, 'OOOH...');
}

// Called while a stone slides, after the rules have moved it.
function watchSlide(match) {
  const stone = match.delivered;
  if (crowd.watching !== stone) {
    crowd.watching = stone;
    crowd.hitsSeen = 0;
    crowd.cheeredHit = false;
    crowd.cheeredRide = false;
    crowd.rose = false;
    crowd.firesWere = match.sides[stone.team].fires;
  }
  for (; crowd.hitsSeen < match.impacts.length; crowd.hitsSeen++) {
    const impact = match.impacts[crowd.hitsSeen];
    strikeStones(impact);
    const struckRival = match.stones.some((other) => other.team !== stone.team && other.touched && isMoving(other));
    if (!struckRival || crowd.cheeredHit) continue;
    crowd.cheeredHit = true;
    cheerFor(stone.team, clamp(0.45 + impact.force * 0.03, 0.5, 1));
  }
  // On their feet for a stone that a groove is bringing home.
  if (!crowd.rose && stone.rideId && !stone.touched && stone.rideFeet >= GROOVE.countedRide && stone.x > 109) {
    crowd.rose = true;
    cheerFor(stone.team, 0.8);
  }
  // The catch itself: the stands shout the moment the stone drops into the channel.
  if (!crowd.cheeredRide && stone.rideId && !stone.touched) {
    crowd.cheeredRide = true;
    cheerFor(stone.team, 0.75, 'GROOVE RIDE!');
  }
}

// Called once when every stone has stopped.
function reactToThrow(match) {
  const stone = match.delivered;
  const side = stone.team;
  if (match.phase === 'scoring') {
    celebrateEnd(match);
    return;
  }
  const grade = match.lastThrow ? match.lastThrow.grade : 2;
  const { removed } = match.reel[match.reel.length - 1];
  if (match.sides[side].fires > crowd.firesWere) goWild(side, `${shortTeamName(side)} ON FIRE!`);
  else if (grade === 0 || (!stone.inPlay && !stone.touched && grade < 3)) groanFor(side, 1);
  else if (grade === 1) groanFor(side, 0.6);
  else if (removed > 1) cheerFor(side, 1, `BIG HIT, ${shortTeamName(side)}!`);
  else if (grade === 4 && stone.inPlay && distanceToButton(stone) < 1.2) cheerFor(side, 1, `ON THE BUTTON!`);
  else if (grade === 4) cheerFor(side, 0.65);
}

function celebrateEnd(match) {
  const { team, points, hammerWas } = match.lastEnd;
  if (match.winner && match.winner !== 'tie') goWild(match.winner, `${shortTeamName(match.winner)} WIN!`);
  else if (team === null) return;
  else if (team !== hammerWas) goWild(team, `${shortTeamName(team)} STEAL!`);
  else cheerFor(team, points > 2 ? 1.1 : 0.85, `${shortTeamName(team)} SCORE ${points}!`);
  if (team !== null) startSwirl(team, team !== hammerWas ? 1 : 0.6);
}

function updateCrowd(dt) {
  crowd.time += dt;
}

// How loud the building is, from 0 to 1, for the murmur under everything else.
function crowdEnergy() {
  return isCrowdBusy() ? Math.min(1, crowd.mood.power) : 0.2;
}

// ---- drawing ----

const seatNow = { pose: 0, lift: 0 };

function readSeat(seat) {
  const { mood, time } = crowd;
  const age = time - mood.start - seat.delay;
  const joins = age > 0 && age < mood.seconds * (0.65 + seat.keen * 0.35) - seat.delay;
  seatNow.lift = Math.sin(time * 1.3 + seat.phase) * 0.05;
  seatNow.pose = Math.sin(time * 0.6 + seat.phase * 3) > 0.9 ? POSES.clap : POSES.sit;
  if (!joins) return;
  const own = seat.side === mood.side;
  if (mood.kind === 'groan') {
    if (own || (seat.side === null && seat.keen < mood.power)) {
      seatNow.pose = POSES.dismay;
      seatNow.lift = -0.16;
    } else if (seat.side !== null) seatNow.pose = seat.keen < 0.5 ? POSES.clap : POSES.sit;
    return;
  }
  if (mood.kind === 'cheer' && !own) {
    if (seat.side !== null) {
      seatNow.pose = seat.keen < mood.power * 0.6 ? POSES.dismay : POSES.sit;
      return;
    }
    if (seat.keen > mood.power) {
      seatNow.pose = POSES.clap;
      return;
    }
  }
  seatNow.lift = Math.abs(Math.sin(time * 8 + seat.phase)) * (0.25 + mood.power * 0.5);
  seatNow.pose = Math.sin(time * 5 + seat.phase) > 0 ? POSES.up : POSES.wave;
}

// The part of a sprite each pose fills: left, top, width, height. Empty margins cost as much as people.
const POSE_BOXES = [[8, 21, 42, 47], [8, 21, 42, 47], [6, 14, 44, 54], [1, 1, 55, 67], [2, 21, 52, 47]];

const OVERLAY_BOTTOM = 54; // where a sprite is cut off when it goes over a painted neighbour's head

function drawSeat(c, seat, x, y, bottom) {
  const k = seat.size / SPRITE.unit;
  const [left, top, w, h] = POSE_BOXES[seatNow.pose];
  const tall = Math.min(h, bottom - top);
  c.drawImage(
    crowd.sprites, seatNow.pose * SPRITE.w + left, seat.sheetRow * SPRITE.h + top, w, tall,
    x + seat.x + (left - SPRITE.midX) * k, y + seat.y + (top - SPRITE.midY) * k - seatNow.lift * seat.size, w * k, tall * k,
  );
}

function drawSeats(c, seats, x, y) {
  for (const seat of seats) {
    readSeat(seat);
    drawSeat(c, seat, x, y, SPRITE.h);
  }
}

// The stands beside the ice are painted full of seated people, so a calm crowd costs next to nothing:
// only the ones who are doing something are drawn. A cheering crowd is drawn whole, unless frames
// run short; then fewer people jump, over the painted ones. `from` and `to` are the ends of the
// visible stretch, and `reach` its half height, in the seats' own coordinates.
function drawNearSeats(c, x, y, from, to, reach) {
  const share = fxLimit().seats;
  const whole = isCrowdBusy() && share === 1;
  for (const seat of crowd.near) {
    if (seat.x < from || seat.x > to || seat.y < -reach || seat.y > reach || seat.rank > share) continue;
    readSeat(seat);
    if (whole) drawSeat(c, seat, x, y, SPRITE.h);
    else if (seatNow.pose !== POSES.sit) drawSeat(c, seat, x, y, OVERLAY_BOTTOM);
  }
}

// What the stands are shouting, over the seats themselves.
function drawChant(c, spots) {
  const { mood, time } = crowd;
  const age = time - mood.start;
  if (!mood.words || age > mood.seconds * 0.8) return;
  const groans = mood.kind === 'groan';
  const pop = Math.min(1, 0.4 + age * 5);
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.font = `bold ${mood.kind === 'wild' ? 26 : 21}px "Trebuchet MS", sans-serif`;
  c.lineWidth = 7;
  c.strokeStyle = 'rgba(8,18,30,0.92)';
  c.fillStyle = groans ? '#b8cbd6' : TEAM_COLORS[mood.side].light;
  spots.forEach(([x, y], i) => {
    c.save();
    c.translate(x, y + (groans ? age * 3 : -Math.abs(Math.sin(time * 6 + i)) * 4));
    c.rotate(groans ? 0 : Math.sin(time * 4 + i * 2) * 0.03);
    c.scale(pop, pop);
    c.strokeText(mood.words, 0, 0);
    c.fillText(mood.words, 0, 0);
    c.restore();
  });
  c.restore();
}
