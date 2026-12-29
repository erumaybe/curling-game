// Everything written over the rink: the hanging scoreboard, the throw panel, and the title,
// end-of-end and final screens. Buttons register themselves here as they are drawn.

const UI_FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const hud = { buttons: [], memoryMap: null };

function write(c, text, x, y, size, color, options) {
  const { align = 'left', bold = false, font = UI_FONT } = options || {};
  c.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function addButton(id, x, y, w, h) {
  hud.buttons.push({ id, x, y, w, h });
  return pointInBox(input.mouseX, input.mouseY, { x, y, w, h });
}

function buttonAt(x, y) {
  const hit = hud.buttons.find((button) => pointInBox(x, y, button));
  return hit ? hit.id : null;
}

function drawBigButton(c, id, label, x, y, w, h) {
  const hover = addButton(id, x, y, w, h);
  c.fillStyle = hover ? '#ffd65c' : '#f2b61f';
  roundedBox(c, x, y, w, h, 10);
  c.fill();
  write(c, label, x + w / 2, y + h / 2 + 1, 23, '#1c2a33', { align: 'center', bold: true });
}

// ---- scoreboard ----

function drawHammer(c, x, y) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.5);
  c.fillStyle = '#c99a5b';
  c.fillRect(-2.5, -4, 5, 20);
  c.fillStyle = '#e9eef0';
  c.fillRect(-10, -11, 20, 9);
  c.restore();
}

function drawScoreboard(c, match) {
  const wood = c.createLinearGradient(0, 0, 0, VIEW.rink.y);
  wood.addColorStop(0, '#5a3820');
  wood.addColorStop(1, '#3c2413');
  c.fillStyle = wood;
  c.fillRect(0, 0, VIEW.width, VIEW.rink.y);
  c.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 11; y < 96; y += 21) c.fillRect(0, y, VIEW.width, 2);

  const shownEnd = Math.min(match.end, RULES.ends + RULES.extraEnds);
  const extra = shownEnd > RULES.ends;
  write(c, extra ? 'EXTRA END' : 'END', 72, 22, 15, '#e8d3b4', { align: 'center', bold: true });
  write(c, String(shownEnd), extra ? 72 : 54, 60, 48, '#fff6e2', { align: 'center', bold: true, font: TITLE_FONT });
  if (!extra) write(c, `of ${RULES.ends}`, 78, 67, 19, '#e8d3b4');

  const left = 150;
  const cell = 46;
  const columns = Math.max(RULES.ends, match.ends.length, shownEnd);
  const slate = left + 156 + columns * cell + 86;
  c.fillStyle = '#1d3b34';
  roundedBox(c, left, 5, slate - left, 86, 6);
  c.fill();
  c.strokeStyle = '#8a5d35';
  c.lineWidth = 3;
  c.stroke();
  for (let i = 0; i < columns; i++) {
    const current = i === match.end - 1 && match.phase !== 'final';
    write(c, String(i + 1), left + 156 + (i + 0.5) * cell, 16, 14, current ? '#ffd65c' : '#a9c7bd', { align: 'center', bold: true });
  }
  write(c, 'TOTAL', slate - 43, 16, 13, '#a9c7bd', { align: 'center', bold: true });
  ['red', 'yellow'].forEach((team, row) => drawScoreRow(c, match, team, left, 41 + row * 32, cell, columns, slate));
  drawStonesLeft(c, match, slate + 22);
}

function drawScoreRow(c, match, team, left, y, cell, columns, slate) {
  const colors = TEAM_COLORS[team];
  c.fillStyle = colors.main;
  roundedBox(c, left + 8, y - 13, 112, 26, 4);
  c.fill();
  write(c, TEAM_NAMES[team].toUpperCase(), left + 18, y + 1, 18, team === 'red' ? '#fff' : '#33240a', { bold: true });
  if (match.hammer === team && match.phase !== 'final') drawHammer(c, left + 137, y - 1);
  for (let i = 0; i < columns; i++) {
    const x = left + 156 + i * cell;
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.fillRect(x + 3, y - 13, cell - 6, 26);
    const end = match.ends[i];
    if (!end) continue;
    const scored = end.team === team;
    if (scored) {
      c.fillStyle = '#f7efdc';
      c.fillRect(x + 7, y - 12, cell - 14, 24);
    }
    write(c, String(scored ? end.points : 0), x + cell / 2, y + 1, 19, scored ? '#1b2a30' : '#7fa197', { align: 'center', bold: scored });
  }
  write(c, String(totalScore(match, team)), slate - 43, y + 1, 30, colors.light, { align: 'center', bold: true });
}

