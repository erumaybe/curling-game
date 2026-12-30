// The self-play bot: it plays both sides with the computer skip, through the same rules and the
// same physics steps as a person, with no drawing. The tests, the title backdrop and shots.js use it.

const SWEEP_CALL_TICKS = 24;

// A skip's call, thrown by the player it names with that player's own scatter.
function throwCalledShot(match, call) {
  const team = teamToThrow(match);
  match.lastCall = call;
  const intent = readIntent(match, team, call.strategy, call.shot, call.label);
  const profile = throwProfile(match, team, call.thrower);
  throwStone(match, releaseWithError(call.shot, profile, match.random, team === 'red' ? 1 : RIVAL_SLACK), call.thrower, intent);
}

// Throws one stone and lets it slide. `watch(match)` may return true to stop mid-slide.
function botPlayStone(match, watch) {
  const { call } = planShotNow(match, teamToThrow(match), false);
  throwCalledShot(match, call);
  let sweeping = false;
  for (let tick = 0; match.phase === 'slide'; tick++) {
    if (tick % SWEEP_CALL_TICKS === 0) sweeping = decideSweep(match, call);
    stepMatch(match, sweeping);
    if (watch && match.phase === 'slide' && watch(match)) return true;
    if (tick > 6000) throw new Error('bot: a stone never stopped');
  }
  match.events.length = 0;
  return false;
}

function botPlayUntil(match, watch) {
  while (match.phase !== 'final') {
    if (match.phase === 'scoring') continueAfterEnd(match);
    else if (botPlayStone(match, watch)) return true;
  }
  return false;
}

// Plays on until a turn, before its throw, that `wanted(match)` accepts.
function botPlayToTurn(match, wanted) {
  while (match.phase !== 'final') {
    if (match.phase === 'scoring') continueAfterEnd(match);
    else if (wanted(match)) return true;
    else botPlayStone(match, null);
  }
  return false;
}

function botPlayFullMatch(seed, homeId, awayId) {
  const match = createMatch(seed, homeId, awayId);
  botPlayUntil(match, null);
  return match;
}

// A few plain draws on clean ice, enough to show what the sheet remembers.
function botCarveDemoIce(seed) {
  const match = createMatch(seed);
  const targets = [[126, 0.2, 1], [124.5, -2.8, -1], [126.6, 0.1, 1], [122, 3, -1], [127.5, -1.4, 1], [116, 1.2, 1], [125, 2.6, 1]];
  for (const [x, y, curl] of targets) {
    throwStone(match, aimShotAt(x, y, x, curl));
    while (match.phase === 'slide') stepMatch(match, false);
  }
  match.events.length = 0;
  return match;
}
