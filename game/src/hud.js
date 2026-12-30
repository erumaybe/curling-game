// Everything written over the rink during play: the scoreboard, the Call the Shot panel, the meters
// and the banners. Buttons register themselves here as they are drawn.

const UI_FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const hud = { buttons: [], memoryMap: null };

const INK = { label: '#9cc4d4', soft: '#b9d6e0', panel: '#12303f', deep: '#0c2431', key: '#1d4557', hover: '#285a70', gold: '#ffd65c' };

function write(c, text, x, y, size, color, options) {
  const { align = 'left', bold = false, font = UI_FONT, fit } = options || {};
  c.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  if (fit) c.fillText(text, x, y, fit);
  else c.fillText(text, x, y);
}

function fillBox(c, color, x, y, w, h, radius) {
  c.fillStyle = color;
  roundedBox(c, x, y, w, h, radius);
  c.fill();
}

function addButton(id, x, y, w, h) {
  hud.buttons.push({ id, x, y, w, h });
  return pointInBox(input.mouseX, input.mouseY, { x, y, w, h });
}

// The last button drawn lies on top, so it answers first.
function buttonAt(x, y) {
  for (let i = hud.buttons.length - 1; i >= 0; i--) if (pointInBox(x, y, hud.buttons[i])) return hud.buttons[i].id;
  return null;
}

function drawBigButton(c, id, label, x, y, w, h, size) {
  const hover = addButton(id, x, y, w, h);
  fillBox(c, hover ? INK.gold : '#f2b61f', x, y, w, h, 9);
  write(c, label, x + w / 2, y + h / 2 + 1, size || 23, '#1c2a33', { align: 'center', bold: true });
}

function drawSmallButton(c, id, label, x, y, w, h, on) {
  const hover = addButton(id, x, y, w, h);
  fillBox(c, on ? '#f2b61f' : hover ? INK.hover : INK.key, x, y, w, h, 5);
  write(c, label, x + w / 2, y + h / 2 + 1, 14, on ? '#1c2a33' : '#d5e9f0', { align: 'center', bold: true });
}

function drawStar(c, x, y, radius, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const reach = i % 2 ? radius * 0.45 : radius;
    c.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  c.fill();
}

// ---- scoreboard ----

function drawHammer(c, x, y) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.5);
  c.fillStyle = '#c99a5b';
  c.fillRect(-2.5, -4, 5, 18);
  c.fillStyle = '#e9eef0';
  c.fillRect(-9, -10, 18, 8);
  c.restore();
}

function drawScoreboard(c, match, turn) {
  c.drawImage(layers.board, 0, 0);
  c.fillStyle = 'rgba(8,18,28,0.35)';
  c.fillRect(0, 0, VIEW.width, VIEW.rink.y);
  drawThrowerTag(c, match, turn);

  const shownEnd = Math.min(match.end, RULES.ends + RULES.extraEnds);
  const left = 206;
  const cell = 38;
  const columns = Math.max(RULES.ends, match.ends.length, shownEnd);
  const slate = left + 200 + columns * cell + 60;
  fillBox(c, 'rgba(14,34,44,0.95)', left, 5, slate - left, 86, 6);
  c.strokeStyle = match.sides.red.team.colors.light;
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < columns; i++) {
    const current = i === match.end - 1 && match.phase !== 'final';
    write(c, String(i + 1), left + 200 + (i + 0.5) * cell, 16, 13, current ? INK.gold : '#a9c7d2', { align: 'center', bold: true });
  }
  write(c, 'TOTAL', slate - 31, 16, 12, '#a9c7d2', { align: 'center', bold: true });
  ['red', 'yellow'].forEach((team, row) => drawScoreRow(c, match, team, left, 40 + row * 32, cell, columns, slate));
  drawStonesLeft(c, match, slate + 16);

  const extra = shownEnd > RULES.ends;
  fillBox(c, 'rgba(14,34,44,0.9)', 1132, 14, 136, 68, 8);
  write(c, extra ? 'Extra end' : 'End', 1200, 30, 14, INK.soft, { align: 'center', bold: true });
  write(c, extra ? String(shownEnd) : `${shownEnd}/${RULES.ends}`, 1200, 58, 34, '#ffffff', { align: 'center', bold: true, font: TITLE_FONT });
}

