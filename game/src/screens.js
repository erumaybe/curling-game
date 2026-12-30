// The full screens around the match: title, team select, the end-of-end count and its replay, and
// the final screen with the shooting percentages and the memory map.

function titleFacts() {
  return [
    [String(TEAMS.length), 'teams to pick'],
    [String(STRATEGIES.length), 'shot calls'],
    [String(RULES.ends * RULES.stonesPerEnd), 'stones a match'],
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
  TEAMS.forEach((team, i) => drawCrest(c, team, x + 22 + i * 52, 66, 46));
  write(c, 'The Ice', x, 134, 78, '#ffffff', { bold: true, font: TITLE_FONT });
  write(c, 'Remembers', x, 212, 78, '#ffffff', { bold: true, font: TITLE_FONT });
  write(c, 'Every stone carves a groove. Every groove steers the next stone.', x, 274, 20, '#d9edf4');
  titleFacts().forEach(([number, label], i) => {
    const left = x + i * 124;
    write(c, number, left, 330, 34, '#ffd65c', { bold: true });
    write(c, label, left, 358, 14, '#b9d6e0');
  });
  const lines = [
    ['Call', 'Pick a thrower and a strategy, one click each'],
    ['Throw', 'Drag on the ice to your target, or arrows and Enter. Let go on green'],
    ['Curl', 'Q out-turn, E in-turn'],
    ['Sweep', 'Hold Space or the mouse: farther, straighter. Brooms last one end'],
    ['Grooves', 'Sweep a ride to deepen its groove, sweep beside one to erase it'],
  ];
  lines.forEach(([name, text], i) => {
    write(c, name, x, 412 + i * 29, 17, '#8fd3e6', { bold: true });
    write(c, text, x + 84, 412 + i * 29, 17, '#eaf5f9');
  });
  drawBigButton(c, 'play', 'Play', x, 582, 200, 56);
  write(c, 'or press Enter, then pick your team.', x + 220, 611, 16, '#b9d6e0');
}

// ---- team select: six team sheets side by side ----

const rinkViews = new Map();

function rinkViewOf(team) {
  if (!rinkViews.has(team.id)) rinkViews.set(team.id, paintRinkView(team.rink, 196, 124, 0.7, 6));
  return rinkViews.get(team.id);
}

function drawTeamSelect(c, pick) {
  c.fillStyle = '#0b2130';
  c.fillRect(0, 0, VIEW.width, VIEW.height);
  write(c, 'Pick your team', 24, 34, 34, '#ffffff', { bold: true, font: TITLE_FONT });
  write(c, 'Every number on the sheet changes how the stones run. You play at home, with the hammer first.', 308, 38, 16, '#b9d6e0');
  TEAMS.forEach((team, i) => drawTeamSheet(c, team, i, 18 + i * 208, 66, pick));
  drawMatchup(c, pick);
}

function drawTeamSheet(c, team, index, x, y, pick) {
  const w = 200;
  const h = 520;
  const mine = pick.home === index;
  const hover = addButton(`home-${index}`, x, y, w, h);
  fillBox(c, '#f4efe3', x, y, w, h, 10);
  c.save();
  roundedBox(c, x, y, w, h, 10);
  c.clip();
  c.drawImage(rinkViewOf(team), x, y, w, 126);
  const shade = c.createLinearGradient(0, y + 60, 0, y + 126);
  shade.addColorStop(0, 'rgba(8,18,28,0)');
  shade.addColorStop(1, 'rgba(8,18,28,0.85)');
  c.fillStyle = shade;
  c.fillRect(x, y, w, 126);
  c.fillStyle = team.colors.main;
  c.fillRect(x, y + 126, w, 46);
  c.restore();
  drawCrest(c, team, x + 56, y + 56, 98);
  fillBox(c, 'rgba(8,18,28,0.82)', x + 120, y + 14, 68, 66, 8);
  write(c, String(overallRating(team)), x + 154, y + 40, 38, '#ffffff', { align: 'center', bold: true });
  write(c, 'OVERALL', x + 154, y + 67, 11, team.colors.light, { align: 'center', bold: true });
  write(c, team.rink.name, x + 10, y + 116, 11.5, '#ffffff', { bold: true, fit: 180 });
  write(c, team.name, x + 10, y + 142, 20, team.colors.ink, { bold: true, font: TITLE_FONT, fit: 180 });
  write(c, `Skip: ${skipOf(team).name}`, x + 10, y + 161, 12.5, team.colors.ink, { bold: true, fit: 180 });

  write(c, team.style.toUpperCase(), x + 12, y + 189, 12, '#5a4a2c', { bold: true });
  STAT_NAMES.forEach(([key, short, name], i) => {
    const top = y + 211 + i * 23;
    const value = team.stats[key];
    write(c, short, x + 12, top, 13, '#22303a', { bold: true });
    write(c, name, x + 45, top, 11, '#6d6a60');
    fillBox(c, '#d9d0bb', x + 99, top - 5, 62, 9, 4);
    fillBox(c, value >= 95 ? '#c98a00' : team.colors.dark, x + 99, top - 5, 62 * clamp((value - 55) / 45, 0.08, 1), 9, 4);
    write(c, String(value), x + 189, top, 15, value >= 95 ? '#a86d00' : '#22303a', { align: 'right', bold: true });
  });
  c.strokeStyle = '#cfc4a9';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x + 12, y + 346);
  c.lineTo(x + w - 12, y + 346);
  c.stroke();
  write(c, 'THROWING ORDER', x + 12, y + 359, 10.5, '#8a8069', { bold: true });
  team.players.forEach((player, i) => {
    const top = y + 385 + i * 34;
    drawPortrait(c, team, i, x + 26, top, 14);
    write(c, player.name, x + 46, top - 6, 13.5, '#22303a', { bold: true, fit: 144 });
    write(c, ROLES[i], x + 46, top + 9, 11.5, '#6d6a60');
  });
  if (!mine && !hover) return;
  c.strokeStyle = mine ? '#ffd65c' : 'rgba(255,255,255,0.7)';
  c.lineWidth = mine ? 5 : 3;
  roundedBox(c, x, y, w, h, 10);
  c.stroke();
  if (mine) {
    fillBox(c, '#ffd65c', x + 50, y - 11, 100, 22, 6);
    write(c, 'YOUR TEAM', x + 100, y + 1, 13, '#1c2a33', { align: 'center', bold: true });
  }
}

