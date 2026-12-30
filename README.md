# The Ice Remembers

[![Best curling game](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/erumaybe/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/erumaybe/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A curling game where every stone carves a groove into the ice, and the grooves stay for the whole
match. A stone that enters a groove follows its curve and keeps more of its speed.

![A thrower mid-slide with the stone, sweepers ahead](screenshots/1-thrower-slide.jpg)

## How the ice works

- A stone on clean ice cuts a new groove from the near hog line to where it stops.
- A stone in a groove is steered along it. Slow stones are held, fast ones can jump out.
- Riding a groove wears it down a little. Sweeping during the ride cuts it deeper instead.
- Sweeping beside a groove flattens it, so you can erase the other team's channel.
- A Carve call throws one stone at peel weight to cut a new deep channel. The stone itself can
  never score, so the channel has to be worth the stone.
- A Ride call sends a stone down a channel that is already cut, at less weight, because the groove
  runs faster. The crowd shouts the moment it catches.
- After the last end you see the memory map: every groove still in the ice, and who carved it.

The rest is curling: 8 ends, 8 stones a team, the hammer, the hog line, the free guard zone before
the sixth stone, and up to 2 extra ends if the match is tied.

## Teams

Pick one of six invented teams and an opponent. You play on your own team's rink.

![The six team sheets](docs/team-select.jpg)

| Stat | What it changes |
|---|---|
| ACC | How far a throw strays sideways, and how wide the green zone is on the release meter |
| POW | How hard a struck stone is driven, and the heaviest weight a player can throw |
| SWP | How much farther and straighter a swept stone runs |
| WGT | How far a throw strays long or short |
| STR | How well the skip picks shots, and how true your dashed aiming line is |
| CLU | How much accuracy is lost in the last end or when behind |

Each player has stats too, and they count as much as the team's. A third stone from the same player
in one end is less accurate.

## The players

The thrower slides out of the hack with the stone and rises as it runs away; two sweepers run
ahead of it, brooms in hand, and sweep harder when you hold the button. Every figure is drawn in
team colours, shaded so it reads as a solid body with a shadow on the ice, and the Skip wears gold
trim. A great throw gets a cheer from the thrower; a bad miss gets a slump.

## Calling a shot

Before each throw, pick who throws and one of eight strategies: Draw, Guard, Takeout, Freeze, Raise,
Blank, Ride or Carve. The skip suggests one, and you can ignore it. Then let go while the marker is
on the green.

- Brooms are limited: one meter lasts the whole end, and a late sweep does more than an early one.
- Two or three good throws in a row set your stones on fire, with steadier aim until a bad one.
- Every throw is marked 0 to 4 against its call. The final screen shows shooting percentages for each
  player, and hammer, force and steal efficiency.

## The crowd

![A sweep in progress, and the stands on their feet](screenshots/3-sweep.jpg)

The stands hold fans of both teams and some of neither, and they follow the play:

- They cheer a take-out, a stone riding a groove home, and a draw to the button.
- They hold their heads at a hogged stone or a bad miss.
- They go wild for a team catching fire, a win, and above all a steal.

Everything is drawn and synthesized in code. If the frame rate stays under 32 for two seconds, the
game cuts spectators and ice chips, and nothing else.

## Controls

| | Mouse | Keyboard |
|---|---|---|
| Thrower and strategy | Buttons | 1 to 4, then 5 to 8 |
| Aim and weight | Drag on the ice to your target, or click a weight stop | Arrows, Shift for fine steps |
| Throw | Release the drag, or the Throw Rock button | Enter |
| Let go on green | Click | Space or Enter |
| Curl | Out-turn and In-turn buttons | Q and E |
| Sweep | Hold the button | Hold Space |
| Replay the end | Button | R |
| Fast forward, sound | Buttons | F, M |

Right-click or Esc cancels a drag.

## Run it

```
node serve.ts
```

Then open http://localhost:8080. Add `?bot=1` to watch the self-play bot throw Red.

## Check it

```
node --test tests/rules.test.mjs tests/stats.test.mjs
node tests/bot-runs.mjs 10 1 aurora
node tests/play-check.mjs controls
node tests/play-check.mjs match
node tests/play-check.mjs frames
node tests/take-shots.mjs screenshots
```

The last four need `node serve.ts` running and desktop Chrome installed.
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes the hand-in to `out/`.