// Top left: who is throwing now, with their flag and role.
function drawThrowerTag(c, match, turn) {
  fillBox(c, 'rgba(14,34,44,0.92)', 8, 5, 192, 86, 8);
  if (!turn) {
    drawCrest(c, match.sides.red.team, 56, 48, 72);
    drawCrest(c, match.sides.yellow.team, 150, 48, 72);
    write(c, 'v', 103, 48, 20, '#ffffff', { align: 'center', bold: true });
    return;
  }
  const { team } = match.sides[turn.side];
  const player = team.players[turn.thrower];
  drawPortrait(c, team, turn.thrower, 40, 48, 26);
  drawFlag(c, team, 76, 15, 24, 14);
  write(c, `STONE ${turn.stone} OF ${RULES.stonesPerTeam}`, 106, 23, 11.5, INK.soft, { bold: true, fit: 88 });
  write(c, player.name, 76, 47, 16, '#ffffff', { bold: true, fit: 118 });
  write(c, ROLES[turn.thrower], 76, 70, 14, team.colors.light, { bold: true });
}

function drawScoreRow(c, match, side, left, y, cell, columns, slate) {
  const { team } = match.sides[side];
  fillBox(c, team.colors.main, left + 8, y - 13, 160, 27, 4);
  drawCrest(c, team, left + 22, y, 27);
  write(c, team.name.toUpperCase(), left + 39, y + 1, 15, team.colors.ink, { bold: true, fit: 125 });
  if (match.hammer === side && match.phase !== 'final') drawHammer(c, left + 184, y - 1);
  for (let i = 0; i < columns; i++) {
    const x = left + 200 + i * cell;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.fillRect(x + 2, y - 13, cell - 4, 27);
    const end = match.ends[i];
    if (!end) continue;
    const scored = end.team === side;
    if (scored) {
      c.fillStyle = '#f7efdc';
      c.fillRect(x + 5, y - 12, cell - 10, 25);
    }
    write(c, String(scored ? end.points : 0), x + cell / 2, y + 1, 18, scored ? '#1b2a30' : '#7f9dab', { align: 'center', bold: scored });
  }
  write(c, String(totalScore(match, side)), slate - 31, y + 1, 29, team.colors.light, { align: 'center', bold: true });
}

function drawStonesLeft(c, match, x) {
  fillBox(c, 'rgba(14,34,44,0.9)', x, 5, 222, 86, 8);
  if (match.phase === 'final') {
    write(c, 'MATCH OVER', x + 111, 48, 26, '#fff6e2', { align: 'center', bold: true, font: TITLE_FONT });
    return;
  }
  const { team } = match.sides[match.hammer];
  write(c, `HAMMER: ${team.name.toUpperCase()}`, x + 12, 18, 13, team.colors.light, { bold: true, fit: 200 });
  ['red', 'yellow'].forEach((side, row) => {
    for (let i = 0; i < RULES.stonesPerTeam; i++) {
      const at = [x + 20 + i * 26, 42 + row * 30];
      if (i < stonesLeft(match, side)) c.drawImage(layers.stones[side], at[0] - 11, at[1] - 11, 22, 22);
      else {
        c.strokeStyle = 'rgba(220,240,250,0.3)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(at[0], at[1], 9, 0, Math.PI * 2);
        c.stroke();
      }
    }
  });
}

// ---- the panel on the right ----

function drawPanel(c, match, view) {
  const { panel } = VIEW;
  c.fillStyle = INK.panel;
  c.fillRect(panel.x, panel.y, panel.w, panel.h);
  c.fillStyle = INK.deep;
  c.fillRect(panel.x, panel.y, 3, panel.h);
  const x = panel.x + 14;
  if (view.humanTurn) drawCallPanel(c, match, x, view);
  else drawWatchPanel(c, match, x, view);
  drawSmallButton(c, 'fast', 'Fast (F)', x, 688, 107, 28, view.fast);
  drawSmallButton(c, 'mute', sound.muted ? 'Muted (M)' : 'Sound (M)', x + 115, 688, 107, 28, false);
}

function drawPanelHeading(c, side, text, x) {
  fillBox(c, side.team.colors.main, x, 103, 222, 30, 6);
  write(c, text, x + 111, 119, 16, side.team.colors.ink, { align: 'center', bold: true, fit: 210 });
}