function drawMatchup(c, pick) {
  const home = TEAMS[pick.home];
  const away = TEAMS[pick.away];
  const y = 652;
  fillBox(c, '#12303f', 18, 600, 1240, 104, 12);
  drawCrest(c, home, 68, y, 78);
  write(c, home.name, 116, y - 15, 23, '#ffffff', { bold: true, font: TITLE_FONT, fit: 200 });
  write(c, `at ${home.rink.name}`, 116, y + 13, 13, home.colors.light, { bold: true, fit: 200 });
  write(c, 'v', 338, y, 26, '#b9d6e0', { align: 'center', bold: true });
  drawCrest(c, away, 396, y, 78);
  write(c, away.name, 444, y - 15, 23, '#ffffff', { bold: true, font: TITLE_FONT, fit: 190 });
  write(c, `Skip: ${skipOf(away).name}`, 444, y + 13, 13, away.colors.light, { bold: true, fit: 190 });
  write(c, 'OPPONENT', 660, 618, 12, INK.label, { bold: true });
  TEAMS.forEach((team, i) => {
    const x = 660 + i * 58;
    const taken = i === pick.home;
    const hover = !taken && addButton(`away-${i}`, x, 630, 52, 60);
    fillBox(c, pick.away === i ? '#ffd65c' : hover ? INK.hover : INK.key, x, 630, 52, 60, 8);
    c.save();
    if (taken) c.globalAlpha = 0.25;
    drawCrest(c, team, x + 26, 660, 46);
    c.restore();
  });
  drawBigButton(c, 'start', 'Take the ice', 1030, 622, 208, 60);
}

