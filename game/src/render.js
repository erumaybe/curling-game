// Draws the rink from above: ice, rings, carved grooves, stones, brooms and the aiming line.
// The big view follows the stone; the strip underneath always shows the whole sheet.

const camera = { x: 103.9 };
const layers = { ice: null, grooves: null, stripIce: null, stripGrooves: null, stones: {} };

const SHEET_FEET = SHEET.endX - SHEET.startX;
const STRIP_SCALE = VIEW.strip.w / SHEET_FEET;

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

function buildLayers() {
  const { rink, strip } = VIEW;
  layers.ice = paintIce(rink.scale, rink.h, true);
  layers.stripIce = paintIce(STRIP_SCALE, strip.h, false);
  for (const team of ['red', 'yellow']) layers.stones[team] = paintStone(team, 96);
  resetGrooveLayers();
}

function resetGrooveLayers() {
  layers.grooves = createGrooveLayer(VIEW.rink.scale, VIEW.rink.h, 'ice');
  layers.stripGrooves = createGrooveLayer(STRIP_SCALE, VIEW.strip.h, 'strip');
}

// ---- the sheet ----

function paintIce(scale, height, detailed) {
  const canvas = makeCanvas(SHEET_FEET * scale, height);
  const c = canvas.getContext('2d');
  const random = makeSeededRandom(77);
  const toX = (x) => (x - SHEET.startX) * scale;
  const mid = height / 2;
  const iceTop = mid - SHEET.halfWidth * scale;
  const iceHeight = SHEET.halfWidth * 2 * scale;

  c.fillStyle = '#5b3a24';
  c.fillRect(0, 0, canvas.width, height);
  const ice = c.createLinearGradient(0, iceTop, 0, iceTop + iceHeight);
  ice.addColorStop(0, '#d3e6ee');
  ice.addColorStop(0.5, '#f1f8fa');
  ice.addColorStop(1, '#cfe2ec');
  c.fillStyle = ice;
  c.fillRect(0, iceTop, canvas.width, iceHeight);

  c.save();
  c.beginPath();
  c.rect(0, iceTop, canvas.width, iceHeight);
  c.clip();
  if (detailed) paintLampGlow(c, canvas.width, mid);
  for (const tee of [12, SHEET.teeX]) paintHouse(c, toX(tee), mid, scale);
  paintSheetLines(c, toX, iceTop, iceHeight, scale);
  if (detailed) {
    paintClubMark(c, toX(69), mid);
    paintPebble(c, canvas.width, iceTop, iceHeight, random);
  }
  c.restore();
  if (detailed) paintBoards(c, canvas.width, height, iceTop, iceTop + iceHeight, random);
  paintHack(c, toX(SHEET.hackX), mid, scale);
  return canvas;
}

function paintLampGlow(c, width, mid) {
  for (let x = 160; x < width; x += 430) {
    const glow = c.createRadialGradient(x, mid - 60, 10, x, mid - 60, 230);
    glow.addColorStop(0, 'rgba(255,248,226,0.6)');
    glow.addColorStop(1, 'rgba(255,248,226,0)');
    c.fillStyle = glow;
    c.fillRect(x - 230, mid - 290, 460, 460);
  }
}

