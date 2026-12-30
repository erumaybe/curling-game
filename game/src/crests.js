// How the teams look: a mascot crest, a flag and player portraits for each, and the painted home
// rinks with their crowds. Crests are drawn in a unit square, from -1 to 1 both ways.

function shape(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}

// Draws the points as given, then again mirrored left to right.
function mirrored(c, color, points) {
  shape(c, color, points);
  shape(c, color, points.map(([x, y]) => [-x, y]));
}

function dot(c, color, x, y, radius) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
}

function curve(c, color, width, [x0, y0], [x1, y1], [x2, y2]) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(x1, y1, x2, y2);
  c.stroke();
}

// An arctic fox under the northern lights.
function drawFox(c, colors) {
  curve(c, '#5ff0c0', 0.1, [-0.78, -0.3], [-0.3, -1.05], [0.8, -0.55]);
  curve(c, colors.light, 0.07, [-0.66, -0.12], [-0.1, -0.8], [0.78, -0.34]);
  mirrored(c, '#ffffff', [[0.12, -0.3], [0.6, -0.68], [0.62, 0.05]]);
  mirrored(c, colors.main, [[0.32, -0.28], [0.54, -0.5], [0.54, -0.08]]);
  shape(c, '#ffffff', [[-0.62, 0], [-0.2, -0.32], [0.2, -0.32], [0.62, 0], [0.34, 0.36], [0, 0.78], [-0.34, 0.36]]);
  mirrored(c, '#c9d8ff', [[0.62, 0], [0.34, 0.36], [0.08, 0.66], [0.2, 0.16]]);
  mirrored(c, '#1b1140', [[0.14, 0.12], [0.4, -0.02], [0.32, 0.17]]);
  dot(c, '#1b1140', 0, 0.68, 0.09);
}

// An ibex with great ridged horns in front of a rock wall.
function drawIbex(c, colors) {
  shape(c, colors.dark, [[-0.9, 0.62], [-0.45, -0.1], [-0.18, 0.2], [0.2, -0.3], [0.9, 0.62]]);
  for (const side of [-1, 1]) {
    curve(c, '#f2e4c8', 0.2, [side * 0.14, -0.12], [side * 0.3, -0.95], [side * 0.8, -0.32]);
    for (const [x, y] of [[0.2, -0.4], [0.32, -0.58], [0.48, -0.6], [0.64, -0.5]]) dot(c, '#8c7148', side * x, y, 0.045);
  }
  mirrored(c, '#d9e3ec', [[0.2, -0.08], [0.6, 0.02], [0.24, 0.18]]);
  shape(c, '#ffffff', [[-0.28, -0.16], [0.28, -0.16], [0.24, 0.3], [0.14, 0.72], [-0.14, 0.72], [-0.24, 0.3]]);
  shape(c, '#8fa3b5', [[-0.14, 0.72], [0.14, 0.72], [0, 0.94]]);
  mirrored(c, '#14273d', [[0.08, 0.1], [0.24, 0.04], [0.2, 0.17]]);
  shape(c, '#14273d', [[-0.08, 0.56], [0.08, 0.56], [0, 0.66]]);
}

// A maple leaf split by a lightning bolt.
function drawLeaf(c) {
  const half = [[0, -0.9], [0.17, -0.56], [0.36, -0.66], [0.3, -0.24], [0.56, -0.44], [0.62, -0.28], [0.88, -0.32], [0.78, -0.04], [0.92, 0.06], [0.5, 0.38], [0.54, 0.54], [0.08, 0.46], [0.08, 0.9]];
  shape(c, '#fff3df', [...half, ...half.map(([x, y]) => [-x, y]).reverse()]);
  const bolt = [[0.2, -0.78], [-0.34, 0.12], [-0.03, 0.1], [-0.2, 0.84], [0.38, -0.12], [0.07, -0.1]];
  c.lineJoin = 'round';
  c.strokeStyle = '#7f111b';
  c.lineWidth = 0.14;
  c.beginPath();
  bolt.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.stroke();
  shape(c, '#ffc93c', bolt);
}