// ---- end of an end ----

function drawEndSummary(c, match) {
  const end = match.lastEnd;
  const w = 432;
  const x = VIEW.rink.x + 14;
  const y = 170;
  fillBox(c, 'rgba(9,32,46,0.95)', x, y, w, 316, 14);
  c.strokeStyle = end.team ? TEAM_COLORS[end.team].main : '#8fb6c4';
  c.lineWidth = 4;
  c.stroke();
  const inner = x + 26;
  const wide = w - 52;
  write(c, `END ${end.number}`, inner, y + 34, 17, '#8fd3e6', { bold: true });
  if (end.team) drawCrest(c, match.sides[end.team].team, x + w - 58, y + 56, 84);
  const headline = end.team ? `${TEAM_NAMES[end.team]}` : 'Blank end';
  write(c, headline, inner, y + 70, 34, '#ffffff', { bold: true, font: TITLE_FONT, fit: end.team ? 290 : wide });
  const steal = end.team && end.team !== end.hammerWas;
  write(c, end.team ? `${steal ? 'steals' : 'scores'} ${end.points}` : 'Nobody counted', inner, y + 108, 26, end.team ? TEAM_COLORS[end.team].light : '#b9d6e0', { bold: true });
  write(c, `${TEAM_NAMES.red} ${totalScore(match, 'red')}, ${TEAM_NAMES.yellow} ${totalScore(match, 'yellow')}`, inner, y + 146, 19, '#e5f2f7', { bold: true, fit: wide });
  const via = `${end.throughGroove} of ${end.points} counting stones rode a groove in.`;
  write(c, end.points ? via : 'The hammer stays put.', inner, y + 174, 16, '#b9d6e0');
  const hammer = match.winner ? 'That was the last end.' : `${TEAM_NAMES[match.hammer]} has the hammer next. The grooves stay.`;
  write(c, hammer, inner, y + 197, 16, '#b9d6e0', { fit: wide });
  drawBigButton(c, 'continue', match.winner ? 'Final screen' : `Play end ${match.end + 1}`, inner, y + 222, 210, 48);
  if (end.highlights.length) drawSmallButton(c, 'replay', 'Replay (R)', inner + 224, y + 228, 130, 36, false);
  write(c, 'The numbers in the house are the stones that count.', inner, y + 291, 14, '#b9d6e0', { fit: wide });
}

// Turns recorded frames back into a match the renderer can draw, blending between frames.
function replayMatch(match, clip, time) {
  const at = Math.min(time / (REEL_TICKS * TICK), clip.frames.length - 1);
  const from = clip.frames[Math.floor(at)];
  const to = clip.frames[Math.min(clip.frames.length - 1, Math.floor(at) + 1)];
  const part = at - Math.floor(at);
  const stones = clip.teams.map((team, i) => {
    const k = i * 4;
    const stone = createStone(team, from[k] + (to[k] - from[k]) * part, from[k + 1] + (to[k + 1] - from[k + 1]) * part);
    stone.turn = from[k + 2] + (to[k + 2] - from[k + 2]) * part;
    stone.vx = (to[k] - from[k]) / (REEL_TICKS * TICK);
    stone.vy = (to[k + 1] - from[k + 1]) / (REEL_TICKS * TICK);
    stone.inPlay = from[k + 3] === 1;
    return stone;
  });
  // The sweepers step back once the thrown stone has moved another.
  const opening = clip.frames[0];
  stones[clip.delivered].touched = clip.teams.some((_, i) => i !== clip.delivered && Math.hypot(from[i * 4] - opening[i * 4], from[i * 4 + 1] - opening[i * 4 + 1]) > 0.02);
  stones[clip.delivered].onFire = clip.onFire;
  return {
    ...match, phase: 'slide', stones, delivered: stones[clip.delivered], sweeping: false,
    impacts: [], brushMarks: [], tick: Math.floor(time / TICK),
  };
}