function drawStonesLeft(c, match, x) {
  if (match.phase === 'final') {
    write(c, 'MATCH OVER', x, 48, 26, '#fff6e2', { bold: true, font: TITLE_FONT });
    return;
  }
  write(c, `STONES LEFT`, x, 17, 13, '#e8d3b4', { bold: true });
  write(c, `HAMMER: ${TEAM_NAMES[match.hammer].toUpperCase()}`, x + 118, 17, 15, TEAM_COLORS[match.hammer].light, { bold: true });
  ['red', 'yellow'].forEach((team, row) => {
    for (let i = 0; i < RULES.stonesPerTeam; i++) {
      const at = [x + 12 + i * 29, 44 + row * 30];
      if (i < stonesLeft(match, team)) c.drawImage(layers.stones[team], at[0] - 12, at[1] - 12, 24, 24);
      else {
        c.strokeStyle = 'rgba(255,240,215,0.25)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(at[0], at[1], 10, 0, Math.PI * 2);
        c.stroke();
      }
    }
  });
}

// ---- throw panel ----

function drawPanel(c, match, view) {
  const { panel } = VIEW;
  c.fillStyle = '#12303f';
  c.fillRect(panel.x, panel.y, panel.w, panel.h);
  c.fillStyle = '#0c2431';
  c.fillRect(panel.x, panel.y, 3, panel.h);
  const x = panel.x + 16;
  const team = match.phase === 'slide' ? match.delivered.team : teamToThrow(match);
  const colors = TEAM_COLORS[team];
  c.fillStyle = colors.main;
  roundedBox(c, x, 108, 180, 32, 6);
  c.fill();
  const turnLabel = match.phase === 'slide' ? 'SLIDING' : view.humanTurn ? 'TO THROW' : 'THINKING';
  const heading = match.phase === 'scoring' ? `END ${match.end} OVER` : `${TEAM_NAMES[team].toUpperCase()} ${turnLabel}`;
  write(c, heading, x + 90, 125, 15, team === 'red' ? '#fff' : '#33240a', { align: 'center', bold: true });

  drawCurlButtons(c, x, 156, view);
  drawShotReadout(c, x, 262, view);
  drawSweepLight(c, match, x, 358, view);
  drawIceReadout(c, match, x, 424);
  drawControls(c, x, 564, view);
}

function drawCurlButtons(c, x, y, view) {
  write(c, 'CURL', x, y + 6, 13, '#9cc4d4', { bold: true });
  for (const [id, curl, label, key, top] of [['out-turn', -1, 'Out-turn', 'Q', y + 18], ['in-turn', 1, 'In-turn', 'E', y + 56]]) {
    const hover = addButton(id, x, top, 180, 33);
    const chosen = view.curl === curl;
    c.fillStyle = chosen ? '#e9f7fb' : hover ? '#285a70' : '#1d4557';
    roundedBox(c, x, top, 180, 33, 6);
    c.fill();
    const ink = chosen ? '#103040' : '#d5e9f0';
    write(c, label, x + 44, top + 17, 17, ink, { bold: chosen });
    write(c, key, x + 164, top + 17, 14, ink, { align: 'center', bold: true });
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x + 12, top + 16.5 - curl * 6);
    c.quadraticCurveTo(x + 26, top + 16.5 - curl * 6, x + 31, top + 16.5 + curl * 6);
    c.moveTo(x + 24, top + 16.5 + curl * 3);
    c.lineTo(x + 31, top + 16.5 + curl * 7);
    c.lineTo(x + 35, top + 16.5 + curl * 0);
    c.stroke();
  }
}

