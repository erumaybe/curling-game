// Plays the served game in real Chrome with real mouse and keyboard events, and measures frames.
// node tests/play-check.mjs <controls|match|frames> [port]
// "controls" and "match" may run side by side; run "frames" alone, or the number means nothing.
import { openChrome, openPage, sleep } from './chrome.mjs';

const part = process.argv[2] ?? 'controls';
const port = Number(process.argv[3] ?? 8080);
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${part}] ${name}${detail === '' ? '' : `: ${detail}`}`);
};
const browser = await openChrome({ headless: part !== 'frames' });
const page = await openPage(browser, `http://localhost:${port}/index.html?seed=7`);
const tap = async (key, code) => { await page.key(key, code, true); await page.key(key, code, false); };
const click = async (x, y) => { await page.mouse('mousePressed', x, y); await page.mouse('mouseReleased', x, y); };
const ready = () => page.waitFor('canAim() && game.plan !== null');

async function letGoOnGreen(press) {
  await page.waitFor('game.release !== null && game.release.time > 0.64 || game.match.phase === "slide"');
  await press();
}

async function averageFrames(seconds) {
  return page.send('Runtime.evaluate', {
    expression: `new Promise((done) => { const gaps = []; const t0 = performance.now(); let last = t0;
      const count = (t) => { gaps.push(t - last); last = t;
        if (t - t0 <= ${seconds * 1000}) return requestAnimationFrame(count);
        gaps.sort((a, b) => a - b);
        done({ fps: gaps.length / (t - t0) * 1000, slow: gaps[Math.floor(gaps.length * 0.99)], worst: gaps[gaps.length - 1] }); };
      requestAnimationFrame(count); })`,
    awaitPromise: true, returnByValue: true,
  }).then((answer) => answer.result.value);
}
const frameText = ({ fps, slow, worst }) => `${fps.toFixed(1)} fps, 99% of frames under ${slow.toFixed(0)} ms, worst ${worst.toFixed(0)} ms`;

async function openMatch() {
  await page.waitFor("typeof game === 'object' && game.match !== null");
  await click(160, 610);
  check('Play opens the team select', await page.read("game.screen === 'teams'"));
  await sleep(100);
  await click(950, 420);
  check('clicking a team sheet picks Han Sweepers', await page.read('TEAMS[game.pick.home].id') === 'han');
  await sleep(50);
  await click(860, 660);
  check('clicking a crest picks the opponent', await page.read('TEAMS[game.pick.away].id') === 'highland');
  await tap('ArrowRight', 'ArrowRight');
  check('the arrow keys change the team', await page.read('TEAMS[game.pick.home].id') === 'sakura');
  await sleep(50);
  await click(1134, 652);
  check('Take the ice starts the match with both teams', await page.read("game.screen === 'play' && TEAM_NAMES.red === 'Sakura Draw' && TEAM_NAMES.yellow === 'Highland Blaze'"));
}

