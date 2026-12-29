// Takes the shots listed in shots.json from the running game: node tests/take-shots.mjs <folder> [port]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openChrome, openPage, sleep } from './chrome.mjs';

const folder = process.argv[2] ?? 'screenshots';
const port = process.argv[3] ?? 8080;
const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
mkdirSync(folder, { recursive: true });
const browser = await openChrome();
await Promise.all(shots.map(async ({ name, query }) => {
  const page = await openPage(browser, `http://localhost:${port}/index.html${query}`);
  await page.waitFor("document.title.startsWith('shot ')", 100000);
  await sleep(500);
  const image = await page.jpeg(88);
  writeFileSync(join(folder, name), image);
  const moment = await page.read('({ title: document.title, end: game.match.end, thrown: game.match.thrown, call: game.match.lastCall.label })');
  console.log(name, image.length, 'bytes', JSON.stringify(moment), page.errors.join('; '));
}));
browser.close();
