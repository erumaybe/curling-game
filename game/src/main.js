// Runs the game: screens, turns, the frame loop, and the hand-over between the person and the
// computer. The person throws Red; with ?bot=1 the self-play bot throws Red instead.

const game = {
  screen: 'title',
  match: null,
  human: 'red',
  botThrowsForHuman: false,
  fast: false,
  frozen: false,
  thinking: null,
  call: null,
  callShownFor: 0,
  sweepCall: false,
  settle: 0,
  leftover: 0,
  sweepLines: null,
  aimPath: null,
  aimKey: '',
  framesPerSecond: 0,
};

function isHumanTurn() {
  return !game.botThrowsForHuman && game.match.phase === 'aim' && teamToThrow(game.match) === game.human;
}

function canAim() {
  return game.screen === 'play' && isHumanTurn() && game.settle <= 0;
}

function startMatch(seed) {
  game.match = createMatch(seed);
  game.screen = 'play';
  hud.memoryMap = null;
  resetTurn();
  resetGrooveLayers();
}

function resetTurn() {
  game.thinking = null;
  game.call = null;
  game.callShownFor = 0;
  game.sweepCall = false;
  game.aimKey = '';
}

function throwForHuman() {
  const shot = aimToShot(input.aim);
  resetTurn();
  throwStone(game.match, shot);
}

function pressConfirm() {
  if (game.frozen) return;
  if (game.screen === 'title') startMatch(newSeed());
  else if (game.match.phase === 'scoring') moveToNextEnd();
  else if (game.match.phase === 'final') startMatch(newSeed());
  else if (canAim()) throwForHuman();
}

function newSeed() {
  return 1 + Math.floor(Math.random() * 1e9);
}

function moveToNextEnd() {
  continueAfterEnd(game.match);
  resetTurn();
}

function pressButton(x, y) {
  const id = buttonAt(x, y);
  if (id === 'play' || id === 'continue' || id === 'again') pressConfirm();
  else if (id === 'in-turn') input.aim.curl = 1;
  else if (id === 'out-turn') input.aim.curl = -1;
  else if (id === 'fast') game.fast = !game.fast;
  else if (id === 'mute') toggleMute();
  return id !== null;
}

// ---- one frame of the match ----

function thinkForComputer(dt) {
  const { match } = game;
  if (!game.call) {
    if (!game.thinking) game.thinking = planShot(match, teamToThrow(match));
    const deadline = performance.now() + 7;
    while (performance.now() < deadline) {
      const step = game.thinking.next();
      if (!step.done) continue;
      game.call = step.value;
      break;
    }
    return;
  }
  game.callShownFor += dt * (game.fast ? 4 : 1);
  if (game.callShownFor < 0.9) return;
  const team = teamToThrow(match);
  throwStone(match, releaseWithError(game.call.shot, team, match.random));
}

function chooseSweeping() {
  const { match } = game;
  if (match.delivered.team === game.human && !game.botThrowsForHuman) return wantsSweep();
  if (match.tick % SWEEP_CALL_TICKS === 0) game.sweepCall = decideSweep(match, game.call);
  return game.sweepCall;
}

function slideForward(dt) {
  const { match } = game;
  game.leftover += dt * (game.fast ? 3 : 1);
  while (game.leftover >= TICK && match.phase === 'slide') {
    game.leftover -= TICK;
    stepMatch(match, chooseSweeping());
  }
  for (const event of match.events) playStoneHit(event.force);
  match.events.length = 0;
  if (match.phase === 'slide') return;
  game.leftover = 0;
  game.settle = game.fast ? 0.3 : 0.9;
  resetTurn();
  if (match.phase === 'scoring') playEndChime(match.lastEnd.points);
}

function updateMatch(dt) {
  const { match } = game;
  if (match.phase === 'slide') slideForward(dt);
  else if (match.phase === 'aim') {
    if (game.settle > 0) game.settle -= dt;
    else if (isHumanTurn()) {
      moveAimWithKeys(dt);
      updateAimPath();
    } else thinkForComputer(dt);
  } else if (game.botThrowsForHuman && match.phase === 'scoring') {
    game.settle -= dt;
    if (game.settle < -1.5) moveToNextEnd();
  }
  updateSweepLines();
  const stone = match.delivered;
  const speed = match.phase === 'slide' && stone ? Math.hypot(stone.vx, stone.vy) : 0;
  updateSlideSound(speed, speed > 0 && stone.rideId > 0, match.sweeping);
  followStoneWithCamera(match, dt, false);
}

// While a stone is swept, forecast it both ways a few times a second so the bend can be drawn.
function updateSweepLines() {
  const { match } = game;
  if (!match.sweeping || !canSweep(match)) {
    game.sweepLines = null;
    return;
  }
  if (game.sweepLines && match.tick - game.sweepLines.tick < 8) return;
  const lines = { alone: [], swept: [], tick: match.tick };
  forecastSlide(match, false, lines.alone);
  forecastSlide(match, true, lines.swept);
  game.sweepLines = lines;
}