// A stag whose antlers are on fire.
function drawStag(c) {
  for (const side of [-1, 1]) {
    const flame = [[0.12, -0.1], [0.3, -0.42], [0.2, -0.86], [0.44, -0.6], [0.52, -0.98], [0.66, -0.56], [0.9, -0.66], [0.72, -0.24], [0.4, -0.02]];
    shape(c, '#ffd24a', flame.map(([x, y]) => [x * side, y]));
    shape(c, '#fff3c4', [[0.26, -0.14], [0.4, -0.42], [0.5, -0.56], [0.56, -0.3], [0.42, -0.1]].map(([x, y]) => [x * side, y]));
  }
  mirrored(c, '#5b2a10', [[0.2, -0.04], [0.66, 0], [0.3, 0.2]]);
  shape(c, '#3b1c0c', [[-0.3, -0.14], [0.3, -0.14], [0.26, 0.28], [0.15, 0.8], [-0.15, 0.8], [-0.26, 0.28]]);
  shape(c, '#e9c9a0', [[-0.13, 0.42], [0.13, 0.42], [0.13, 0.8], [-0.13, 0.8]]);
  mirrored(c, '#ffd24a', [[0.08, 0.1], [0.24, 0.02], [0.2, 0.16]]);
  shape(c, '#1c0d05', [[-0.1, 0.6], [0.1, 0.6], [0, 0.74]]);
}

// A tiger's face over two crossed brooms.
function drawTiger(c) {
  for (const side of [-1, 1]) {
    c.strokeStyle = '#e8ecf7';
    c.lineWidth = 0.09;
    c.beginPath();
    c.moveTo(side * -0.72, 0.84);
    c.lineTo(side * 0.7, -0.68);
    c.stroke();
    shape(c, '#d23c5c', [[0.56, -0.74], [0.8, -0.96], [0.98, -0.76], [0.76, -0.54]].map(([x, y]) => [x * side, y]));
    dot(c, '#f4a51c', side * 0.42, -0.34, 0.2);
    dot(c, '#fff3d6', side * 0.42, -0.34, 0.1);
  }
  dot(c, '#f4a51c', 0, 0.08, 0.6);
  mirrored(c, '#1d1a26', [[0.6, 0], [0.3, 0.06], [0.58, 0.12]]);
  mirrored(c, '#1d1a26', [[0.57, 0.24], [0.32, 0.24], [0.5, 0.38]]);
  shape(c, '#1d1a26', [[-0.07, -0.52], [0.07, -0.52], [0, -0.14]]);
  mirrored(c, '#1d1a26', [[0.16, -0.5], [0.28, -0.44], [0.12, -0.2]]);
  dot(c, '#fff3d6', -0.14, 0.34, 0.19);
  dot(c, '#fff3d6', 0.14, 0.34, 0.19);
  mirrored(c, '#12224a', [[0.1, 0.04], [0.36, -0.1], [0.32, 0.1]]);
  shape(c, '#d23c5c', [[-0.1, 0.18], [0.1, 0.18], [0, 0.3]]);
}

// A crane crossing a cherry blossom.
function drawBlossom(c) {
  for (let petal = 0; petal < 5; petal++) {
    c.save();
    c.rotate((petal / 5) * Math.PI * 2);
    c.fillStyle = '#ffd3e4';
    c.beginPath();
    c.moveTo(0, -0.08);
    c.bezierCurveTo(-0.52, -0.4, -0.36, -0.88, -0.1, -0.88);
    c.lineTo(0, -0.74);
    c.lineTo(0.1, -0.88);
    c.bezierCurveTo(0.36, -0.88, 0.52, -0.4, 0, -0.08);
    c.fill();
    c.restore();
  }
  shape(c, '#ffffff', [[-0.86, -0.3], [-0.12, -0.06], [0.1, 0.24], [-0.3, 0.2]]);
  shape(c, '#ffffff', [[0.8, -0.46], [0.2, -0.02], [0.06, 0.26], [0.42, 0.2]]);
  shape(c, '#3b0e22', [[-0.86, -0.3], [-0.52, -0.19], [-0.6, 0.02]]);
  shape(c, '#3b0e22', [[0.8, -0.46], [0.54, -0.27], [0.66, -0.08]]);
  curve(c, '#ffffff', 0.12, [0.06, 0.2], [-0.02, 0.6], [0.36, 0.64]);
  dot(c, '#ffffff', 0.38, 0.62, 0.1);
  dot(c, '#d8223c', 0.38, 0.56, 0.06);
  shape(c, '#3b0e22', [[0.46, 0.58], [0.76, 0.68], [0.45, 0.68]]);
}

const MASCOTS = { aurora: drawFox, alpine: drawIbex, maple: drawLeaf, highland: drawStag, han: drawTiger, sakura: drawBlossom };
const crestCache = new Map();

