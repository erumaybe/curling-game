// Finds seeds whose matches reach the screenshot moments. It runs inside Chrome, because Chrome and
// Node round their maths differently and a seed plays out differently in each.
// node tests/search-shots.mjs <first seed> <last seed> [port]
import { openChrome, openPage } from './chrome.mjs';

function searchOneSeed(seed) {
  const seen = new Map();
  botPlayUntil(createMatch(seed), (match) => {
    for (const name of ['groove', 'takeout', 'sweep']) {
      if (seen.has(name) || !SHOT_MOMENTS[name](match)) continue;
      const { x, y } = match.delivered;
      seen.set(name, `${name} seed ${seed}: end ${match.end}, throw ${match.thrown + 1}, ${stonesInPlay(match)} in play, stone at ${x.toFixed(1)}, ${y.toFixed(1)}`);
    }
    return false;
  });
  return [...seen.values()].join('\n');
}

const [from, to, port = 8080] = process.argv.slice(2).map(Number);
const chrome = await openChrome();
const tab = await openPage(chrome, `http://localhost:${port}/index.html`);
await tab.waitFor("typeof game === 'object' && game.match !== null");
for (let seed = from; seed <= to; seed++) {
  const lines = await tab.read(`(${searchOneSeed})(${seed})`);
  if (lines) console.log(lines);
}
chrome.close();
