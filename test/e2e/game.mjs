// The whole game in headless Chrome, driven the way a player does it: with keys. Shared by tools/tour.mjs and the tests in this folder.
//
//   const game = await openGame({ width: 1280, height: 720 });
//   await game.screen('title'); await game.tap('Enter'); ...
//   await game.close();
//
// Only two things are not done with keys: looking at what is on the screen (window.__clash.app), and making time run faster while a match is being
// played to its end (window.__clash.step).
import { launch } from '../../tools/lib/chrome.mjs';
import { startServer } from '../../tools/lib/serve.mjs';

export const rest = ms => new Promise(done => setTimeout(done, ms));
/** The list that has the keys: the options of the training panel lie on top of the match without being a screen. */
const LIST = '(__clash.app.top.panel?.options ?? __clash.app.top)';
const MENU = ['modeSelect', 'training', 'howToPlay', 'viewer', 'settings'];

export async function openGame({ width = 1280, height = 720, query = '', args = [] } = {}) {
  const server = await startServer(), browser = await launch({ width, height, args });
  try {
    const page = await browser.newPage();
    await page.goto(`${server.url}index.html${query}`);
    await page.waitFor('window.ready');
    return new Game(page, async () => { await browser.close(); await server.close(); }, server.url);
  } catch (err) { await browser.close(); await server.close(); throw err; }
}

export class Game {
  constructor(page, close, url) { this.page = page; this.close = close; this.url = url; this.seed = 0; }
  get problems() { return this.page.problems; }
  eval(js) { return this.page.eval(js); }
  top() { return this.page.eval('__clash.app.top?.name ?? ""'); }

  /** Wait until a screen is up and the curtain is open. @returns {Promise<number>} milliseconds that took */
  async screen(name, timeout = 40000) {
    const start = performance.now();
    await this.page.waitFor(`__clash.app.top?.name === '${name}' && !__clash.app.wipe.active && !__clash.app.loading`, timeout, `the screen "${name}" (now: ${await this.top()})`);
    return performance.now() - start;
  }
  /** Press and release a key, then give the game the time of a few frames. */
  async tap(code, times = 1) { for (let i = 0; i < times; i++) { await this.page.tap(code, 50); await rest(70); } }

  /** Move the focus down the list until it is on the widget with this label. */
  async focus(label, key = 'ArrowDown') {
    for (let i = 0; i < 40; i++) {
      if (await this.eval(`${LIST}.current?.label ?? ''`) === label) return;
      await this.tap(i < 20 ? key : 'ArrowRight');
    }
    throw new Error(`Nothing called "${label}" can be reached with the keys on ${await this.top()}`);
  }

  async toMenu() {
    if (await this.top() === 'title') { await rest(700); await this.tap('Enter'); }
    await this.screen('menu');
  }
  /** Open an entry of the main menu. */
  async choose(screen) {
    for (let i = 0; i < 8 && await this.eval('__clash.app.top.widgets.indexOf(__clash.app.top.current)') !== MENU.indexOf(screen); i++) await this.tap('ArrowDown');
    await this.tap('Enter');
    return this.screen(screen);
  }

  /** Mode select: pick the mode and go on. `stocks`: how many, set with the keys. */
  async mode(id, { stocks } = {}) {
    for (let i = 0; i < 4 && await this.eval('__clash.app.top.rules.mode') !== id; i++) await this.tap('ArrowRight');
    if (stocks) {
      await this.focus('Stocks');
      for (let i = 0; i < 8; i++) { const now = await this.eval('__clash.app.top.rules.stocks'); if (now === stocks) break; await this.tap(now > stocks ? 'ArrowLeft' : 'ArrowRight'); }
      for (let i = 0; i < 4 && await this.eval('"label" in __clash.app.top.current && __clash.app.top.current.label === "Stocks"'); i++) await this.tap('ArrowUp');
    }
    await this.tap('Enter');
    await this.screen('charSelect');
  }

  /**
   * Character select: everybody gets a fighter, with keys. `picks`: ids, in the order of the places; what is missing stays as it is.
   * @param {string[]} picks @param {{ shot?: (name: string) => Promise<void>, colors?: number[] }} [o]
   */
  async fighters(picks = [], { shot, colors = [] } = {}) {
    for (let n = 0; n < 8; n++) {
      const state = await this.eval('(() => { const { line } = __clash.app.top, lead = line.lead, i = line.target(lead); return { ready: line.ready, i, pick: line.slots[i]?.pick, color: line.slots[i]?.color }; })()');
      if (state.ready || state.i < 0) break;
      for (let k = 0; k < 8 && picks[state.i] && await this.eval(`__clash.app.top.line.slots[${state.i}].pick`) !== picks[state.i]; k++) await this.tap('ArrowRight');
      for (let k = 0; k < 4 && colors[state.i] !== undefined && await this.eval(`__clash.app.top.line.slots[${state.i}].color`) !== colors[state.i]; k++) await this.tap('ArrowDown');
      await this.tap('Enter');
      await rest(120);
    }
    await this.page.waitFor('__clash.app.top.line.ready && __clash.app.top.readyAt && __clash.app.top.t - __clash.app.top.readyAt > 30', 8000, 'everybody to be ready');
    await shot?.('ready');
    await this.tap('Enter');
    return this.screen('stageSelect');
  }

  /** Stage select: go to a stage by id and start. @returns {Promise<number>} milliseconds until the match is on the screen */
  async stage(id) {
    for (let i = 0; i < 6 && await this.eval('document.hidden ? "" : __clash.app.top.index') !== ['sunspire', 'observatory', 'foundry', 'lantern'].indexOf(id); i++) await this.tap('ArrowRight');
    await this.tap('Enter');
    return this.screen('match');
  }

  /** Into a match without the menus, for tests that are about the match. Afterwards the clock only moves with step(). */
  async direct(config) {
    await this.screen('title');
    await this.eval(`__clash.app.go('match', { config: ${JSON.stringify(config)} }, { wipe: false })`);
    await this.screen('match');
    await this.step(0);
  }
  step(n) { return this.eval(`__clash.step(${n})`); }

  /** Let the match run to its end as fast as the machine allows. Humans stand still. @returns {Promise<number>} ticks of play */
  async finish() {
    const ticks = await this.eval(`(async () => {
      const { app } = __clash, { session } = app.top; let n = 0;
      while (app.top?.name === 'match' && !app.wipe.active && n < 60000) { __clash.step(60); n += 60; await new Promise(r => setTimeout(r)); }
      __clash.play();
      return session.match.clock;
    })()`);
    await this.screen('results');
    return ticks;
  }

  /** From the results back to the main menu. */
  async leaveResults() {
    await this.page.waitFor('__clash.app.top.t > 20', 5000, 'the results');
    if (await this.eval('__clash.app.top.counting')) await this.tap('Enter'); // shows all numbers at once
    await this.focus('New fighters'); await this.focus('Main menu', 'ArrowRight');
    await this.tap('Enter');
    await this.screen('menu');
  }
}
