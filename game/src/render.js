// Draws the rink from above: ice, rings, carved grooves, stones, brooms and the aiming line.
// The big view is a camera: zoom 1 shows the house, and the smallest zoom the whole arena. The strip
// underneath always shows the whole sheet.

const SHEET_FEET = SHEET.endX - SHEET.startX;
const STRIP_SCALE = VIEW.strip.w / SHEET_FEET;
const VIEW_FEET = VIEW.rink.w / VIEW.rink.scale;
const WIDE_ZOOM = VIEW_FEET / (SHEET_FEET + END_ROOM * 2);

// `lead` is the part of a physics step not yet played, so moving stones are drawn without judder.
// `glideX` is where the camera is; `x` is the same place on a whole pixel, which the ice is copied from.
const camera = { x: SHEET.endX + END_ROOM - VIEW_FEET, glideX: SHEET.endX + END_ROOM - VIEW_FEET, zoom: 1, mode: 'house', lead: 0 };
const layers = {
  ice: null, emptyIce: null, grooves: null, stripIce: null, stripGrooves: null, stones: {}, arena: null, board: null,
  shadow: null, lamp: null, grade: null, gapTop: 0,
};

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}

function rinkToScreen(x, y) {
  const { rink } = VIEW;
  return { x: rink.x + (x - camera.x) * rink.scale, y: rink.y + rink.h / 2 + y * rink.scale };
}

function screenToRink(x, y) {
  const { rink } = VIEW;
  return { x: camera.x + (x - rink.x) / rink.scale, y: (y - rink.y - rink.h / 2) / rink.scale };
}

function stripToRink(x, y) {
  const { strip } = VIEW;
  return { x: SHEET.startX + (x - strip.x) / STRIP_SCALE, y: (y - strip.y - strip.h / 2) / STRIP_SCALE };
}

// Dresses the two sides and paints the home team's rink. Called whenever a match starts.
function buildLayers(match) {
  const { rink, strip } = VIEW;
  const home = match.sides.red.team;
  dressSides(match);
  layers.ice = paintIce(rink.scale, rink.h, true, home);
  layers.stripIce = paintIce(STRIP_SCALE, strip.h, false, home);
  const reach = (rink.h / 2) * WIDE_ZOOM;
  layers.gapTop = rink.h / 2 - reach;
  layers.arena = paintArena(home.rink, rink.w, rink.h, rink.h / 2 - reach, rink.h / 2 + reach);
  fillStands(match, arenaSeatRows(rink.h, rink.h / 2 - reach, rink.h / 2 + reach));
  // A calm crowd is part of the ice picture; see drawNearSeats.
  layers.emptyIce = makeCanvas(layers.ice.width, layers.ice.height);
  layers.emptyIce.getContext('2d', { alpha: false }).drawImage(layers.ice, 0, 0);
  drawSeats(layers.ice.getContext('2d'), crowd.near, END_ROOM * rink.scale, rink.h / 2);
  layers.board = paintRinkView(home.rink, VIEW.width, rink.y, 0.52, 8);
  layers.shadow = paintSoftShadow(64);
  layers.lamp = paintLamp(260, 330);
  layers.grade = paintGrade(rink.w, rink.h);
  for (const team of ['red', 'yellow']) layers.stones[team] = paintStone(team, 96);
  resetGrooveLayers();
}

function resetGrooveLayers() {
  layers.grooves = createGrooveLayer(VIEW.rink.scale, VIEW.rink.h, 'ice');
  layers.stripGrooves = createGrooveLayer(STRIP_SCALE, VIEW.strip.h, 'strip');
}

// ---- the sheet ----

function paintIce(scale, height, detailed, home) {
  const theme = home.rink;
  // The big sheet carries the foot of the stands with it, all the way round.
  const room = detailed ? END_ROOM : 0;
  const canvas = makeCanvas((SHEET_FEET + room * 2) * scale, height);
  const c = canvas.getContext('2d', { alpha: false }); // nothing shows through, so it is cheap to lay down
  const random = makeSeededRandom(77);
  const toX = (x) => (x - SHEET.startX + room) * scale;
  const mid = height / 2;
  const iceTop = mid - SHEET.halfWidth * scale;
  const iceHeight = SHEET.halfWidth * 2 * scale;
  const iceLeft = room * scale;
  const iceWidth = SHEET_FEET * scale;

  if (detailed) paintStandSteps(c, canvas.width, height, theme);
  else {
    c.fillStyle = theme.board;
    c.fillRect(0, 0, canvas.width, height);
  }
  const ice = c.createLinearGradient(0, iceTop, 0, iceTop + iceHeight);
  ice.addColorStop(0, theme.ice[0]);
  ice.addColorStop(0.5, theme.ice[1]);
  ice.addColorStop(1, theme.ice[0]);
  c.fillStyle = ice;
  c.fillRect(iceLeft, iceTop, iceWidth, iceHeight);

  c.save();
  c.beginPath();
  c.rect(iceLeft, iceTop, iceWidth, iceHeight);
  c.clip();
  for (const tee of [12, SHEET.teeX]) paintHouse(c, toX(tee), mid, scale, theme.rings);
  paintSheetLines(c, toX, iceTop, iceHeight, scale);
  if (detailed) {
    paintClubMark(c, toX(69), mid, home);
    c.drawImage(paintFrost(Math.ceil(iceWidth / 6), Math.ceil(iceHeight / 6), random), iceLeft, iceTop, iceWidth, iceHeight);
    paintStandReflection(c, iceLeft, iceTop, iceWidth, iceHeight, theme, random);
    paintPebble(c, canvas.width, iceTop, iceHeight, random);
  }
  c.restore();
  if (detailed) paintBoards(c, iceLeft, iceWidth, iceTop, iceTop + iceHeight, home);
  paintHack(c, toX(SHEET.hackX), mid, scale);
  return canvas;
}

