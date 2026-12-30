// Runs the game: screens, turns, the frame loop, and the hand-over between the person and the
// computer. The person is the home side ('red'); with ?bot=1 the self-play bot throws for them.

const PAUSE = { report: 0.95, wide: 0.85, fast: 0.3, endOpening: 1.3, intro: 6.3 };

const game = {
  screen: 'title',
  match: null,
  pick: { home: 0, away: 1 },
  human: 'red',
  botThrowsForHuman: false,
  fast: false,
  frozen: false,
  thinking: null,
  call: null, // the computer's chosen shot
  callShownFor: 0,
  sweepCall: false,
  turnReady: false,
  plan: null, // the skip's advice to the person
  thrower: 0,
  strategy: 'draw',
  strategyPicked: false,
  release: null, // the timing meter, while it runs
  accuracy: null,
  words: null,
  settle: 0,
  leftover: 0,
  sweepLines: null,
  aimLine: null,
  aimKey: '',
  replay: null,
  replayWaiting: false,
  framesPerSecond: 0,
};

function isHumanTurn() {
  return !game.botThrowsForHuman && game.match.phase === 'aim' && teamToThrow(game.match) === game.human;
}

function canAim() {
  return game.screen === 'play' && isHumanTurn() && game.settle <= 0 && !game.release;
}

function newSeed() {
  return 1 + Math.floor(Math.random() * 1e9);
}

function startMatch(seed) {
  game.match = createMatch(seed, TEAMS[game.pick.home].id, TEAMS[game.pick.away].id);
  game.screen = 'play';
  hud.memoryMap = null;
  buildLayers(game.match);
  resetTurn();
  game.replay = null;
  game.replayWaiting = false;
  game.accuracy = null;
  game.settle = game.fast ? 0 : PAUSE.intro;
  clearEffects();
}

// The flight over the empty sheet before the first stone of the match. Enter or a click skips it.
function isIntro() {
  const { match, settle } = game;
  return match.phase === 'aim' && match.end === 1 && match.thrown === 0 && settle > PAUSE.endOpening;
}

function resetTurn() {
  game.thinking = null;
  game.call = null;
  game.callShownFor = 0;
  game.sweepCall = false;
  game.turnReady = false;
  game.plan = null;
  game.release = null;
  game.words = null;
  game.aimLine = null;
  game.aimKey = '';
}

// ---- choosing teams ----

function openTeamSelect() {
  game.screen = 'teams';
}

function pickHome(index) {
  game.pick.home = index;
  if (game.pick.away === index) pickRandomAway();
}

function pickAway(index) {
  if (index !== game.pick.home) game.pick.away = index;
}

function pickRandomAway() {
  const step = 1 + Math.floor(Math.random() * (TEAMS.length - 1));
  game.pick.away = (game.pick.home + step) % TEAMS.length;
}

function stepAway(way) {
  const count = TEAMS.length;
  let next = (game.pick.away + way + count) % count;
  if (next === game.pick.home) next = (next + way + count) % count;
  game.pick.away = next;
}

// ---- calling the shot ----

function humanProfile() {
  return throwProfile(game.match, game.human, game.thrower);
}

function pickThrowerByHand(player) {
  if (!canAim()) return;
  game.thrower = player;
  input.maxReach = humanProfile().maxReach;
  setAimPoint(input.aim.x, input.aim.y);
}

function pickStrategy(id) {
  if (!canAim()) return;
  const call = game.plan ? game.plan.byStrategy[id] : null;
  if (game.plan && !call) return;
  game.strategy = id;
  game.strategyPicked = true;
  if (call) aimAtShot(call.shot);
  input.aimTouched = false;
}

function followSkip() {
  if (game.plan) pickStrategy(game.plan.call.strategy);
}

function pickWeight(index) {
  if (!canAim()) return;
  setAimPoint(reachToAimX(WEIGHTS[index].reach), input.aim.y);
  input.aimTouched = true;
}

function pickCurl(curl) {
  if (game.release) return;
  input.aim.curl = curl;
  input.aimTouched = true;
}