function drawCallPanel(c, match, x, view) {
  const side = match.sides[view.side];
  drawPanelHeading(c, side, 'CALL THE SHOT', x);
  drawThrowerPicker(c, match, side, x, 146, view);
  drawStrategyPicker(c, x, 304, view);
  drawSkipsCall(c, side, x, 466, view);
  drawCurlButtons(c, x, 508, view.curl);
  drawWeightBar(c, x, 546, view, true);
  drawBigButton(c, 'throw', view.releasing ? 'LET GO!' : 'THROW ROCK (Enter)', x, 600, 222, 33, 17);
  drawHeatMeter(c, side, x, 638);
  write(c, 'Or drag on the ice and let go. 1-4 thrower,', x, 662, 11.5, '#a9cad6', { fit: 222 });
  write(c, '5-8 strategy, arrows fine-tune the aim.', x, 676, 11.5, '#a9cad6', { fit: 222 });
}

function drawThrowerPicker(c, match, side, x, y, view) {
  write(c, 'PICK THE THROWER', x, y, 12, INK.label, { bold: true });
  ['ACC', 'POW', 'WGT'].forEach((name, i) => write(c, name, x + 151 + i * 29, y, 10.5, INK.label, { align: 'center', bold: true }));
  side.team.players.forEach((player, i) => {
    const top = y + 9 + i * 35;
    const hover = addButton(`thrower-${i}`, x, top, 222, 32);
    const chosen = view.thrower === i;
    fillBox(c, chosen ? '#e9f7fb' : hover ? INK.hover : INK.key, x, top, 222, 32, 6);
    const ink = chosen ? '#103040' : '#e3f1f6';
    drawPortrait(c, side.team, i, x + 18, top + 16, 13);
    write(c, player.name, x + 36, top + 11, 13, ink, { bold: true, fit: 98 });
    write(c, ROLES[i], x + 36, top + 24, 10.5, chosen ? '#3d6476' : '#9cc4d4', { bold: i === classicThrower(match) });
    // Two stones an end is a player's usual work; each one after that costs accuracy.
    for (let stone = 0; stone < Math.max(2, side.thrownBy[i]); stone++) {
      const color = stone >= 2 ? '#ff7a55' : stone < side.thrownBy[i] ? '#f2b61f' : chosen ? '#b5cdd7' : '#3d6476';
      dot(c, color, x + 92 + stone * 8, top + 24, 2.9);
    }
    ['acc', 'pow', 'wgt'].forEach((key, k) => {
      write(c, String(player[key]), x + 151 + k * 29, top + 17, 15, player[key] >= 95 ? (chosen ? '#b06a00' : INK.gold) : ink, { align: 'center', bold: true });
    });
  });
}

function drawStrategyPicker(c, x, y, view) {
  write(c, 'PICK THE STRATEGY', x, y, 12, INK.label, { bold: true });
  STRATEGIES.forEach((strategy, i) => {
    const left = x + (i % 2) * 114;
    const top = y + 9 + Math.floor(i / 2) * 37;
    const known = view.plan !== null;
    const offered = !known || strategy.id in view.plan.byStrategy;
    const hover = offered && addButton(`strategy-${strategy.id}`, left, top, 108, 34);
    const chosen = view.strategy === strategy.id;
    const advised = known && view.plan.call.strategy === strategy.id;
    fillBox(c, chosen ? '#e9f7fb' : hover ? INK.hover : INK.key, left, top, 108, 34, 6);
    if (advised) {
      c.strokeStyle = INK.gold;
      c.lineWidth = 2;
      c.stroke();
      drawStar(c, left + 96, top + 11, 7, chosen ? '#d08a00' : INK.gold);
    }
    const ink = chosen ? '#103040' : offered ? '#ffffff' : '#527485';
    write(c, strategy.name, left + 9, top + 12, 15.5, ink, { bold: true });
    const blurb = !offered ? (strategy.id === 'ride' ? 'no groove yet' : 'no shot on') : strategy.blurb || nameWeight(strategy.reach);
    write(c, blurb, left + 9, top + 26, 11, chosen ? '#3d6476' : offered ? '#9cc4d4' : '#527485');
  });
}

function drawSkipsCall(c, side, x, y, view) {
  const ready = view.plan !== null;
  const hover = ready && addButton('follow-skip', x, y, 222, 36);
  fillBox(c, hover ? '#4b4018' : '#332d16', x, y, 222, 36, 6);
  drawPortrait(c, side.team, 3, x + 20, y + 18, 14);
  write(c, `SKIP'S CALL (STR ${side.team.stats.str})`, x + 41, y + 11, 11, '#e8cf85', { bold: true });
  write(c, ready ? view.plan.call.label : 'Reading the ice...', x + 41, y + 25, 14, '#fff3cf', { bold: true, fit: 172 });
}

