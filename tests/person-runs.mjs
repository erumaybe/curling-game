// How does a person fare who follows the skip, picks the classic order, and lets go near the green?
// node tests/person-runs.mjs [matches per team] : ten workers, no sweeping by hand.
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadGameRules } from './load-game.mjs';

function playPerson(seed, home, away, wobble) {
  const match = createMatch(seed, home, away);
  while (match.phase !== 'final') {
    if (match.phase === 'scoring') continueAfterEnd(match);
    else if (teamToThrow(match) === 'yellow') botPlayStone(match, null);
    else {
      const { call } = planShotNow(match, 'red', true);
      const thrower = classicThrower(match);
      const profile = throwProfile(match, 'red', thrower);
      const shot = limitShot(call.shot, profile);
      const intent = readIntent(match, 'red', call.strategy, shot);
      const timing = 0.7 + gaussian(match.random) * wobble;
      throwStone(match, releaseByHand(shot, profile, timing, match.random), thrower, intent);
      while (match.phase === 'slide') stepMatch(match, false);
      match.events.length = 0;
    }
  }
  return match;
}

if (isMainThread) {
  const matches = Number(process.argv[2] ?? 3);
  const jobs = ['aurora', 'maple', 'highland', 'han', 'sakura'].flatMap((home) => [0.05, 0.12].map((wobble) => ({ home, wobble, matches })));
  await Promise.all(jobs.map((job) => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: job });
    worker.on('message', (line) => console.log(line));
    worker.on('error', fail);
    worker.on('exit', done);
  })));
} else if (workerData) {
  loadGameRules();
  const { home, wobble, matches } = workerData;
  const played = Array.from({ length: matches }, (_, i) => playPerson(i + 1, home, 'alpine', wobble));
  const scores = played.map((m) => `${totalScore(m, 'red')}-${totalScore(m, 'yellow')}`).join(' ');
  const shooting = played.map((m) => `${teamShooting(m.sides.red)}%`).join(' ');
  parentPort.postMessage(`${home} v alpine, timing off by ${(wobble * 1300).toFixed(0)} ms: ${scores}, shooting ${shooting}`);
}
