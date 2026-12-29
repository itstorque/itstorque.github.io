const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../resources/theme.js'), 'utf8');
const pickerSource = fs.readFileSync(path.join(__dirname, '../resources/theme-picker.js'), 'utf8');
const colorsSource = fs.readFileSync(path.join(__dirname, '../resources/css/colors.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');
const day = 24 * 60 * 60 * 1000;
const options = [
  { name: 'dark_pistachio', mode: 'dark' },
  { name: 'plum_rose', mode: 'dark' },
  { name: 'default', mode: 'light' },
  { name: 'rosewood', mode: 'light' }
];

function setup(initialCookies = {}, initialTime = 2000000000000, settings = {}) {
  const cookies = new Map(Object.entries(initialCookies));
  const cookieWrites = [];
  const themeOptions = [...options, { name: 'duck_mode', mode: 'light' }];
  let now = initialTime;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  function eventTarget() {
    const listeners = new Map();
    return {
      addEventListener(type, listener) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(listener);
      },
      dispatchEvent(event) {
        if (!event.target) event.target = this;
        for (const listener of listeners.get(event.type) || []) listener.call(this, event);
        return true;
      },
      emit(type, properties = {}) { this.dispatchEvent({ type, ...properties }); }
    };
  }
  function element(tagName = 'div') {
    const attributes = new Map();
    const classes = new Set();
    return Object.assign(eventTarget(), {
      tagName,
      hidden: false,
      children: [],
      className: '',
      classList: {
        add: value => classes.add(value),
        remove: value => classes.delete(value),
        contains: value => classes.has(value)
      },
      setAttribute: (name, value) => attributes.set(name, String(value)),
      getAttribute: name => attributes.get(name) ?? null,
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      contains(target) { return this === target || this.children.some(child => child.contains(target)); },
      querySelector(selector) { return this.children.find(child => `.${child.className}` === selector) || null; },
      focus() {
        document.activeElement = this;
        this.emit('focus');
      }
    });
  }
  const elements = Object.fromEntries([
    'next_theme', 'theme_swap_indicator', 'theme-picker', 'theme-picker-toggle',
    'theme-menu', 'theme-mode-toggle', 'code_rouge_styling_light', 'code_rouge_styling_dark'
  ].map(id => [id, element()]));
  elements['theme-picker'].hidden = true;
  elements['theme-menu'].hidden = true;
  elements['theme-picker'].append(elements['theme-picker-toggle'], elements['theme-menu']);
  const sunIcon = element('svg');
  sunIcon.className = 'mode-sun';
  const moonIcon = element('svg');
  moonIcon.className = 'mode-moon';
  elements['theme-mode-toggle'].append(sunIcon, moonIcon);
  const document = {
    ...eventTarget(),
    documentElement: { dataset: { theme: 'dark_pistachio' } },
    body: {},
    activeElement: null,
    styleSheets: [{
      href: 'https://itstorque.com/resources/css/colors.css',
      cssRules: themeOptions.map(({ name, mode }) => ({
        selectorText: `:root[data-theme="${name}"]`,
        style: { getPropertyValue: property => property === '--code-theme' ? mode : '' }
      }))
    }],
    get cookie() { return Array.from(cookies, ([key, value]) => `${key}=${value}`).join('; '); },
    set cookie(value) {
      cookieWrites.push(value);
      const [pair] = value.split(';');
      const separator = pair.indexOf('=');
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    },
    getElementById: id => elements[id] || null,
    createElement: element
  };
  function storage(initial = {}) {
    const values = new Map(Object.entries(initial));
    return {
      getItem(key) {
        if (settings.blockedStorage) throw new Error('Storage unavailable');
        return values.get(key) ?? null;
      },
      setItem(key, value) {
        if (settings.blockedStorage) throw new Error('Storage unavailable');
        values.set(key, String(value));
      }
    };
  }
  const localStorage = storage(settings.local);
  const sessionStorage = storage(settings.session);
  const math = Object.create(Math);
  math.random = () => 0;
  const context = vm.createContext({
    document, Date: Clock, Math: math, console: { log() {} }, localStorage, sessionStorage,
    performance: { getEntriesByType: () => [{ type: settings.navigationType || 'navigate' }] },
    css_color_stylesheet: false, css_stylesheet_counter: 0, CSS_STYLESHEET_COUNTER_SWITCH: Infinity,
    CustomEvent: class {
      constructor(type, properties) { this.type = type; Object.assign(this, properties); }
    },
    getComputedStyle: () => ({
      getPropertyValue: () => themeOptions.find(option => option.name === document.documentElement.dataset.theme)?.mode || 'dark'
    }),
    setTimeout: () => 1,
    clearTimeout() {}
  });
  context.window = context;
  vm.runInContext(source, context);
  return {
    context, cookies, cookieWrites, document, elements, localStorage, sessionStorage, sunIcon, moonIcon,
    startPicker: () => vm.runInContext(pickerSource, context),
    setTime: value => { now = value; }
  };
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

function optionButton(state, theme) {
  const label = theme.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  const button = state.elements['theme-menu'].children.find(item => item.children[0].textContent === label);
  assert.ok(button, `${label} should be available`);
  return button;
}

function assertNormalMenuOptions(state) {
  const actual = Array.from(state.elements['theme-menu'].children, button => button.children[0].textContent).sort();
  const expected = options.map(option => option.name.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())).sort();
  assert.deepEqual(actual, expected);
}

