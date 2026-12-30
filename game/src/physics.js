// How stones move: friction, curl, groove steering, sweeping and stone-on-stone collisions.
// A "world" is anything with { stones, grooves, delivered, sweeping, brooms, end, events }.

const grooveContact = { point: null, offset: 0, dirX: 1, dirY: 0, depth: 0 };

function createStone(team, x, y) {
  return {
    team, x, y,
    vx: 0, vy: 0, curl: 0, turn: 0,
    inPlay: true, touched: false, shot: null,
    power: 1, onFire: false,
    rideId: 0, rideFeet: 0, carvingId: 0, carving: null, carveOdometer: 0,
  };
}

function copyStone(stone) {
  return Object.assign({}, stone, { carving: null, carvingId: 0 });
}

function launchStone(team, shot) {
  const stone = createStone(team, SHEET.hackX, 0);
  const speed = reachToSpeed(shot.reach);
  stone.vx = Math.cos(shot.angle) * speed;
  stone.vy = Math.sin(shot.angle) * speed;
  stone.curl = shot.curl;
  stone.power = shot.power || 1;
  stone.shot = shot;
  return stone;
}

function isMoving(stone) {
  return stone.inPlay && (stone.vx !== 0 || stone.vy !== 0);
}

function anyStoneMoving(stones) {
  for (const stone of stones) if (isMoving(stone)) return true;
  return false;
}

function curlPullAt(speed) {
  const fast = Math.min(1, speed / PHYSICS.fullSpeed);
  return PHYSICS.curlPull * (1 - (1 - PHYSICS.curlAtFullSpeed) * fast);
}

function sweepWorthAt(speed) {
  return blend([SWEEP.lateWorth, SWEEP.earlyWorth], Math.min(1, speed / PHYSICS.fullSpeed));
}

function slideStone(world, stone, dt, carve) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.carving = null;
    stone.carvingId = 0;
    return;
  }
  const dirX = stone.vx / speed;
  const dirY = stone.vy / speed;
  const swept = world.sweeping && stone === world.delivered && world.brooms.left > 0;
  const inGroove = findGrooveUnderStone(world.grooves, stone, dirX, dirY, grooveContact);

  let friction = PHYSICS.friction;
  let sideways = stone.curl * curlPullAt(speed);
  if (swept) {
    const worth = sweepWorthAt(speed);
    friction *= 1 - world.brooms.cut * worth;
    sideways *= 1 - (1 - world.brooms.curl) * Math.min(1, worth);
    world.brooms.left = Math.max(0, world.brooms.left - speed * dt);
  }
  if (inGroove) {
    friction *= grooveGlide(grooveContact);
    sideways += steerAlongGroove(grooveContact, stone.vx, stone.vy, speed);
    stone.rideId = grooveContact.point.groove.id;
    stone.rideFeet += speed * dt;
  } else {
    stone.rideId = 0;
  }

  const turn = clamp((sideways * dt) / Math.max(speed, 0.8), -0.05, 0.05);
  const slower = Math.max(0, speed - friction * dt);
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  stone.vx = (dirX * cos - dirY * sin) * slower;
  stone.vy = (dirX * sin + dirY * cos) * slower;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.turn += stone.curl * dt * (0.5 + speed * 0.05);

  if (carve && slower > 0) {
    stone.carveOdometer += slower * dt;
    if (stone.carveOdometer >= GROOVE.spacing) {
      stone.carveOdometer -= GROOVE.spacing;
      if (swept) flattenGroovesUnderBroom(world.grooves, stone, slower);
      carveGroove(world.grooves, stone, inGroove ? grooveContact : null, slower, swept, world.end);
    }
  }
}

function removeStoneOutOfPlay(stone) {
  const pastBack = stone.x - STONE_RADIUS > SHEET.backX;
  const offSide = Math.abs(stone.y) + STONE_RADIUS > SHEET.halfWidth;
  if (!pastBack && !offSide) return;
  stone.inPlay = false;
  stone.vx = 0;
  stone.vy = 0;
}

function collideStones(world, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distanceSquared = dx * dx + dy * dy;
  const reach = STONE_RADIUS * 2;
  if (distanceSquared >= reach * reach || distanceSquared === 0) return;
  const distance = Math.sqrt(distanceSquared);
  const nx = dx / distance;
  const ny = dy / distance;
  const overlap = (reach - distance) / 2 + 0.0005;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= 0) return;
  const push = (closing * (1 + PHYSICS.restitution)) / 2;
  // A powerful thrower's stone drives whatever it strikes harder.
  a.vx -= push * nx * b.power;
  a.vy -= push * ny * b.power;
  b.vx += push * nx * a.power;
  b.vy += push * ny * a.power;
  for (const stone of [a, b]) {
    stone.touched = true;
    stone.rideId = 0;
    stone.carving = null;
    stone.carvingId = 0;
  }
  if (world.events) world.events.push({ type: 'hit', x: a.x + nx * STONE_RADIUS, y: a.y + ny * STONE_RADIUS, force: closing });
}

function stepStones(world, dt, carve) {
  const stones = world.stones;
  for (let i = 0; i < stones.length; i++) {
    const stone = stones[i];
    if (!isMoving(stone)) continue;
    slideStone(world, stone, dt, carve);
    removeStoneOutOfPlay(stone);
  }
  for (let i = 0; i < stones.length; i++) {
    if (!stones[i].inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      if (!stones[j].inPlay) continue;
      if (!isMoving(stones[i]) && !isMoving(stones[j])) continue;
      collideStones(world, stones[i], stones[j]);
    }
  }
}

// Play a throw forward on a copy of the stones. The ice is read, never marked.
function forecastThrow(match, team, shot, path) {
  const world = {
    stones: match.stones.filter((s) => s.inPlay).map(copyStone),
    grooves: match.grooves,
    delivered: launchStone(team, shot),
    sweeping: false,
  };
  world.stones.push(world.delivered);
  runForecast(world, path);
  return world;
}

// Play the stone now sliding forward, swept or not, to where everything stops.
function forecastSlide(match, sweeping, path) {
  const world = { stones: [], grooves: match.grooves, delivered: null, sweeping, brooms: { ...match.brooms } };
  for (const stone of match.stones) {
    if (!stone.inPlay) continue;
    const copy = copyStone(stone);
    if (stone === match.delivered) world.delivered = copy;
    world.stones.push(copy);
  }
  runForecast(world, path || null);
  return world;
}

function runForecast(world, path) {
  for (let step = 0; step < 2400; step++) {
    if (path && step % 8 === 0 && world.delivered.inPlay) path.push(world.delivered.x, world.delivered.y);
    stepStones(world, TICK, false);
    if (!anyStoneMoving(world.stones)) break;
  }
  if (path) path.push(world.delivered.x, world.delivered.y);
}