function paintCrest(team) {
  const canvas = makeCanvas(256, 256);
  const c = canvas.getContext('2d');
  c.translate(128, 122);
  c.scale(120, 120);
  c.beginPath();
  c.moveTo(-0.92, -0.9);
  c.quadraticCurveTo(0, -1.08, 0.92, -0.9);
  c.lineTo(0.92, 0.2);
  c.quadraticCurveTo(0.8, 0.76, 0, 1.06);
  c.quadraticCurveTo(-0.8, 0.76, -0.92, 0.2);
  c.closePath();
  const field = c.createLinearGradient(0, -1, 0, 1);
  field.addColorStop(0, team.colors.main);
  field.addColorStop(1, team.colors.dark);
  c.fillStyle = team.id === 'han' ? '#12224a' : field;
  c.fill();
  c.lineWidth = 0.09;
  c.strokeStyle = team.colors.light;
  c.stroke();
  c.save();
  c.translate(0, -0.03);
  c.scale(0.78, 0.78);
  c.lineCap = 'round';
  MASCOTS[team.id](c, team.colors);
  c.restore();
  return canvas;
}

function drawCrest(c, team, x, y, size) {
  if (!crestCache.has(team.id)) crestCache.set(team.id, paintCrest(team));
  c.drawImage(crestCache.get(team.id), x - size / 2, y - size / 2, size, size);
}

function drawFlag(c, team, x, y, w, h) {
  team.flag.forEach((color, i) => {
    c.fillStyle = color;
    c.fillRect(x + (i * w) / 3, y, w / 3, h);
  });
  c.strokeStyle = 'rgba(0,0,0,0.4)';
  c.lineWidth = 1;
  c.strokeRect(x, y, w, h);
}

const SKINS = ['#f1cfae', '#e2b48c', '#c98f64', '#f5dcc4'];
const HAIR = ['#3a2516', '#17130f', '#b5813f', '#7c3b1d', '#2a1c16'];

// A player's portrait as a shaded bust in the figure style: lit on the left, shadowed on the
// right, jacket in team colours, the Skip with a gold band on the cap.
function drawPortrait(c, team, player, x, y, radius) {
  const kind = TEAMS.indexOf(team) * 4 + player;
  const { colors } = team;
  const skin = SKINS[(kind * 5 + player) % SKINS.length];
  c.save();
  c.translate(x, y);
  c.scale(radius, radius);
  c.beginPath();
  c.arc(0, 0, 1, 0, Math.PI * 2);
  c.fillStyle = '#dcebf1';
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = HAIR[(kind * 3) % HAIR.length];
  const long = kind % 3 !== 0;
  c.fillRect(-0.5, -0.35, 1, long ? 0.95 : 0.5);
  // Shoulders: a jacket lit on the left, shadowed on the right, like the figures on the ice.
  const jacket = c.createLinearGradient(-0.86, 0, 0.86, 0);
  jacket.addColorStop(0, colors.light);
  jacket.addColorStop(0.45, colors.main);
  jacket.addColorStop(1, colors.dark);
  c.fillStyle = jacket;
  c.beginPath();
  c.ellipse(0, 1.02, 0.86, 0.5, 0, 0, Math.PI * 2);
  c.fill();
  shape(c, '#ffffff', [[-0.16, 0.5], [0.16, 0.5], [0, 0.8]]);
  // Neck, then the face with a soft shadow on the side away from the light.
  c.fillStyle = skin;
  c.fillRect(-0.14, 0.42, 0.28, 0.3);
  c.beginPath();
  c.ellipse(0, 0.06, 0.42, 0.52, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.14)';
  c.beginPath();
  c.ellipse(0.12, 0.06, 0.32, 0.52, 0, -Math.PI / 2.2, Math.PI / 2.2);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.22)';
  c.beginPath();
  c.ellipse(-0.24, -0.02, 0.12, 0.2, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = colors.dark;
  c.beginPath();
  c.arc(0, -0.2, 0.52, Math.PI, 0);
  c.fill();
  c.fillStyle = colors.light;
  c.fillRect(-0.55, -0.28, 1.1, 0.16);
  if (player === 3) {
    c.strokeStyle = '#ffd65c';
    c.lineWidth = 0.07;
    c.beginPath();
    c.arc(0, -0.2, 0.52, Math.PI * 1.08, Math.PI * 1.92);
    c.stroke();
  }
  dot(c, colors.light, 0, -0.74, 0.13);
  dot(c, '#22272e', -0.16, 0.06, 0.055);
  dot(c, '#22272e', 0.16, 0.06, 0.055);
  curve(c, '#8c4a3a', 0.06, [-0.14, 0.3], [0, 0.3 + (kind % 4) * 0.04], [0.14, 0.3]);
  c.restore();
  c.beginPath();
  c.arc(0, 0, 1, 0, Math.PI * 2);
  c.strokeStyle = colors.light;
  c.lineWidth = 0.12;
  c.stroke();
  c.restore();
}