async function checkControls() {
  check('the match opens with the flight over the sheet', await page.read("isIntro() && camera.mode === 'intro'"));
  await tap('m', 'KeyM');
  await sleep(200);
  check('M mutes everything', await page.read('sound.muted && sound.master.gain.value < 0.01'));
  await tap('m', 'KeyM');
  await sleep(200);
  check('M again brings the sound back', await page.read('!sound.muted && sound.master.gain.value > 0.8'));
  await click(1212, 694);
  check('the sound button mutes too', await page.read('sound.muted'));
  await click(1212, 694);
  await ready();
  check('the rival threw first, the home side has the hammer', await page.read("game.match.thrown === 1 && game.match.hammer === 'red'"));
  check('the classic thrower and the skip\'s call are set', await page.read('game.thrower === 0 && game.strategy === game.plan.call.strategy'));
  await sleep(50);
  await click(1100, 276);
  check('one click picks the thrower', await page.read('game.thrower === 3'));
  await click(1200, 331);
  check('one click picks the strategy and moves the aim', await page.read("game.strategy === 'guard' && input.aim.x < 121"), await page.read('nameWeight(aimToShot(input.aim).reach)'));
  await tap('2', 'Digit2');
  check('number keys pick too', await page.read('game.thrower === 1'));
  await tap('q', 'KeyQ');
  const before = await page.read('input.aim.y');
  await page.key('ArrowUp', 'ArrowUp', true);
  await sleep(300);
  await page.key('ArrowUp', 'ArrowUp', false);
  check('Q and the arrows aim', await page.read(`input.aim.curl === -1 && input.aim.y < ${before} - 0.2`));
  await tap('Enter', 'Enter');
  check('Enter starts the release meter', await page.read('game.release !== null'));
  await letGoOnGreen(() => tap(' ', 'Space'));
  check('letting go on green throws accurately', await page.read("game.match.phase === 'slide' && game.match.thrower === 1 && game.match.delivered.shot.accuracy >= 7"), `accuracy ${await page.read('game.match.delivered.shot.accuracy')}`);
  await page.waitFor('canSweep(game.match)');
  await page.key(' ', 'Space', true);
  await sleep(700);
  check('holding Space sweeps and empties the meter', await page.read('game.match.sweeping && game.match.sides.red.brooms.left < SWEEP.feetPerEnd'), `${await page.read('Math.round(game.match.sides.red.brooms.left / SWEEP.feetPerEnd * 100)')} left`);
  await page.key(' ', 'Space', false);
  await sleep(100);
  check('letting go stops the brooms', await page.read('!game.match.sweeping'));
  await page.waitFor('game.match.delivered.x > 17');
  check('the thrower slides out with the stone and stops', await page.read('game.match.throwerStop !== null && game.match.throwerStop.x === 15'));
  check('the skip calls the weight', await page.read('game.words !== null'), await page.read("game.words ? game.words.text : ''"));
  await page.waitFor("game.match.phase === 'aim' && game.settle > 0");
  await sleep(60);
  await click(906, 519);
  check('Next Throw Rock moves on', await page.read('game.settle <= 0'));

  await ready();
  await click(200, 300);
  check('a click without a drag does not throw', await page.read("game.match.phase === 'aim' && game.release === null"));
  await click(1198, 524);
  check('the In-turn button works', await page.read('input.aim.curl === 1'));
  await page.mouse('mousePressed', 37, 646);
  for (let i = 1; i <= 12; i++) await page.mouse('mouseMoved', 37 + i * 52, 646 - i * 26);
  check('dragging moves the aim', await page.read('input.dragging && input.aim.x > 110'), JSON.stringify(await page.read('input.aim')));
  await page.mouse('mouseReleased', 661, 334);
  check('releasing the drag starts the meter', await page.read('game.release !== null'));
  await letGoOnGreen(() => click(500, 300));
  check('a click lets go', await page.read("game.match.phase === 'slide'"));
  await page.waitFor('canSweep(game.match)');
  await page.mouse('mousePressed', 500, 300);
  await sleep(400);
  check('holding the mouse sweeps', await page.read('game.match.sweeping'));
  await page.mouse('mouseReleased', 500, 300);
  await ready();
  await tap('Enter', 'Enter');
  await page.waitFor("game.match.phase === 'slide'", 5000);
  check('missing the green costs accuracy', await page.read('game.match.delivered.shot.accuracy <= 3'), `accuracy ${await page.read('game.match.delivered.shot.accuracy')}`);

  // Carve is always on the panel: cut a channel, then ride it on the next turn.
  await ready();
  await click(1198, 441);
  check('Carve is always on the panel, at peel weight', await page.read("game.strategy === 'carve' && game.plan.byStrategy.carve.shot.reach === 205"), await page.read('`plan reach ${game.plan.byStrategy.carve.shot.reach}`'));
  await tap('Enter', 'Enter');
  await letGoOnGreen(() => tap(' ', 'Space'));
  await page.waitFor("game.match.phase === 'slide'", 5000);
  check('a carve throw cuts a channel and runs through the house', await page.read('game.match.delivered.carveDeep'), await page.read('`x=${Math.round(game.match.delivered.x)}`'));
  await ready();
  check('a ride is offered once the channel is cut', await page.read('game.plan.byStrategy.ride !== undefined'));
  await click(1084, 441);
  check('one click picks the ride', await page.read("game.strategy === 'ride'"));
}

async function throwUntil(done, ms) {
  for (const stop = Date.now() + ms; Date.now() < stop && !(await page.read(done)); await sleep(25)) {
    if (await page.read('canAim() && game.plan !== null || game.release !== null && game.release.time > 0.66')) await tap('Enter', 'Enter');
  }
}