// Cloudy ice from three sizes of smooth noise: grey where it is matte, clear where it is polished.
function paintFrost(w, h, random) {
  const canvas = makeCanvas(w, h);
  const c = canvas.getContext('2d');
  const image = c.createImageData(w, h);
  const layersOfNoise = [[46, 0.4], [11, 0.32], [3, 0.28]].map(([cell, weight]) => {
    const columns = Math.ceil(w / cell) + 2;
    const rows = Math.ceil(h / cell) + 2;
    return { cell, weight, columns, values: Array.from({ length: columns * rows }, () => random()) };
  });
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let cloud = 0;
      for (const { cell, weight, columns, values } of layersOfNoise) {
        const column = Math.floor(x / cell);
        const row = Math.floor(y / cell);
        const across = smooth(x / cell - column);
        const down = smooth(y / cell - row);
        const at = row * columns + column;
        const upper = values[at] + (values[at + 1] - values[at]) * across;
        const lower = values[at + columns] + (values[at + columns + 1] - values[at + columns]) * across;
        cloud += weight * (upper + (lower - upper) * down);
      }
      image.data.set([58, 128, 176, clamp((cloud - 0.32) * 120, 0, 48)], (y * w + x) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  return canvas;
}

// Polished ice holds a faint, smeared picture of the stands along both boards.
function paintStandReflection(c, left, top, width, height, theme, random) {
  for (let x = left; x < left + width; x += 9) {
    const color = colorParts(theme.crowd[Math.floor(random() * theme.crowd.length)]);
    const reach = 30 + random() * 34;
    const wide = 11 + random() * 9;
    for (const edge of [top, top + height]) {
      // A flattened round glow: it has no hard side, so neighbours melt together.
      c.save();
      c.translate(x, edge);
      c.scale(wide / reach, 1);
      const smear = c.createRadialGradient(0, 0, 0, 0, 0, reach);
      smear.addColorStop(0, `rgba(${color},0.3)`);
      smear.addColorStop(1, `rgba(${color},0)`);
      c.fillStyle = smear;
      c.fillRect(-reach, -reach, reach * 2, reach * 2);
      c.restore();
    }
  }
}

// The bare concrete steps the spectators sit on.
function paintStandSteps(c, width, height, theme) {
  c.fillStyle = theme.wall[0];
  c.fillRect(0, 0, width, height);
  c.fillStyle = `rgba(${colorParts(theme.wall[1])},0.45)`;
  for (let y = 0; y < height; y += 17) c.fillRect(0, y, width, 9);
}

// A ceiling lamp mirrored in the ice, drawn out toward the viewer.
function paintLamp(w, h) {
  const canvas = makeCanvas(w, h);
  const c = canvas.getContext('2d');
  c.translate(w / 2, h / 2);
  c.scale(w / h, 1);
  for (const [radius, alpha] of [[h / 2, 0.5], [h / 5, 0.5]]) {
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, `rgba(255,252,240,${alpha})`);
    glow.addColorStop(0.5, `rgba(255,250,236,${alpha * 0.45})`);
    glow.addColorStop(1, 'rgba(255,250,236,0)');
    c.fillStyle = glow;
    c.fillRect(-h / 2, -h / 2, h, h);
  }
  return canvas;
}

function paintSoftShadow(size) {
  const canvas = makeCanvas(size, size);
  const c = canvas.getContext('2d');
  const half = size / 2;
  const shade = c.createRadialGradient(half, half, half * 0.35, half, half, half);
  shade.addColorStop(0, 'rgba(8,30,50,0.6)');
  shade.addColorStop(0.45, 'rgba(8,30,50,0.34)');
  shade.addColorStop(1, 'rgba(8,30,50,0)');
  c.fillStyle = shade;
  c.fillRect(0, 0, size, size);
  return canvas;
}

// The picture's colour grade: warm light in the middle, cold corners.
function paintGrade(w, h) {
  const canvas = makeCanvas(w, h);
  const c = canvas.getContext('2d');
  c.scale(w / h, 1);
  const grade = c.createRadialGradient(h / 2, h / 2, h * 0.2, h / 2, h / 2, h * 0.72);
  grade.addColorStop(0, 'rgba(255,214,150,0.07)');
  grade.addColorStop(0.5, 'rgba(60,110,160,0.04)');
  grade.addColorStop(1, 'rgba(6,16,44,0.34)');
  c.fillStyle = grade;
  c.fillRect(0, 0, h, h);
  return canvas;
}

function paintHouse(c, x, y, scale, colors) {
  const rings = [HOUSE_RADII.twelve, HOUSE_RADII.eight, HOUSE_RADII.four, HOUSE_RADII.button].map((radius, i) => [radius, colors[i]]);
  for (const [radius, color] of rings) {
    c.beginPath();
    c.arc(x, y, radius * scale, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = Math.max(1, scale * 0.04);
    c.strokeStyle = 'rgba(12,40,58,0.35)';
    c.stroke();
  }
}

function paintSheetLines(c, toX, top, height, scale) {
  const line = (x, width, color) => {
    c.fillStyle = color;
    c.fillRect(toX(x) - width / 2, top, width, height);
  };
  for (const x of [SHEET.nearHogX, SHEET.farHogX]) line(x, Math.max(2, scale * 0.33), '#c8383d');
  for (const x of [12, SHEET.teeX, SHEET.backX]) line(x, Math.max(1, scale * 0.06), 'rgba(24,44,66,0.75)');
  c.fillStyle = 'rgba(24,44,66,0.45)';
  c.fillRect(0, top + height / 2 - Math.max(0.5, scale * 0.02), toX(SHEET.endX), Math.max(1, scale * 0.04));
}

// The home team's crest and rink name, frozen into the middle of the sheet.
function paintClubMark(c, x, y, home) {
  c.save();
  c.translate(x, y);
  c.globalAlpha = 0.38;
  drawCrest(c, home, 0, 0, 230);
  c.fillStyle = home.colors.dark;
  c.font = 'bold 50px Georgia, serif';
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(home.rink.name, 150, 0);
  c.textAlign = 'right';
  c.fillText(home.name.toUpperCase(), -150, 0);
  c.restore();
}

function paintPebble(c, width, top, height, random) {
  for (let i = 0; i < 26000; i++) {
    const x = random() * width;
    const y = top + random() * height;
    const size = 0.6 + random() * 1.3;
    c.fillStyle = random() < 0.55 ? 'rgba(255,255,255,0.5)' : 'rgba(70,120,150,0.17)';
    c.fillRect(x, y, size, size);
  }
  c.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x = random() * width;
    const y = top + random() * height;
    c.strokeStyle = `rgba(255,255,255,${0.1 + random() * 0.2})`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 60 + random() * 160, y + (random() - 0.5) * 12);
    c.stroke();
  }
}