function drawShotReadout(c, x, y, view) {
  write(c, view.humanTurn ? 'WEIGHT' : 'SHOT CALLED', x, y, 13, '#9cc4d4', { bold: true });
  write(c, view.shotName, x, y + 24, view.shotName.length > 17 ? 17 : 21, '#ffffff', { bold: true });
  const share = clamp((view.reach - AIM.minReach) / (AIM.maxReach - AIM.minReach), 0, 1);
  c.fillStyle = '#0c2431';
  roundedBox(c, x, y + 46, 180, 14, 7);
  c.fill();
  const fill = c.createLinearGradient(x, 0, x + 180, 0);
  fill.addColorStop(0, '#49c3d8');
  fill.addColorStop(0.5, '#f2b61f');
  fill.addColorStop(1, '#e0483f');
  c.fillStyle = fill;
  roundedBox(c, x, y + 46, Math.max(14, 180 * share), 14, 7);
  c.fill();
}

function drawSweepLight(c, match, x, y, view) {
  const ready = canSweep(match);
  const on = match.sweeping;
  c.fillStyle = on ? '#19b9df' : ready ? '#1d5a70' : '#17394a';
  roundedBox(c, x, y - 17, 180, 40, 6);
  c.fill();
  const riding = on && match.delivered.rideId;
  const waiting = !ready ? 'BROOMS UP' : view.humanSlides ? 'HOLD TO SWEEP' : 'BROOMS READY';
  const label = riding ? 'DEEPENING GROOVE' : on ? 'SWEEPING' : waiting;
  write(c, label, x + 90, y + 4, 16, ready ? '#ffffff' : '#7fa3b1', { align: 'center', bold: true });
}

function drawIceReadout(c, match, x, y) {
  write(c, 'THE ICE REMEMBERS', x, y, 13, '#9cc4d4', { bold: true });
  const deepest = findDeepestGroove(match.grooves);
  const rows = [
    ['Grooves carved', String(countCarvedGrooves(match.grooves))],
    ['Deepest', deepest ? `${Math.round(deepest.depth * 100)}%, no. ${deepest.groove.number}` : 'none yet'],
    ['Longest ride', `${Math.round(match.stats.longestRide.feet)} ft`],
    ['Swept flat', `${Math.round(match.grooves.erasedFeet)} ft`],
  ];
  rows.forEach(([name, value], i) => {
    write(c, name, x, y + 25 + i * 24, 14, '#cfe3ea');
    write(c, value, x + 180, y + 25 + i * 24, 15, '#ffffff', { align: 'right', bold: true });
  });
}

function drawControls(c, x, y, view) {
  const lines = view.humanTurn
    ? ['Drag from the hack, release', 'or arrows, then Enter', 'Q / E  choose the curl']
    : ['Space or mouse: sweep', 'A swept ride cuts deeper', 'Sweep beside one to erase'];
  lines.forEach((line, i) => write(c, line, x, y + i * 21, 13.5, '#a9cad6'));
  const hover = addButton('fast', x, y + 60, 86, 28);
  c.fillStyle = view.fast ? '#f2b61f' : hover ? '#285a70' : '#1d4557';
  roundedBox(c, x, y + 60, 86, 28, 5);
  c.fill();
  write(c, 'Fast (F)', x + 43, y + 75, 14, view.fast ? '#1c2a33' : '#d5e9f0', { align: 'center', bold: true });
  const hoverMute = addButton('mute', x + 94, y + 60, 86, 28);
  c.fillStyle = hoverMute ? '#285a70' : '#1d4557';
  roundedBox(c, x + 94, y + 60, 86, 28, 5);
  c.fill();
  write(c, sound.muted ? 'Muted (M)' : 'Sound (M)', x + 137, y + 75, 14, '#d5e9f0', { align: 'center', bold: true });
}

