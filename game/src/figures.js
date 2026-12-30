// 2.5D player figures: curlers drawn in code that read as solid bodies on the ice — a lit side, a
// shadow side, and a soft drop shadow — while the game stays 2D underneath. A figure is drawn in
// screen space, anchored at a sheet position, facing the house (screen right). One unit is the
// figure's height, so the camera zoom scales them with the stones. Poses: crouch, slide, stand,
// sweep, cheer, slump.

const FIGURE_HEIGHT_FEET = 2.6; // a curler, in sheet feet

// Joint positions per pose, in units of the figure height: origin at the feet, +x forward, -y up.
const FIGURE_POSES = {
  crouch: {
    hips: [-0.05, -0.34], shoulders: [0.06, -0.58], head: [0.10, -0.68],
    legs: [[[-0.05, -0.34], [0.08, -0.18], [0.14, 0]], [[-0.05, -0.34], [-0.12, -0.18], [-0.18, 0]]],
    arms: [[[0.06, -0.58], [0.24, -0.30]], [[0.06, -0.58], [0.20, -0.32]]],
  },
  slide: {
    hips: [-0.02, -0.50], shoulders: [0.10, -0.78], head: [0.14, -0.88],
    legs: [[[-0.02, -0.50], [-0.34, 0]], [[-0.02, -0.50], [0.10, -0.26], [0.20, 0]]],
    arms: [[[0.10, -0.78], [0.45, -0.35], [0.70, -0.12]], [[0.10, -0.78], [-0.22, -0.52]]],
  },
  stand: {
    hips: [0, -0.52], shoulders: [0.03, -0.84], head: [0.07, -0.94],
    legs: [[[0, -0.52], [-0.05, -0.26], [-0.06, 0]], [[0, -0.52], [0.05, -0.26], [0.07, 0]]],
    arms: [[[0.03, -0.84], [0.08, -0.48]], [[0.03, -0.84], [-0.05, -0.48]]],
  },
  sweep: {
    hips: [-0.02, -0.50], shoulders: [0.08, -0.76], head: [0.12, -0.86],
    legs: [[[-0.02, -0.50], [-0.30, 0]], [[-0.02, -0.50], [0.12, -0.26], [0.22, 0]]],
    arms: [[[0.08, -0.76], [0.26, -0.52]], [[0.08, -0.76], [0.24, -0.54]]],
  },
  cheer: {
    hips: [0, -0.52], shoulders: [0.03, -0.84], head: [0.07, -0.94],
    legs: [[[0, -0.52], [-0.05, -0.26], [-0.06, 0]], [[0, -0.52], [0.05, -0.26], [0.07, 0]]],
    arms: [[[0.03, -0.84], [0.16, -1.12]], [[0.03, -0.84], [-0.08, -1.12]]],
    lift: 0.03,
  },
  slump: {
    hips: [0, -0.52], shoulders: [0, -0.78], head: [0.02, -0.86],
    legs: [[[0, -0.52], [-0.05, -0.26], [-0.06, 0]], [[0, -0.52], [0.05, -0.26], [0.07, 0]]],
    arms: [[[0, -0.78], [0.04, -0.42]], [[0, -0.78], [-0.04, -0.42]]],
  },
};

function figureLimb(c, points, width, color) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  c.stroke();
}

