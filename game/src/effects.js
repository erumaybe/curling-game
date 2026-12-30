// Things that fly, flash and shake: ice chips, collision blooms, the scoring swirl and confetti.
// Nothing here is read by the rules, and nothing here draws from the match's own random numbers.

const FX_LIMITS = [
  { chips: 50, confetti: 40, seats: 0.5, extras: false },
  { chips: 130, confetti: 90, seats: 0.75, extras: true },
  { chips: 280, confetti: 220, seats: 1, extras: true },
];

const fx = {
  quality: 2, // index into FX_LIMITS; it only ever steps down
  chips: [],
  confetti: [],
  shake: 0, // pixels
  dim: 0, // 0 to 1, how far the lights drop behind a flash
  swirl: null,
  time: 0,
  random: makeSeededRandom(2026),
  slowFor: 0,
  meanFrame: 1 / 60,
};

function fxLimit() {
  return FX_LIMITS[fx.quality];
}

function clearEffects() {
  fx.chips.length = 0;
  fx.confetti.length = 0;
  fx.shake = 0;
  fx.dim = 0;
  fx.swirl = null;
}

// Two seconds under 32 frames a second, and the crowd and the particles are cut. The game never is.
function watchFrameRate(seconds) {
  if (seconds > 0.25) return; // a hidden tab, not a slow one
  fx.meanFrame += (seconds - fx.meanFrame) * 0.06;
  fx.slowFor = fx.meanFrame > 1 / 32 ? fx.slowFor + seconds : 0;
  if (fx.slowFor < 2 || fx.quality === 0) return;
  fx.quality--;
  fx.slowFor = 0;
}

// ---- ice chips, in feet on the sheet ----

function throwChip(x, y, vx, vy, size, life) {
  if (fx.chips.length >= fxLimit().chips) return;
  fx.chips.push({ x, y, vx, vy, size, life, age: 0, spin: fx.random() * 6.28, turn: (fx.random() - 0.5) * 22 });
}

// A running stone grinds chips out to both sides, and working brooms kick up many more.
function shaveIce(match, dt) {
  const { random } = fx;
  for (const stone of match.stones) {
    if (!isMoving(stone)) continue;
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed < 1.5) continue;
    const alongX = stone.vx / speed;
    const alongY = stone.vy / speed;
    if (random() < dt * (14 + speed * 2.4)) {
      const side = random() < 0.5 ? -1 : 1;
      const back = random() * 0.5;
      const push = 1.2 + random() * 2.6;
      throwChip(
        stone.x - alongX * back - alongY * side * STONE_RADIUS,
        stone.y - alongY * back + alongX * side * STONE_RADIUS,
        stone.vx * 0.22 - alongY * side * push,
        stone.vy * 0.22 + alongX * side * push,
        0.07 + random() * 0.11, 0.35 + random() * 0.5,
      );
    }
    if (!match.sweeping || stone !== match.delivered) continue;
    if (random() < dt * 105) {
      const across = (random() - 0.5) * 1.5;
      throwChip(
        stone.x + alongX * (1.1 + random() * 0.7) - alongY * across,
        stone.y + alongY * (1.1 + random() * 0.7) + alongX * across,
        stone.vx * 0.35 + (random() - 0.3) * 3,
        stone.vy * 0.35 + Math.sign(across) * (1 + random() * 4),
        0.07 + random() * 0.12, 0.3 + random() * 0.45,
      );
    }
  }
}

function strikeStones(impact) {
  const { random } = fx;
  const strength = clamp(impact.force / 22, 0.1, 1);
  const count = Math.round(10 + 50 * strength);
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const speed = (2 + random() * 11) * (0.4 + strength * 0.8);
    throwChip(impact.x, impact.y, Math.cos(angle) * speed, Math.sin(angle) * speed, 0.08 + random() * 0.16, 0.4 + random() * 0.6);
  }
  if (impact.force > 5) {
    fx.shake = Math.max(fx.shake, 10 * strength);
    fx.dim = Math.max(fx.dim, strength);
  }
}

// ---- a scoring end: a swirl over the house and paper from the stands ----

function startSwirl(team, power) {
  fx.swirl = { colors: TEAM_COLORS[team], power, age: 0 };
  const { random } = fx;
  const colors = [TEAM_COLORS[team].main, TEAM_COLORS[team].light, '#ffffff', '#ffd65c'];
  const count = Math.round(fxLimit().confetti * power);
  for (let i = 0; i < count && fx.confetti.length < fxLimit().confetti; i++) {
    const side = random() < 0.5 ? -1 : 1;
    fx.confetti.push({
      x: SHEET.teeX - 20 + random() * 32, y: side * (SHEET.halfWidth + 1 + random()),
      vx: (random() - 0.5) * 7, vy: -side * (4 + random() * 9),
      color: colors[i % colors.length], size: 0.13 + random() * 0.13, age: -random() * 0.5, life: 1.6 + random() * 1.6, spin: random() * 6, turn: (random() - 0.5) * 14,
    });
  }
}

function driftPieces(pieces, dt, drag) {
  const slow = Math.exp(-dt * drag);
  let kept = 0;
  for (const piece of pieces) {
    piece.age += dt;
    if (piece.age >= piece.life) continue;
    if (piece.age > 0) {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vx *= slow;
      piece.vy *= slow;
      piece.spin += piece.turn * dt;
    }
    pieces[kept++] = piece;
  }
  pieces.length = kept;
}