test('Duck Mode stays secret even after the normal three-roll picker unlock', () => {
  const state = setup();
  state.startPicker();
  assert.equal(state.elements['theme-picker'].hidden, true);
  assert.equal(state.context.get_themes().includes('duck_mode'), false);
  for (let roll = 0; roll < 3; roll += 1) state.elements.next_theme.emit('click');
  assert.equal(state.elements['theme-picker'].hidden, false);
  assert.equal(state.context.is_duck_mode_unlocked(), false);
  state.elements['theme-picker-toggle'].emit('click');
  assert.equal(state.elements['theme-menu'].children.length, options.length);
  assert.equal(state.context.get_theme_options().some(option => option.name === 'duck_mode'), false);
});

test('window.activateDuckMode activates and persists Duck Mode, revealing a synchronized picker', () => {
  const state = setup();
  state.startPicker();
  assert.equal(typeof state.context.window.activateDuckMode, 'function');
  assert.equal(state.context.window.activateDuckMode(), 'duck_mode');
  assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
  assert.equal(state.cookies.get('site_theme'), 'duck_mode');
  assert.equal(state.cookies.get('site_duck_unlocked'), '1');
  assert.equal(state.elements['theme-picker'].hidden, false);
  assert.equal(state.elements['theme-mode-toggle'].getAttribute('aria-label'), 'Switch to dark mode');
  assert.equal(state.sunIcon.hidden, false);
  assert.equal(state.moonIcon.hidden, true);
  assert.equal(state.elements.code_rouge_styling_light.disabled, false);
  assert.equal(state.elements.code_rouge_styling_dark.disabled, true);
  state.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(state);
  assert.ok(state.elements['theme-menu'].children.every(button => button.getAttribute('aria-pressed') === 'false'));
});

test('activation before picker initialization remains selected and reveals the escape dropdown', () => {
  const state = setup();
  state.context.activateDuckMode();
  state.context.loadTheme();
  state.startPicker();
  assert.equal(state.elements['theme-picker'].hidden, false);
  assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
  assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to dark mode');
  state.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(state);
});

test('unlock and selected theme cookies share a refreshed 350-day expiration', () => {
  const state = setup();
  state.context.activateDuckMode();
  state.setTime(2000000000000 + day);
  state.context.set_theme('rosewood', true);
  const themeCookie = state.cookieWrites.findLast(value => value.startsWith('site_theme='));
  const unlockCookie = state.cookieWrites.findLast(value => value.startsWith('site_duck_unlocked='));
  const expiration = new Date(2000000000000 + 351 * day).toUTCString();
  assert.ok(themeCookie.includes(`expires=${expiration};path=/`));
  assert.ok(unlockCookie.includes(`expires=${expiration};path=/;SameSite=Lax`));
  assert.equal(state.cookies.get('site_theme'), 'rosewood');
  assert.equal(state.cookies.get('site_duck_unlocked'), '1');
});

test('Duck Mode restores identically in the head and on load without daily rotation', () => {
  for (const previousVisit of [undefined, 'invalid', String(2000000000000 - 20 * day)]) {
    const state = setup({
      site_theme: 'duck_mode', site_duck_unlocked: '1',
      ...(previousVisit ? { site_last_visit: previousVisit } : {})
    });
    state.document.documentElement.dataset.theme = state.context.readThemeCookie();
    assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
    assert.equal(state.context.loadTheme(), 'duck_mode');
    state.startPicker();
    assert.equal(state.elements['theme-picker'].hidden, false);
    assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to dark mode');
    assert.equal(state.cookies.get('site_last_visit'), '2000000000000');
  }
});