// A curler at (feetX, feetY) in screen space, `height` px tall. opts: { colors, skin, pose, skip }.
function drawCurlerFigure(c, feetX, feetY, height, opts) {
  const { colors, skin } = opts;
  const pose = FIGURE_POSES[opts.pose || 'stand'];
  const lift = pose.lift || 0;
  c.save();
  c.translate(feetX, feetY - lift * height);
  c.scale(height, height);
  // Soft drop shadow on the ice, offset toward the light.
  c.fillStyle = 'rgba(10,30,50,0.30)';
  c.beginPath();
  c.ellipse(0.06, 0.01, 0.30, 0.055, 0, 0, Math.PI * 2);
  c.fill();
  // Legs in dark trousers, shoes a touch darker.
  for (const leg of pose.legs) figureLimb(c, leg, 0.085, '#22272e');
  for (const leg of pose.legs) {
    const foot = leg[leg.length - 1];
    c.fillStyle = '#14181d';
    c.beginPath();
    c.ellipse(foot[0] + 0.02, foot[1] - 0.01, 0.055, 0.028, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Torso: a capsule in team colours, lit on the left, shadowed on the right.
  const torso = c.createLinearGradient(-0.09, 0, 0.09, 0);
  torso.addColorStop(0, colors.light);
  torso.addColorStop(0.45, colors.main);
  torso.addColorStop(1, colors.dark);
  figureLimb(c, [pose.hips, pose.shoulders], 0.17, torso);
  // The skip wears gold trim down the front of the jacket.
  if (opts.skip) figureLimb(c, [[pose.hips[0] + 0.09, pose.hips[1]], [pose.shoulders[0] + 0.09, pose.shoulders[1]]], 0.022, '#ffd65c');
  // Arms in team sleeves, hands in skin.
  for (const arm of pose.arms) {
    figureLimb(c, arm, 0.065, colors.main);
    const hand = arm[arm.length - 1];
    c.fillStyle = skin;
    c.beginPath();
    c.arc(hand[0], hand[1], 0.035, 0, Math.PI * 2);
    c.fill();
  }
  // Head: skin, shadowed on the side away from the light, cap in team colours.
  const [hx, hy] = pose.head;
  c.fillStyle = skin;
  c.beginPath();
  c.arc(hx, hy, 0.085, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,0.16)';
  c.beginPath();
  c.arc(hx, hy, 0.085, -Math.PI / 2.5, Math.PI / 2.5);
  c.fill();
  c.fillStyle = colors.dark;
  c.beginPath();
  c.arc(hx, hy - 0.015, 0.088, Math.PI, 0);
  c.fill();
  if (opts.skip) {
    c.strokeStyle = '#ffd65c';
    c.lineWidth = 0.02;
    c.beginPath();
    c.arc(hx, hy - 0.015, 0.088, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
  }
  c.fillStyle = colors.light;
  c.fillRect(hx - 0.088, hy - 0.035, 0.176, 0.022);
  c.fillStyle = colors.dark;
  c.beginPath();
  c.ellipse(hx + 0.09, hy - 0.01, 0.045, 0.018, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#22272e';
  c.beginPath();
  c.arc(hx + 0.045, hy + 0.01, 0.011, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// The thrower: sliding out of the hack with the stone, then standing where they stopped —
// crouching at the hack while aiming, reacting to the last throw while the end is counted.
function drawThrowerFigure(c, match) {
  const scale = VIEW.rink.scale;
  const height = FIGURE_HEIGHT_FEET * scale;
  if (match.phase === 'slide') {
    const stone = match.delivered;
    if (!stone || !isMoving(stone)) return;
    const stop = match.throwerStop;
    const tx = stop ? stop.x : Math.min(stone.x - 2, 15);
    const ty = stop ? stop.y : stone.y;
    const at = rinkToScreen(tx, ty);
    const team = match.sides[stone.team].team;
    const kind = TEAMS.indexOf(team) * 4 + match.thrower;
    drawCurlerFigure(c, at.x, at.y, height, { colors: team.colors, skin: SKINS[(kind * 5 + match.thrower) % SKINS.length], pose: stop ? 'stand' : 'slide', skip: match.thrower === 3 });
    if (!stop) {
      const player = team.players[match.thrower];
      const label = `${player.name} · ${ROLES[match.thrower]}`;
      c.save();
      c.font = 'bold 12px "Trebuchet MS", sans-serif';
      c.textAlign = 'center';
      const w = c.measureText(label).width + 16;
      c.fillStyle = 'rgba(8,34,50,0.85)';
      roundedBox(c, at.x - w / 2, at.y - height - 22, w, 18, 9);
      c.fill();
      c.fillStyle = '#ffffff';
      c.fillText(label, at.x, at.y - height - 9);
      c.restore();
    }
    return;
  }
  if (match.phase === 'aim') {
    const teamTo = teamToThrow(match);
    const team = match.sides[teamTo].team;
    const thrower = match.thrower;
    const kind = TEAMS.indexOf(team) * 4 + thrower;
    const at = rinkToScreen(0, 0);
    drawCurlerFigure(c, at.x, at.y, height, { colors: team.colors, skin: SKINS[(kind * 5 + thrower) % SKINS.length], pose: 'crouch', skip: thrower === 3 });
    return;
  }
  if (match.phase === 'scoring') {
    const last = match.lastThrow;
    const stop = match.throwerStop;
    if (!last || !stop) return;
    const team = match.sides[last.team].team;
    const kind = TEAMS.indexOf(team) * 4 + last.thrower;
    const pose = last.grade >= 3 ? 'cheer' : last.grade <= 1 ? 'slump' : 'stand';
    const at = rinkToScreen(stop.x, stop.y);
    drawCurlerFigure(c, at.x, at.y, height, { colors: team.colors, skin: SKINS[(kind * 5 + last.thrower) % SKINS.length], pose, skip: last.thrower === 3 });
  }
}

// A sweeper's broom: handle from the hands to the head on the ice, head in team colours.
function drawFigureBroom(c, handX, handY, headX, headY, colors) {
  c.save();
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
  c.restore();
}
