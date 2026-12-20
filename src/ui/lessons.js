// The eight pages of How to Play: what they say, which buttons they show, and what happens in the window. How scripts work: director.js.
//
//   tab, title, text, tip    words
//   keys                     rows of buttons: { any: [...] } lights up with any of them, { all: [...] } when all are held. 'side' is left or right.
//                            neutral: only without a direction
//   picture                  'scale' or 'arena': a drawing below the buttons
//   hero, foe                { charId, weapon?, color? }. `needs`: moves the weapon must have, or the hero fights bare-handed
//   stocks                   shows them on the cards. Default: endless
//   view(d)                  where the camera looks: [x, y, zoom]. Default: both fighters
//   zones                    show the lines that cost a stock
//   script(d)                plays once, then the page starts over
import { IN, ST } from '../sim/constants.js';
import { EV } from '../sim/events.js';
import { canAct } from '../sim/fighter.js';
import { spawnDrop } from '../sim/items.js';

const hero = { charId: 'sorrel', weapon: 'blade' }, foe = { charId: 'veyra', weapon: 'blade' };
/** A partner who is not needed on this page. */
const alone = { ...foe, away: true };

const toward = d => (d.foe.x >= d.hero.x ? 'right' : 'left');

/** As soon as the hero is free: a short hop toward the victim, and strike on the way up. That is what makes the string guaranteed. */
function* follow(d) {
  yield* d.until(() => canAct(d.hero), 'free after the hit');
  const dir = toward(d);
  d.down(dir); d.down('jump'); yield; d.up('jump');
  yield* d.until(() => !d.hero.grounded, 'in the air');
  yield* d.tap('light', 4);
  yield* d.hit(0, 40);
  d.up(dir);
}

/** An item falls next to the hero, from closer than usual: nobody wants to watch it fall for two seconds. */
function drop(d, kind, what, x) {
  const it = spawnDrop(d.match, kind, what, x);
  if (it) it.y = it.py = -330;
  return it;
}