function drawCurlButtons(c, x, y, curl) {
  for (const [id, way, label, left] of [['out-turn', -1, 'Out-turn Q', x], ['in-turn', 1, 'In-turn E', x + 114]]) {
    const hover = addButton(id, left, y, 108, 32);
    const chosen = curl === way;
    fillBox(c, chosen ? '#e9f7fb' : hover ? INK.hover : INK.key, left, y, 108, 32, 6);
    const ink = chosen ? '#103040' : '#d5e9f0';
    drawCurlArrow(c, left + 8, y + 16, way, ink);
    write(c, label, left + 36, y + 17, 13, ink, { bold: true });
  }
}

function drawCurlArrow(c, x, y, way, color) {
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, y - way * 6);
  c.quadraticCurveTo(x + 13, y - way * 6, x + 17, y + way * 5);
  c.moveTo(x + 10, y + way * 2);
  c.lineTo(x + 17, y + way * 7);
  c.lineTo(x + 21, y);
  c.stroke();
}

// Named stops stand at equal steps, so the draw weights are as easy to read as the hits.
function weightBarShare(reach) {
  const last = WEIGHTS.length - 1;
  if (reach <= WEIGHTS[0].reach) return 0;
  for (let i = 0; i < last; i++) {
    const [from, to] = [WEIGHTS[i].reach, WEIGHTS[i + 1].reach];
    if (reach <= to) return (i + (reach - from) / (to - from)) / last;
  }
  return 1;
}

function shotTitle(reach, strategy) {
  const weight = nameWeight(reach);
  return `${weight} ${strategy === 'draw' && reach < 134 ? 'draw' : 'weight'}`.toUpperCase();
}

function drawWeightBar(c, x, y, view, pickable) {
  write(c, view.shotName, x, y + 4, 16, '#ffffff', { bold: true, fit: 175 });
  write(c, `${Math.round(view.reach)} ft`, x + 222, y + 4, 13, INK.soft, { align: 'right', bold: true });
  const from = x + 7;
  const width = 208;
  fillBox(c, INK.deep, x, y + 18, 222, 15, 7);
  const fill = c.createLinearGradient(x, 0, x + 222, 0);
  fill.addColorStop(0, '#49c3d8');
  fill.addColorStop(0.55, '#f2b61f');
  fill.addColorStop(1, '#e0483f');
  const share = weightBarShare(view.reach);
  fillBox(c, fill, x, y + 18, 14 + width * share, 15, 7);
  WEIGHTS.forEach((weight, i) => {
    const at = from + (width * i) / (WEIGHTS.length - 1);
    const allowed = !view.maxReach || weight.reach <= view.maxReach;
    if (pickable && allowed) addButton(`weight-${i}`, at - 12, y + 15, 24, 21);
    dot(c, allowed ? 'rgba(255,255,255,0.85)' : 'rgba(224,72,63,0.9)', at, y + 25.5, 2.4);
  });
  const marker = from + width * share;
  dot(c, '#ffffff', marker, y + 25.5, 9);
  dot(c, '#10202c', marker, y + 25.5, 5);
  write(c, 'LIGHT', x, y + 45, 11, INK.label, { bold: true });
  write(c, 'HEAVY', x + 222, y + 45, 11, INK.label, { align: 'right', bold: true });
}

function drawHeatMeter(c, side, x, y) {
  const burning = isOnFire(side);
  write(c, burning ? 'ON FIRE! Steadier hands' : 'String great shots together', x, y, 12, burning ? '#ffb347' : INK.label, { bold: true });
  write(c, `${side.heat}%`, x + 222, y, 12, burning ? '#ffb347' : '#ffffff', { align: 'right', bold: true });
  fillBox(c, INK.deep, x, y + 9, 222, 9, 4);
  if (side.heat === 0) return;
  const fill = c.createLinearGradient(x, 0, x + 222, 0);
  fill.addColorStop(0, '#b3341a');
  fill.addColorStop(1, '#ffc23c');
  fillBox(c, fill, x, y + 9, (222 * side.heat) / HEAT.full, 9, 4);
}

// ---- the panel while a stone slides or the rival thinks ----