// The skip's reading of the ice for the shot being aimed, grooves included.
function updateAimPath() {
  const { aim } = input;
  const key = `${aim.x.toFixed(2)},${aim.y.toFixed(2)},${aim.curl},${game.match.end},${game.match.thrown}`;
  if (key === game.aimKey) return;
  game.aimKey = key;
  const cleared = { stones: [], grooves: game.match.grooves };
  game.aimPath = [];
  forecastThrow(cleared, game.human, aimToShot(aim), game.aimPath);
}

// ---- drawing ----

function panelView() {
  const { match, call } = game;
  if (isHumanTurn()) {
    const { reach, curl } = aimToShot(input.aim);
    return { humanTurn: true, curl, reach, shotName: `${nameWeight(reach)} weight`, fast: game.fast };
  }
  const shot = match.phase === 'slide' ? match.delivered.shot : call ? call.shot : null;
  let shotName = 'Reading the ice';
  if (call || (match.lastCall && match.phase === 'slide' && game.frozen)) shotName = (call || match.lastCall).label;
  else if (shot) shotName = `${nameWeight(shot.reach)} weight`;
  const humanSlides = match.phase === 'slide' && !game.botThrowsForHuman && match.delivered.team === game.human;
  return { humanTurn: false, humanSlides, curl: shot ? shot.curl : 0, reach: shot ? shot.reach : AIM.minReach, shotName, fast: game.fast };
}

function drawPlay(c) {
  const { match } = game;
  const aiming = isHumanTurn() && game.settle <= 0;
  drawRink(c, match, game.sweepLines);
  c.save();
  c.beginPath();
  c.rect(VIEW.rink.x, VIEW.rink.y, VIEW.rink.w, VIEW.rink.h);
  c.clip();
  if (aiming) {
    drawHitWeights(c);
    drawAim(c, input.aim, game.aimPath, TEAM_COLORS[game.human].main);
  } else if (match.phase === 'aim' && game.call) {
    const { spot, shot } = game.call;
    const target = spot.inPlay ? spot : { x: SHEET.teeX, y: Math.tan(shot.angle) * SHEET.teeX };
    drawAim(c, target, null, TEAM_COLORS[teamToThrow(match)].main);
  }
  c.restore();
  drawStripFrame(c);
  drawSheetStrip(c, match, aiming ? { ...input.aim, team: game.human } : null);
  drawPanel(c, match, panelView());
  if (match.phase === 'aim' && game.settle > 0) drawNote(c, match.note);
  if (match.phase === 'scoring') drawEndSummary(c, match);
}

function drawGame(c) {
  hud.buttons.length = 0;
  if (game.screen === 'title') {
    // The demo ice fills the window behind the title: the rink view, enlarged from its right edge.
    c.save();
    const zoom = VIEW.height / VIEW.rink.h;
    c.translate(VIEW.width - VIEW.rink.w * zoom + 190, -VIEW.rink.y * zoom);
    c.scale(zoom, zoom);
    drawRink(c, game.match, null);
    c.restore();
    drawTitleScreen(c);
    return;
  }
  drawScoreboard(c, game.match);
  if (game.match.phase === 'final') drawFinalScreen(c, game.match);
  else drawPlay(c);
}

// The game draws at 1280 by 720 and fits the window, sharp up to twice that size.
function fitCanvas(canvas) {
  const fit = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${VIEW.width * fit}px`;
  canvas.style.height = `${VIEW.height * fit}px`;
  const sharp = clamp(fit * (window.devicePixelRatio || 1), 1, 2);
  canvas.width = Math.round(VIEW.width * sharp);
  canvas.height = Math.round(VIEW.height * sharp);
  canvas.getContext('2d').setTransform(sharp, 0, 0, sharp, 0, 0);
}

function startGame() {
  const canvas = document.getElementById('rink');
  const context = canvas.getContext('2d');
  const query = new URLSearchParams(location.search);
  const seed = Number(query.get('seed')) || newSeed();
  const shot = requestedShot();
  buildLayers();
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));
  attachInput(canvas, {
    pressButton,
    canAim,
    throwStone: throwForHuman,
    confirm: pressConfirm,
    toggleFast: () => { game.fast = !game.fast; },
    space: () => { if (game.screen === 'title' || game.match.phase === 'scoring') pressConfirm(); },
  });

  if (shot) {
    game.match = playToShotMoment(shot);
    game.screen = 'play';
    game.frozen = true;
    game.botThrowsForHuman = true;
    followStoneWithCamera(game.match, 0, true);
    updateSweepLines();
  } else if (query.get('bot')) {
    game.botThrowsForHuman = true;
    game.fast = true;
    startMatch(seed);
  } else {
    game.match = botCarveDemoIce(4);
  }

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    if (now > last) game.framesPerSecond += (1000 / (now - last) - game.framesPerSecond) * 0.05;
    last = now;
    if (!game.frozen && game.screen === 'play') updateMatch(dt);
    drawGame(context);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

startGame();