export const LESSONS = [
  {
    tab: 'Move', title: 'Find your feet', hero, foe: alone,
    text: 'Hold a direction to walk, and a moment later you run. Tap it twice, or press Dash, to burst forward. You can jump once from the ground and twice more in the air.',
    tip: 'Let go of Jump early for a short hop.',
    keys: [{ any: ['left', 'right'], label: 'Walk and run' }, { all: ['dash'], label: 'Dash' }, { all: ['jump'], label: 'Jump, three times' }, { all: ['down'], label: 'Drop through a ledge, fall fast' }],
    view: d => [d.hero.x * 0.8 + 30, Math.min(-140, d.hero.y * 0.7 - 80), 1.24],
    *script(d) {
      d.place(d.hero, -470, { face: 1 });
      d.say('Walk'); yield* d.wait(16);
      d.down('right');
      yield* d.until(() => d.hero.state === ST.RUN, 'running');
      d.say('Run');
      yield* d.until(() => d.hero.x > -150, 'half way');
      d.say('Dash'); yield* d.tap('dash', 4);
      yield* d.until(() => d.hero.x > 235, 'below the ledge');
      d.up('right');
      yield* d.ready(); yield* d.wait(8);
      d.say('Jump'); yield* d.tap('jump', 12);
      yield* d.until(() => d.hero.grounded && d.hero.y < -100, 'on the ledge'); yield* d.wait(22);
      d.say('Drop through'); yield* d.tap('down', 5);
      yield* d.until(() => d.hero.grounded && d.hero.y === 0, 'back on the floor'); yield* d.wait(20);
      d.down('left');
      d.say('Jump'); yield* d.tap('jump', 12);
      for (const n of ['Again', 'And again']) {
        yield* d.until(() => d.hero.vy > -3, 'peak');
        d.say(n); yield* d.tap('jump', 10);
      }
      yield* d.until(() => d.hero.vy > -2, 'last peak');
      d.up('left');
      d.say('Fall fast'); yield* d.tap('down', 6);
      yield* d.ready(); yield* d.wait(50);
    },
  },
  {
    tab: 'Damage', title: 'No health bars', hero, foe, needs: ['slight'],
    text: 'Every hit adds to your damage. It never knocks you out by itself, but the higher it is, the further the next hit sends you. White is fresh, dark red is nearly gone.',
    tip: 'The same attack, three times: look how far it carries.',
    keys: [{ all: ['side', 'light'], label: 'Side light attack' }], picture: 'scale',
    view: d => [Math.max(-200, Math.min(420, (d.hero.x + Math.min(d.foe.x, 900)) / 2)), -150, 1.06],
    *script(d) {
      d.place(d.hero, -430, { face: 1 }); d.place(d.foe, -330, { face: -1, damage: 0 });
      for (const [damage, word] of [[0, 'Fresh'], [75, 'Later'], [150, 'Much later']]) {
        if (damage) {
          yield* d.age(d.foe, damage);
          yield* d.reach(d.foe.x, 104);
        }
        d.say(word); yield* d.wait(26);
        yield* d.chord(['right', 'light']);
        yield* d.hit();
        d.pace = 0.3; yield* d.wait(4); d.pace = 1;
        yield* d.until(() => d.foe.state === ST.KO || (d.foe.grounded && canAct(d.foe) && Math.abs(d.foe.vx) < 0.5), 'landed', 200);
        yield* d.wait(18);
      }
      yield* d.wait(40);
    },
  },
  {
    tab: 'Strings', title: 'One thing leads to another', hero, foe, needs: ['nlight', 'slight', 'dlight', 'sair', 'nair'],
    text: 'Light attacks are quick, and the direction you hold picks the move. Down light pops people up: jump after them and hit again before they can do anything about it.',
    tip: 'A string is a true combo when the victim never gets to move.',
    keys: [{ all: ['light'], neutral: true, label: 'Neutral light' }, { all: ['side', 'light'], label: 'Side light' }, { all: ['down', 'light'], label: 'Down light, the launcher' }, { all: ['jump'], label: 'Follow them into the air' }],
    view: d => [(d.hero.x + d.foe.x) / 2, Math.min(-130, (d.hero.y + d.foe.y) / 2 - 90), 1.4], combo: true,
    *script(d) {
      const close = function* (gap) { // walk up to the partner again, and look at him
        yield* d.calm(200); yield* d.until(() => d.foe.combo.hits === 0, 'a new string', 60); d.foe.damage = 0;
        yield* d.reach(d.foe.x, gap); yield* d.turn(d.foe.x);
        yield* d.wait(14);
      };
      d.place(d.hero, -300, { face: 1 }); d.place(d.foe, -216, { face: -1, damage: 0 });
      d.say('Neutral'); yield* d.wait(20); yield* d.tap('light'); yield* d.hit(); yield* d.wait(20);
      yield* close(88); d.say('Side'); yield* d.chord([toward(d), 'light']); yield* d.hit(); yield* d.wait(26);
      for (let i = 0; i < 2; i++) {
        yield* close(72);
        d.say('Down'); yield* d.wait(6); yield* d.chord(['down', 'light'], 4); yield* d.hit();
        d.say('Hop after them'); yield* follow(d);
        d.say('Side');
        if (i) { d.pace = 0.35; yield* d.wait(5); d.pace = 1; } // the second time in slow motion
        yield* d.wait(24);
      }
      yield* d.calm(200); yield* d.wait(20);
    },
  },
  {
    tab: 'Signatures', title: 'Say it louder', hero, foe, needs: ['nsig', 'ssig', 'dsig'],
    text: 'Heavy attacks on the ground are signatures: slow, strong, and different for every fighter and weapon. Hold the button to charge, for up to a second. They are how stocks are taken.',
    tip: 'A signature that misses leaves you wide open.',
    keys: [{ all: ['side', 'heavy'], label: 'Side signature' }, { all: ['heavy'], neutral: true, label: 'Neutral. Hold it to charge' }, { all: ['down', 'heavy'], label: 'Down signature' }],
    view: d => [(d.hero.x + Math.max(-700, Math.min(700, d.foe.x))) / 2, Math.min(-150, (d.hero.y + d.foe.y) / 2 - 100), 1.16],
    *script(d) {
      const close = function* (gap) { yield* d.calm(260); d.foe.damage = 0; yield* d.reach(d.foe.x, gap); yield* d.turn(d.foe.x); yield* d.wait(14); };
      d.place(d.hero, -430, { face: 1 }); d.place(d.foe, -344, { face: -1, damage: 0 });
      d.say('Side'); yield* d.wait(22); yield* d.chord([toward(d), 'heavy'], 3); yield* d.hit();
      yield* close(84);
      d.say('Hold'); d.down(toward(d)); d.down('heavy'); yield; yield; d.up('left'); d.up('right');
      yield* d.event(EV.CHARGE, e => e.stage === 'full', 110);
      d.say('Let go'); d.up('heavy'); yield* d.hit();
      d.pace = 0.35; yield* d.wait(5); d.pace = 1;
      yield* close(-40);                                       // past the partner: the next ones send him back toward the middle
      d.say('Neutral'); yield* d.tap('heavy', 3); yield* d.hit(0, 60);
      yield* close(56);
      d.say('Down'); yield* d.chord(['down', 'heavy'], 3); yield* d.hit(0, 60);
      yield* d.calm(260); yield* d.wait(16);
    },
  },
  {
    tab: 'Dodge', title: 'Not today', hero, foe, needs: ['nlight', 'dlight'],
    text: 'Dodge on the spot, or hold a direction to slip away. For a moment nothing can touch you. In the air you have one dodge until you land, get hit or cling to a wall.',
    tip: 'Dodge on the spot in the air, then attack: up there you get your ground moves.',
    keys: [{ all: ['dodge'], neutral: true, label: 'Dodge on the spot' }, { all: ['side', 'dodge'], label: 'Slip past. After a hit: chase' }, { all: ['jump'], label: 'Jump' }, { all: ['light'], label: 'Hit back' }],
    view: d => [(d.hero.x + d.foe.x) / 2, Math.min(-130, d.hero.y * 0.5 - 110), 1.36],
    *script(d) {
      d.place(d.hero, -60, { face: 1 }); d.place(d.foe, 12, { face: -1, damage: 0 });
      d.say('On the spot'); yield* d.wait(24);
      d.foeDown('left'); yield; yield* d.foePress('light', 3); d.foeUp('left'); // the swing comes ...
      yield* d.tap('dodge', 4);                                               // ... and finds nobody
      yield* d.until(() => canAct(d.hero), 'out of the dodge');
      d.say('Hit back'); yield* d.tap('light', 4); yield* d.hit(0, 40);
      d.say('Chase'); yield* d.until(() => canAct(d.hero), 'free');
      yield* d.chord([toward(d), 'dodge'], 4);
      yield* d.calm(200); yield* d.wait(62);                                   // the dodge needs a moment to come back
      d.place(d.foe, d.foe.x, { face: Math.sign(d.hero.x - d.foe.x) || -1 });
      d.say('Slip past'); yield* d.reach(d.foe.x, 84); yield* d.until(() => d.hero.dodgeCd === 0, 'dodge is back', 200);
      const way = toward(d);
      yield* d.foePress('light', 3); yield* d.chord([way, 'dodge'], 4);
      yield* d.ready(); yield* d.wait(60);
      d.say('Jump'); yield* d.until(() => d.hero.dodgeCd === 0, 'dodge is back', 200); yield* d.tap('jump', 12);
      yield* d.until(() => d.hero.vy > -6, 'up there');
      d.say('Stop in the air'); yield* d.tap('dodge', 4);
      d.say('Ground move'); yield* d.chord(['down', 'light'], 4);
      yield* d.ready(); yield* d.wait(40);
    },
  },
  {
    tab: 'Items', title: 'Things fall from the sky', hero: { ...hero, weapon: '' }, foe, needs: ['slight'],
    text: 'Glowing Echoes become one of your two weapons when you pick them up. Throw a weapon in any direction, or catch one that flies at you. Gadgets work the same way.',
    tip: 'With empty hands, weapons come first. A thrown one can be picked up again.',
    keys: [{ all: ['pickup'], label: 'Pick up, and throw' }, { all: ['side', 'light'], label: 'Use it' }, { any: ['up', 'left', 'down', 'right'], label: 'Aim the throw' }],
    view: d => [Math.max(-260, Math.min(260, (d.hero.x + d.foe.x) / 2)), -160, 1.1],
    *script(d) {
      d.place(d.hero, -330, { face: 1 }); d.place(d.foe, 210, { face: -1, damage: 0 });
      d.hero.lastWeapon = 'bow';                               // an Echo becomes the other one of the two
      drop(d, 'weapon', 'echo', -140);
      d.say('An Echo'); yield* d.event(EV.ITEM_LAND);
      yield* d.reach(-140, 24);
      d.say('Pick up'); yield* d.tap('pickup', 4); yield* d.event(EV.PICKUP, e => e.id === 0, 60); yield* d.wait(30);
      yield* d.reach(d.foe.x, 100);
      d.say('Use it'); yield* d.chord(['right', 'light']); yield* d.hit(0, 60);
      yield* d.calm(200); yield* d.reach(d.foe.x - 290); yield* d.wait(8);
      d.say('Throw'); yield* d.chord([toward(d), 'pickup'], 4);
      yield* d.hit(0, 90); yield* d.calm(200);
      const bomb = drop(d, 'gadget', 'bomb', Math.max(-150, Math.min(150, d.hero.x - 130))); // between the ledges
      d.say('A gadget'); yield* d.event(EV.ITEM_LAND, e => e.what === 'bomb');
      yield* d.reach(bomb?.x ?? d.hero.x, 24);
      yield* d.tap('pickup', 4); yield* d.event(EV.PICKUP, e => e.id === 0, 60); yield* d.wait(20);
      yield* d.reach(d.foe.x, 340);                            // the thrown weapon lies further on, and would be picked up instead
      d.say('Tar Bomb'); yield* d.chord([toward(d), 'pickup'], 4);
      yield* d.event(EV.GADGET, e => e.phase === 'explode', 260);
      yield* d.calm(260); yield* d.wait(20);
    },
  },
  {
    tab: 'Recover', title: 'The way back', hero, foe: alone, needs: ['recovery'],
    text: 'Off the stage is not out of the match. Use your jumps, then the recovery attack: heavy in the air, once. Hold toward the side of the stage to cling to it, and jump off the wall.',
    tip: 'A wall jump gives the recovery back, and clinging the dodge.',
    keys: [{ all: ['jump'], label: 'Jumps, and off the wall' }, { all: ['heavy'], label: 'Recovery attack, in the air' }, { any: ['left'], label: 'Hold toward the wall to cling' }],
    view: d => [Math.max(470, d.hero.x * 0.5 + 280), Math.max(-120, Math.min(150, d.hero.y * 0.6 - 20)), 0.98],
    *script(d) {
      const h = d.hero;
      d.place(h, 1010, { y: 90, vx: 5, vy: 2, face: -1 });
      d.say('Far out'); yield* d.wait(12);
      d.down('left');
      yield* d.until(() => h.y > 270, 'deep enough');
      d.say('Jump'); yield* d.tap('jump', 10);
      yield* d.until(() => h.vy > 5 && h.y > 290, 'falling again');
      d.say('Jump'); yield* d.tap('jump', 10);
      yield* d.until(() => h.vy > 3 || h.state === ST.WALL, 'and again');
      if (h.state !== ST.WALL) { d.say('Recovery'); yield* d.tap('heavy', 5); }
      yield* d.until(() => h.state === ST.WALL, 'at the wall');
      d.say('Cling'); yield* d.wait(34);
      d.say('Wall jump'); yield* d.tap('jump', 8);
      yield* d.until(() => h.vy > 0, 'peak');
      d.say('Recovery'); yield* d.tap('heavy', 5);             // the wall jump has given it back
      yield* d.until(() => h.grounded || h.state === ST.WALL, 'home', 130);
      d.up('left'); yield* d.ready(h, 90);
      d.say('Home again'); yield* d.wait(56);
    },
  },
  {
    tab: 'Win', title: 'Last one standing', hero, foe, needs: ['ssig'], stocks: 2, zones: true,
    text: 'Leave the arena on any of its four sides and you lose a stock. After a knockout you float in on a shard and cannot be hurt for two seconds. Whoever has stocks left at the end wins.',
    tip: 'When time runs out, stocks decide, then damage.',
    keys: [{ all: ['side', 'heavy'], label: 'Send them over the line' }], picture: 'arena',
    view: () => [474, -175, 0.76],
    *script(d) {
      d.place(d.hero, 330, { face: 1 }); d.place(d.foe, 418, { face: -1, damage: 168 });
      const strike = function* () {
        d.down('right'); yield; d.down('heavy'); yield* d.until(() => (d.hero.move?.charge ?? 0) > 24, 'charged', 60); d.up('heavy'); d.up('right');
        yield* d.hit(0, 60);
      };
      d.say('Two stocks'); yield* d.wait(30);
      yield* strike();
      yield* d.event(EV.KO, e => e.id === 1, 160);
      d.say('One left'); d.pace = 0.4; yield* d.wait(14); d.pace = 1;
      yield* d.event(EV.RESPAWN, e => e.id === 1, 160);
      d.say('Back, and untouchable'); yield* d.wait(40);
      yield* d.foePress('down', 3);
      yield* d.until(() => d.foe.grounded && canAct(d.foe), 'foe landed', 200);
      d.foe.damage = 0; yield* d.age(d.foe, 182, 40);
      d.place(d.hero, d.foe.x - 92, { face: 1 }); if (d.hero.x < 240) { d.place(d.foe, 418, { face: -1 }); d.place(d.hero, 330, { face: 1 }); }
      yield* d.until(() => d.foe.invuln === 0, 'touchable', 160);
      d.say('Again'); yield* strike();
      yield* d.event(EV.KO, e => e.id === 1, 160);
      d.say('That is the match'); d.pace = 0.4; yield* d.wait(16); d.pace = 1;
      yield* d.wait(140);
    },
  },
];

/** Is a row of buttons pressed? `side` stands for left or right. */
export function lit(row, bits) {
  const on = key => (key === 'side' ? (bits & (IN.LEFT | IN.RIGHT)) !== 0 : (bits & IN[key.toUpperCase()]) !== 0);
  if (row.neutral && bits & (IN.LEFT | IN.RIGHT | IN.UP | IN.DOWN)) return false;
  return row.all ? row.all.every(on) : row.any.some(on);
}
