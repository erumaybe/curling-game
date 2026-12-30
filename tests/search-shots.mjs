// Finds seeds whose matches reach the screenshot moments. It runs inside Chrome, because Chrome and
// Node round their maths differently and a seed plays out differently in each. Six tabs share the work.
// node tests/search-shots.mjs <first seed> <last seed> <home> <away> [port]
import { openChrome, openPage } from './chrome.mjs';

function searchOneSeed(seed, home, away) {
  const seen = new Map();
  const match = createMatch(seed, home, away);
  const note = (name) => {
    if (seen.has(name)) return;
    const { x, y } = match.delivered;
    seen.set(name, `${name} seed ${seed}: end ${match.end}, throw ${match.thrown + 1}, ${stonesInPlay(match)} in play, ${match.delivered.team} stone at ${x.toFixed(1)}, ${y.toFixed(1)}${match.delivered.onFire ? ', on fire' : ''}`);
  };
  let crowd = 0;
  while (match.phase !== 'final') {
    if (match.phase === 'scoring') {
      continueAfterEnd(match);
      continue;
    }
    if (match.delivered && isCallMoment(match)) note('call');
    if (match.end >= 2) crowd = Math.max(crowd, stonesInPlay(match));
    botPlayStone(match, () => {
      for (const name of ['groove', 'takeout', 'sweep', 'slide']) if (!seen.has(name) && SHOT_MOMENTS[name](match)) note(name);
      return false;
    });
  }
  seen.set('final', `final seed ${seed}: ${match.winner} ${totalScore(match, 'red')}-${totalScore(match, 'yellow')}, most stones in play ${crowd}`);
  return [...seen.values()].join('\n');
}

const [from, to] = process.argv.slice(2, 4).map(Number);
const [home = 'aurora', away = 'maple', port = 8080] = process.argv.slice(4);
const chrome = await openChrome();
let next = from;
await Promise.all(Array.from({ length: Math.min(6, to - from + 1) }, async () => {
  const tab = await openPage(chrome, `http://localhost:${port}/index.html?shot=teams`);
  await tab.waitFor("document.title === 'shot ready'");
  while (next <= to) {
    const seed = next++;
    console.log(await tab.read(`(${searchOneSeed})(${seed}, '${home}', '${away}')`));
  }
}));
chrome.close();