test('refresh restores the previous regular theme before painting, while navigation keeps Duck Mode', () => {
  for (const theme of ['rosewood', 'plum_rose']) {
    const state = setup({ site_theme: theme, site_last_visit: '1999999999999' });
    state.context.activateDuckMode();
    assert.equal(state.cookies.get('site_theme_before_duck'), theme);
    state.context.activateDuckMode();
    assert.equal(state.cookies.get('site_theme_before_duck'), theme);
    for (const navigationType of ['navigate', 'back_forward', 'reload']) {
      const next = setup(Object.fromEntries(state.cookies), undefined, { navigationType });
      const expected = navigationType === 'reload' ? theme : 'duck_mode';
      assert.equal(next.context.readThemeCookie(), expected);
      assert.equal(next.context.loadTheme(), expected);
      assert.equal(next.cookies.get('site_theme'), expected);
      assert.equal(next.context.is_duck_mode_unlocked(), true);
      next.startPicker();
      assert.equal(next.elements['theme-picker'].hidden, false);
      next.elements['theme-picker-toggle'].emit('click');
      assertNormalMenuOptions(next);
    }
  }
});

test('Duck Mode can be activated again on a refreshed page without being immediately reset', () => {
  const state = setup({
    site_theme: 'duck_mode', site_theme_before_duck: 'rosewood',
    site_duck_unlocked: '1', site_last_visit: '1999999999999'
  }, undefined, { navigationType: 'reload' });
  assert.equal(state.context.loadTheme(), 'rosewood');
  state.context.activateDuckMode();
  assert.equal(state.context.readThemeCookie(), 'duck_mode');
  assert.equal(state.context.loadTheme(), 'duck_mode');
  assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
});

test('refresh safely exits legacy Duck Mode cookies with missing, stale, or invalid previous themes', () => {
  for (const previous of [undefined, 'duck_mode', 'removed_theme']) {
    const state = setup({
      site_theme: 'duck_mode', site_duck_unlocked: '1', site_last_visit: '1999999999999',
      ...(previous ? { site_theme_before_duck: previous } : {})
    }, undefined, { navigationType: 'reload' });
    assert.notEqual(state.context.readThemeCookie(), 'duck_mode');
    assert.equal(state.context.loadTheme(), 'dark_pistachio');
    assert.equal(state.context.is_duck_mode_unlocked(), true);
  }
});

test('a Duck Mode cookie without its unlock never flashes Duck Mode or restores it', () => {
  const state = setup({ site_theme: 'duck_mode', site_last_visit: '1999999999999' });
  assert.equal(state.context.readThemeCookie(), 'dark_pistachio');
  assert.equal(state.context.loadTheme(), 'dark_pistachio');
  state.startPicker();
  assert.equal(state.elements['theme-picker'].hidden, true);
  assert.equal(state.context.get_themes().includes('duck_mode'), false);
  assert.equal(state.cookies.get('site_theme'), 'dark_pistachio');
});

test('leaving Duck Mode survives reload while its dropdown unlock remains available', () => {
  const state = setup({ site_last_visit: '1999999999999' });
  state.startPicker();
  state.context.activateDuckMode();
  state.elements['theme-mode-toggle'].emit('click');
  const next = setup(Object.fromEntries(state.cookies));
  assert.equal(next.context.readThemeCookie(), 'dark_pistachio');
  assert.equal(next.context.loadTheme(), 'dark_pistachio');
  next.startPicker();
  assert.equal(next.elements['theme-picker'].hidden, false);
  next.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(next);
  assert.equal(optionButton(next, 'dark_pistachio').getAttribute('aria-pressed'), 'true');
});

test('activation commits over an open preview rather than restoring the previous selection', () => {
  const state = setup({}, undefined, { session: { 'theme-picker-rolls': '3' } });
  state.startPicker();
  state.elements['theme-picker-toggle'].emit('click');
  optionButton(state, 'rosewood').emit('mouseenter');
  assert.equal(state.document.documentElement.dataset.theme, 'rosewood');
  assert.equal(state.cookies.has('site_theme'), false);
  state.context.activateDuckMode();
  assert.equal(state.elements['theme-menu'].hidden, true);
  assert.equal(state.elements['theme-picker-toggle'].getAttribute('aria-expanded'), 'false');
  assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
  assert.equal(state.cookies.get('site_theme'), 'duck_mode');
  state.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(state);
  optionButton(state, 'plum_rose').focus();
  state.elements['theme-picker'].emit('keydown', { key: 'Escape' });
  assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
  assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to dark mode');
});