function paintBoards(c, left, width, iceTop, iceBottom, home) {
  const h = BOARD_HEIGHT;
  c.fillStyle = home.rink.board;
  c.fillRect(left - h, iceTop - h, width + h * 2, h);
  c.fillRect(left - h, iceBottom, width + h * 2, h);
  c.fillRect(left - h, iceTop - h, h, iceBottom - iceTop + h * 2);
  c.fillRect(left + width, iceTop - h, h, iceBottom - iceTop + h * 2);
  c.font = 'bold 12px "Trebuchet MS", sans-serif';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  for (const y of [iceTop - h, iceBottom]) {
    for (let x = left, panel = 0; x < left + width; x += 172, panel++) {
      const wide = Math.min(171, left + width - x);
      c.fillStyle = panel % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.07)';
      c.fillRect(x, y, wide, h);
      if (wide < 171) continue;
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.fillText(panel % 2 ? home.rink.name : home.name.toUpperCase(), x + 86, y + h / 2 + 1, 164);
    }
  }
  // The boards throw a soft shadow on the ice.
  for (const [edge, way] of [[iceTop, 1], [iceBottom, -1]]) {
    const shade = c.createLinearGradient(0, edge, 0, edge + 9 * way);
    shade.addColorStop(0, 'rgba(8,24,40,0.42)');
    shade.addColorStop(1, 'rgba(8,24,40,0)');
    c.fillStyle = shade;
    c.fillRect(left, way > 0 ? edge : edge - 9, width, 9);
  }
}

function paintHack(c, x, y, scale) {
  c.fillStyle = '#20262c';
  c.fillRect(x - scale * 0.5, y - scale * 0.55, scale * 0.45, scale * 0.42);
  c.fillRect(x - scale * 0.5, y + scale * 0.13, scale * 0.45, scale * 0.42);
}

// ---- grooves: redrawn one foot-wide column at a time, only where the ice changed ----

function createGrooveLayer(scale, height, style) {
  return { canvas: makeCanvas(SHEET_FEET * scale, height), scale, height, style, seen: new Uint32Array(SHEET_FEET) };
}

function refreshGrooveLayer(layer, field) {
  for (let column = 0; column < layer.seen.length; column++) {
    if (layer.seen[column] === field.versions[column]) continue;
    layer.seen[column] = field.versions[column];
    redrawGrooveColumn(layer, field, column);
  }
}

function colorParts(hex) {
  const value = parseInt(hex.slice(1), 16);
  return `${value >> 16},${(value >> 8) & 255},${value & 255}`;
}

function grooveStrokes(style, depth, team) {
  const tint = colorParts(TEAM_COLORS[team].main);
  if (style === 'ice') {
    // A channel lit from above: worn shoulders, a dark upper wall, a blue floor, a bright lower lip.
    // The valley is wide and the contrast is strong on purpose — the grooves are the game's identity.
    return [
      [0.92 + depth * 0.25, `rgba(24,84,126,${0.1 + depth * 0.28})`, 0],
      [0.2, `rgba(255,255,255,${0.72 + depth * 0.28})`, 0.28],
      [0.52, `rgba(86,158,198,${0.46 + depth * 0.54})`, 0],
      [0.18, `rgba(8,44,78,${0.44 + depth * 0.56})`, -0.2],
      [0.13, `rgba(${tint},${0.55 + depth * 0.45})`, 0.03],
    ];
  }
  if (style === 'strip') return [[0.36, `rgba(40,96,134,${0.18 + depth * 0.5})`, 0], [0.16, `rgba(${tint},${0.3 + depth * 0.6})`, 0]];
  const bright = colorParts(TEAM_COLORS[team].light);
  return [
    [0.3 + depth * 0.5, `rgba(${bright},${0.05 + depth * 0.2})`, 0],
    [0.07 + depth * 0.16, `rgba(${bright},${0.28 + depth * 0.72})`, 0],
  ];
}

function redrawGrooveColumn(layer, field, column) {
  const c = layer.canvas.getContext('2d');
  const { scale } = layer;
  const left = Math.floor(column * scale);
  const right = Math.floor((column + 1) * scale);
  c.clearRect(left, 0, right - left, layer.height);
  c.save();
  c.beginPath();
  c.rect(left, 0, right - left, layer.height);
  c.clip();
  c.lineCap = 'butt';
  const nearby = [];
  for (let k = column - 1; k <= column + 1; k++) if (field.columns[k]) nearby.push(...field.columns[k]);
  const passes = grooveStrokes(layer.style, 0.5, 'red').length;
  for (let pass = 0; pass < passes; pass++) {
    for (const point of nearby) {
      if (!point.next || point.depth <= 0) continue;
      const taper = grooveTaper(point);
      const [width, color, shift] = grooveStrokes(layer.style, point.depth, point.groove.team)[pass];
      c.globalAlpha = taper;
      c.strokeStyle = color;
      c.lineWidth = Math.max(0.6, width * scale * (0.4 + 0.6 * taper));
      c.beginPath();
      c.moveTo((point.x - SHEET.startX) * scale, layer.height / 2 + (point.y + shift) * scale);
      // Half a pixel past the next point, so neighbouring pieces meet without a seam.
      c.lineTo((point.next.x - SHEET.startX) * scale + 0.5 * Math.sign(point.next.x - point.x), layer.height / 2 + (point.next.y + shift) * scale);
      c.stroke();
    }
  }
  c.restore();
}

// ---- stones ----