function drawWatchPanel(c, match, x, view) {
  const side = match.sides[view.side];
  const player = side.team.players[view.thrower];
  drawPanelHeading(c, side, view.heading, x);
  drawPortrait(c, side.team, view.thrower, x + 24, 166, 22);
  write(c, player.name, x + 54, 152, 15, '#ffffff', { bold: true, fit: 166 });
  write(c, ROLES[view.thrower], x + 54, 168, 12.5, side.team.colors.light, { bold: true });
  write(c, `ACC ${player.acc}  POW ${player.pow}  WGT ${player.wgt}`, x + 54, 183, 11.5, INK.soft, { bold: true });
  write(c, 'SHOT CALLED', x, 204, 11.5, INK.label, { bold: true });
  write(c, view.label, x, 221, 16, '#ffffff', { bold: true, fit: 190 });
  if (view.curl) drawCurlArrow(c, x + 200, 215, view.curl, '#d5e9f0');
  if (view.shotName) drawWeightBar(c, x, 243, view, false);
  drawSweepLight(c, match, side, x, 302, view);
  drawMiniMap(c, match, x, 366);
  drawIceReadout(c, match, x + 110, 366);
  drawHeatMeter(c, side, x, 566);
  const lines = ['Space or mouse: sweep. The brooms last', 'one end, and late sweeps count more.', 'Swept rides cut deeper; sweeping beside', 'a groove erases it.'];
  lines.forEach((line, i) => write(c, line, x, 604 + i * 17, 12.5, '#a9cad6', { fit: 222 }));
}

function drawSweepLight(c, match, side, x, y, view) {
  const ready = canSweep(match);
  const on = match.sweeping;
  fillBox(c, on ? '#19b9df' : ready ? '#1d5a70' : '#17394a', x, y, 222, 32, 6);
  const waiting = !ready ? (match.brooms.left <= 0 ? 'BROOMS SPENT THIS END' : 'BROOMS UP') : view.humanSlides ? 'HOLD TO SWEEP' : 'BROOMS READY';
  const label = on && match.delivered.rideId ? 'DEEPENING GROOVE' : on ? 'SWEEPING' : waiting;
  write(c, label, x + 111, y + 17, 15, ready ? '#ffffff' : '#7fa3b1', { align: 'center', bold: true });
  const [first, second] = pickSweepers(side.team, view.thrower).map((i) => side.team.players[i]);
  write(c, `Brooms: ${first.name.split(' ')[0]} ${first.swp}, ${second.name.split(' ')[0]} ${second.swp}`, x, y + 45, 12, INK.soft, { bold: true, fit: 222 });
}

// The house from above, hog line at the bottom and back line at the top.
function drawMiniMap(c, match, x, y) {
  const w = 98;
  const h = 186;
  const scale = h / 31;
  const mid = x + w / 2;
  const toY = (feet) => y + (SHEET.backX + 2 - feet) * scale;
  c.save();
  roundedBox(c, x, y, w, h, 6);
  c.fillStyle = '#eaf4f8';
  c.fill();
  c.clip();
  paintHouse(c, mid, toY(SHEET.teeX), scale, match.sides.red.team.rink.rings);
  c.fillStyle = '#c8383d';
  c.fillRect(x, toY(SHEET.farHogX) - 1.5, w, 3);
  c.fillStyle = 'rgba(24,44,66,0.85)';
  c.fillRect(x, toY(SHEET.backX) - 1, w, 2);
  for (const stone of match.stones) {
    if (stone.inPlay && stone.x > SHEET.farHogX - 1) drawStone(c, stone, mid + stone.y * scale, toY(stone.x), 4.4);
  }
  c.restore();
  write(c, 'BACK LINE', mid, toY(SHEET.backX) - 7, 8.5, '#22394a', { align: 'center', bold: true });
  write(c, 'HOG LINE', mid, toY(SHEET.farHogX) + 7, 8.5, '#a32529', { align: 'center', bold: true });
}

