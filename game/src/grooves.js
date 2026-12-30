// THE ICE REMEMBERS. Every sliding stone carves a groove; the grooves stay for the whole match.
// A groove is a valley: it pulls a stone toward its centre line, so the stone follows its curve.
// Every ride wears a groove down unless the ride is swept, which deepens it; sweeping beside a
// groove flattens it until it is gone. So a good channel has to be looked after.

function createGrooveField() {
  const columns = SHEET.endX - SHEET.startX;
  return {
    grooves: [],
    columns: Array.from({ length: columns }, () => []),
    versions: new Uint32Array(columns),
    nextId: 1,
    carved: 0,
    erasedFeet: 0,
  };
}

function grooveColumn(x) {
  return Math.floor(x - SHEET.startX);
}

function markGrooveColumnChanged(field, x) {
  const column = grooveColumn(x);
  if (column >= 0 && column < field.versions.length) field.versions[column]++;
}

function startGroove(field, team, end, shot) {
  const groove = { id: field.nextId++, team, end, shot, points: [], rides: 0 };
  field.grooves.push(groove);
  return groove;
}

function addGroovePoint(field, groove, x, y, dirX, dirY, depth) {
  const column = grooveColumn(x);
  if (column < 0 || column >= field.columns.length) return;
  const previous = groove.points[groove.points.length - 1] || null;
  const point = { x, y, dirX, dirY, depth, groove, previous, next: null };
  if (previous) previous.next = point;
  groove.points.push(point);
  field.columns[column].push(point);
  markGrooveColumnChanged(field, x);
  if (previous) markGrooveColumnChanged(field, previous.x);
}

// The groove a moving stone is in, written into `contact`; returns false on clean ice.
function findGrooveUnderStone(field, stone, dirX, dirY, contact) {
  const lastColumn = grooveColumn(stone.x + 0.6);
  let bestScore = 0;
  for (let column = grooveColumn(stone.x - 0.6); column <= lastColumn; column++) {
    const points = field.columns[column];
    if (!points) continue;
    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const dx = stone.x - point.x;
      if (dx > 0.6 || dx < -0.6) continue;
      const dy = stone.y - point.y;
      if (dy > 0.8 || dy < -0.8) continue;
      const facing = dirX * point.dirX + dirY * point.dirY;
      if (facing < 0.96 && facing > -0.96) continue;
      if (point.groove.id === stone.carvingId) continue;
      const along = dx * point.dirX + dy * point.dirY;
      if (along > 0.36 || along < -0.36) continue;
      const offset = dy * point.dirX - dx * point.dirY;
      const spread = Math.abs(offset) / GROOVE.halfWidth;
      if (spread >= 1) continue;
      let score = point.depth * (1 - spread) + 0.001;
      if (point.groove.id === stone.rideId) score += 0.2;
      if (score > bestScore) {
        bestScore = score;
        const sign = facing < 0 ? -1 : 1;
        contact.point = point;
        contact.offset = offset * sign;
        contact.dirX = point.dirX * sign;
        contact.dirY = point.dirY * sign;
        contact.depth = point.depth;
      }
    }
  }
  return bestScore > 0;
}

// Sideways pull of the groove wall on the stone. Fast stones skim, slow ones are held.
function steerAlongGroove(contact, velocityX, velocityY, speed) {
  const s = contact.offset / GROOVE.halfWidth;
  const inside = 1 - s * s;
  const slip = speed / GROOVE.slipSpeed;
  const hold = contact.depth / (1 + slip * slip);
  const sideways = velocityY * contact.dirX - velocityX * contact.dirY;
  return -hold * inside * (GROOVE.grip * 2.6 * s + GROOVE.damping * sideways * 3);
}

function grooveGlide(contact) {
  return 1 - GROOVE.glide * contact.depth;
}

// A swept ride cuts the groove deeper; an unswept ride crumbles its edges a little.
function wearOrDeepenGroove(field, point, swept) {
  const change = swept ? GROOVE.sweepDeepen : -GROOVE.rideWear;
  for (const [near, share] of [[point, 0.5], [point.previous, 0.25], [point.next, 0.25]]) {
    if (!near || near.depth <= 0) continue;
    near.depth = clamp(near.depth + change * share, GROOVE.minDepth, 1);
    markGrooveColumnChanged(field, near.x);
  }
}