function paintStone(team, size) {
  const canvas = makeCanvas(size, size);
  const c = canvas.getContext('2d');
  const colors = TEAM_COLORS[team];
  const random = makeSeededRandom(team === 'red' ? 5 : 9);
  const r = size / 2 - 1;
  c.translate(size / 2, size / 2);
  const granite = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  granite.addColorStop(0, '#c3cad0');
  granite.addColorStop(0.7, '#8b949c');
  granite.addColorStop(1, '#4d565f');
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fillStyle = granite;
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 190; i++) {
    c.fillStyle = random() < 0.5 ? 'rgba(30,36,42,0.35)' : 'rgba(255,255,255,0.35)';
    c.fillRect((random() * 2 - 1) * r, (random() * 2 - 1) * r, 1.8, 1.8);
  }
  c.restore();
  c.lineWidth = 2;
  c.strokeStyle = '#2b3239';
  c.stroke();
  const cap = c.createRadialGradient(-r * 0.25, -r * 0.3, 1, 0, 0, r * 0.72);
  cap.addColorStop(0, colors.light);
  cap.addColorStop(0.55, colors.main);
  cap.addColorStop(1, colors.dark);
  c.beginPath();
  c.arc(0, 0, r * 0.7, 0, Math.PI * 2);
  c.fillStyle = cap;
  c.fill();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = r * 0.3;
  c.beginPath();
  c.moveTo(-r * 0.12, r * 0.06);
  c.lineTo(r * 0.52, r * 0.06);
  c.stroke();
  // A white handle for the home side and a dark one for the visitors, whatever the team colours.
  c.strokeStyle = team === 'red' ? '#fdfdfb' : '#17212b';
  c.lineWidth = r * 0.2;
  c.beginPath();
  c.moveTo(-r * 0.12, 0);
  c.lineTo(r * 0.52, 0);
  c.stroke();
  return canvas;
}

function drawStone(c, stone, x, y, radius) {
  const spread = radius * 1.55;
  c.drawImage(layers.shadow, x - spread + radius * 0.18, y - spread + radius * 0.3, spread * 2, spread * 2);
  c.save();
  c.translate(x, y);
  c.rotate(stone.turn);
  c.drawImage(layers.stones[stone.team], -radius, -radius, radius * 2, radius * 2);
  c.restore();
}

// The polished ice mirrors each stone faintly, stretched toward the viewer.
function drawReflections(c, match) {
  if (!fxLimit().extras) return;
  const radius = STONE_RADIUS * VIEW.rink.scale;
  c.save();
  c.globalAlpha = 0.2;
  for (const stone of match.stones) {
    if (!stone.inPlay) continue;
    const at = rinkToScreen(stone.x + stone.vx * camera.lead, stone.y + stone.vy * camera.lead);
    c.drawImage(layers.stones[stone.team], at.x - radius * 0.94, at.y + radius * 0.1, radius * 1.88, radius * 2.4);
  }
  c.restore();
}

function drawStones(c, match) {
  for (const stone of match.stones) {
    if (!stone.inPlay) continue;
    const at = rinkToScreen(stone.x + stone.vx * camera.lead, stone.y + stone.vy * camera.lead);
    const radius = STONE_RADIUS * VIEW.rink.scale;
    const moving = isMoving(stone);
    if (moving) drawMotionStreak(c, stone, at, radius);
    if (stone.onFire && moving) drawFireTrail(c, stone, at, radius, match.tick);
    drawStone(c, stone, at.x, at.y, radius);
    if (stone.onFire && moving) drawFlamesOnStone(c, at, radius, match.tick);
  }
}

// ---- a team on a hot streak throws a burning stone ----

function drawFireTrail(c, stone, at, radius, tick) {
  const speed = Math.hypot(stone.vx, stone.vy);
  const length = radius * (2.2 + Math.min(4.5, speed * 0.28));
  c.save();
  c.translate(at.x, at.y);
  c.rotate(Math.atan2(stone.vy, stone.vx));
  const glow = c.createRadialGradient(0, 0, radius * 0.6, 0, 0, radius * 2.6);
  glow.addColorStop(0, 'rgba(255,150,30,0.6)');
  glow.addColorStop(1, 'rgba(255,110,20,0)');
  c.fillStyle = glow;
  c.fillRect(-radius * 2.6, -radius * 2.6, radius * 5.2, radius * 5.2);
  for (const [share, width, color] of [[1, 1.25, 'rgba(232,66,16,0.85)'], [0.72, 0.95, 'rgba(255,146,24,0.92)'], [0.42, 0.6, 'rgba(255,232,130,0.95)']]) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(radius * 0.7, -radius * width);
    for (let tongue = 0; tongue <= 4; tongue++) {
      const y = radius * width * (tongue / 2 - 1);
      const flicker = 0.62 + 0.38 * Math.sin(tick * 0.31 + tongue * 2.3 + share * 5);
      const middle = 1 - Math.abs(tongue - 2) * 0.24;
      c.lineTo(-length * share * flicker * middle, y * 0.8);
      if (tongue < 4) c.lineTo(-length * share * 0.28, y + radius * width * 0.25);
    }
    c.lineTo(radius * 0.7, radius * width);
    c.arc(0, 0, radius * width, 1, -1, true);
    c.fill();
  }
  c.restore();
}

function drawFlamesOnStone(c, at, radius, tick) {
  c.save();
  c.translate(at.x, at.y);
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const height = radius * (0.35 + 0.25 * Math.sin(tick * 0.27 + i * 1.9));
    const x = Math.cos(angle) * radius * 0.86;
    const y = Math.sin(angle) * radius * 0.86;
    c.fillStyle = i % 2 ? 'rgba(255,176,40,0.9)' : 'rgba(244,92,20,0.9)';
    c.beginPath();
    c.moveTo(x - radius * 0.2, y);
    c.quadraticCurveTo(x, y - height * 0.6, x + Math.cos(angle) * height, y + Math.sin(angle) * height - height);
    c.quadraticCurveTo(x + radius * 0.16, y - height * 0.3, x + radius * 0.2, y);
    c.fill();
  }
  c.restore();
}

// ---- end-of-end count: a number on every stone that scores ----