async function checkMatch() {
  await tap('f', 'KeyF');
  await throwUntil("game.match.phase === 'scoring'", 90000);
  check('a whole end by keyboard reaches the score', await page.read('game.match.ends.length === 1'), await page.read("`${game.match.lastEnd.team} ${game.match.lastEnd.points}`"));
  check('the crowd answers the score', await page.read("game.match.lastEnd.team === null || crowd.mood.kind !== 'calm'"), await page.read("`${crowd.mood.kind}, ${crowd.mood.words}`"));
  check('the counted stones are kept for numbering', await page.read('game.match.lastEnd.counting.length === game.match.lastEnd.points'));
  check('the replay has the deciding stone', await page.read("game.match.lastEnd.highlights.some((h) => h.title === 'The deciding stone' || h.title === 'The steal')"));
  await tap('r', 'KeyR');
  await sleep(400);
  check('R plays the replay', await page.read('game.replay !== null && game.replay.view.stones.length > 0'));
  await tap('Enter', 'Enter');
  await tap('Enter', 'Enter');
  check('the next end keeps the grooves and refills the brooms', await page.read('game.match.end === 2 && game.match.grooves.grooves.length > 3 && game.match.sides.red.brooms.left === SWEEP.feetPerEnd'));

  // Skip ahead with the self-play bot to the last stones of the last end, then play on by hand.
  await page.read(`(() => { resetTurn(); const m = game.match;
    while (!(m.end === 8 && m.thrown === 11)) { if (m.phase === 'scoring') continueAfterEnd(m); else botPlayStone(m, null); } })()`);
  for (let i = 0; i < 6 && !(await page.read("game.match.phase === 'final'")); i++) {
    await throwUntil("game.match.phase === 'scoring'", 60000);
    await sleep(100);
    await tap('Enter', 'Enter');
    await sleep(100);
  }
  check('the match ends on the final screen', await page.read("game.match.phase === 'final' && hud.memoryMap !== null"), await page.read("game.match.winner + ' ' + totalScore(game.match, 'red') + '-' + totalScore(game.match, 'yellow')"));
  check('every player has a shooting record', await page.read('game.match.sides.red.shooting.every((r) => r.throws > 0)'), await page.read("game.match.sides.red.shooting.map((r) => shootingPercent(r) + '%').join(' ')"));
  await sleep(100);
  await click(1140, 142);
  check('Play again starts on fresh ice', await page.read('game.match.end === 1 && game.match.grooves.grooves.length === 0'));
}

async function checkFrames() {
  await ready();
  check('aiming, first end', true, frameText(await averageFrames(4)));
  await page.read(`(() => { resetTurn(); const m = game.match;
    while (!(m.end === 8 && m.thrown === 8)) { if (m.phase === 'scoring') continueAfterEnd(m); else botPlayStone(m, null); } })()`);
  await page.read("game.botThrowsForHuman = true; 'on'");
  await page.waitFor("game.match.phase === 'slide'", 15000);
  const late = await averageFrames(20);
  check('eighth end, every groove in the ice: thinking, sliding, sweeping, cuts', late.fps > 25, frameText(late));
  // The heaviest picture there is: everybody jumping, with a new swirl, confetti and chips each second.
  await page.read("window.party = setInterval(() => { goWild('red', 'STEAL!'); startSwirl('red', 1); strikeStones({ x: 126, y: 0, force: 22 }); }, 1000); 1");
  const party = await averageFrames(8);
  await page.read('clearInterval(window.party); 1');
  check('the whole crowd wild, with every effect at once', party.fps > 25, frameText(party));
  // Not a pass or a fail: the cut exists for this. The numbers above mean less if it was made.
  check('crowd and particle quality at the end of the run', true, `quality ${await page.read('fx.quality')} of 2, ${await page.read('crowd.near.length')} seats round the ice`);
}

try {
  await openMatch();
  const loaded = page.requests.length;
  await ({ controls: checkControls, match: checkMatch, frames: checkFrames })[part]();
  check('no page errors', page.errors.length === 0, page.errors.join('; '));
  check('no request after loading, and only to this server', page.requests.length === loaded && page.requests.every((url) => url.startsWith(`http://localhost:${port}/`) || url.startsWith('data:')), `${loaded} files`);
} catch (error) {
  check('the run finished', false, `${error.message} ${page.errors.join('; ')}`);
}
browser.close();
console.log(`[${part}] ${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
