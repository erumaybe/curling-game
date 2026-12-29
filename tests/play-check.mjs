// Plays the served game in real Chrome with real mouse and keyboard events, and measures frames.
// node tests/play-check.mjs [port] [folder for pictures]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openChrome, openPage, sleep } from './chrome.mjs';

const port = Number(process.argv[2] ?? 8080);
const folder = process.argv[3];
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : `: ${detail}`}`);
};
const browser = await openChrome({ headless: false });
const page = await openPage(browser, `http://localhost:${port}/index.html?seed=7`);
const picture = async (name) => folder && writeFileSync(join(folder, `${name}.jpg`), await page.jpeg(85));
const tap = async (key, code) => { await page.key(key, code, true); await page.key(key, code, false); };

async function averageFrames(seconds) {
  return page.send('Runtime.evaluate', {
    expression: `new Promise((done) => { let n = 0; let worst = 0; const t0 = performance.now(); let last = t0;
      const count = (t) => { n++; worst = Math.max(worst, t - last); last = t;
        if (t - t0 > ${seconds * 1000}) done({ fps: n / (t - t0) * 1000, worst }); else requestAnimationFrame(count); };
      requestAnimationFrame(count); })`,
    awaitPromise: true, returnByValue: true,
  }).then((answer) => answer.result.value);
}
const frameText = ({ fps, worst }) => `${fps.toFixed(1)} fps, worst frame ${worst.toFixed(0)} ms`;

try {
  await page.waitFor("typeof game === 'object' && game.match !== null");
  await sleep(500);
  await picture('title');
  await page.mouse('mousePressed', 160, 610);
  await page.mouse('mouseReleased', 160, 610);
  check('clicking Play starts a match', await page.read("game.screen === 'play'"));
  const loaded = page.requests.length;

  await page.waitFor('canAim()');
  check('the computer threw first, Red has the hammer', await page.read("game.match.thrown === 1 && game.match.hammer === 'red'"));
  await tap('q', 'KeyQ');
  const before = await page.read('input.aim.y');
  await page.key('ArrowUp', 'ArrowUp', true);
  await sleep(300);
  await page.key('ArrowUp', 'ArrowUp', false);
  check('Q and the arrows aim', await page.read(`input.aim.curl === -1 && input.aim.y < ${before} - 0.3`));
  await picture('aim');
  await tap('Enter', 'Enter');
  check('Enter throws', await page.read("game.match.phase === 'slide' && game.match.delivered.team === 'red'"));
  await page.waitFor('canSweep(game.match)');
  await page.key(' ', 'Space', true);
  await sleep(900);
  check('holding Space sweeps', await page.read('game.match.sweeping && game.match.brushMarks.length > 5'));
  await page.key(' ', 'Space', false);
  await sleep(100);
  check('letting go stops the brooms', await page.read('!game.match.sweeping'));

  await page.waitFor('canAim()');
  await page.mouse('mousePressed', 120, 280 + 48);
  await page.mouse('mouseReleased', 120, 280 + 48);
  check('a click without a drag does not throw', await page.read("game.match.phase === 'aim'"));
  await page.mouse('mousePressed', 1180, 228);
  await page.mouse('mouseReleased', 1180, 228);
  check('the In-turn button works', await page.read('input.aim.curl === 1'));
  await page.mouse('mousePressed', 37, 646);
  for (let i = 1; i <= 12; i++) await page.mouse('mouseMoved', 37 + i * 52, 646 - i * 26);
  check('dragging from the hack moves the aim', await page.read('input.dragging && input.aim.x > 110'), JSON.stringify(await page.read('input.aim')));
  await page.mouse('mouseReleased', 661, 334);
  check('releasing throws', await page.read("game.match.phase === 'slide'"));
  await page.waitFor('canSweep(game.match)');
  await page.mouse('mousePressed', 500, 300);
  await sleep(400);
  check('holding the mouse sweeps', await page.read('game.match.sweeping'));
  await page.mouse('mouseReleased', 500, 300);
  await page.waitFor('canAim()');
  check('frames while sliding and thinking (early)', true, frameText(await averageFrames(3)));

  await tap('f', 'KeyF');
  while (await page.read("game.match.end === 1 && game.match.phase !== 'scoring'")) {
    if (await page.read('canAim()')) await tap('Enter', 'Enter');
    await sleep(60);
  }
  check('a whole end by keyboard reaches the score', await page.read('game.match.ends.length === 1'), JSON.stringify(await page.read('game.match.lastEnd')));
  await sleep(300);
  await picture('end-summary');
  await tap('Enter', 'Enter');
  check('the next end keeps the grooves', await page.read('game.match.end === 2 && game.match.stones.length === 0 && game.match.grooves.grooves.length > 5'));
  await tap('f', 'KeyF');

  // Skip ahead with the self-play bot to the last stones of the last end, then play on by hand.
  await page.read(`(() => { resetTurn(); const m = game.match;
    while (!(m.end === 8 && m.thrown === 10)) { if (m.phase === 'scoring') continueAfterEnd(m); else botPlayStone(m, null); } })()`);
  check('frames in the eighth end, with every groove in the ice', true, frameText(await averageFrames(12)));
  await tap('f', 'KeyF');
  for (const stop = Date.now() + 90000; Date.now() < stop && await page.read("game.match.phase !== 'final'"); await sleep(60)) {
    if (await page.read("canAim() || game.match.phase === 'scoring'")) await tap('Enter', 'Enter');
  }
  check('the match ends on the memory map', await page.read("game.match.phase === 'final' && hud.memoryMap !== null"), await page.read("game.match.winner + ' ' + totalScore(game.match, 'red') + '-' + totalScore(game.match, 'yellow')"));
  await picture('final');
  await page.mouse('mousePressed', 1140, 142);
  await page.mouse('mouseReleased', 1140, 142);
  check('Play again starts on fresh ice', await page.read("game.match.end === 1 && game.match.grooves.grooves.length === 0"));
  check('no page errors', page.errors.length === 0, page.errors.join('; '));
  check('no request after loading, and only to this server', page.requests.length === loaded && page.requests.every((url) => url.startsWith(`http://localhost:${port}/`) || url.startsWith('data:')), `${loaded} files`);
} catch (error) {
  check('the run finished', false, `${error.message} ${page.errors.join('; ')}`);
}
browser.close();
console.log(`${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