function drawStripFrame(c) {
  c.fillStyle = '#0d2733';
  c.fillRect(0, VIEW.rink.y + VIEW.rink.h, VIEW.rink.w, VIEW.height - VIEW.rink.y - VIEW.rink.h);
  write(c, 'THE WHOLE SHEET, AS CARVED SO FAR', VIEW.strip.x, 576, 13, '#9cc4d4', { bold: true });
}

function drawNote(c, text) {
  if (!text) return;
  c.font = `bold 21px ${UI_FONT}`;
  const width = c.measureText(text).width + 44;
  const x = VIEW.rink.x + VIEW.rink.w / 2 - width / 2;
  c.fillStyle = 'rgba(10,34,48,0.88)';
  roundedBox(c, x, VIEW.rink.y + 22, width, 40, 8);
  c.fill();
  write(c, text, x + width / 2, VIEW.rink.y + 43, 21, '#ffffff', { align: 'center', bold: true });
}

// ---- screens ----

function titleFacts() {
  const stones = RULES.ends * RULES.stonesPerEnd;
  return [
    [String(RULES.ends), 'ends'],
    [String(stones), 'stones a match'],
    [String(WEIGHTS.length), 'named weights'],
    [`${SHEET.backX - SHEET.nearHogX} ft`, 'of ice to carve'],
    [`${Math.round(GROOVE.glide * 100)}%`, 'less drag, full depth'],
  ];
}

function drawTitleScreen(c) {
  const shade = c.createLinearGradient(0, 0, VIEW.width, 0);
  shade.addColorStop(0, 'rgba(7,28,42,0.96)');
  shade.addColorStop(0.53, 'rgba(7,28,42,0.93)');
  shade.addColorStop(0.64, 'rgba(7,28,42,0)');
  c.fillStyle = shade;
  c.fillRect(0, 0, VIEW.width, VIEW.height);
  const x = 64;
  write(c, 'HOLLOWMERE CURLING CLUB', x, 70, 16, '#8fd3e6', { bold: true });
  write(c, 'The Ice', x, 134, 78, '#ffffff', { bold: true, font: TITLE_FONT });
  write(c, 'Remembers', x, 212, 78, '#ffffff', { bold: true, font: TITLE_FONT });
  write(c, 'Every stone carves a groove. Every groove steers the next stone.', x, 274, 20, '#d9edf4');
  titleFacts().forEach(([number, label], i) => {
    const left = x + i * 124;
    write(c, number, left, 330, 34, '#ffd65c', { bold: true });
    write(c, label, left, 358, 14, '#b9d6e0');
  });
  const lines = [
    ['Throw', 'Drag from the hack to your target and release, or arrows and Enter'],
    ['Weight', 'Longer line, more weight. Past the back line are the hit weights'],
    ['Curl', 'Q out-turn, E in-turn'],
    ['Sweep', 'Hold Space or the mouse: farther, straighter'],
    ['Grooves', 'Sweep a ride to deepen its groove, sweep beside one to erase it'],
  ];
  lines.forEach(([name, text], i) => {
    write(c, name, x, 412 + i * 29, 17, '#8fd3e6', { bold: true });
    write(c, text, x + 84, 412 + i * 29, 17, '#eaf5f9');
  });
  drawBigButton(c, 'play', 'Play', x, 582, 200, 56);
  write(c, 'or press Enter. You throw Red, with the hammer first.', x + 220, 611, 16, '#b9d6e0');
}