// One carving mark under a moving stone: deepen the groove it rides, or cut a new one.
function carveGroove(field, stone, contact, speed, swept, end) {
  if (stone.x < SHEET.nearHogX) return;
  if (contact) {
    stone.carvingId = 0;
    stone.carving = null;
    wearOrDeepenGroove(field, contact.point, swept);
    return;
  }
  if (!stone.carving) {
    stone.carving = startGroove(field, stone.team, end, stone.shot);
    stone.carvingId = stone.carving.id;
    if (stone.carveDeep) stone.carving.carve = true;
  }
  const slow = 1 - Math.min(1, speed / 40);
  const share = stone.shot ? 1 : GROOVE.struckShare;
  const deep = stone.carveDeep ? GROOVE.carveDepth : 1;
  const depth = Math.min(1, (GROOVE.freshDepth + GROOVE.slowDepth * slow) * (swept ? 0.75 : 1) * share * deep);
  addGroovePoint(field, stone.carving, stone.x, stone.y, stone.vx / speed, stone.vy / speed, depth);
}

// The broom melts every groove ahead of the stone except the one it is riding.
function flattenGroovesUnderBroom(field, stone, speed) {
  const dirX = stone.vx / speed;
  const dirY = stone.vy / speed;
  const center = grooveColumn(stone.x);
  for (let column = center - 1; column <= center + 3; column++) {
    const points = field.columns[column];
    if (!points) continue;
    let erased = false;
    for (const point of points) {
      if (point.groove.id === stone.rideId || point.groove.id === stone.carvingId) continue;
      const dx = point.x - stone.x;
      const dy = point.y - stone.y;
      const ahead = dx * dirX + dy * dirY;
      if (ahead < 0.4 || ahead > 0.4 + GROOVE.spacing * 2) continue;
      if (Math.abs(dy * dirX - dx * dirY) > GROOVE.broomHalfWidth) continue;
      point.depth -= GROOVE.sweepFlatten;
      markGrooveColumnChanged(field, point.x);
      if (point.depth < GROOVE.minDepth) {
        point.depth = 0;
        erased = true;
        field.erasedFeet += GROOVE.spacing;
      }
    }
    if (erased) {
      field.columns[column] = points.filter((point) => point.depth > 0);
      for (const point of points) {
        if (point.depth > 0) continue;
        if (point.previous) point.previous.next = null;
        if (point.next) point.next.previous = null;
        markGrooveColumnChanged(field, point.x - 1);
        markGrooveColumnChanged(field, point.x + 1);
      }
    }
  }
}

// Once the stones have stopped, new grooves get their number, and scratches too short to steer
// anything are polished out.
function numberNewGrooves(field) {
  const scratches = [];
  for (const groove of field.grooves) {
    if (grooveLength(groove) < GROOVE.countedLength) scratches.push(groove);
    else if (!groove.number) groove.number = ++field.carved;
  }
  if (scratches.length === 0) return;
  const gone = new Set(scratches);
  for (const groove of scratches) for (const point of groove.points) markGrooveColumnChanged(field, point.x);
  field.columns = field.columns.map((points) => points.filter((point) => !gone.has(point.groove)));
  field.grooves = field.grooves.filter((g) => !gone.has(g));}

// 0 at either end of a groove, rising to 1 a few feet in, so grooves fade out instead of stopping.
function grooveTaper(point) {
  let behind = 0;
  let ahead = 0;
  for (let p = point.previous; p && behind < 6; p = p.previous) behind++;
  for (let p = point.next; p && ahead < 6; p = p.next) ahead++;
  return Math.min(behind + 1, ahead + 1, 6) / 6;
}

function grooveLength(groove) {
  let live = 0;
  for (const point of groove.points) if (point.depth > 0) live++;
  return live * GROOVE.spacing;
}

function averageGrooveDepth(groove) {
  let total = 0;
  let live = 0;
  for (const point of groove.points) {
    if (point.depth <= 0) continue;
    total += point.depth;
    live++;
  }
  return live ? total / live : 0;
}

function countCarvedGrooves(field) {
  return field.carved;
}

function findDeepestGroove(field) {
  let best = null;
  let bestDepth = 0;
  for (const groove of field.grooves) {
    if (grooveLength(groove) < 20) continue;
    const depth = averageGrooveDepth(groove);
    if (depth > bestDepth) {
      bestDepth = depth;
      best = groove;
    }
  }
  return best ? { groove: best, depth: bestDepth } : null;
}

function grooveById(field, id) {
  return field.grooves.find((groove) => groove.id === id) || null;
}

// Grooves a stone can actually ride home: long enough, reaching the house, deep enough to hold,
// and carved by a throw whose line a new stone can follow.
function usableGrooves(field) {
  const routes = [];
  for (const groove of field.grooves) {
    if (!groove.shot || grooveLength(groove) < 30) continue;
    const tail = groove.points[groove.points.length - 1];
    if (!tail || tail.x < 112) continue;
    const depth = averageGrooveDepth(groove);
    if (depth < 0.08) continue;
    const miss = Math.hypot(tail.x - SHEET.teeX, tail.y);
    routes.push({ groove, depth, worth: depth * 4 - miss * 0.4 });
  }
  routes.sort((a, b) => b.worth - a.worth);
  return routes;
}
