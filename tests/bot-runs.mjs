// Full self-play matches, one line each: node tests/bot-runs.mjs [matches] [first seed]
import { loadGameRules } from './load-game.mjs';

loadGameRules();
const matches = Number(process.argv[2] ?? 10);
const firstSeed = Number(process.argv[3] ?? 1);
const wins = { red: 0, yellow: 0, tie: 0 };
let completed = 0;
for (let seed = firstSeed; seed < firstSeed + matches; seed++) {
  const started = performance.now();
  try {
    const match = botPlayFullMatch(seed);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    completed++;
    wins[match.winner]++;
    const { stats } = match;
    const line = match.ends.map((e) => (e.team ? e.team[0] + e.points : '-')).join(' ');
    console.log(`seed ${seed}: ${match.winner} ${totalScore(match, 'red')}-${totalScore(match, 'yellow')} in ${match.ends.length} ends [${line}] ${seconds}s | grooves ${countCarvedGrooves(match.grooves)}, rides ${stats.rides.red}+${stats.rides.yellow}, longest ${stats.longestRide.feet.toFixed(0)} ft, scored through ${stats.scoredThroughGroove.red}+${stats.scoredThroughGroove.yellow}, erased ${match.grooves.erasedFeet} ft, hogged ${stats.hogged}`);
  } catch (error) {
    console.log(`seed ${seed}: FAILED ${error.stack}`);
  }
}
console.log(`completed ${completed}/${matches}; red (bot) ${wins.red}, yellow (computer) ${wins.yellow}, tied ${wins.tie}`);
process.exitCode = completed === matches ? 0 : 1;