function drawEndSummary(c, match) {
  const end = match.lastEnd;
  const w = 460;
  const x = VIEW.rink.x + 16;
  const y = 180;
  c.fillStyle = 'rgba(9,32,46,0.94)';
  roundedBox(c, x, y, w, 290, 14);
  c.fill();
  c.strokeStyle = end.team ? TEAM_COLORS[end.team].main : '#8fb6c4';
  c.lineWidth = 4;
  c.stroke();
  const headline = end.team ? `${TEAM_NAMES[end.team]} scores ${end.points}` : 'Blank end';
  write(c, `END ${end.number}`, x + 36, y + 40, 17, '#8fd3e6', { bold: true });
  write(c, headline, x + 36, y + 86, 44, '#ffffff', { bold: true, font: TITLE_FONT });
  const steal = end.team && end.team !== end.hammerWas ? ' It was a steal.' : '';
  write(c, `Red ${totalScore(match, 'red')}, Yellow ${totalScore(match, 'yellow')}.${steal}`, x + 36, y + 132, 21, '#e5f2f7');
  const via = `${end.throughGroove} of ${end.points} counting stones rode a groove in.`;
  write(c, end.points ? via : 'Nobody counted, so the hammer stays put.', x + 36, y + 162, 17, '#b9d6e0');
  const hammer = match.winner ? 'That was the last end.' : `${TEAM_NAMES[match.hammer]} has the hammer next. The grooves stay.`;
  write(c, hammer, x + 36, y + 188, 17, '#b9d6e0');
  drawBigButton(c, 'continue', match.winner ? 'See the memory map' : `Play end ${match.end + 1}`, x + 36, y + 218, 260, 48);
}

function drawFinalScreen(c, match) {
  const { stats } = match;
  c.fillStyle = '#0d2b3b';
  c.fillRect(0, VIEW.rink.y, VIEW.width, VIEW.height - VIEW.rink.y);
  const headline = match.winner === 'tie' ? 'All square' : `${TEAM_NAMES[match.winner]} wins`;
  const red = totalScore(match, 'red');
  const yellow = totalScore(match, 'yellow');
  write(c, headline, 40, 142, 46, '#ffffff', { bold: true, font: TITLE_FONT });
  write(c, String(red), 420, 144, 56, TEAM_COLORS.red.light, { align: 'right', bold: true });
  write(c, 'to', 443, 146, 20, '#b9d6e0', { align: 'center' });
  write(c, String(yellow), 466, 144, 56, TEAM_COLORS.yellow.light, { bold: true });
  drawBigButton(c, 'again', 'Play again', 1040, 116, 200, 52);

  if (!hud.memoryMap) hud.memoryMap = paintMemoryMap(match, 75, 1200, 274);
  write(c, 'MEMORY MAP', 40, 198, 17, '#8fd3e6', { bold: true });
  write(c, 'What the ice still holds: red and yellow show who carved it, brighter is deeper', 160, 198, 15, '#b9d6e0');
  c.drawImage(hud.memoryMap, 40, 216);
  c.strokeStyle = '#8a5d35';
  c.lineWidth = 6;
  c.strokeRect(37, 213, 1206, 280);

  const deepest = findDeepestGroove(match.grooves);
  const ride = stats.longestRide;
  const through = stats.scoredThroughGroove;
  const facts = [
    [String(countCarvedGrooves(match.grooves)), 'grooves carved', `in ${stats.throws.red + stats.throws.yellow} throws`],
    [`${Math.round(ride.feet)} ft`, 'longest groove ride', ride.team ? `${TEAM_NAMES[ride.team]}, end ${ride.end}` : 'nobody rode one'],
    [String(through.red + through.yellow), 'scored through a groove', `Red ${through.red}, Yellow ${through.yellow}`],
    [`${deepest ? Math.round(deepest.depth * 100) : 0}%`, 'deepest channel', deepest ? `groove ${deepest.groove.number}, from end ${deepest.groove.end}` : 'swept clean'],
    [`${Math.round(match.grooves.erasedFeet)} ft`, 'swept flat', 'grooves lost to brooms'],
  ];
  facts.forEach(([number, label, detail], i) => {
    const x = 40 + i * 243;
    c.fillStyle = '#143c50';
    roundedBox(c, x, 516, 228, 138, 10);
    c.fill();
    write(c, number, x + 18, 558, 42, '#ffd65c', { bold: true });
    write(c, label, x + 18, 600, 17, '#ffffff', { bold: true });
    write(c, detail, x + 18, 626, 15, '#b9d6e0');
  });
  write(c, 'A new match starts on fresh ice. Press Enter to play again.', 40, 687, 17, '#b9d6e0');
}