function drawCountNumbers(c, counting) {
  counting.forEach((stone, i) => {
    const at = rinkToScreen(stone.x, stone.y);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(at.x, at.y, 19, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = TEAM_COLORS[stone.team].main;
    c.lineWidth = 3.5;
    c.stroke();
    dot(c, '#ffffff', at.x, at.y, 11.5);
    c.fillStyle = '#10202c';
    c.font = 'bold 19px "Trebuchet MS", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(i + 1), at.x, at.y + 1);
  });
}

// Chips of ice thrown out where two stones met, spreading for half a second.
function drawImpacts(c, match) {
  if (match.phase !== 'slide') return;
  for (const impact of match.impacts) {
    const age = (match.tick - impact.tick) * TICK / 0.5;
    if (age < 0 || age > 1) continue;
    const at = rinkToScreen(impact.x, impact.y);
    const size = 14 + Math.min(40, impact.force * 2.2);
    drawBloom(c, at.x, at.y, impact.force, age);
    c.save();
    c.translate(at.x, at.y);
    c.globalAlpha = 1 - age * 0.8;
    c.lineCap = 'round';
    for (const [width, color] of [[7, '#0d5f86'], [3.5, '#ffffff']]) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      for (let ray = 0; ray < 10; ray++) {
        const angle = (ray / 10) * Math.PI * 2 + 0.3;
        const from = 10 + age * size * 1.2;
        const to = from + size * (ray % 2 ? 0.45 : 0.8) * (1 - age * 0.5);
        c.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
        c.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
      }
      c.stroke();
    }
    c.restore();
  }
}

// While the brooms work: where the stone would stop if left alone, and where sweeping sends it.
function drawSweepLines(c, sweepLines) {
  if (!sweepLines) return;
  const { alone, swept } = sweepLines;
  const gained = Math.hypot(swept[swept.length - 2] - alone[alone.length - 2], swept[swept.length - 1] - alone[alone.length - 1]);
  for (const [path, color, label, dash] of [[sweepLines.alone, '#5b6b76', 'left alone', [7, 8]], [sweepLines.swept, '#0a86bd', 'swept', []]]) {
    if (path.length < 4) continue;
    c.save();
    c.strokeStyle = color;
    c.lineWidth = 3.5;
    c.setLineDash(dash);
    c.beginPath();
    for (let i = 0; i < path.length; i += 2) {
      const at = rinkToScreen(path[i], path[i + 1]);
      if (i === 0) c.moveTo(at.x, at.y);
      else c.lineTo(at.x, at.y);
    }
    c.stroke();
    c.setLineDash([]);
    const end = rinkToScreen(path[path.length - 2], path[path.length - 1]);
    c.lineWidth = 3;
    c.beginPath();
    c.arc(end.x, end.y, STONE_RADIUS * VIEW.rink.scale, 0, Math.PI * 2);
    c.stroke();
    c.font = 'bold 15px "Trebuchet MS", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(255,255,255,0.92)';
    c.fillStyle = color;
    const labelY = end.y + (label === 'swept' ? -27 : 27);
    if (gained > 0.9) {
      c.strokeText(label, end.x, labelY);
      c.fillText(label, end.x, labelY);
    }
    c.restore();
  }
}

function drawMotionStreak(c, stone, at, radius) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 1) return;
  const length = Math.min(130, speed * 6);
  const tailX = at.x - (stone.vx / speed) * length;
  const tailY = at.y - (stone.vy / speed) * length;
  const streak = c.createLinearGradient(at.x, at.y, tailX, tailY);
  streak.addColorStop(0, stone.rideId ? 'rgba(20,190,230,0.55)' : 'rgba(255,255,255,0.6)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  c.strokeStyle = streak;
  c.lineWidth = radius * 1.7;
  c.lineCap = 'butt';
  c.beginPath();
  c.moveTo(at.x, at.y);
  c.lineTo(tailX, tailY);
  c.stroke();
  drawGhosts(c, stone, at, radius, speed);
}

// Motion blur: fading copies of the stone, spaced by how fast it is going.
function drawGhosts(c, stone, at, radius, speed) {
  const ghosts = fxLimit().extras ? 6 : 3;
  const gap = (Math.min(speed, 40) * VIEW.rink.scale * 0.012) / speed;
  c.save();
  for (let i = ghosts; i > 0; i--) {
    c.globalAlpha = 0.34 * (1 - i / (ghosts + 1));
    c.drawImage(layers.stones[stone.team], at.x - stone.vx * gap * i - radius, at.y - stone.vy * gap * i - radius, radius * 2, radius * 2);
  }
  c.restore();
}

// ---- the groove being ridden, lit from inside ----

function drawRiddenGroove(c, match) {
  const stone = match.delivered;
  if (match.phase !== 'slide' || !stone || !stone.rideId) return;
  const groove = match.grooves.grooves.find((g) => g.id === stone.rideId);
  if (!groove) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [width, color] of [[20, 'rgba(0,184,230,0.34)'], [7, 'rgba(0,214,255,0.95)']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const point of groove.points) {
      if (point.depth <= 0) continue;
      const at = rinkToScreen(point.x, point.y);
      if (point.previous && point.previous.depth > 0) c.lineTo(at.x, at.y);
      else c.moveTo(at.x, at.y);
    }
    c.stroke();
  }
  c.restore();

}

function drawRideCallout(c, match) {
  const stone = match.delivered;
  if (match.phase !== 'slide' || !stone || !stone.rideId) return;
  const groove = grooveById(match.grooves, stone.rideId);
  if (!groove || !groove.number) return;
  const x = VIEW.rink.x + VIEW.rink.w / 2;
  const y = VIEW.rink.y + VIEW.rink.h / 2 - 30;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 40px "Trebuchet MS", sans-serif';
  const text = 'GROOVE RIDE!';
  const w = c.measureText(text).width + 64;
  c.fillStyle = 'rgba(8,34,50,0.92)';
  roundedBox(c, x - w / 2, y - 34, w, 68, 12);
  c.fill();
  c.strokeStyle = '#ffd65c';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#ffd65c';
  c.fillText(text, x, y - 8);
  c.font = '16px "Trebuchet MS", sans-serif';
  c.fillStyle = '#ffffff';
  c.fillText(`groove ${groove.number} · ${Math.round(stone.rideFeet)} ft ridden`, x, y + 18);
  c.restore();
}