function updateEffects(dt) {
  fx.time += dt;
  driftPieces(fx.chips, dt, 3.2);
  driftPieces(fx.confetti, dt, 1.5);
  fx.shake = fx.shake < 0.2 ? 0 : fx.shake * Math.exp(-dt * 8);
  fx.dim = fx.dim < 0.02 ? 0 : fx.dim * Math.exp(-dt * 5);
  if (fx.swirl && (fx.swirl.age += dt) > 2) fx.swirl = null;
}

// ---- drawing: called inside the rink's own transform ----

// Moves the whole rink picture by a few pixels, slightly enlarged so that no edge shows.
function shakeView(c) {
  if (!fx.shake) return;
  const { rink } = VIEW;
  const midX = rink.x + rink.w / 2;
  const midY = rink.y + rink.h / 2;
  const grow = 1 + fx.shake * 0.0045;
  c.translate(midX + Math.sin(fx.time * 91) * fx.shake, midY + Math.cos(fx.time * 77) * fx.shake * 0.8);
  c.scale(grow, grow);
  c.translate(-midX, -midY);
}

// One path for all chips of a colour. They shrink instead of fading, so they need no alpha each.
function traceChips(c, nudge) {
  const { scale } = VIEW.rink;
  c.beginPath();
  for (const chip of fx.chips) {
    const at = rinkToScreen(chip.x, chip.y);
    const size = chip.size * scale * (1 - (chip.age / chip.life) ** 2);
    const cos = Math.cos(chip.spin) * size;
    const sin = Math.sin(chip.spin) * size;
    const x = at.x + nudge;
    const y = at.y + nudge;
    c.moveTo(x + cos * 1.5, y + sin * 1.5);
    c.lineTo(x - sin * 0.7, y + cos * 0.7);
    c.lineTo(x - cos, y - sin);
    c.lineTo(x + sin * 0.8, y - cos * 0.8);
    c.closePath();
  }
}

function drawChips(c) {
  if (fx.chips.length === 0) return;
  traceChips(c, 1.6);
  c.fillStyle = 'rgba(18,74,108,0.55)';
  c.fill();
  traceChips(c, 0);
  c.fillStyle = '#ffffff';
  c.fill();
  c.lineWidth = 0.7;
  c.strokeStyle = 'rgba(60,150,196,0.85)';
  c.stroke();
}

function drawConfetti(c) {
  const { scale } = VIEW.rink;
  for (const paper of fx.confetti) {
    if (paper.age < 0) continue;
    const at = rinkToScreen(paper.x, paper.y);
    const size = paper.size * scale;
    const flat = Math.abs(Math.sin(paper.spin)) * 0.8 + 0.2; // paper turning over in the air
    c.globalAlpha = clamp((paper.life - paper.age) * 2.5, 0, 1);
    c.fillStyle = paper.color;
    c.fillRect(at.x - size, at.y - size * 0.6 * flat, size * 2, size * 1.2 * flat);
  }
  c.globalAlpha = 1;
}

// The bloom of a hard hit: a hot core, a coloured halo and a ring running outward.
function drawBloom(c, x, y, force, age) {
  const strength = clamp(force / 18, 0.25, 1);
  const flash = 1 - age * age;
  const radius = (46 + 110 * strength) * (0.7 + age * 0.5);
  const glow = c.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(255,255,255,${flash})`);
  glow.addColorStop(0.22, `rgba(255,240,176,${0.92 * flash})`);
  glow.addColorStop(0.5, `rgba(255,172,58,${0.5 * flash * strength})`);
  glow.addColorStop(1, 'rgba(255,140,30,0)');
  c.fillStyle = glow;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  c.lineWidth = 1 + 6 * flash * strength;
  c.strokeStyle = `rgba(24,132,184,${0.75 * flash})`;
  c.beginPath();
  c.arc(x, y, 14 + age * 120 * strength, 0, Math.PI * 2);
  c.stroke();
}

function drawSwirl(c) {
  if (!fx.swirl) return;
  const { colors, power, age } = fx.swirl;
  const { scale } = VIEW.rink;
  const at = rinkToScreen(SHEET.teeX, 0);
  const share = age / 2;
  const fade = Math.min(1, age * 6) * (1 - share) ** 1.3;
  const reach = HOUSE_RADII.twelve * scale * (0.5 + 0.75 * Math.sqrt(share)) * (0.8 + power * 0.25);
  c.save();
  c.translate(at.x, at.y);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, reach);
  glow.addColorStop(0, `rgba(255,255,255,${0.75 * fade})`);
  glow.addColorStop(0.45, `rgba(${colorParts(colors.light)},${0.4 * fade})`);
  glow.addColorStop(1, `rgba(${colorParts(colors.light)},0)`);
  c.fillStyle = glow;
  c.fillRect(-reach, -reach, reach * 2, reach * 2);
  c.lineCap = 'round';
  for (let arm = 0; arm < 6; arm++) {
    const start = age * 5.5 + (arm / 6) * Math.PI * 2;
    c.strokeStyle = arm % 2 ? colors.main : arm % 4 ? '#ffffff' : '#ffd65c';
    c.beginPath();
    for (let step = 0; step <= 14; step++) {
      const out = reach * (0.18 + 0.82 * (step / 14));
      const angle = start - step * 0.14;
      c.lineTo(Math.cos(angle) * out, Math.sin(angle) * out);
    }
    c.globalAlpha = fade * 0.85;
    c.lineWidth = (arm % 2 ? 9 : 4) * (1 - share * 0.6);
    c.stroke();
  }
  c.restore();
}