function drawReplayBanner(c, match, highlight) {
  const { clip, title } = highlight;
  const { team } = match.sides[clip.team];
  const y = ICE_BOTTOM - 72;
  fillBox(c, 'rgba(8,20,30,0.92)', 16, y, 620, 64, 8);
  fillBox(c, '#c8262e', 28, y + 14, 96, 36, 6);
  write(c, 'REPLAY', 76, y + 33, 19, '#ffffff', { align: 'center', bold: true });
  write(c, title, 140, y + 20, 21, '#ffffff', { bold: true });
  const call = clip.intent ? `, ${findStrategy(clip.intent.strategy).name.toLowerCase()}` : '';
  write(c, `${team.players[clip.thrower].name}, ${team.name}${call}`, 140, y + 45, 16, team.colors.light, { bold: true, fit: 480 });
  drawBigButton(c, 'skip-replay', 'Skip replay', VIEW.rink.x + VIEW.rink.w - 190, y + 10, 172, 44, 18);
}

// ---- the final screen ----

function drawFinalScreen(c, match) {
  c.fillStyle = '#0d2b3b';
  c.fillRect(0, VIEW.rink.y, VIEW.width, VIEW.height - VIEW.rink.y);
  const red = totalScore(match, 'red');
  const yellow = totalScore(match, 'yellow');
  const tie = match.winner === 'tie';
  if (!tie) drawCrest(c, match.sides[match.winner].team, 66, 140, 74);
  write(c, tie ? 'All square' : `${TEAM_NAMES[match.winner]} ${TEAM_NAMES[match.winner].endsWith('s') ? 'win' : 'wins'}`, tie ? 30 : 112, 140, 40, '#ffffff', { bold: true, font: TITLE_FONT, fit: 430 });
  write(c, String(red), 640, 141, 52, TEAM_COLORS.red.light, { align: 'right', bold: true });
  write(c, 'to', 664, 143, 20, '#b9d6e0', { align: 'center' });
  write(c, String(yellow), 688, 141, 52, TEAM_COLORS.yellow.light, { bold: true });
  drawSmallButton(c, 'mute', sound.muted ? 'Muted (M)' : 'Sound (M)', 772, 120, 106, 42, false);
  drawSmallButton(c, 'teams', 'Change teams', 890, 120, 150, 42, false);
  drawBigButton(c, 'again', 'Play again', 1056, 116, 200, 50);

  drawTeamStats(c, match, 'red', 24, 184);
  drawTeamStats(c, match, 'yellow', 646, 184);
  drawGrooveStats(c, match);
}

function drawTeamStats(c, match, sideName, x, y) {
  const side = match.sides[sideName];
  const { team } = side;
  fillBox(c, '#143c50', x, y, 610, 236, 10);
  fillBox(c, team.colors.main, x, y, 610, 34, 10);
  drawCrest(c, team, x + 24, y + 18, 44);
  write(c, team.name.toUpperCase(), x + 54, y + 18, 18, team.colors.ink, { bold: true, fit: 230 });
  const shooting = teamShooting(side);
  write(c, `TEAM SHOOTING ${shooting === null ? '-' : `${shooting}%`}`, x + 594, y + 18, 16, team.colors.ink, { align: 'right', bold: true });
  side.shooting.forEach((record, i) => {
    const top = y + 62 + i * 45;
    const percent = shootingPercent(record);
    drawPortrait(c, team, i, x + 28, top, 17);
    write(c, team.players[i].name, x + 54, top - 9, 15.5, '#ffffff', { bold: true, fit: 150 });
    write(c, `${ROLES[i]}, ${record.throws} stones`, x + 54, top + 9, 12.5, '#b9d6e0');
    fillBox(c, '#0c2431', x + 210, top - 6, 90, 12, 5);
    if (percent) fillBox(c, team.colors.main, x + 210, top - 6, Math.max(8, 90 * percent / 100), 12, 5);
    write(c, percent === null ? '-' : `${percent}%`, x + 346, top + 1, 19, '#ffffff', { align: 'right', bold: true });
  });
  const efficiency = endEfficiency(match, sideName);
  const rows = [
    ['Hammer efficiency', 'scored 2+ with the hammer', efficiency.hammer],
    ['Force efficiency', 'held the hammer team to 1', efficiency.force],
    ['Steal efficiency', 'scored without the hammer', efficiency.steal],
  ];
  rows.forEach(([name, meaning, { made, of }], i) => {
    const top = y + 68 + i * 50;
    write(c, of ? `${Math.round((made / of) * 100)}%` : '-', x + 432, top, 27, '#ffd65c', { align: 'right', bold: true });
    write(c, name, x + 444, top - 9, 15, '#ffffff', { bold: true });
    write(c, `${meaning}`, x + 444, top + 8, 11.5, '#b9d6e0', { fit: 156 });
    write(c, `${made} of ${of} ends`, x + 444, top + 22, 11.5, '#8fb6c4');
  });
  write(c, `Caught fire ${side.fires} ${side.fires === 1 ? 'time' : 'times'}`, x + 444, y + 220, 13.5, '#ffb347', { bold: true });
}

