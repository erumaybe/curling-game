# The Ice Remembers

[![Best curling game](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/erumaybe/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/erumaybe/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A curling game where every stone carves a groove into the ice, and the grooves stay for the whole
match. A stone that enters a groove follows its curve and keeps more of its speed.

![A stone riding a groove into the house](screenshots/1-groove-ride.jpg)

## How the ice works

- A stone on clean ice cuts a new groove from the near hog line to where it stops.
- A stone in a groove is steered along it. Slow stones are held, fast ones can jump out.
- Riding a groove wears it down a little. Sweeping during the ride cuts it deeper instead.
- Sweeping beside a groove flattens it, so you can erase the other team's channel.
- After the last end you see the memory map: every groove still in the ice, and who carved it.

The rest is curling: 8 ends, 8 stones a team, the hammer, the hog line, the free guard zone before
the sixth stone, and up to 2 extra ends if the match is tied.

## Controls

| | Mouse | Keyboard |
|---|---|---|
| Aim and weight | Drag from the hack to your target | Arrows, Shift for fine steps |
| Throw | Release | Enter |
| Curl | Out-turn and In-turn buttons | Q and E |
| Sweep | Hold the button | Hold Space |
| Fast forward, sound | Buttons | F, M |

Right-click or Esc cancels a drag.

## Run it

```
node serve.ts
```

Then open http://localhost:8080. Add `?bot=1` to watch the self-play bot throw Red.

## Check it

```
node --test tests/rules.test.mjs
node tests/bot-runs.mjs 10
node tests/play-check.mjs
node tests/take-shots.mjs screenshots
```

The last two need `node serve.ts` running and desktop Chrome installed.
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in to `out/`.
