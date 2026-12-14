# When the Mountain Calls — an ASCII Roguelike

![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)
![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/azmulta0129/when-the-mountain-calls/rank.svg)
![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/azmulta0129/when-the-mountain-calls/reward.svg)

An original entry in make.fun's
["When the Mountain Calls: The ASCII Roguelike"](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
bounty on [make.fun](https://make.fun).

An original desktop-browser roguelike drawn entirely in ASCII. One adventurer
(`@`) crosses a seeded mountain pass of **nine connected regions**, one
keyboard turn at a time. Each seed sets **one quest** — recover a relic, break
a curse, or drive out a beast — and a hermit near the trailhead gives a clue
that is always true. What you carry decides how you get past danger, and the
pass is changed when you turn back through it. Death ends the run.

Open `game/index.html` in a desktop browser, or serve it with `node serve.ts` (http://localhost:8080). That is the whole game: a single
self-contained file, no libraries, no external assets, fonts, or network —
it runs offline. Add `?seed=YOURSEED` to the URL, type a seed in the header,
press **N** for a new seed, or **R** to restart the current one.

## How to play

Cross the pass (it winds through regions 1 → 9), complete the quest in the
far regions, then **return alive to the trailhead `<`**. The whole pass is
visible at a glance; only the Lantern Dark and the return fog hide what is
near you.

| Key | Action |
|---|---|
| `WASD` / arrow keys | Move (bump a monster to fight, bump the hermit `H` to talk) |
| `Q E Z C` | Move diagonally |
| `Shift` + move | Run — each step is still a turn, but running stops at danger, items, or a new region |
| `.` / `Space` | Wait (rest on a campfire `f` to heal, while monsters still move) |
| `G` | Pick up what you are standing on |
| `X`, then `1`–`3` | Drop an item (it stays where you leave it) |
| `1`–`3` | Drink a potion in that slot, or inspect other gear |
| `R` / `N` | Restart this seed / new seed |

### Gear is the decision

You have **3 inventory slots** and four kinds of danger:

- **Rope `R`** — cross chasms `~` (including two shortcut passes).
- **Ice axe `/`** — climb steep ice `%`, grip on slippery ice `:` (otherwise
  you slide), +2 damage, more against trolls and the Beast.
- **Lantern `L`** — see far in the Lantern Dark and the return fog; wraiths
  flee its light.
- **Ward amulet `a`** — open curse gates `+`, shrug off curse floors and
  wraiths.
- **Potion `!`** — heal 10, but drinking takes your whole turn.
- **The relic `*`** — takes a slot on the way home. Something may have to be
  left behind.

Four gated shortcuts cut across the winding pass; the long way round always
exists, so no seed and no inventory choice can soft-lock a run — gear makes
the crossing survivable, not merely possible.

### Monsters ask different questions

- **Wolf `w`** — weak alone, hits harder in a pack. Fight from a one-tile
  pass or high ground `^` (+1 damage dealt, −1 taken).
- **Ram `r`** — telegraphs a straight-line charge. Sidestep it, or bait it
  into rock and it stuns itself.
- **Wraith `W`** — barely solid without a lantern or ward (your blows deal
  1); lantern light drives it off. It drifts over chasms and ice.
- **Troll `T`** — hits for 5 but acts only every other turn. Hit, step away,
  repeat.
- **The Beast `B`** — when the seed calls for it: a charging boss at the far
  end of the pass.

The sidebar shows nearby monsters' HP and intent, plus a live "tactical
read" of the current encounter.

### The way back is not the way up

Completing the quest changes the pass behind you: an **avalanche** seals the
curse-gate shortcut home, **fog** swallows the Summit and the Cursed Cairns,
and **monsters migrate** down into regions you already cleared. Keep a slot,
or a potion, for the return.

## Design notes

- **Seeded everything:** quest type and region, pass positions, terrain,
  gear, and monster placement all derive from the seed (shown in the
  header). The same seed always builds the same pass.
- **Guaranteed solvable:** generation retries until all nine regions and the
  objective are reachable with no gear at all, and the avalanche is checked
  so the way home always survives it.
- **Readable at a glance:** one 72×30 ASCII map in a `<pre>`, colour-accented,
  with a nine-region minimap, quest/clue panel, HP and inventory, message
  log, and a full legend.
- **Original work:** written from scratch for this bounty; no forks, ports,
  or third-party code or assets.

## Tests

Headless logic tests (Node, no browser) extract the pure-logic script from
`game/index.html` and verify seed determinism, nine-region connectivity and
solvability across 60 seeds, the true clue, movement/wait/auto-run, combat
(wolf, troll, wraith, ram charge), gear gating (chasm/rope, steep ice/axe,
curse gate/ward, ice slide), inventory limits and swapping, a full
step-by-step walk to quest completion and back home for all three quest
types, the changed pass on return, and death ending the run:

```sh
node test.mjs
```

## License

MIT — see `LICENSE`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` using
the vendored `vendor/makefun-game.ts` library, copied unchanged from
the competition kit:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