function drawGrooveStats(c, match) {
  const { stats } = match;
  if (!hud.memoryMap) hud.memoryMap = paintMemoryMap(match, 75, 848, 190);
  write(c, 'MEMORY MAP', 24, 442, 16, '#8fd3e6', { bold: true });
  write(c, 'What the ice still holds. The colour shows who carved it, brighter is deeper', 134, 442, 14, '#b9d6e0');
  c.drawImage(hud.memoryMap, 28, 462);
  c.strokeStyle = match.sides.red.team.rink.board;
  c.lineWidth = 6;
  c.strokeRect(25, 459, 854, 196);
  const deepest = findDeepestGroove(match.grooves);
  const ride = stats.longestRide;
  const through = stats.scoredThroughGroove;
  const riderName = ride.team && ride.rider !== null && ride.rider !== undefined
    ? match.sides[ride.team].team.players[ride.rider].name
    : null;
  const carves = stats.carves || { red: 0, yellow: 0 };
  const facts = [
    [String(countCarvedGrooves(match.grooves)), 'grooves carved', `in ${stats.throws.red + stats.throws.yellow} throws`],
    [`${Math.round(ride.feet)} ft`, 'longest groove ride', riderName ? `${riderName}, ${TEAM_NAMES[ride.team]}, end ${ride.end}` : 'nobody rode one'],
    [String(through.red + through.yellow), 'stones scored through a groove', `${TEAM_NAMES.red} ${through.red}, ${TEAM_NAMES.yellow} ${through.yellow}`],
    [`${deepest ? Math.round(deepest.depth * 100) : 0}%`, 'deepest channel', deepest ? `groove ${deepest.groove.number}, from end ${deepest.groove.end}` : 'swept clean'],
    [String(carves.red + carves.yellow), 'carved on purpose', carves.red + carves.yellow ? `${TEAM_NAMES.red} ${carves.red}, ${TEAM_NAMES.yellow} ${carves.yellow}` : 'nobody sacrificed a stone'],
  ];
  write(c, 'GROOVE REPORT', 900, 428, 16, '#8fd3e6', { bold: true });
  facts.forEach(([number, label, detail], i) => {
    const y = 440 + i * 55;
    fillBox(c, '#143c50', 900, y, 356, 48, 8);
    write(c, number, 1004, y + 25, 27, '#ffd65c', { align: 'right', bold: true });
    write(c, label, 1018, y + 16, 15, '#ffffff', { bold: true, fit: 230 });
    write(c, detail, 1018, y + 34, 12.5, '#b9d6e0', { fit: 230 });
  });
  write(c, 'Each throw is marked 0 to 4 against the shot that was called. A new match starts on fresh ice: press Enter.', 24, 688, 15, '#b9d6e0');
}
