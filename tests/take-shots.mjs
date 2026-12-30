// Takes the shots listed in shots.json from the running game: node tests/take-shots.mjs <folder> [port]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openChrome, openPage, sleep } from './chrome.mjs';

const folder = process.argv[2] ?? 'screenshots';
const port = process.argv[3] ?? 8080;
// A list such as groove:16:maple:han,call:3:aurora:highland tries out other moments instead.
const tryouts = process.argv[4];
const shots = tryouts
  ? tryouts.split(',').map((entry) => {
    const [shot, seed, home, away] = entry.split(':');
    return { name: `${shot}-${seed}-${home}.jpg`, query: `?shot=${shot}&seed=${seed}&home=${home}&away=${away}` };
  })
  : JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
mkdirSync(folder, { recursive: true });
const browser = await openChrome();
await Promise.all(shots.map(async ({ name, query }) => {
  const page = await openPage(browser, `http://localhost:${port}/index.html${query}`);
  await page.waitFor("document.title.startsWith('shot ')", 100000);
  await sleep(500);
  // The entry allows 256 KiB a picture; full stands need a little more squeezing than bare ice.
  let quality = 88;
  let image = await page.jpeg(quality);
  while (image.length > 250000 && quality > 60) image = await page.jpeg(quality -= 3);
  writeFileSync(join(folder, name), image);
  const moment = await page.read('({ title: document.title, screen: game.screen, end: game.match?.end, thrown: game.match?.thrown, call: game.match?.lastCall?.label })');
  console.log(name, image.length, 'bytes', JSON.stringify(moment), page.errors.join('; '));
}));
browser.close();