// ---- home rinks ----

const SCENES = {
  aurora(c, w, h, random) {
    for (let band = 0; band < 4; band++) {
      c.fillStyle = ['rgba(95,240,192,0.20)', 'rgba(122,79,216,0.26)', 'rgba(95,240,192,0.14)', 'rgba(120,190,255,0.16)'][band];
      c.beginPath();
      c.moveTo(0, h * (0.1 + band * 0.1));
      for (let x = 0; x <= w; x += w / 24) c.lineTo(x, h * (0.16 + band * 0.1 + 0.09 * Math.sin(x / w * 11 + band * 2)));
      for (let x = w; x >= 0; x -= w / 24) c.lineTo(x, h * (0.42 + band * 0.12 + 0.1 * Math.sin(x / w * 8 + band)));
      c.fill();
    }
    for (let i = 0; i < w / 14; i++) dot(c, 'rgba(255,255,255,0.75)', random() * w, random() * h * 0.5, 0.5 + random());
  },
  peaks(c, w, h, random) {
    for (let x = -h * 0.4; x < w; x += h * 0.62) {
      const top = h * (0.05 + random() * 0.22);
      shape(c, '#77899a', [[x, h], [x + h * 0.45, top], [x + h * 0.95, h]]);
      shape(c, '#ffffff', [[x + h * 0.3, top + (h - top) * 0.33], [x + h * 0.45, top], [x + h * 0.62, top + (h - top) * 0.33], [x + h * 0.46, top + (h - top) * 0.22]]);
    }
  },
  planks(c, w, h, random) {
    for (let x = 0; x < w; x += 26) {
      c.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,200,140'},${0.05 + random() * 0.12})`;
      c.fillRect(x, 0, 25, h);
    }
    for (let x = 60; x < w; x += 170) {
      const glow = c.createRadialGradient(x, h * 0.12, 2, x, h * 0.12, h * 0.5);
      glow.addColorStop(0, 'rgba(255,214,130,0.85)');
      glow.addColorStop(1, 'rgba(255,214,130,0)');
      c.fillStyle = glow;
      c.fillRect(x - h * 0.5, 0, h, h * 0.62);
    }
  },
  embers(c, w, h, random) {
    for (let x = 40; x < w; x += 120) {
      shape(c, '#23402f', [[x + 40, 0], [x + 80, 0], [x + 80, h * 0.42], [x + 60, h * 0.34], [x + 40, h * 0.42]]);
      c.fillStyle = 'rgba(217,201,164,0.6)';
      c.fillRect(x + 50, 0, 4, h * 0.36);
      c.fillRect(x + 66, 0, 4, h * 0.36);
      const glow = c.createRadialGradient(x, h * 0.25, 1, x, h * 0.25, h * 0.4);
      glow.addColorStop(0, 'rgba(255,190,80,0.95)');
      glow.addColorStop(0.25, 'rgba(240,118,26,0.5)');
      glow.addColorStop(1, 'rgba(240,118,26,0)');
      c.fillStyle = glow;
      c.fillRect(x - h * 0.4, 0, h * 0.8, h * 0.65);
    }
    for (let i = 0; i < w / 16; i++) dot(c, 'rgba(255,170,70,0.8)', random() * w, random() * h * 0.6, 0.6 + random());
  },
  neon(c, w, h, random) {
    const lights = ['#4fd2ff', '#ff6b9a', '#f4c21c', '#7df0a8'];
    for (let x = 0; x < w; x += 46) {
      const tall = h * (0.28 + random() * 0.4);
      c.fillStyle = '#0a1024';
      c.fillRect(x, h * 0.75 - tall, 42, h);
      for (let y = h * 0.75 - tall + 5; y < h * 0.7; y += 9) {
        for (let k = 5; k < 38; k += 9) {
          if (random() < 0.45) continue;
          c.fillStyle = `rgba(255,220,140,${0.2 + random() * 0.5})`;
          c.fillRect(x + k, y, 4, 4);
        }
      }
      c.strokeStyle = lights[Math.floor(random() * 4)];
      c.lineWidth = 2.5;
      c.strokeRect(x + 6, h * 0.72 - tall * 0.7, 9, tall * 0.45);
    }
  },
  blossom(c, w, h, random) {
    curve(c, '#4a2a34', Math.max(3, h * 0.03), [0, h * 0.04], [w * 0.4, h * 0.3], [w, h * 0.02]);
    for (let i = 0; i < w / 3; i++) {
      const x = random() * w;
      const y = h * (0.12 + 0.2 * Math.sin((x / w) * Math.PI)) + (random() - 0.5) * h * 0.3;
      dot(c, random() < 0.5 ? 'rgba(255,198,220,0.9)' : 'rgba(239,127,174,0.85)', x, y, 2 + random() * h * 0.025);
    }
    for (let x = 70; x < w; x += 150) {
      dot(c, '#ffe0b0', x, h * 0.42, h * 0.055);
      c.fillStyle = '#a03a67';
      c.fillRect(x - h * 0.035, h * 0.36, h * 0.07, 3);
    }
  },
};