test('preview exits restore committed Duck Mode without changing its cookie', () => {
  const exits = [
    state => state.elements['theme-menu'].emit('mouseleave'),
    state => state.elements['theme-picker'].emit('focusout', { relatedTarget: null }),
    state => state.elements['theme-picker'].emit('keydown', { key: 'Escape' }),
    state => state.document.emit('pointerdown', { target: state.elements.next_theme }),
    state => state.elements['theme-picker-toggle'].emit('click')
  ];
  for (const exit of exits) {
    const state = setup();
    state.startPicker();
    state.context.activateDuckMode();
    state.elements['theme-picker-toggle'].emit('click');
    optionButton(state, 'plum_rose').emit('mouseenter');
    assert.equal(state.document.documentElement.dataset.theme, 'plum_rose');
    assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to light mode');
    exit(state);
    assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
    assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to dark mode');
    assert.equal(state.cookies.get('site_theme'), 'duck_mode');
  }
});

test('choosing a normal theme exits Duck Mode and future previews restore that choice', () => {
  const state = setup();
  state.startPicker();
  state.context.activateDuckMode();
  state.elements['theme-picker-toggle'].emit('click');
  optionButton(state, 'rosewood').focus();
  assert.equal(state.cookies.get('site_theme'), 'duck_mode');
  optionButton(state, 'rosewood').emit('click');
  assert.equal(state.cookies.get('site_theme'), 'rosewood');
  assert.equal(state.elements['theme-menu'].hidden, true);
  state.elements['theme-picker-toggle'].emit('click');
  assert.equal(optionButton(state, 'rosewood').getAttribute('aria-pressed'), 'true');
  assertNormalMenuOptions(state);
  optionButton(state, 'default').focus();
  assert.equal(state.document.documentElement.dataset.theme, 'default');
  assert.equal(state.cookies.get('site_theme'), 'rosewood');
  state.elements['theme-picker'].emit('keydown', { key: 'Escape' });
  assert.equal(state.document.documentElement.dataset.theme, 'rosewood');
  assert.equal(state.cookies.get('site_theme'), 'rosewood');
});

test('Duck Mode stays paintbrush-only after restoring it and after choosing a normal theme', () => {
  const state = setup({ site_duck_unlocked: '1', site_theme: 'duck_mode' });
  assert.equal(state.context.loadTheme(), 'duck_mode');
  state.startPicker();
  state.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(state);
  optionButton(state, 'rosewood').emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'rosewood');
  assert.equal(state.cookies.get('site_theme'), 'rosewood');
  state.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(state);
  state.context.activateDuckMode();
  assert.equal(state.document.documentElement.dataset.theme, 'duck_mode');
  assert.equal(state.cookies.get('site_theme'), 'duck_mode');
  assert.equal(state.elements['theme-menu'].hidden, true);
  assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to dark mode');
  state.elements['theme-picker-toggle'].emit('click');
  assertNormalMenuOptions(state);
});

test('Duck Mode does not overwrite standard mode memories and the mode button exits it', () => {
  const state = setup({}, undefined, { local: { 'site-theme-last-light': 'rosewood' } });
  state.startPicker();
  state.context.activateDuckMode();
  assert.equal(state.localStorage.getItem('site-theme-last-light'), 'rosewood');
  state.elements['theme-picker-toggle'].emit('click');
  optionButton(state, 'plum_rose').emit('mouseenter');
  state.elements['theme-mode-toggle'].emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'dark_pistachio');
  assert.equal(state.cookies.get('site_theme'), 'dark_pistachio');
  assert.equal(state.elements['theme-mode-toggle'].title, 'Switch to light mode');
  state.elements['theme-mode-toggle'].emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'rosewood');
  assert.equal(state.cookies.get('site_theme'), 'rosewood');
});

test('mode changes ignore stale Duck Mode entries in normal mode memory', () => {
  const state = setup({}, undefined, {
    local: { 'site-theme-last-dark': 'duck_mode', 'site-theme-last-light': 'duck_mode' }
  });
  state.startPicker();
  state.context.activateDuckMode();
  state.elements['theme-mode-toggle'].emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'dark_pistachio');
  state.elements['theme-mode-toggle'].emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'default');
});

test('dice exit Duck Mode in its light mode even during a dark preview and synchronize selection', () => {
  const state = setup();
  state.startPicker();
  state.context.activateDuckMode();
  state.elements['theme-picker-toggle'].emit('click');
  optionButton(state, 'plum_rose').emit('mouseenter');
  state.elements.next_theme.emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'default');
  assert.equal(state.cookies.get('site_theme'), 'default');
  assert.equal(state.elements['theme-menu'].hidden, true);
  state.elements['theme-picker-toggle'].emit('click');
  assert.equal(optionButton(state, 'default').getAttribute('aria-pressed'), 'true');
  assertNormalMenuOptions(state);
  optionButton(state, 'plum_rose').emit('mouseenter');
  state.elements['theme-picker'].emit('keydown', { key: 'Escape' });
  assert.equal(state.document.documentElement.dataset.theme, 'default');
  assert.equal(state.cookies.get('site_theme'), 'default');
});