function drawIceReadout(c, match, x, y) {
  write(c, 'THE ICE', x, y + 6, 11.5, INK.label, { bold: true });
  write(c, 'REMEMBERS', x, y + 19, 11.5, INK.label, { bold: true });
  const deepest = findDeepestGroove(match.grooves);
  const rows = [
    ['Grooves carved', String(countCarvedGrooves(match.grooves))],
    ['Deepest groove', deepest ? `${Math.round(deepest.depth * 100)}%` : 'none yet'],
    ['Longest ride', `${Math.round(match.stats.longestRide.feet)} ft`],
    ['Swept flat', `${Math.round(match.grooves.erasedFeet)} ft`],
  ];
  rows.forEach(([name, value], i) => {
    write(c, value, x, y + 42 + i * 38, 17, '#ffffff', { bold: true });
    write(c, name, x, y + 58 + i * 38, 12, INK.soft);
  });
}

// ---- over the ice ----

function drawStripFrame(c) {
  c.fillStyle = '#0d2733';
  c.fillRect(0, VIEW.rink.y + VIEW.rink.h, VIEW.rink.w, VIEW.height - VIEW.rink.y - VIEW.rink.h);
  write(c, 'THE WHOLE SHEET, AS CARVED SO FAR', VIEW.strip.x, 594, 13, INK.label, { bold: true });
}

// How much sweeping the side has left in this end, from 100 down to 0.
function drawSweepMeter(c, match, sideName) {
  const { left } = match.sides[sideName].brooms;
  const share = left / SWEEP.feetPerEnd;
  const x = 14;
  const y = ICE_TOP + 36;
  const h = 250;
  fillBox(c, 'rgba(9,32,46,0.88)', x, y - 24, 46, h + 60, 8);
  write(c, 'SWEEP', x + 23, y - 11, 11, INK.label, { align: 'center', bold: true });
  fillBox(c, '#061923', x + 13, y, 20, h, 6);
  const top = y + h * (1 - share);
  if (share > 0.01) fillBox(c, share > 0.5 ? '#19b9df' : share > 0.2 ? '#f2b61f' : '#e0483f', x + 13, top, 20, h * share, 6);
  c.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 1; i < 5; i++) c.fillRect(x + 13, y + (h * i) / 5 - 1, 20, 2);
  write(c, String(Math.round(share * 100)), x + 23, y + h + 18, 17, '#ffffff', { align: 'center', bold: true });
}

// The hand must let go while the marker crosses the green.
function drawReleaseMeter(c, release) {
  // It sits left of the house, so the target stays in sight.
  const w = 344;
  const x = VIEW.rink.x + 92;
  const y = ICE_BOTTOM - 72;
  const half = release.profile.greenHalf;
  fillBox(c, 'rgba(9,32,46,0.94)', x - 18, y - 40, w + 36, 104, 12);
  write(c, 'Let go on green', x + w / 2, y - 20, 20, '#ffffff', { align: 'center', bold: true });
  fillBox(c, '#8d2b2b', x, y, w, 28, 6);
  c.fillStyle = '#c9952a';
  c.fillRect(x + w * (RELEASE.centre - half * 2.1), y, w * half * 4.2, 28);
  c.fillStyle = '#2fbf5b';
  c.fillRect(x + w * (RELEASE.centre - half), y, w * half * 2, 28);
  const at = x + w * Math.min(1, release.time);
  c.fillStyle = '#ffffff';
  c.fillRect(at - 3, y - 7, 6, 42);
  write(c, 'light', x + 4, y + 46, 13, INK.soft, { bold: true });
  write(c, 'heavy', x + w - 4, y + 46, 13, INK.soft, { align: 'right', bold: true });
  write(c, 'Space, Enter or click', x + w / 2, y + 46, 13, INK.soft, { align: 'center' });
}

function accuracyColor(accuracy) {
  return accuracy >= 8 ? '#43d675' : accuracy >= 5 ? '#ffd65c' : '#ff7a6b';
}

function drawAccuracyTag(c, accuracy) {
  const x = VIEW.rink.x + VIEW.rink.w / 2;
  const y = ICE_BOTTOM - 28;
  fillBox(c, 'rgba(9,32,46,0.92)', x - 105, y - 21, 210, 42, 9);
  write(c, `ACCURACY ${accuracy}`, x, y + 1, 24, accuracyColor(accuracy), { align: 'center', bold: true });
}

// The skip calls the weight from the house.
function drawSkipVoice(c, side, words) {
  c.font = `bold 23px ${UI_FONT}`;
  const width = c.measureText(words.text).width + 84;
  const x = VIEW.rink.x + VIEW.rink.w / 2 - width / 2;
  const y = ICE_TOP + 8;
  fillBox(c, { light: '#0f7fb0', good: '#1f8a4c', heavy: '#b23b2e' }[words.tone], x, y, width, 46, 23);
  drawPortrait(c, side.team, 3, x + 25, y + 23, 19);
  write(c, words.text, x + 56, y + 24, 23, '#ffffff', { bold: true });
}