const PROPS = {
  lantern: (c, x, y, s) => dot(c, '#ffe9a8', x + s, y - s, s * 0.45),
  bell: (c, x, y, s) => shape(c, '#e0b23c', [[x + s * 0.6, y - s * 1.6], [x + s * 1.2, y - s * 1.6], [x + s * 1.45, y - s * 0.7], [x + s * 0.4, y - s * 0.7]]),
  toque: (c, x, y, s) => dot(c, '#fff3df', x, y - s * 1.35, s * 0.42),
  torch: (c, x, y, s) => shape(c, '#ffb03c', [[x + s * 0.7, y - s * 0.4], [x + s * 1.05, y - s * 2], [x + s * 1.4, y - s * 0.4]]),
  stick: (c, x, y, s) => { c.fillStyle = '#8ff4ff'; c.fillRect(x + s * 0.8, y - s * 1.9, s * 0.35, s * 1.6); },
  fan: (c, x, y, s) => { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x + s, y); c.arc(x + s, y, s * 1.3, -2.4, -0.7); c.fill(); },
};

// Rows of spectators between two heights, bigger toward the ice.
function paintCrowd(c, w, top, bottom, size, rink, random) {
  for (let y = top; y < bottom; y += size * 1.45) {
    for (let x = -size * random(); x < w + size; x += size * 2.05) {
      const at = x + random() * size * 0.5;
      const color = rink.crowd[Math.floor(random() * rink.crowd.length)];
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(at, y + size * 1.35, size * 0.95, size * 0.85, 0, 0, Math.PI * 2);
      c.fill();
      dot(c, SKINS[Math.floor(random() * SKINS.length)], at, y, size * 0.6);
      c.fillStyle = color;
      c.beginPath();
      c.arc(at, y - size * 0.12, size * 0.62, Math.PI, 0);
      c.fill();
      if (random() < 0.3) PROPS[rink.prop](c, at, y, size * 0.8);
    }
  }
}

function paintWall(c, w, h, rink) {
  const wall = c.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, rink.wall[0]);
  wall.addColorStop(1, rink.wall[1]);
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);
}

// Where the wide view's spectators sit. They are drawn every frame, so they are not in the painting.
function arenaSeatRows(h, gapTop, gapBottom) {
  const rows = [];
  for (let y = gapTop * 0.56; y < gapTop - 26; y += 13) rows.push({ y, size: 10, back: false });
  for (let y = gapBottom + 44; y < h + 14; y += 19) rows.push({ y, size: 14, back: true });
  return rows;
}

// The wide view: scenery, empty stands on both sides, and a gap in the middle for the sheet.
function paintArena(rink, w, h, gapTop, gapBottom) {
  const canvas = makeCanvas(w, h);
  const c = canvas.getContext('2d');
  const random = makeSeededRandom(41);
  paintWall(c, w, h, rink);
  c.save();
  c.beginPath();
  c.rect(0, 0, w, gapTop * 0.55);
  c.clip();
  SCENES[rink.scene](c, w, gapTop * 0.62, random);
  c.restore();
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(0, gapTop * 0.55, w, gapTop * 0.45);
  c.fillRect(0, gapBottom, w, h - gapBottom);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = gapBottom + 30; y < h; y += 19) c.fillRect(0, y, w, 9);
  c.fillStyle = rink.board;
  c.fillRect(0, gapTop - 20, w, 20);
  c.fillRect(0, gapBottom, w, 24);
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.font = 'bold 13px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let x = 170; x < w; x += 345) {
    c.fillText(rink.name, x, gapTop - 9);
    c.fillText(rink.name, x, gapBottom + 13);
  }
  return canvas;
}

// A strip of the home rink: scenery with one bank of its crowd. The scoreboard and team cards use it.
function paintRinkView(rink, w, h, crowdFrom, size) {
  const canvas = makeCanvas(w, h);
  const c = canvas.getContext('2d');
  const random = makeSeededRandom(23);
  paintWall(c, w, h, rink);
  SCENES[rink.scene](c, w, h, random);
  paintCrowd(c, w, h * crowdFrom, h, size, rink, random);
  return canvas;
}
