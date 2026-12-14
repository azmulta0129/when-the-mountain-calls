// Headless tests for When the Mountain Calls.
// Extracts the pure-logic <script id="game-logic"> from game/index.html and
// exercises it in Node with a CommonJS-style module stub. No browser needed.
// Run: node test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('./game/index.html', import.meta.url), 'utf8');
const match = html.match(/<script id="game-logic">([\s\S]*?)<\/script>/);
assert.ok(match, 'game-logic script block exists');
assert.ok(!/https?:\/\//.test(html), 'no external URLs / CDNs / fonts');
assert.ok(!/<script[^>]+src=/.test(html), 'no external scripts');

const sandbox = { module: { exports: {} }, console };
vm.runInNewContext(match[1], sandbox, { filename: 'game-logic.js' });
const G = sandbox.module.exports;
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

const SEEDS = Array.from({ length: 60 }, (_, i) => 'TEST-' + i);
const dirKey = (dx, dy) =>
  ({ '0,-1':'w','1,-1':'e','1,0':'d','1,1':'c','0,1':'s','-1,1':'z','-1,0':'a','-1,-1':'q' })[dx + ',' + dy];
function walkPath(s, path) {
  for (const [x, y] of path) {
    const dx = Math.sign(x - s.player.x), dy = Math.sign(y - s.player.y);
    assert.ok(dx || dy, 'path step moves');
    G.handleKey(s, dirKey(dx, dy));
    assert.equal(s.player.x, x, 'walked to path x');
    assert.equal(s.player.y, y, 'walked to path y');
    assert.ok(!s.over || s.won, 'did not die walking a cleared path');
  }
}
function clearMonsters(s) { s.monsters.forEach(m => { m.hp = 0; }); }
function findSeedForQuest(type) {
  for (let i = 0; i < 200; i++) {
    const s = G.createGame('QUEST-' + i);
    if (s.quest.type === type) return s;
  }
  throw new Error('no seed found for quest ' + type);
}

/* --- seed determinism --- */
{
  const a = G.createGame('CALLING'), b = G.createGame('CALLING');
  ok(G.snapshot(a) === G.snapshot(b), 'same seed -> identical world');
  const snaps = new Set(SEEDS.slice(0, 20).map(sd => G.snapshot(G.createGame(sd))));
  ok(snaps.size === 20, 'different seeds -> different worlds');
  const c = G.createGame('calling');
  ok(G.snapshot(c) === G.snapshot(a), 'seed is case-insensitive');
}

/* --- nine connected named regions, solvable with no gear, every seed --- */
{
  ok(G.REGIONS.length === 9, 'exactly nine regions');
  ok(new Set(G.REGIONS.map(r => r.name)).size === 9, 'region names unique');
  const questTypes = new Set();
  for (const seed of SEEDS) {
    const s = G.createGame(seed);
    questTypes.add(s.quest.type);
    ok(s.passes.length === 12, seed + ': 8 snake passes + 4 gated shortcuts');
    ok(s.passes.filter(p => !p.gate).length === 8, seed + ': snake route open');
    ok(s.items.length === 7, seed + ': 4 gear + 3 potions placed');
    for (const gear of ['rope', 'axe', 'lantern', 'ward'])
      ok(s.items.some(i => i.type === gear), seed + ': ' + gear + ' findable');
    const reach = G.reachableSet(s, []); // zero gear: gear helps, never mandatory
    for (let r = 0; r < 9; r++) {
      let seen = false;
      for (let y = 0; y < G.H && !seen; y++)
        for (let x = 0; x < G.W; x++)
          if (G.regionIndexAt(x, y) === r && reach.has(x + ',' + y)) { seen = true; break; }
      ok(seen, seed + ': region ' + (r + 1) + ' reachable with no gear');
    }
    ok(G.findPath(s, s.player.x, s.player.y, s.quest.x, s.quest.y, []),
       seed + ': path start -> objective exists');
    ok(G.findPath(s, s.quest.x, s.quest.y, s.exit.x, s.exit.y, []),
       seed + ': path objective -> home exists');
    // ...and still exists after the pass changes on the way back.
    const s2 = G.createGame(seed);
    s2.player.x = s2.quest.x; s2.player.y = s2.quest.y;
    G.triggerBacktrack(s2);
    ok(s2.avalanche && s2.fog && s2.migrated >= 2, seed + ': avalanche + fog + migration fire');
    ok(G.findPath(s2, s2.player.x, s2.player.y, s2.exit.x, s2.exit.y, []),
       seed + ': way home survives the avalanche');
  }
  ok(questTypes.size === 3, 'all three quest types occur across seeds: ' + [...questTypes].join(','));
}

/* --- true clue --- */
{
  for (const seed of SEEDS.slice(0, 10)) {
    const s = G.createGame(seed);
    clearMonsters(s);
    s.player.x = s.hermit.x - 1; s.player.y = s.hermit.y;
    const turn = s.turn;
    G.handleKey(s, 'd'); // bump the hermit
    ok(s.clueKnown, seed + ': hermit gives the clue');
    ok(s.turn === turn, seed + ': talking is free');
    ok(s.clueText.includes(G.REGIONS[s.quest.region].name),
       seed + ': clue names the true objective region');
    ok(s.clueText.includes(G.QUESTS[s.quest.type].verb),
       seed + ': clue names the true quest');
  }
}

/* --- movement, wait, wall bump, auto-run --- */
{
  const s = G.createGame('CALLING');
  clearMonsters(s);
  const x0 = s.player.x;
  G.handleKey(s, 'd');
  ok(s.player.x === x0 + 1 && s.turn === 1, 'move east costs one turn');
  G.handleKey(s, '.');
  ok(s.turn === 2, 'wait costs one turn');
  s.player.x = 22; s.player.y = 25; // west of the border wall x=23 (pass is elsewhere or not)
  if (G.tileAt(s, 23, 25) === '#') {
    const t = s.turn;
    G.handleKey(s, 'd');
    ok(s.player.x === 22 && s.turn === t, 'bumping a wall costs no turn');
  }
  const s2 = G.createGame('CALLING');
  clearMonsters(s2);
  G.handleKey(s2, 'D'); // shift-run east
  ok(s2.player.x > 3 && s2.turn === s2.player.x - 3, 'auto-run moves step by step, a turn each');
}

/* --- combat: bump attack, monster reply, pack, troll timing, wraith, ram --- */
{
  const s = G.createGame('CALLING');
  clearMonsters(s);
  const wolf = { id: 900, type: 'wolf', x: s.player.x + 1, y: s.player.y, hp: 5, maxHp: 5, windup: null, stun: 0 };
  s.monsters.push(wolf);
  G.handleKey(s, 'd'); // bump attack: 3 dmg, wolf replies for 2
  ok(wolf.hp === 2, 'bump attack deals 3');
  ok(s.player.hp === s.player.maxHp - 2, 'adjacent wolf hits back for 2');
  G.handleKey(s, 'd');
  ok(wolf.hp <= 0, 'second hit kills the wolf');

  // Ice axe + high ground damage.
  const s2 = G.createGame('CALLING'); clearMonsters(s2);
  s2.player.inv = ['axe'];
  s2.grid[s2.player.y][s2.player.x] = '^';
  const troll = { id: 901, type: 'troll', x: s2.player.x + 1, y: s2.player.y, hp: 12, maxHp: 12, windup: null, stun: 0 };
  s2.monsters.push(troll);
  G.handleKey(s2, 'd');
  ok(troll.hp === 12 - 7, 'axe + high ground vs troll deals 3+2+1+1=7');

  // Wraith barely solid without lantern/ward; lantern drives it off.
  const s3 = G.createGame('CALLING'); clearMonsters(s3);
  const wraith = { id: 902, type: 'wraith', x: s3.player.x + 1, y: s3.player.y, hp: 6, maxHp: 6, windup: null, stun: 0 };
  s3.monsters.push(wraith);
  G.handleKey(s3, 'd');
  ok(wraith.hp === 5, 'wraith takes only 1 without lantern/ward');
  const s4 = G.createGame('CALLING'); clearMonsters(s4);
  s4.player.inv = ['lantern'];
  const w2 = { id: 903, type: 'wraith', x: s4.player.x + 1, y: s4.player.y, hp: 6, maxHp: 6, windup: null, stun: 0 };
  s4.monsters.push(w2);
  const hpBefore = s4.player.hp;
  G.handleKey(s4, '.');
  ok(s4.player.hp === hpBefore && Math.max(Math.abs(w2.x - s4.player.x), Math.abs(w2.y - s4.player.y)) > 1,
     'lantern makes the wraith flee instead of hitting');

  // Ram telegraphs, then charges; sidestepping dodges it entirely.
  const s5 = G.createGame('CALLING'); clearMonsters(s5);
  s5.player.x = 10; s5.player.y = 25;
  for (let x = 8; x <= 16; x++) s5.grid[25][x] = ',';
  const ram = { id: 904, type: 'ram', x: 13, y: 25, hp: 7, maxHp: 7, windup: null, stun: 0 };
  s5.monsters.push(ram);
  G.handleKey(s5, '.');
  ok(!!ram.windup, 'ram winds up a telegraphed charge');
  const hp5 = s5.player.hp;
  G.handleKey(s5, 'w'); // sidestep north
  ok(s5.player.hp === hp5, 'sidestepping dodges the charge');
  ok(ram.x < 13, 'ram charged past where you stood');
}

/* --- gear gating: chasm/rope, steep/axe, curse gate/ward, ice slide --- */
{
  function gateTest(gateType, gear) {
    const s = G.createGame('CALLING'); clearMonsters(s);
    const pass = s.passes.find(p => p.gate === gateType);
    ok(!!pass, gateType + ' shortcut exists');
    // Stand on a passable neighbour of the gate tile.
    const nb = [[1,0],[-1,0],[0,1],[0,-1]]
      .map(([dx,dy]) => [pass.x+dx, pass.y+dy])
      .find(([x,y]) => G.canEnter(s, x, y, []).ok && !(x === s.hermit.x && y === s.hermit.y));
    s.player.x = nb[0]; s.player.y = nb[1];
    const dx = Math.sign(pass.x - nb[0]), dy = Math.sign(pass.y - nb[1]);
    const t = s.turn;
    G.handleKey(s, dirKey(dx, dy));
    ok(!(s.player.x === pass.x && s.player.y === pass.y) && s.turn === t,
       gateType + ' blocks without ' + gear + ' (no turn spent)');
    s.player.inv = [gear];
    G.handleKey(s, dirKey(dx, dy));
    ok(s.player.x === pass.x && s.player.y === pass.y, gear + ' gets you past the ' + gateType);
  }
  gateTest('chasm', 'rope');
  gateTest('steep', 'axe');
  gateTest('curse', 'ward');

  // Ice slide without an axe; grip with one.
  const s = G.createGame('CALLING'); clearMonsters(s);
  s.player.x = 30; s.player.y = 25;
  s.grid[25][31] = ':'; s.grid[25][32] = '.';
  G.handleKey(s, 'd');
  ok(s.player.x === 32, 'ice slides you an extra tile without an axe');
  const s2 = G.createGame('CALLING'); clearMonsters(s2);
  s2.player.x = 30; s2.player.y = 25; s2.player.inv = ['axe'];
  s2.grid[25][31] = ':'; s2.grid[25][32] = '.';
  G.handleKey(s2, 'd');
  ok(s2.player.x === 31, 'ice axe gives grip: no slide');
}

/* --- inventory limit, swap, drop, potion --- */
{
  const s = G.createGame('CALLING'); clearMonsters(s);
  s.player.inv = ['rope', 'axe', 'potion'];
  s.items.push({ id: 950, type: 'lantern', x: s.player.x, y: s.player.y });
  G.handleKey(s, 'g');
  ok(s.pending === 'swap' && s.player.inv.length === 3, 'full pack forces a swap choice');
  G.handleKey(s, '2'); // swap axe for lantern
  ok(s.player.inv.includes('lantern') && !s.player.inv.includes('axe'), 'swap takes the lantern');
  ok(G.itemsAt(s, s.player.x, s.player.y).some(i => i.type === 'axe'), 'dropped axe stays on the ground');
  ok(s.player.inv.length === 3, 'inventory never exceeds 3');
  G.handleKey(s, 'x'); G.handleKey(s, '1');
  ok(s.player.inv.length === 2, 'drop frees a slot');
  s.player.hp = 10;
  const slot = s.player.inv.indexOf('potion') + 1;
  const t = s.turn;
  G.handleKey(s, String(slot));
  ok(s.player.hp === 20 && s.turn === t + 1, 'potion heals 10 and costs a turn');
}

/* --- full quest completion path, walked step by step, for each quest type --- */
for (const type of ['relic', 'curse', 'beast']) {
  const s = findSeedForQuest(type);
  clearMonsters(s);
  if (type === 'beast') { // revive only the Beast, weakened, at the objective
    const beast = s.monsters.find(m => m.type === 'beast');
    beast.hp = 3;
  }
  s.player.inv = ['axe'];          // grip on ice so the walked path is exact
  s.player.hp = s.player.maxHp = 999; // curse floors cannot stop the proof
  const target = type === 'beast'
    ? (() => { const p = G.findPath(s, s.player.x, s.player.y, s.quest.x, s.quest.y, s.player.inv);
               return p.slice(0, -1); })()  // stop adjacent, then bump
    : G.findPath(s, s.player.x, s.player.y, s.quest.x, s.quest.y, s.player.inv);
  ok(target && target.length > 20, type + ': long path to the objective exists');
  walkPath(s, target);
  if (type === 'beast') {
    const beast = s.monsters.find(m => m.type === 'beast');
    const dx = Math.sign(beast.x - s.player.x), dy = Math.sign(beast.y - s.player.y);
    G.handleKey(s, dirKey(dx, dy));
  }
  ok(s.quest.done, type + ': objective completed');
  ok(s.backtrack && s.avalanche && s.fog && s.migrated >= 2,
     type + ': pass changed for the way back (avalanche/fog/migration)');
  if (type === 'relic') ok(s.player.inv.includes('relic'), 'relic occupies a slot on the way home');
  clearMonsters(s); // migration already asserted; this walk proves the path, not combat
  const home = G.findPath(s, s.player.x, s.player.y, s.exit.x, s.exit.y, s.player.inv);
  ok(home, type + ': path home exists after the change');
  walkPath(s, home);
  ok(s.won && s.over, type + ': reaching the trailhead wins the run');
  const turn = s.turn;
  G.handleKey(s, 'd');
  ok(s.turn === turn, type + ': no moves after the run ends');
}

/* --- death ends the run --- */
{
  const s = G.createGame('CALLING'); clearMonsters(s);
  s.player.hp = 2;
  s.monsters.push({ id: 960, type: 'wolf', x: s.player.x + 1, y: s.player.y, hp: 5, maxHp: 5, windup: null, stun: 0 });
  G.handleKey(s, '.');
  ok(s.over && !s.won && s.player.hp === 0, 'lethal damage ends the run');
  ok(s.banner && s.banner.kind === 'death', 'death screen is shown');
  const px = s.player.x;
  G.handleKey(s, 'a');
  ok(s.player.x === px, 'the dead do not move');
  G.handleKey(s, 'r');
  ok(!s.over && s.player.hp === s.player.maxHp && s.turn === 0, 'R restarts the same seed');
  G.handleKey(s, 'n', 'FRESH-SEED');
  ok(s.seed === 'FRESH-SEED' && !s.over, 'N starts a new seed');
}

/* --- darkness / fog sight rules --- */
{
  const s = G.createGame('CALLING');
  ok(G.sightRadius(s, 36, 14) === 2, 'Lantern Dark: sight 2 without a lantern');
  s.player.inv = ['lantern'];
  ok(G.sightRadius(s, 36, 14) === 7, 'Lantern Dark: sight 7 with a lantern');
  const s2 = G.createGame('CALLING');
  ok(G.sightRadius(s2, 11, 4) === 99, 'Summit is clear on the way up');
  G.triggerBacktrack(s2);
  ok(G.sightRadius(s2, 11, 4) === 3, 'Summit is fogged on the way back');
}

console.log('PASS — ' + checks + ' checks, 60 seeds swept, all 3 quests walked to a win.');
