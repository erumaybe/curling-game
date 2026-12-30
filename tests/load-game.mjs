// Loads the game's DOM-free scripts into this Node process, in the page's own order.
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

export function loadGameRules() {
  for (const name of ['config', 'teams', 'grooves', 'physics', 'match', 'calls', 'ai', 'bot']) {
    const url = new URL(`../game/src/${name}.js`, import.meta.url);
    runInThisContext(readFileSync(url, 'utf8'), { filename: `${name}.js` });
  }
}