function drawLastShotBadge(c) {
  const x = VIEW.rink.x + VIEW.rink.w - 236;
  const y = ICE_TOP + 8;
  fillBox(c, '#c8262e', x, y, 160, 40, 6);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.stroke();
  write(c, 'LAST SHOT', x + 80, y + 21, 23, '#ffffff', { align: 'center', bold: true });
}

// After a throw: what happened, and the marks out of 4 the player gets for it.
function drawThrowReport(c, match) {
  const last = match.lastThrow;
  const parts = [];
  if (last) parts.push(`${findStrategy(last.strategy).name} ${last.grade}/4`);
  if (match.note) parts.push(match.note);
  if (parts.length === 0) return;
  const text = parts.join('.  ');
  c.font = `bold 20px ${UI_FONT}`;
  const width = c.measureText(text).width + 44;
  const x = VIEW.rink.x + VIEW.rink.w / 2 - width / 2;
  fillBox(c, 'rgba(10,34,48,0.92)', x, ICE_TOP + 8, width, 42, 8);
  write(c, text, x + width / 2, ICE_TOP + 30, 20, '#ffffff', { align: 'center', bold: true });
}

// Who plays whom, and where, while the camera flies over the sheet.
function drawIntroCard(c, match, seconds) {
  const home = match.sides.red.team;
  const away = match.sides.yellow.team;
  const slide = 1 - Math.min(1, seconds / 0.7);
  const y = VIEW.rink.y + VIEW.rink.h - 112 + slide * slide * 130;
  c.save();
  c.beginPath();
  c.rect(VIEW.rink.x, VIEW.rink.y, VIEW.rink.w, VIEW.rink.h);
  c.clip();
  const mid = VIEW.rink.x + VIEW.rink.w / 2;
  c.fillStyle = 'rgba(8,20,30,0.93)';
  c.fillRect(VIEW.rink.x, y, VIEW.rink.w, 112);
  c.fillStyle = home.colors.main;
  c.fillRect(VIEW.rink.x, y, VIEW.rink.w / 2, 6);
  c.fillStyle = away.colors.main;
  c.fillRect(mid, y, VIEW.rink.w / 2, 6);
  drawCrest(c, home, 62, y + 60, 84);
  drawCrest(c, away, VIEW.rink.w - 62, y + 60, 84);
  write(c, home.name, 118, y + 46, 34, '#ffffff', { bold: true, font: TITLE_FONT, fit: 350 });
  write(c, away.name, VIEW.rink.w - 118, y + 46, 34, '#ffffff', { align: 'right', bold: true, font: TITLE_FONT, fit: 350 });
  write(c, 'v', mid, y + 46, 30, INK.gold, { align: 'center', bold: true, font: TITLE_FONT });
  write(c, home.style, 118, y + 80, 17, home.colors.light, { bold: true });
  write(c, away.style, VIEW.rink.w - 118, y + 80, 17, away.colors.light, { align: 'right', bold: true });
  write(c, home.rink.name, mid, y + 84, 16, INK.soft, { align: 'center', bold: true });
  c.restore();
}

function drawTurnBanner(c, match, turn) {
  const { team } = match.sides[turn.side];
  const y = VIEW.rink.y + VIEW.rink.h - 100;
  c.fillStyle = 'rgba(8,20,30,0.93)';
  c.fillRect(VIEW.rink.x, y, VIEW.rink.w, 96);
  c.fillStyle = team.colors.main;
  c.fillRect(VIEW.rink.x, y, VIEW.rink.w, 6);
  drawCrest(c, team, 86, y + 52, 84);
  write(c, `CURRENT TURN: ${team.name.toUpperCase()}`, 150, y + 36, 30, '#ffffff', { bold: true, fit: 640 });
  write(c, `Stone ${turn.stone}: ${team.players[turn.thrower].name}, ${ROLES[turn.thrower]}`, 150, y + 70, 21, team.colors.light, { bold: true });
}

function drawNextButton(c) {
  drawBigButton(c, 'next', 'NEXT THROW ROCK', VIEW.rink.x + VIEW.rink.w - 230, ICE_BOTTOM - 40, 212, 42, 18);
}