function paintHouse(c, x, y, scale) {
  const rings = [
    [HOUSE_RADII.twelve, '#1f8a8c'], [HOUSE_RADII.eight, '#f3f9fa'],
    [HOUSE_RADII.four, '#27406f'], [HOUSE_RADII.button, '#f7fbfc'],
  ];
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

function paintClubMark(c, x, y) {
  c.save();
  c.translate(x, y);
  c.globalAlpha = 0.3;
  c.strokeStyle = '#1f6f86';
  c.lineWidth = 7;
  c.lineCap = 'round';
  for (let arm = 0; arm < 6; arm++) {
    c.rotate(Math.PI / 3);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -92);
    for (const y of [-50, -74]) {
      c.moveTo(-18, y - 16);
      c.lineTo(0, y);
      c.lineTo(18, y - 16);
    }
    c.stroke();
  }
  c.fillStyle = '#1f6f86';
  c.font = 'bold 54px Georgia, serif';
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText('HOLLOWMERE', 150, 0);
  c.textAlign = 'right';
  c.fillText('CURLING CLUB', -150, 0);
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

function paintBoards(c, width, height, iceTop, iceBottom, random) {
  for (const [y, h] of [[0, iceTop], [iceBottom, height - iceBottom]]) {
    for (let x = 0; x < width; x += 122) {
      c.fillStyle = `hsl(${24 + random() * 5}, 42%, ${24 + random() * 7}%)`;
      c.fillRect(x, y, 121, h);
    }
  }
  c.fillStyle = 'rgba(0,0,0,0.28)';
  c.fillRect(0, iceTop - 2, width, 4);
  c.fillRect(0, iceBottom - 2, width, 3);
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

function grooveStrokes(style, depth, team) {
  const tint = team === 'red' ? '214,45,58' : '222,150,10';
  if (style === 'ice') {
    return [
      [0.5 + depth * 0.16, `rgba(34,84,120,${0.12 + depth * 0.5})`, -0.05],
      [0.42, `rgba(255,255,255,${0.35 + depth * 0.5})`, 0.06],
      [0.32, `rgba(112,176,206,${0.35 + depth * 0.55})`, 0],
      [0.09, `rgba(${tint},${0.3 + depth * 0.6})`, 0],
    ];
  }
  if (style === 'strip') return [[0.36, `rgba(40,96,134,${0.18 + depth * 0.5})`, 0], [0.16, `rgba(${tint},${0.3 + depth * 0.6})`, 0]];
  const bright = team === 'red' ? '255,104,104' : '255,205,74';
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
  c.strokeStyle = '#fdfdfb';
  c.lineWidth = r * 0.2;
  c.beginPath();
  c.moveTo(-r * 0.12, 0);
  c.lineTo(r * 0.52, 0);
  c.stroke();
  return canvas;
}

function drawStone(c, stone, x, y, radius) {
  c.fillStyle = 'rgba(16,42,62,0.3)';
  c.beginPath();
  c.arc(x + radius * 0.16, y + radius * 0.24, radius * 1.02, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(x, y);
  c.rotate(stone.turn);
  c.drawImage(layers.stones[stone.team], -radius, -radius, radius * 2, radius * 2);
  c.restore();
}

function drawStones(c, match) {
  for (const stone of match.stones) {
    if (!stone.inPlay) continue;
    const at = rinkToScreen(stone.x, stone.y);
    const radius = STONE_RADIUS * VIEW.rink.scale;
    if (isMoving(stone)) drawMotionStreak(c, stone, at, radius);
    drawStone(c, stone, at.x, at.y, radius);
  }
}

// Chips of ice thrown out where two stones met, spreading for half a second.
function drawImpacts(c, match) {
  if (match.phase !== 'slide') return;
  for (const impact of match.impacts) {
    const age = (match.tick - impact.tick) * TICK / 0.5;
    if (age < 0 || age > 1) continue;
    const at = rinkToScreen(impact.x, impact.y);
    const size = 12 + Math.min(26, impact.force * 1.6);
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
  for (const [width, color] of [[15, 'rgba(0,184,230,0.28)'], [5, 'rgba(0,214,255,0.95)']]) {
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
  const above = at.y > VIEW.rink.y + 140;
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

function drawAim(c, aim, path, color) {
  const target = rinkToScreen(aim.x, aim.y);
  const hack = rinkToScreen(SHEET.hackX, 0);
  c.save();
  c.setLineDash([12, 9]);
  c.strokeStyle = 'rgba(16,48,70,0.55)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(hack.x, hack.y);
  c.lineTo(target.x, target.y);
  c.stroke();
  c.setLineDash([]);
  if (path) {
    c.lineCap = 'butt';
    c.lineWidth = 6;
    for (let i = 2; i < path.length; i += 2) {
      const from = rinkToScreen(path[i - 2], path[i - 1]);
      const to = rinkToScreen(path[i], path[i + 1]);
      const fade = clamp(1.15 - (path[i] - 100) / 24, 0.12, 0.85);
      c.strokeStyle = `rgba(0,120,190,${fade})`;
      c.beginPath();
      c.moveTo(from.x, from.y);
      c.lineTo(to.x, to.y);
      c.stroke();
    }
  }
  drawTargetBroom(c, target.x, target.y, color);
  c.restore();
}

function drawTargetBroom(c, x, y, color) {
  c.strokeStyle = '#10202c';
  c.lineWidth = 7;
  c.beginPath();
  c.arc(x, y, 14, 0, Math.PI * 2);
  c.moveTo(x - 21, y);
  c.lineTo(x + 21, y);
  c.moveTo(x, y - 21);
  c.lineTo(x, y + 21);
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 3.5;
  c.stroke();
}

function drawHitWeights(c) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 12px "Trebuchet MS", sans-serif';
  for (const weight of WEIGHTS) {
    if (weight.reach <= SHEET.backX) continue;
    const at = rinkToScreen(reachToAimX(weight.reach), 0);
    c.strokeStyle = 'rgba(24,44,66,0.35)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(at.x, VIEW.rink.y + 40);
    c.lineTo(at.x, VIEW.rink.y + VIEW.rink.h - 100);
    c.stroke();
    c.save();
    c.translate(at.x, VIEW.rink.y + VIEW.rink.h - 62);
    c.rotate(-Math.PI / 2);
    c.fillStyle = 'rgba(24,44,66,0.85)';
    c.fillText(weight.name.toUpperCase(), 0, 0);
    c.restore();
  }
}

// ---- whole views ----

function followStoneWithCamera(match, dt, instant) {
  const farthest = SHEET.endX - VIEW.rink.w / VIEW.rink.scale;
  const stone = match.delivered;
  const goal = match.phase === 'slide' && stone && isMoving(stone) ? clamp(stone.x - 7.5, SHEET.startX, farthest) : farthest;
  camera.x = instant ? goal : camera.x + (goal - camera.x) * Math.min(1, dt * 9);
}

function drawRink(c, match, sweepLines) {
  const { rink } = VIEW;
  refreshGrooveLayer(layers.grooves, match.grooves);
  c.save();
  c.beginPath();
  c.rect(rink.x, rink.y, rink.w, rink.h);
  c.clip();
  const from = (camera.x - SHEET.startX) * rink.scale;
  c.drawImage(layers.ice, from, 0, rink.w, rink.h, rink.x, rink.y, rink.w, rink.h);
  c.drawImage(layers.grooves.canvas, from, 0, rink.w, rink.h, rink.x, rink.y, rink.w, rink.h);
  drawBrushTrail(c, match);
  drawRiddenGroove(c, match);
  drawSweepLines(c, sweepLines);
  drawStones(c, match);
  drawImpacts(c, match);
  drawSweepers(c, match);
  drawRideLabel(c, match);
  c.restore();
}

function drawSheetStrip(c, match, aim) {
  const { strip } = VIEW;
  refreshGrooveLayer(layers.stripGrooves, match.grooves);
  c.drawImage(layers.stripIce, strip.x, strip.y, strip.w, strip.h);
  c.drawImage(layers.stripGrooves.canvas, strip.x, strip.y, strip.w, strip.h);
  const at = (x, y) => [strip.x + (x - SHEET.startX) * STRIP_SCALE, strip.y + strip.h / 2 + y * STRIP_SCALE];
  if (aim) {
    c.strokeStyle = 'rgba(0,110,180,0.9)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(...at(SHEET.hackX, 0));
    c.lineTo(...at(aim.x, aim.y));
    c.stroke();
    drawStone(c, createStone(aim.team, 0, 0), ...at(SHEET.hackX + 0.6, 0), 7);
  }
  for (const stone of match.stones) if (stone.inPlay) drawStone(c, stone, ...at(stone.x, stone.y), 5);
  c.strokeStyle = 'rgba(12,44,66,0.8)';
  c.lineWidth = 2;
  c.strokeRect(...at(camera.x, -SHEET.halfWidth), (VIEW.rink.w / VIEW.rink.scale) * STRIP_SCALE - 1, SHEET.halfWidth * 2 * STRIP_SCALE);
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