function beginHumanTurn() {
  const { match } = game;
  game.turnReady = true;
  game.thrower = classicThrower(match);
  game.strategy = 'draw';
  game.strategyPicked = false;
  input.aimTouched = false;
  input.maxReach = humanProfile().maxReach;
  game.thinking = planShot(match, game.human, true);
}

// The best call is offered under its own strategy, whatever else was found for it.
function takeAdvice(plan) {
  plan.byStrategy[plan.call.strategy] = plan.call;
  game.plan = plan;
  if (!game.strategyPicked) game.strategy = plan.call.strategy;
  const call = plan.byStrategy[game.strategy];
  if (call && !input.aimTouched) aimAtShot(call.shot);
}

function beginRelease() {
  if (!canAim()) return;
  const profile = humanProfile();
  const shot = limitShot(aimToShot(input.aim), profile);
  // A carve is thrown at peel weight whatever the aim drag says — the weight IS the cost.
  if (game.strategy === 'carve') Object.assign(shot, { reach: GROOVE.carveReach, carve: true });
  game.release = { time: 0, profile, shot, intent: readIntent(game.match, game.human, game.strategy, shot) };
}

function letGo() {
  const { match, thrower } = game;
  const { time, profile, shot, intent } = game.release;
  const thrown = releaseByHand(shot, profile, Math.min(1, time), match.random);
  resetTurn();
  throwStone(match, thrown, thrower, intent);
  showAccuracy(thrown.accuracy);
}

function showAccuracy(value) {
  game.accuracy = { value, age: 0 };
  if (value >= 9) playTone(880, 0.18, 0.1, 'triangle');
}

// ---- buttons and keys ----

function pressConfirm() {
  if (game.frozen) return;
  if (game.screen === 'title') openTeamSelect();
  else if (game.screen === 'teams') startMatch(newSeed());
  else if (game.release) letGo();
  else if (game.replay || game.replayWaiting) stopReplay();
  else if (game.match.phase === 'scoring') moveToNextEnd();
  else if (game.match.phase === 'final') startMatch(newSeed());
  else if (game.match.phase === 'aim' && game.settle > 0) game.settle = 0;
  else beginRelease();
}

function pressSpace() {
  if (game.screen !== 'play' || game.release || game.match.phase === 'scoring') pressConfirm();
}

function moveToNextEnd() {
  continueAfterEnd(game.match);
  resetTurn();
  game.settle = game.fast ? 0 : PAUSE.endOpening;
}

function pressButton(x, y) {
  if (game.frozen) return true;
  if (game.release) {
    letGo();
    return true;
  }
  const id = buttonAt(x, y);
  if (id === null && game.screen === 'play' && isIntro()) {
    game.settle = PAUSE.endOpening;
    return true;
  }
  if (id === null) return false;
  const [name, detail] = [id.slice(0, id.indexOf('-')), id.slice(id.indexOf('-') + 1)];
  if (['play', 'start', 'continue', 'again', 'throw', 'next', 'skip-replay'].includes(id)) pressConfirm();
  else if (id === 'teams') openTeamSelect();
  else if (id === 'in-turn') pickCurl(1);
  else if (id === 'out-turn') pickCurl(-1);
  else if (id === 'fast') game.fast = !game.fast;
  else if (id === 'mute') toggleMute();
  else if (id === 'follow-skip') followSkip();
  else if (id === 'replay') startReplay();
  else if (name === 'home') pickHome(Number(detail));
  else if (name === 'away') pickAway(Number(detail));
  else if (name === 'thrower') pickThrowerByHand(Number(detail));
  else if (name === 'strategy') pickStrategy(detail);
  else if (name === 'weight') pickWeight(Number(detail));
  return true;
}

