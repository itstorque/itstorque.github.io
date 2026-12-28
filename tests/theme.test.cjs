const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../resources/theme.js'), 'utf8');
const day = 24 * 60 * 60 * 1000;
const options = [
  { name: 'dark_pistachio', mode: 'dark' },
  { name: 'plum_rose', mode: 'dark' },
  { name: 'default', mode: 'light' },
  { name: 'rosewood', mode: 'light' }
];

function setup(initialCookies = {}, initialTime = 2000000000000) {
  const cookies = new Map(Object.entries(initialCookies));
  let now = initialTime;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const document = {
    documentElement: { dataset: { theme: 'dark_pistachio' } },
    body: {},
    get cookie() { return Array.from(cookies, ([key, value]) => `${key}=${value}`).join('; '); },
    set cookie(value) {
      const [pair] = value.split(';');
      const separator = pair.indexOf('=');
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    },
    getElementById: () => null
  };
  const math = Object.create(Math);
  math.random = () => 0;
  const context = vm.createContext({ document, Date: Clock, Math: math, console: { log() {} }, getComputedStyle: () => ({ getPropertyValue: () => 'dark' }) });
  vm.runInContext(source, context);
  context.get_theme_options = () => options;
  return { context, cookies, document, setTime: value => { now = value; } };
}

test('a first visit chooses a dark theme and records the visit', () => {
  const state = setup();
  assert.equal(state.context.loadTheme(), 'plum_rose');
  assert.equal(state.cookies.get('site_theme'), 'plum_rose');
  assert.equal(state.cookies.get('site_last_visit'), '2000000000000');
});

test('a visit within 24 hours keeps the saved light theme and refreshes the timestamp', () => {
  const state = setup({ site_theme: 'rosewood', site_last_visit: String(2000000000000 - day + 1) });
  assert.equal(state.context.loadTheme(), 'rosewood');
  assert.equal(state.cookies.get('site_last_visit'), '2000000000000');
});

test('exactly 24 hours does not rotate the theme', () => {
  const state = setup({ site_theme: 'rosewood', site_last_visit: String(2000000000000 - day) });
  assert.equal(state.context.loadTheme(), 'rosewood');
});

test('after more than 24 hours a light theme changes to another light theme', () => {
  const state = setup({ site_theme: 'rosewood', site_last_visit: String(2000000000000 - day - 1) });
  assert.equal(state.context.loadTheme(), 'default');
  assert.equal(state.cookies.get('site_theme'), 'default');
});

test('after more than 24 hours a dark theme changes to another dark theme', () => {
  const state = setup({ site_theme: 'plum_rose', site_last_visit: String(2000000000000 - day - 1) });
  assert.equal(state.context.loadTheme(), 'dark_pistachio');
});

test('an unknown theme or invalid visit timestamp falls back to dark mode', () => {
  const state = setup({ site_theme: 'missing', site_last_visit: 'invalid' });
  assert.equal(state.context.loadTheme(), 'plum_rose');
});

test('a removed saved theme falls back to dark pistachio on a recent visit', () => {
  const state = setup({ site_theme: 'blorange', site_last_visit: '1999999999999' });
  assert.equal(state.context.loadTheme(), 'dark_pistachio');
  assert.equal(state.cookies.get('site_theme'), 'dark_pistachio');
});

test('a subsequent visit measures inactivity from the latest page load', () => {
  const now = 2000000000000;
  const state = setup({ site_theme: 'rosewood', site_last_visit: String(now - day + 1) }, now);
  assert.equal(state.context.loadTheme(), 'rosewood');
  state.setTime(now + day - 1);
  assert.equal(state.context.loadTheme(), 'rosewood');
  state.setTime(now + 2 * day);
  assert.equal(state.context.loadTheme(), 'default');
});

test('cookie lookup matches whole names rather than suffixes', () => {
  const state = setup({ other_site_theme: 'rosewood' });
  assert.equal(state.context.readThemeCookie(), 'dark_pistachio');
});

test('the shared color stylesheet applies theme selection colors to every layout', () => {
  const colors = fs.readFileSync(path.join(__dirname, '../resources/css/colors.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const head = fs.readFileSync(path.join(__dirname, '../_includes/head.html'), 'utf8');
  assert.match(head, /{% endif %}\s*<link[^>]+href="\/resources\/css\/colors\.css"/);
  for (const selector of ['::selection', '::-moz-selection']) {
    assert.ok(colors.includes(`${selector} {\n    color: var(--c-font-sel);\n    background-color: var(--c-font-sel-bg);\n}`));
  }
  const themes = [...colors.matchAll(/:root\[data-theme="([^"]+)"\]\s*\{([^}]+)\}/g)];
  assert.ok(themes.length > 0);
  for (const [, theme, declarations] of themes) {
    assert.match(declarations, /--c-font-sel:\s*[^;\s][^;]*;/, `${theme} needs selected text color`);
    assert.match(declarations, /--c-font-sel-bg:\s*[^;\s][^;]*;/, `${theme} needs selection background`);
  }
  const legacy = fs.readFileSync(path.join(__dirname, '../resources/css/main.css'), 'utf8');
  assert.doesNotMatch(legacy, /::(?:-moz-)?selection\s*\{/);
});