test('random choices exclude Duck Mode in every mode even when unlocked', () => {
  const state = setup();
  state.context.activateDuckMode();
  for (const random of [0, 0.49, 0.999999]) {
    state.context.Math.random = () => random;
    for (const mode of [undefined, 'dark', 'light']) {
      state.context.set_theme('duck_mode', true);
      const chosen = state.context.swap_theme(mode);
      assert.notEqual(chosen, 'duck_mode');
      if (mode) assert.equal(options.find(option => option.name === chosen).mode, mode);
    }
  }
});

test('daily light-theme rotation never discovers Duck Mode, locked or unlocked', () => {
  for (const unlocked of [false, true]) {
    const state = setup({
      site_theme: 'rosewood', site_last_visit: String(2000000000000 - 2 * day),
      ...(unlocked ? { site_duck_unlocked: '1' } : {})
    });
    state.context.Math.random = () => 0.999999;
    assert.equal(state.context.loadTheme(), 'default');
  }
});

test('activation and normal exits also work when local and session storage are blocked', () => {
  const state = setup({}, undefined, { blockedStorage: true });
  state.startPicker();
  state.context.activateDuckMode();
  assert.equal(state.elements['theme-picker'].hidden, false);
  state.elements['theme-mode-toggle'].emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'dark_pistachio');
  state.context.activateDuckMode();
  state.elements.next_theme.emit('click');
  assert.equal(state.document.documentElement.dataset.theme, 'default');
});

test('real stylesheet discovery recognizes exactly one unlocked light Duck Mode option', () => {
  const state = setup();
  state.context.css_color_stylesheet = {
    cssRules: [...colorsSource.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectorText, declarations]) => ({
      selectorText,
      style: { getPropertyValue: property => declarations.match(new RegExp(`${property}:\\s*([^;]+);`))?.[1] || '' }
    }))
  };
  assert.equal(state.context.get_themes().includes('duck_mode'), false);
  state.context.activateDuckMode();
  const duckOptions = Array.from(state.context.get_theme_options()).filter(option => option.name === 'duck_mode');
  assert.equal(duckOptions.length, 1);
  assert.equal(duckOptions[0].mode, 'light');
});

test('Duck Mode is orange and yellow with WCAG AA text and selection contrast', () => {
  const declarations = colorsSource.match(/:root\[data-theme="duck_mode"\]\s*\{([^}]+)\}/)[1];
  const variables = Object.fromEntries([...declarations.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value]));
  assert.equal(variables['--c-bg'], '#fff2a8');
  assert.equal(variables['--c-pop'], '#a13a00');
  assert.equal(variables['--duck-parade-color'], '#ef8b22');
  assert.equal(variables['--duck-ink'], variables['--c-font']);
  assert.equal(variables['--duck-paper'], variables['--c-bg']);
  function resolve(value) { return value.startsWith('var(') ? resolve(variables[value.slice(4, -1)]) : value; }
  function luminance(value) {
    const hex = resolve(value).slice(1);
    const rgb = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
      .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  }
  function contrast(first, second) {
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  }
  for (const surface of ['--c-bg', '--c-elem-bg-dull', '--c-elem-bg-pop']) {
    for (const foreground of ['--c-font', '--c-font-muted', '--c-link', '--c-pop', '--c-hover-pop', '--c-emoji']) {
      assert.ok(contrast(variables[surface], variables[foreground]) >= 4.5, `${foreground} on ${surface}`);
    }
  }
  assert.ok(contrast(variables['--c-font-sel'], variables['--c-font-sel-bg']) >= 4.5);
  assert.match(declarations, /--code-theme:\s*light;/);
});

test('Comic Sans is limited to Duck Mode prose and controls, excluding code and math subtrees', () => {
  const [, selector, declarations] = colorsSource.match(/:root\[data-theme="duck_mode"\] (:is\([^{}]+)\{([^}]+)\}/);
  assert.match(declarations, /font-family:\s*"Comic Sans MS", "Comic Sans", cursive, sans-serif;/);
  assert.match(selector, /^:is\(body, h1, h2, h3, h4, h5, h6, button, input, select, textarea, \.serif\)/);
  assert.ok(selector.includes(':not(:where(pre, code, kbd, samp, .code, math, mjx-container, .MathJax, .MathJax_Display, .katex) *)'));
});