// Full self-play matches, several at once:
// node tests/bot-runs.mjs [matches] [first seed] [home team] [away team or "all"] [workers]
// The bot is the home side. With "all" it meets the other five teams in turn.
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadGameRules } from './load-game.mjs';

function playOne({ seed, home, away }) {
  const started = performance.now();
  try {
    const match = botPlayFullMatch(seed, home, away);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    const { stats, sides } = match;
    const ends = match.ends.map((e) => (e.team ? (e.team === 'red' ? 'H' : 'A') + e.points : '-')).join(' ');
    const threw = sides.red.shooting.map((record) => record.throws).join('/');
    return {
      winner: match.winner, shooting: [teamShooting(sides.red), teamShooting(sides.yellow)],
      line: `seed ${seed} ${home} v ${away}: ${match.winner === 'red' ? 'WON ' : match.winner === 'tie' ? 'TIED' : 'lost'} ${totalScore(match, 'red')}-${totalScore(match, 'yellow')} [${ends}] shooting ${teamShooting(sides.red)}%-${teamShooting(sides.yellow)}%, fires ${sides.red.fires}-${sides.yellow.fires}, throwers ${threw}, rides ${stats.rides.red}+${stats.rides.yellow}, carves ${stats.carves.red}+${stats.carves.yellow}, grooves ${countCarvedGrooves(match.grooves)}, hogged ${stats.hogged}, ${seconds}s`,
    };
  } catch (error) {
    return { winner: null, line: `seed ${seed} ${home} v ${away}: FAILED ${error.stack}` };
  }
}

if (isMainThread) {
  const matches = Number(process.argv[2] ?? 10);
  const firstSeed = Number(process.argv[3] ?? 1);
  const home = process.argv[4] ?? 'aurora';
  const against = process.argv[5] ?? 'all';
  const count = Math.min(matches, Number(process.argv[6] ?? Math.max(1, Math.floor(availableParallelism() / 2))));
  const rivals = against === 'all' ? ['aurora', 'alpine', 'maple', 'highland', 'han', 'sakura'].filter((id) => id !== home) : [against];
  const jobs = Array.from({ length: matches }, (_, i) => ({ seed: firstSeed + i, home, away: rivals[i % rivals.length] }));
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: count }, () => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: true });
    const give = () => (next < jobs.length ? worker.postMessage(jobs[next++]) : worker.postMessage(null));
    worker.on('message', (result) => {
      results.push(result);
      console.log(result.line);
      give();
    });
    worker.on('error', fail);
    worker.on('exit', done);
    give();
  })));
  const tally = (winner) => results.filter((result) => result.winner === winner).length;
  const completed = matches - tally(null);
  const mean = (i) => Math.round(results.reduce((sum, r) => sum + (r.shooting ? r.shooting[i] : 0), 0) / Math.max(1, completed));
  console.log(`${home}: completed ${completed}/${matches}; won ${tally('red')}, lost ${tally('yellow')}, tied ${tally('tie')}; mean shooting ${mean(0)}% to ${mean(1)}%`);
  process.exitCode = completed === matches ? 0 : 1;
} else if (workerData) {
  loadGameRules();
  parentPort.on('message', (job) => {
    if (job === null) parentPort.close();
    else parentPort.postMessage(playOne(job));
  });
}