// The groove a Ride is aimed at, picked out in gold while the player aims.
function drawRideGrooveHighlight(c, groove) {
  if (!groove) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([14, 10]);
  for (const [width, color] of [[16, 'rgba(255,214,92,0.3)'], [5, 'rgba(255,214,92,0.95)']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const point of groove.points) {
      if (point.depth <= 0) continue;
      const at = rinkToScreen(point.x, point.y);
      if (point.previous && point.previous.depth > 0) c.lineTo(at.x, at.y);
      else c.moveTo(at.x, at.y);
    }
    c.stroke();
  }
  c.restore();
}

function drawRideLabel(c, match) {
  const stone = match.delivered;
  if (match.phase !== 'slide' || !stone || !stone.rideId) return;
  const groove = match.grooves.grooves.find((g) => g.id === stone.rideId);
  if (!groove || !groove.number) return;
  const at = rinkToScreen(stone.x, stone.y);
  const above = at.y > ICE_TOP + 170;
  const x = clamp(at.x - 85, VIEW.rink.x + 130, VIEW.rink.x + VIEW.rink.w - 130);
  const y = above ? at.y - 84 : at.y + 84;
  c.fillStyle = 'rgba(8,34,50,0.9)';
  roundedBox(c, x - 118, y - 25, 236, 50, 8);
  c.fill();
  c.strokeStyle = '#16cdf2';
  c.lineWidth = 2;
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#7fe9ff';
  c.font = 'bold 17px "Trebuchet MS", sans-serif';
  const heading = match.sweeping ? 'DEEPENING GROOVE' : 'RIDING GROOVE';
  c.fillText(`${heading} ${groove.number}`, x, y - 9);
  c.fillStyle = '#ffffff';
  c.font = '14px "Trebuchet MS", sans-serif';
  c.fillText(`${Math.round(stone.rideFeet)} ft ridden, carved in end ${groove.end}`, x, y + 11);
}

// ---- sweeping ----

function drawBrushTrail(c, match) {
  const marks = match.brushMarks;
  if (marks.length < 2) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const passes = [[1.5, 'rgba(120,205,240,0.4)'], [0.95, 'rgba(226,248,255,0.55)']];
  for (const [feet, color] of passes) {
    c.lineWidth = feet * VIEW.rink.scale;
    c.strokeStyle = color;
    c.beginPath();
    marks.forEach((mark, i) => {
      const at = rinkToScreen(mark.x, mark.y);
      if (i === 0 || mark.x - marks[i - 1].x > 1) c.moveTo(at.x, at.y);
      else c.lineTo(at.x, at.y);
    });
    c.stroke();
  }
  drawBristleStrokes(c, marks);
  c.restore();
}

// Each pass of the brush leaves a slanted fan of bristle lines across the melted track.
function drawBristleStrokes(c, marks) {
  c.lineWidth = 1.4;
  c.strokeStyle = 'rgba(20,118,164,0.42)';
  c.beginPath();
  for (const mark of marks) {
    for (const nudge of [-0.09, 0, 0.09]) {
      const from = rinkToScreen(mark.x + nudge - 0.16, mark.y - 0.6 * mark.side);
      const to = rinkToScreen(mark.x + nudge + 0.16, mark.y + 0.6 * mark.side);
      c.moveTo(from.x, from.y);
      c.quadraticCurveTo((from.x + to.x) / 2 + 5, (from.y + to.y) / 2, to.x, to.y);
    }
  }
  c.stroke();
}

function drawSweepers(c, match) {
  const stone = match.delivered;
  if (match.phase !== 'slide' || !stone || !isMoving(stone) || stone.touched || stone.x < 8) return;
  const colors = TEAM_COLORS[stone.team];
  const at = rinkToScreen(stone.x, stone.y);
  const scale = VIEW.rink.scale;
  const beat = match.sweeping ? Math.sin(match.tick * 0.42) : 0;
  for (const side of [-1, 1]) {
    const lead = side < 0 ? 1.15 : 1.75;
    const bodyX = at.x + (lead + 0.7) * scale;
    const bodyY = at.y + side * 2.05 * scale;
    const headX = at.x + lead * scale;
    const headY = at.y + (match.sweeping ? beat * side * 0.45 : side * 1.1) * scale;
    drawBroom(c, bodyX, bodyY, headX, headY, colors);
    drawSweeperBody(c, bodyX, bodyY, side, colors, match.tick);
  }
}

function drawBroom(c, handX, handY, headX, headY, colors) {
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(16,42,62,0.25)';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(handX + 5, handY + 7);
  c.lineTo(headX + 3, headY + 4);
  c.stroke();
  c.strokeStyle = '#2a2f36';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(handX, handY);
  c.lineTo(headX, headY);
  c.stroke();
  c.fillStyle = colors.main;
  roundedBox(c, headX - 6, headY - 13, 12, 26, 4);
  c.fill();
  c.strokeStyle = '#1b2026';
  c.lineWidth = 1.5;
  c.stroke();
}

