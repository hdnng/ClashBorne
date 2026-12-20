// Boot: wire the services together, register the screens, show the title.
//
// URL switches for tests and screenshots:
//   ?screen=menu        start on another registered screen
//   ?manual             the clock stands still until window.__clash.step(n) is called
//   ?fonts=Impact       replace the system fonts, to check the fallbacks
//   ?sim=300            play that many bot matches at full speed and show the balance report, see src/game/simPage.js
// `window.ready` turns true when the first screen is up.
import { App } from './ui/app.js';
import { settings } from './ui/settings.js';
import { overrideFonts } from './ui/theme.js';
import { input } from './input/index.js';
import { loadKeyboardLayout } from './input/labels.js';
import { audio } from './audio/index.js';
import { connect } from './ui/links.js';
import { TitleScreen } from './ui/screens/title.js';
import { MenuScreen } from './ui/screens/menu.js';
import { SettingsScreen } from './ui/screens/settings.js';
import { ControlsScreen } from './ui/screens/controls.js';
import { PauseScreen } from './ui/screens/pause.js';
import { DialogScreen } from './ui/screens/dialog.js';
import { ViewerScreen } from './ui/screens/viewer.js';
import { ModeSelectScreen } from './ui/screens/modeSelect.js';
import { CharSelectScreen, TrainingSelectScreen } from './ui/screens/charSelect.js';
import { StageSelectScreen } from './ui/screens/stageSelect.js';
import { ResultsScreen } from './ui/screens/results.js';
import { HowToPlayScreen } from './ui/screens/howToPlay.js';
import { MatchScreen } from './game/matchScreen.js';

const query = new URLSearchParams(location.search);
if (query.has('fonts')) overrideFonts(query.get('fonts'));

input.attach(window);
const app = new App({ world: document.getElementById('world'), ui: document.getElementById('ui'), input, settings, audio });
app.register({ title: TitleScreen, menu: MenuScreen, settings: SettingsScreen, controls: ControlsScreen, pause: PauseScreen, dialog: DialogScreen, viewer: ViewerScreen });
app.register({
  modeSelect: ModeSelectScreen, charSelect: CharSelectScreen, training: TrainingSelectScreen, stageSelect: StageSelectScreen, match: MatchScreen,
  results: ResultsScreen, howToPlay: HowToPlayScreen,
});

/** Test hook, also used by tools/record.mjs: exact stepping, whatever the machine is doing. */
window.__clash = {
  app,
  step(n = 1) { app.loop.setManual(true); app.loop.step(n); },
  play() { app.loop.setManual(false); },
};
if (query.has('manual')) app.loop.setManual(true);

loadKeyboardLayout().then(changed => { if (changed) app.invalidate(); });
connect().then(() => app.invalidate());

app.go(query.get('screen') ?? 'title', {}, { wipe: false });
app.wipe.startClosed(); // the curtain opens on the first screen
app.start();
if (query.has('manual')) app.loop.step(1);
window.ready = true;
if (query.has('sim')) import('./game/simPage.js').then(page => page.openSim(app, { n: Number(query.get('sim')) || 300, seed: Number(query.get('seed')) || 1 }));
