// Pictures of every screen for a quick look, several pages at once: node tests/look.mjs <folder> [port]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openChrome, openPage, sleep } from './chrome.mjs';

const folder = process.argv[2];
const port = process.argv[3] ?? 8080;
mkdirSync(folder, { recursive: true });
const browser = await openChrome();

async function look(name, query, steps) {
  const page = await openPage(browser, `http://localhost:${port}/index.html${query}`);
  const picture = async (label) => writeFileSync(join(folder, `${label}.jpg`), await page.jpeg(85));
  try {
    await page.waitFor("typeof game === 'object' && game.match !== null || document.title === 'shot ready'", 90000);
    await steps(page, picture);
  } catch (error) {
    console.log(`${name}: ${error.message}`);
  }
  if (page.errors.length) console.log(`${name}: ${page.errors.slice(0, 3).join(' | ')}`);
}
const still = (name, query) => look(name, query, async (page, picture) => {
  await page.waitFor("document.title.startsWith('shot ')", 90000);
  await sleep(300);
  await picture(name);
});

await Promise.all([
  look('title', '?seed=3', async (page, picture) => { await sleep(300); await picture('title'); }),
  still('teams', '?shot=teams&home=maple&away=sakura'),
  still('call', '?shot=call&seed=2&home=sakura&away=highland'),
  still('final', '?shot=final&seed=4&home=han&away=maple'),
  look('turns', '?seed=3&home=highland&away=alpine', async (page, picture) => {
    await page.read("pressConfirm(); pressConfirm(); 'on'");
    await sleep(500);
    await picture('wide');
    await page.waitFor("game.match.phase === 'slide' && game.words !== null");
    await picture('slide');
    await page.waitFor('canAim() && game.plan !== null');
    await page.read("game.match.sides.red.heat = 100; pressConfirm(); 'on'");
    await sleep(800);
    await picture('release');
    await page.waitFor("game.match.phase === 'slide' && game.match.delivered.x > 60");
    await picture('fire');
    await page.waitFor("game.match.phase === 'aim' && game.settle > 0");
    await picture('report');
    await page.waitFor('canAim()');
    await page.read(`(() => { resetTurn(); const m = game.match; while (m.thrown < 15) botPlayStone(m, null); return 1; })()`);
    await page.waitFor("canAim() && game.plan !== null");
    await page.read("pressConfirm(); game.release.time = 0.7; pressConfirm(); 'on'");
    await page.waitFor('game.match.delivered.x > 70');
    await picture('last-stone');
    await page.waitFor('game.replay !== null');
    await sleep(1200);
    await picture('replay');
    await page.waitFor("game.replay === null && game.match.phase === 'scoring'");
    await sleep(500);
    await picture('count');
  }),
]);
browser.close();