function drawSweeperBody(c, x, y, side, colors, tick) {
  const stride = Math.sin(tick * 0.09 + side) * 5;
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(16,42,62,0.25)';
  c.beginPath();
  c.ellipse(5, 8, 17, 21, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#22272e';
  c.beginPath();
  c.ellipse(-6 + stride, side * 7, 9, 5, 0, 0, Math.PI * 2);
  c.ellipse(6 - stride, side * 13, 9, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = colors.dark;
  c.beginPath();
  c.ellipse(0, 0, 13, 19, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = colors.main;
  c.beginPath();
  c.ellipse(-1, -1, 10, 16, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f4f1e8';
  c.beginPath();
  c.arc(0, 0, 8.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = colors.dark;
  c.beginPath();
  c.arc(0, 0, 3, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// ---- aiming ----

// The broom is where the skip holds it; the dashed line is the path the skip expects, as well as the
// team's STR can read it; the ring is where a throw by this player usually ends up.
function drawAim(c, aim, line, color, toScreen, size) {
  const target = toScreen(aim.x, aim.y);
  if (line && line.path.length >= 4) {
    c.save();
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i < line.path.length; i += 2) {
      const at = toScreen(line.path[i], line.path[i + 1]);
      if (i === 0) c.moveTo(at.x, at.y);
      else c.lineTo(at.x, at.y);
    }
    c.setLineDash([size * 1.1, size * 0.7]);
    c.strokeStyle = 'rgba(255,255,255,0.95)';
    c.lineWidth = size * 0.52;
    c.stroke();
    c.strokeStyle = '#0a76b8';
    c.lineWidth = size * 0.3;
    c.stroke();
    c.setLineDash([]);
    const end = toScreen(line.path[line.path.length - 2], line.path[line.path.length - 1]);
    if (line.contact) {
      dot(c, '#ffffff', end.x, end.y, size * 0.5);
      dot(c, '#e0483f', end.x, end.y, size * 0.32);
    } else if (line.spread) {
      const edge = toScreen(line.path[line.path.length - 2] + line.spread.along, line.path[line.path.length - 1] + line.spread.across);
      c.beginPath();
      c.ellipse(end.x, end.y, Math.max(size * 0.7, edge.x - end.x), Math.max(size * 0.7, edge.y - end.y), 0, 0, Math.PI * 2);
      c.fillStyle = 'rgba(10,118,184,0.16)';
      c.fill();
      c.lineWidth = Math.max(1, size * 0.14);
      c.strokeStyle = '#0a76b8';
      c.stroke();
    }
    c.restore();
  }
  drawTargetBroom(c, target.x, target.y, color, size);
}

// An X in a circle, with a yellow chevron pointing the way in.
function drawTargetBroom(c, x, y, color, size) {
  const arm = size * 0.52;
  c.save();
  c.lineCap = 'round';
  c.beginPath();
  c.arc(x, y, size, 0, Math.PI * 2);
  c.moveTo(x - arm, y - arm);
  c.lineTo(x + arm, y + arm);
  c.moveTo(x + arm, y - arm);
  c.lineTo(x - arm, y + arm);
  c.strokeStyle = '#10202c';
  c.lineWidth = size * 0.46;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = size * 0.24;
  c.stroke();
  c.beginPath();
  c.moveTo(x - size * 2.3, y - size * 0.75);
  c.lineTo(x - size * 1.45, y);
  c.lineTo(x - size * 2.3, y + size * 0.75);
  c.strokeStyle = '#10202c';
  c.lineWidth = size * 0.62;
  c.stroke();
  c.strokeStyle = '#ffd21f';
  c.lineWidth = size * 0.36;
  c.stroke();
  c.restore();
}

function drawHitWeights(c, maxReach) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 12px "Trebuchet MS", sans-serif';
  for (const weight of WEIGHTS) {
    if (weight.reach <= SHEET.backX) continue;
    const at = rinkToScreen(reachToAimX(weight.reach), 0);
    c.strokeStyle = 'rgba(24,44,66,0.35)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(at.x, ICE_TOP + 17);
    c.lineTo(at.x, ICE_BOTTOM - 104);
    c.stroke();
    c.save();
    c.translate(at.x, ICE_BOTTOM - 52);
    c.rotate(-Math.PI / 2);
    c.fillStyle = weight.reach > maxReach ? 'rgba(24,44,66,0.3)' : 'rgba(24,44,66,0.85)';
    c.fillText(weight.name.toUpperCase(), 0, weight.name === 'Back line' ? 9 : 0);
    c.restore();
  }
}

// ---- whole views ----

// Where a camera wants to be. 'house' is the aiming view, 'follow' rides over the stone, 'track'
// keeps the last stone and the house in one frame, and 'wide' shows the arena.
function cameraGoal(mode, stone) {
  const left = SHEET.startX - END_ROOM;
  const right = SHEET.endX + END_ROOM;
  if (mode === 'wide') return { x: left, zoom: WIDE_ZOOM };
  if (mode === 'house' || !stone) return { x: right - VIEW_FEET, zoom: 1 };
  if (mode === 'follow') return { x: clamp(stone.x - 9, left, right - VIEW_FEET), zoom: 1 };
  const zoom = clamp(VIEW_FEET / (right - Math.max(left, stone.x - 9)), WIDE_ZOOM, 1);
  return { x: right - VIEW_FEET / zoom, zoom };
}

// The opening flight, `part` from 0 to 1: low along the whole sheet, then up until the arena shows.
function flyCamera(part) {
  const ease = (t) => t * t * (3 - 2 * t);
  const along = ease(clamp(part / 0.72, 0, 1));
  const up = ease(clamp((part - 0.62) / 0.38, 0, 1));
  const middle = (SHEET.startX + SHEET.endX) / 2;
  const zoom = Math.exp(Math.log(0.96) * (1 - up) + Math.log(WIDE_ZOOM) * up);
  const over = blend([blend([17, 119], along), middle], up);
  camera.mode = 'intro';
  camera.zoom = zoom;
  camera.x = over - VIEW_FEET / zoom / 2;
  camera.glideX = camera.x;
}

// Cutting to a new view is instant, like television; inside a view the camera glides.
function moveCamera(mode, stone, dt) {
  const goal = cameraGoal(mode, stone);
  const glides = camera.mode === mode || (mode === 'house' && (camera.mode === 'follow' || camera.mode === 'track'));
  const share = glides ? 1 - Math.exp(-dt * 9) : 1;
  camera.mode = mode;
  camera.glideX += (goal.x - camera.glideX) * share;
  camera.zoom += (goal.zoom - camera.zoom) * share;
  if (camera.zoom > 0.999) camera.zoom = 1;
  const left = SHEET.startX - END_ROOM;
  const { scale } = VIEW.rink;
  camera.x = camera.zoom === 1 ? left + Math.round((camera.glideX - left) * scale) / scale : camera.glideX;
}

function drawRink(c, match, sweepLines) {
  const { rink } = VIEW;
  refreshGrooveLayer(layers.grooves, match.grooves);
  c.save();
  c.beginPath();
  c.rect(rink.x, rink.y, rink.w, rink.h);
  c.clip();
  const { zoom } = camera;
  shakeView(c);
  c.save();
  if (zoom < 0.999) {
    c.drawImage(layers.arena, rink.x, rink.y, rink.w, rink.h);
    drawSeats(c, crowd.far, rink.x, rink.y);
    c.translate(rink.x, rink.y + rink.h / 2);
    c.scale(zoom, zoom);
    c.translate(-rink.x, -rink.y - rink.h / 2);
  }
  const allLive = isCrowdBusy() && fxLimit().seats === 1;
  drawSheetLayer(c, allLive ? layers.emptyIce : layers.ice, SHEET.startX - END_ROOM);
  drawLamps(c);
  drawSheetLayer(c, layers.grooves.canvas, SHEET.startX);
  drawBrushTrail(c, match);
  drawRiddenGroove(c, match);
  drawSweepLines(c, sweepLines);
  drawReflections(c, match);
  drawStones(c, match);
  if (fx.dim) {
    // The lights drop for a moment, so that the flash reads against white ice.
    c.fillStyle = `rgba(6,20,44,${0.4 * fx.dim})`;
    c.fillRect(rink.x - 20, rink.y - 20, rink.w / zoom + 40, rink.h + 40);
  }
  drawImpacts(c, match);
  drawSweepers(c, match);
  drawChips(c);
  const seatsFrom = (camera.x - SHEET.startX) * rink.scale;
  drawNearSeats(c, rink.x - seatsFrom, rink.y + rink.h / 2, seatsFrom - 20, seatsFrom + rink.w / zoom + 20, rink.h / 2 / zoom + 14);
  drawSwirl(c);
  drawConfetti(c);
  if (zoom > 0.6) {
    drawRideLabel(c, match);
    drawRideCallout(c, match);
  }
  c.restore();
  c.drawImage(layers.grade, rink.x, rink.y, rink.w, rink.h);
  drawChant(c, chantSpots(zoom));
  c.restore();
}

// The part of a sheet-long picture that the camera sees. `start` is the picture's left edge in feet.
function drawSheetLayer(c, picture, start) {
  const { rink } = VIEW;
  const offset = (camera.x - start) * rink.scale;
  const from = clamp(offset, 0, picture.width);
  const shown = Math.min(offset + rink.w / camera.zoom, picture.width) - from;
  if (shown > 0) c.drawImage(picture, from, 0, shown, rink.h, rink.x + from - offset, rink.y, shown, rink.h);
}

// Lamps in the ice slide past at half the camera's pace, as reflections of something high up do.
function drawLamps(c) {
  if (!fxLimit().extras) return;
  const { rink } = VIEW;
  const gap = 520;
  const wide = rink.w / camera.zoom;
  c.save();
  c.beginPath();
  c.rect(rink.x + (SHEET.startX - camera.x) * rink.scale, ICE_TOP, SHEET_FEET * rink.scale, ICE_BOTTOM - ICE_TOP);
  c.clip();
  const drift = (((camera.x * rink.scale * 0.5) % gap) + gap) % gap;
  for (let x = gap / 2 - drift - 130; x < wide; x += gap) c.drawImage(layers.lamp, Math.round(rink.x + x), ICE_TOP - 20);
  c.restore();
}

function chantSpots(zoom) {
  const { rink } = VIEW;
  if (zoom < 0.6) return [[rink.x + 250, rink.y + layers.gapTop - 52], [rink.x + 760, rink.y + layers.gapTop - 40]];
  return [[rink.x + 200, rink.y + 25], [rink.x + 830, rink.y + 25], [rink.x + 515, rink.y + rink.h - 20]];
}

function drawSheetStrip(c, match, aim) {
  const { strip } = VIEW;
  refreshGrooveLayer(layers.stripGrooves, match.grooves);
  c.drawImage(layers.stripIce, strip.x, strip.y, strip.w, strip.h);
  c.drawImage(layers.stripGrooves.canvas, strip.x, strip.y, strip.w, strip.h);
  const at = (x, y) => [strip.x + (x - SHEET.startX) * STRIP_SCALE, strip.y + strip.h / 2 + y * STRIP_SCALE];
  for (const stone of match.stones) if (stone.inPlay) drawStone(c, stone, ...at(stone.x, stone.y), 5);
  if (aim) {
    const toStrip = (x, y) => ({ x: at(x, y)[0], y: at(x, y)[1] });
    drawAim(c, aim, aim.line, TEAM_COLORS[aim.team].main, toStrip, 6);
    drawStone(c, createStone(aim.team, 0, 0), ...at(SHEET.hackX + 0.6, 0), 7);
  }
  c.strokeStyle = 'rgba(12,44,66,0.8)';
  c.lineWidth = 2;
  const seenFrom = Math.max(SHEET.startX, camera.x);
  const seenTo = Math.min(SHEET.endX, camera.x + VIEW_FEET / camera.zoom);
  c.strokeRect(...at(seenFrom, -SHEET.halfWidth), (seenTo - seenFrom) * STRIP_SCALE - 1, SHEET.halfWidth * 2 * STRIP_SCALE);
}

// The last look at the sheet: only what was carved, glowing on dark ice.
function paintMemoryMap(match, fromX, width, height) {
  const scale = width / (SHEET.endX - fromX);
  const layer = createGrooveLayer(scale, height, 'map');
  refreshGrooveLayer(layer, match.grooves);
  const canvas = makeCanvas(width, height);
  const c = canvas.getContext('2d');
  c.fillStyle = '#0a2233';
  c.fillRect(0, 0, width, height);
  const toX = (x) => (x - fromX) * scale;
  const rings = [[HOUSE_RADII.twelve, '#14505f'], [HOUSE_RADII.eight, '#0d3042'], [HOUSE_RADII.four, '#2a4a80'], [HOUSE_RADII.button, '#dff3f8']];
  for (const [radius, color] of rings) {
    c.beginPath();
    c.arc(toX(SHEET.teeX), height / 2, radius * scale, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  c.fillStyle = 'rgba(230,80,80,0.6)';
  c.fillRect(toX(SHEET.farHogX) - 2, 0, 4, height);
  c.fillStyle = 'rgba(190,225,238,0.35)';
  c.fillRect(toX(SHEET.backX), 0, 1.5, height);
  c.fillRect(toX(SHEET.teeX), 0, 1.5, height);
  c.drawImage(layer.canvas, (fromX - SHEET.startX) * scale, 0, width, height, 0, 0, width, height);
  for (const stone of match.stones) {
    if (stone.inPlay) drawStone(c, stone, toX(stone.x), height / 2 + stone.y * scale, STONE_RADIUS * scale);
  }
  return canvas;
}

function roundedBox(c, x, y, w, h, radius) {
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
}