function pressKey(key) {
  if (game.frozen) return;
  if (game.screen === 'teams') {
    if (key === 'ArrowRight') pickHome((game.pick.home + 1) % TEAMS.length);
    if (key === 'ArrowLeft') pickHome((game.pick.home + TEAMS.length - 1) % TEAMS.length);
    if (key === 'ArrowDown') stepAway(1);
    if (key === 'ArrowUp') stepAway(-1);
    return;
  }
  if (game.screen !== 'play') return;
  if (key === 'r' && game.match.phase === 'scoring' && !game.replay) startReplay();
  const digit = '1234567890'.indexOf(key);
  if (digit < 0 || key.length !== 1) return;
  if (digit < 4) pickThrowerByHand(digit);
  else if (digit - 4 < STRATEGIES.length) pickStrategy(STRATEGIES[digit - 4].id);
}

// ---- one frame of the match ----

// Runs the current plan for a few milliseconds; true once it is finished.
function thinkFor(milliseconds, finish) {
  const deadline = performance.now() + milliseconds;
  while (performance.now() < deadline) {
    const step = game.thinking.next();
    if (!step.done) continue;
    game.thinking = null;
    finish(step.value);
    return;
  }
}

function updateHumanTurn(dt) {
  if (!game.turnReady) beginHumanTurn();
  if (game.release) {
    game.release.time += dt / RELEASE.seconds;
    if (game.release.time >= 1) letGo();
    return;
  }
  if (game.thinking) thinkFor(6, takeAdvice);
  moveAimWithKeys(dt);
  updateAimLine();
}

function thinkForComputer(dt) {
  const { match } = game;
  if (!game.call) {
    if (!game.thinking) game.thinking = planShot(match, teamToThrow(match), false);
    thinkFor(7, (plan) => { game.call = plan.call; });
    return;
  }
  game.callShownFor += dt * (game.fast ? 4 : 1);
  if (game.callShownFor < 0.9) return;
  throwCalledShot(match, game.call);
  showAccuracy(match.delivered.shot.accuracy);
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
  for (const event of match.events) if (event.type === 'hit') playStoneHit(event.force);
  match.events.length = 0;
  watchSlide(match);
  shaveIce(match, dt);
  if (match.phase === 'slide') return;
  reactToThrow(match);
  game.leftover = 0;
  resetTurn();
  game.accuracy = null;
  const scoring = match.phase === 'scoring';
  game.settle = game.fast ? PAUSE.fast : scoring ? PAUSE.report : PAUSE.report + PAUSE.wide;
  if (!scoring) return;
  playEndChime(match.lastEnd.points);
  game.replayWaiting = !game.fast && !game.botThrowsForHuman && match.lastEnd.highlights.length > 0;
}

function updateMatch(dt) {
  const { match } = game;
  if (match.phase === 'slide') slideForward(dt);
  else if (match.phase === 'aim') {
    if (game.settle > 0) game.settle -= dt;
    else if (isHumanTurn()) updateHumanTurn(dt);
    else thinkForComputer(dt);
  } else if (match.phase === 'scoring') {
    game.settle -= dt;
    if (game.replayWaiting && game.settle <= 0) startReplay();
    else if (game.replay) updateReplay(dt);
    else if (game.botThrowsForHuman && game.settle < -1.5) moveToNextEnd();
  }
  if (game.accuracy) game.accuracy.age += dt;
  updateSkipVoice();
  updateSweepLines();
  const stone = match.delivered;
  const speed = match.phase === 'slide' && stone ? Math.hypot(stone.vx, stone.vy) : 0;
  updateSlideSound(speed, speed > 0 && stone.rideId > 0, match.sweeping);
  camera.lead = match.phase === 'slide' ? game.leftover : 0;
  if (isIntro()) flyCamera(1 - (game.settle - PAUSE.endOpening) / (PAUSE.intro - PAUSE.endOpening));
  else if (game.replay) moveCamera(game.replay.view.throwLast ? 'track' : 'follow', game.replay.view.delivered, dt);
  else moveCamera(cameraMode(), stone, dt);
}

function isLastStone(match) {
  return match.thrown === RULES.stonesPerEnd - 1;
}

function cameraMode() {
  const { match } = game;
  if (match.phase === 'slide') return isLastStone(match) ? 'track' : 'follow';
  return isWideShot() ? 'wide' : 'house';
}

// The arena is shown between turns, and for longer when an end opens.
function isWideShot() {
  const { match } = game;
  if (match.phase !== 'aim' || game.settle <= 0 || game.fast) return false;
  return game.settle <= PAUSE.wide || match.thrown === 0;
}

function updateSkipVoice() {
  const { match } = game;
  if (match.phase !== 'slide') return;
  if (game.words && match.tick - game.words.tick < 16) return;
  const words = skipCallsWeight(match);
  if (!words) {
    if (match.delivered.touched) game.words = null;
    return;
  }
  if (!game.words || game.words.text !== words.text) playTone({ light: 620, good: 520, heavy: 330 }[words.tone], 0.12, 0.05, 'triangle');
  game.words = { ...words, tick: match.tick };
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

// The skip's reading of the ice for the shot being aimed, grooves included, up to the first stone it meets.
function updateAimLine() {
  const { aim } = input;
  const { match } = game;
  const key = `${aim.x.toFixed(2)},${aim.y.toFixed(2)},${aim.curl},${match.end},${match.thrown},${game.thrower}`;
  if (key === game.aimKey) return;
  game.aimKey = key;
  const profile = humanProfile();
  const cleared = { stones: [], grooves: match.grooves };
  const path = [];
  const aimed = limitShot(aimToShot(aim), profile);
  if (game.strategy === 'carve') Object.assign(aimed, { reach: GROOVE.carveReach, carve: true });
  forecastThrow(cleared, game.human, misreadShot(match, game.human, aimed), path);
  const contact = cutPathAtFirstStone(path, match.stones);
  const spread = { along: 0.3 + profile.reachError * 0.6, across: 0.3 + profile.angleError * SHEET.teeX * 0.6 };
  game.aimLine = { path, contact, spread };
}

function cutPathAtFirstStone(path, stones) {
  for (let i = 2; i < path.length; i += 2) {
    for (let part = 0.25; part <= 1; part += 0.25) {
      const x = path[i - 2] + (path[i] - path[i - 2]) * part;
      const y = path[i - 1] + (path[i + 1] - path[i - 1]) * part;
      if (!stones.some((stone) => stone.inPlay && Math.hypot(stone.x - x, stone.y - y) < STONE_RADIUS * 2)) continue;
      path.length = i;
      path.push(x, y);
      return true;
    }
  }
  return false;
}

// ---- the replay ----

const REPLAY_FROM = 90; // feet from the hack where a replay picks the stone up

function startReplay() {
  game.replayWaiting = false;
  game.replay = { index: 0, time: 0, view: null };
  openClip();
}

function stopReplay() {
  game.replay = null;
  game.replayWaiting = false;
  // The house lights up once more as the count is shown.
  const { team } = game.match.lastEnd;
  if (team) startSwirl(team, 0.6);
}

function openClip() {
  const { clip } = game.match.lastEnd.highlights[game.replay.index];
  const first = clip.frames.findIndex((frame) => frame[clip.delivered * 4] > REPLAY_FROM);
  game.replay.time = Math.max(0, first) * REEL_TICKS * TICK;
  viewClip(clip);
  camera.mode = 'cut';
}

function viewClip(clip) {
  game.replay.view = replayMatch(game.match, clip, game.replay.time);
  game.replay.view.throwLast = clip.throwNumber === RULES.stonesPerEnd;
}

function updateReplay(dt) {
  const { replay, match } = game;
  const { highlights } = match.lastEnd;
  const { clip } = highlights[replay.index];
  replay.time += dt;
  if (replay.time > clip.frames.length * REEL_TICKS * TICK + 0.8) {
    replay.index++;
    if (replay.index >= highlights.length) stopReplay();
    else openClip();
    return;
  }
  viewClip(clip);
}

// ---- drawing ----

// Whose turn it is on the scoreboard: the side, the player and which of the side's stones.
function currentTurn() {
  const { match } = game;
  if (match.phase === 'final') return null;
  const over = match.phase === 'slide' || match.phase === 'scoring';
  const side = over ? match.delivered.team : teamToThrow(match);
  let thrower = classicThrower(match);
  if (over) thrower = match.thrower;
  else if (isHumanTurn() && game.turnReady) thrower = game.thrower;
  else if (game.call) thrower = game.call.thrower;
  return { side, thrower, stone: Math.min(RULES.stonesPerTeam, Math.floor(match.thrown / 2) + 1) };
}

function panelView(turn) {
  const { match, call } = game;
  const view = { side: turn.side, thrower: turn.thrower, fast: game.fast, humanTurn: false };
  if (isHumanTurn() && game.settle <= 0) {
    const { reach, curl } = aimToShot(input.aim);
    return {
      ...view, humanTurn: true, releasing: game.release !== null, curl, reach, plan: game.plan, strategy: game.strategy,
      maxReach: input.maxReach, shotName: shotTitle(reach, game.strategy),
    };
  }
  const sliding = match.phase === 'slide';
  const intent = sliding || match.phase === 'scoring' ? match.intent : null;
  const shot = intent ? intent.shot : call ? call.shot : null;
  const name = match.sides[turn.side].team.name.toUpperCase();
  const reach = shot ? shot.reach : AIM.minReach;
  return {
    ...view, reach, curl: shot ? shot.curl : 0,
    heading: match.phase === 'scoring' ? `END ${match.end} OVER` : sliding ? `${name} THROWS` : name,
    label: intent ? intent.label : call ? call.label : 'Reading the ice',
    shotName: shot ? shotTitle(reach, intent ? intent.strategy : call.strategy) : null,
    humanSlides: sliding && !game.botThrowsForHuman && turn.side === game.human,
  };
}

function drawAimingOnIce(c, aiming) {
  const { match } = game;
  c.save();
  c.beginPath();
  c.rect(VIEW.rink.x, VIEW.rink.y, VIEW.rink.w, VIEW.rink.h);
  c.clip();
  if (aiming) {
    // A Ride aims at a groove mouth, so the groove itself lights up in gold.
    if (game.strategy === 'ride' && game.plan && game.plan.byStrategy.ride && game.plan.byStrategy.ride.groove) {
      drawRideGrooveHighlight(c, game.plan.byStrategy.ride.groove);
    }
    drawHitWeights(c, input.maxReach);
    drawAim(c, input.aim, game.aimLine, TEAM_COLORS[game.human].light, rinkToScreen, 14);
  } else if (match.phase === 'aim' && game.call) {
    const { spot, shot } = game.call;
    const target = spot.inPlay ? spot : { x: SHEET.teeX, y: Math.tan(shot.angle) * SHEET.teeX };
    drawAim(c, target, null, TEAM_COLORS[teamToThrow(match)].light, rinkToScreen, 14);
  }
  c.restore();
}

function drawPlay(c, turn) {
  const { match } = game;
  const aiming = isHumanTurn() && game.settle <= 0;
  const shown = game.replay ? game.replay.view : match;
  drawRink(c, shown, game.sweepLines);
  if (!game.replay) drawAimingOnIce(c, aiming);
  drawStripFrame(c);
  drawSheetStrip(c, shown, aiming ? { ...input.aim, team: game.human, line: game.aimLine } : null);
  drawPanel(c, match, panelView(turn));
  if (game.replay) drawReplayBanner(c, match, match.lastEnd.highlights[game.replay.index]);
  else if (match.phase === 'scoring') drawCountedEnd(c);
  else drawOverIce(c, turn);
}

function drawCountedEnd(c) {
  const { match } = game;
  if (game.replayWaiting) {
    drawThrowReport(c, match);
    return;
  }
  drawCountNumbers(c, match.lastEnd.counting);
  drawEndSummary(c, match);
}

function drawOverIce(c, turn) {
  const { match } = game;
  if (isWideShot()) {
    if (isIntro()) drawIntroCard(c, match, PAUSE.intro - game.settle);
    else drawTurnBanner(c, match, turn);
    return;
  }
  drawSweepMeter(c, match, turn.side);
  if (isLastStone(match)) drawLastShotBadge(c);
  if (match.phase === 'aim' && game.settle > 0) {
    drawThrowReport(c, match);
    drawNextButton(c);
  }
  if (game.release) drawReleaseMeter(c, game.release);
  if (match.phase !== 'slide') return;
  if (game.words) drawSkipVoice(c, match.sides[turn.side], game.words);
  if (game.accuracy && game.accuracy.age < 1.8) drawAccuracyTag(c, game.accuracy.value);
}

function drawTitleBackdrop(c) {
  // The demo ice fills the window behind the title: the rink view, enlarged from its right edge.
  c.save();
  const zoom = VIEW.height / VIEW.rink.h;
  c.translate(VIEW.width - VIEW.rink.w * zoom + 190, -VIEW.rink.y * zoom);
  c.scale(zoom, zoom);
  drawRink(c, game.match, null);
  c.restore();
}

function drawGame(c) {
  hud.buttons.length = 0;
  if (game.screen === 'title') {
    drawTitleBackdrop(c);
    drawTitleScreen(c);
    return;
  }
  if (game.screen === 'teams') {
    drawTeamSelect(c, game.pick);
    return;
  }
  const turn = currentTurn();
  drawScoreboard(c, game.match, turn);
  if (game.match.phase === 'final') drawFinalScreen(c, game.match);
  else drawPlay(c, turn);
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

function pickTeamsFromQuery(query) {
  const index = (name) => TEAMS.findIndex((team) => team.id === query.get(name));
  if (index('home') >= 0) game.pick.home = index('home');
  if (index('away') >= 0 && index('away') !== game.pick.home) game.pick.away = index('away');
  else pickRandomAway();
}

// Holds the game still at the moment a screenshot asks for.
function openShot(shot) {
  game.frozen = true;
  if (shot.name === 'teams') {
    game.screen = 'teams';
    document.title = 'shot ready';
    return;
  }
  const homeId = TEAMS[game.pick.home].id;
  const awayId = TEAMS[game.pick.away].id;
  buildLayers(createMatch(shot.seed, homeId, awayId));
  game.match = playToShotMoment(shot, homeId, awayId);
  game.screen = 'play';
  if (shot.name === 'call') {
    beginHumanTurn();
    thinkFor(60000, takeAdvice);
    updateAimLine();
  } else if (shot.name === 'carve') {
    beginHumanTurn();
    thinkFor(60000, takeAdvice);
    pickStrategy('carve');
    updateAimLine();
  } else {
    game.botThrowsForHuman = true;
    updateSweepLines();
    updateSkipVoice();
  }
  camera.mode = 'cut';
  moveCamera(cameraMode(), game.match.delivered, 0);
}

function startGame() {
  const canvas = document.getElementById('rink');
  const context = canvas.getContext('2d');
  const query = new URLSearchParams(location.search);
  const seed = Number(query.get('seed')) || newSeed();
  const shot = requestedShot();
  pickTeamsFromQuery(query);
  fitCanvas(canvas);
  window.addEventListener('resize', () => fitCanvas(canvas));
  attachInput(canvas, {
    pressButton,
    pressKey,
    pickCurl,
    canAim,
    throwStone: beginRelease,
    confirm: pressConfirm,
    toggleFast: () => { game.fast = !game.fast; },
    space: pressSpace,
  });

  if (shot) openShot(shot);
  else if (query.get('bot')) {
    game.botThrowsForHuman = true;
    game.fast = true;
    startMatch(seed);
  } else {
    game.match = botCarveDemoIce(4);
    buildLayers(game.match);
  }

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    if (now > last) game.framesPerSecond += (1000 / (now - last) - game.framesPerSecond) * 0.05;
    watchFrameRate((now - last) / 1000);
    last = now;
    if (!game.frozen) {
      if (game.screen === 'play') updateMatch(dt);
      updateCrowd(dt);
      updateEffects(dt);
      updateArenaSound(game.screen === 'play', crowdEnergy());
    }
    drawGame(context);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

startGame();
