const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('resources/author-mode.js');
const cacheKey = 'author-reminders-v1';
const ttl = 20 * 60 * 1000;
const reminder = (number = 1) => ({
  state: 'open',
  title: `Review and send blog newsletter: ${number} new post`,
  body: '<!-- new-post-reminder:itstorque/itstorque.github.io:123 -->',
  html_url: `https://github.com/itstorque/itstorque.github.io/issues/${number}`
});

class Element {
  constructor() {
    this.dataset = {};
    this.hidden = false;
    this.textContent = '';
    this.children = [];
    this.listeners = {};
    this.attributes = new Map();
    this.classes = new Set();
    this.style = {};
    this.classList = { toggle: (name, force) => {
      if (force) this.classes.add(name);
      else this.classes.delete(name);
    } };
  }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  fire(name, event = {}) { for (const callback of this.listeners[name] || []) callback(event); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  removeAttribute(name) {
    this.attributes.delete(name);
    if (name === 'data-author-mode') delete this.dataset.authorMode;
  }
}

function setup({
  local = new Map(), session = new Map(), now = ttl * 2,
  fetcher = async () => ({ ok: true, json: async () => [] }),
  localFailure, sessionFailure, standalone = false
} = {}) {
  const selectors = Object.fromEntries([
    '.page-line', '.author-bar', '.author-reminder-status', '.author-reminder-list',
    '#author-mode-toggle', '#author-mode-state', '#author-show-unpublished',
    '#author-settings-error', '.author-mode-exit', '.author-mode-refresh', '.archive', '#post_dev', '#post_published'
  ].map(selector => [selector, new Element()]));
  if (standalone) delete selectors['.page-line'];
  selectors['.author-bar'].hidden = true;
  selectors['#author-settings-error'].hidden = true;
  const calls = [];
  const warnings = [];
  const timers = new Map();
  let timerId = 0;
  const storage = (items, failure) => ({
    getItem(key) {
      if (failure === 'read') throw new Error('Storage read denied');
      return items.get(key) ?? null;
    },
    setItem(key, value) {
      if (failure === 'write') throw new Error('Storage write denied');
      items.set(key, value);
    },
    removeItem(key) {
      if (failure === 'write') throw new Error('Storage write denied');
      items.delete(key);
    }
  });
  const window = new Element();
  window.localStorage = storage(local, localFailure);
  window.sessionStorage = storage(session, sessionFailure);
  window.dispatchEvent = event => window.fire(event.type, event);
  const changes = [];
  window.addEventListener('author-mode-change', event => changes.push(event.detail.active));
  const context = vm.createContext({
    window,
    document: {
      querySelector: selector => selectors[selector] || null,
      createElement: () => new Element()
    },
    CustomEvent: class {
      constructor(type, options) { this.type = type; this.detail = options.detail; }
    },
    AbortController,
    Date: { now: () => now },
    console: { warn: (...args) => warnings.push(args) },
    fetch: (url, options) => {
      calls.push({ url, options });
      return fetcher(url, options);
    },
    setTimeout: (callback, delay) => {
      timers.set(++timerId, { callback, delay });
      return timerId;
    },
    clearTimeout: id => timers.delete(id)
  });
  vm.runInContext(source, context);
  return {
    selectors, local, session, calls, warnings, changes, window, timers,
    toggle: selectors['#author-mode-toggle'],
    exit: selectors['.author-mode-exit'],
    refresh: selectors['.author-mode-refresh'],
    preview: selectors['#author-show-unpublished'],
    bar: selectors['.author-bar'],
    list: selectors['.author-reminder-list'],
    status: selectors['.author-reminder-status'],
    label: selectors['#author-mode-state'],
    error: selectors['#author-settings-error'],
    archive: selectors['.archive']
  };
}

const settle = async () => { for (let index = 0; index < 12; index++) await Promise.resolve(); };

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(value => {
    const channel = parseInt(value, 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}

test('new visitors and every value except the exact string true make zero API calls', () => {
  for (const flag of [undefined, 'false', '1', 'TRUE', '']) {
    const state = setup({ local: new Map(flag === undefined ? [] : [['authorMode', flag], ['showUnpublished', 'true']]) });
    state.window.fire('pageshow');
    state.refresh.fire('click');
    assert.equal(state.calls.length, 0);
    assert.equal(state.bar.hidden, true);
    assert.equal(state.label.textContent, 'Off');
    assert.equal(state.archive.classes.has('show-drafts'), false);
    assert.equal(state.preview.disabled, true);
    assert.equal(state.refresh.disabled, true);
    assert.equal(state.changes.length, 0);
  }
});

test('the toggle persists Active/Off state across reloads, and preview is opt-in', async () => {
  const state = setup();
  state.toggle.fire('click');
  assert.equal(state.local.get('authorMode'), 'true');
  assert.equal(state.label.textContent, 'Active');
  assert.equal(state.toggle.attributes.get('aria-pressed'), 'true');
  assert.equal(state.preview.checked, false);
  assert.equal(state.archive.classes.has('show-drafts'), false);
  await settle();
  const reloaded = setup({ local: state.local, session: state.session });
  assert.equal(reloaded.label.textContent, 'Active');
  assert.equal(reloaded.calls.length, 0);
  reloaded.preview.checked = true;
  reloaded.preview.fire('change');
  assert.equal(state.local.get('showUnpublished'), 'true');
  assert.equal(reloaded.archive.classes.has('show-drafts'), true);
  assert.equal(reloaded.calls.length, 0);
  reloaded.toggle.fire('click');
  assert.equal(state.local.get('authorMode'), 'false');
  assert.equal(reloaded.label.textContent, 'Off');
  assert.equal(reloaded.bar.hidden, true);
  assert.equal(reloaded.archive.classes.has('show-drafts'), false);
  assert.equal(setup({ local: state.local }).calls.length, 0);
});

test('the duck-bar preview toggle persists in both directions without refetching reminders', async () => {
  const state = setup({ local: new Map([['authorMode', 'true']]) });
  await settle();
  state.preview.checked = true;
  state.preview.fire('change');
  assert.equal(state.local.get('showUnpublished'), 'true');
  assert.equal(state.archive.classes.has('show-drafts'), true);
  const reloaded = setup({ local: state.local, session: state.session });
  assert.equal(reloaded.preview.checked, true);
  assert.equal(reloaded.archive.classes.has('show-drafts'), true);
  reloaded.preview.checked = false;
  reloaded.preview.fire('change');
  assert.equal(state.local.get('showUnpublished'), 'false');
  assert.equal(reloaded.archive.classes.has('show-drafts'), false);
  assert.equal(state.calls.length, 1);
  assert.equal(reloaded.calls.length, 0);
  reloaded.exit.fire('click');
  reloaded.preview.checked = true;
  reloaded.preview.fire('change');
  assert.equal(state.local.get('showUnpublished'), 'false');
  assert.equal(reloaded.archive.classes.has('show-drafts'), false);
});

test('unpublished-post controls live only in the duck bar with an accessible label and touch target', () => {
  const bar = read('_includes/author_bar.html');
  assert.match(bar, /<label class="author-preview-toggle"><input id="author-show-unpublished" type="checkbox" disabled> Show unpublished posts<\/label>/);
  assert.doesNotMatch(read('author.html'), /id="author-show-unpublished"/);
  assert.match(read('resources/css/author-mode.css'), /\.author-preview-toggle\{[^}]+min-height:44px/);
});

test('the construction helmet has a low-profile orange crown and narrow brim on the pixel grid', () => {
  const helmet = read('_includes/pixel_duck.html').match(/<g class="pixel-duck-helmet">([\s\S]*?)<\/g>/)[1];
  assert.match(helmet, /fill="#f97316"/);
  assert.match(helmet, /fill="#ea580c"/);
  assert.match(helmet, /fill="#fdba74"/);
  assert.doesNotMatch(helmet, /#ffe478|#f3c53d/);
  const outline = helmet.match(/d="([^"]+)"/)[1];
  assert.equal(outline, 'M12 -2h4v1h1v1h1v2h1v1h1v2H9V3h1V0h1v-1h1z');
  for (const [, geometry] of helmet.matchAll(/d="([^"]+)"/g)) {
    assert.doesNotMatch(geometry, /\d\.\d/);
    assert.ok([...geometry.matchAll(/[a-z]/gi)].every(([command]) => /^[mhvz]$/i.test(command)));
  }
});

test('the author bar uses theme-independent colors with at least 4.5:1 text and control contrast', () => {
  const css = read('resources/css/author-mode.css');
  const ink = css.match(/--author-ink:(#[0-9a-f]{6})/)[1];
  const paper = css.match(/--author-paper:(#[0-9a-f]{6})/)[1];
  const contrast = (luminance(paper) + .05) / (luminance(ink) + .05);
  assert.ok(contrast >= 4.5, `Author Mode contrast is ${contrast.toFixed(2)}:1`);
  for (const selector of ['.author-bar', '.author-mode-exit', '.author-mode-refresh']) {
    const rule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .find(([, selectors]) => selectors.trim().split(',').includes(selector))[2];
    assert.ok(rule.includes('background:var(--author-paper)'));
    assert.ok(rule.includes('color:var(--author-ink)'));
  }
  assert.match(css, /data-expanded="true"\]\{height:var\(--author-bar-height\);background:var\(--author-paper\);color:var\(--author-ink\)/);
  assert.match(css, /\.author-reminder-list a\{color:inherit/);
  assert.match(css, /@media\(max-width:700px\)\{:root\{--author-bar-height:104px\}/);
});

test('open reminder cards use red with at least 4.5:1 text contrast and a visible keyboard focus outline', () => {
  const css = read('resources/css/author-mode.css');
  const background = css.match(/--author-reminder-bg:(#[0-9a-f]{6})/)[1];
  const ink = css.match(/--author-reminder-ink:(#[0-9a-f]{6})/)[1];
  assert.equal(background, '#b91c1c');
  const contrast = (luminance(ink) + .05) / (luminance(background) + .05);
  assert.ok(contrast >= 4.5, `Reminder contrast is ${contrast.toFixed(2)}:1`);
  assert.match(css, /\.author-reminder-alert\{[^}]+background:var\(--author-reminder-bg\);color:var\(--author-reminder-ink\)/);
  assert.match(css, /\.author-reminder-alert a:focus-visible\{outline:2px solid currentColor/);
});

test('open reminders require both the workflow title and marker, exclude PRs, and use safe plain-text links', async () => {
  const valid = reminder();
  valid.title += ' <img src=x onerror=alert(1)>';
  const issues = [
    valid, { ...reminder(2), title: 'Unrelated issue' },
    { ...reminder(3), body: 'Unrelated body' },
    { ...reminder(4), pull_request: {} },
    { ...reminder(5), state: 'closed' },
    { ...reminder(6), html_url: 'javascript:alert(1)' },
    { ...reminder(7), html_url: 'https://github.com/other/repo/issues/7' },
    { ...reminder(8), body: '<!-- new-post-reminder:other/repo:123 -->' },
    null
  ];
  const state = setup({
    local: new Map([['authorMode', 'true']]),
    fetcher: async () => ({ ok: true, json: async () => issues })
  });
  state.window.fire('pageshow');
  await settle();
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0].url, 'https://api.github.com/repos/itstorque/itstorque.github.io/issues?state=open&per_page=100&page=1');
  assert.equal(state.calls[0].options.method, 'GET');
  assert.equal(state.calls[0].options.credentials, 'omit');
  assert.equal(state.calls[0].options.headers.Authorization, undefined);
  assert.equal(state.list.children.length, 1);
  assert.equal(state.list.children[0].className, 'author-reminder-alert');
  const link = state.list.children[0].children[0];
  assert.equal(link.href, valid.html_url);
  assert.equal(link.textContent, valid.title);
  assert.equal(link.children.length, 0);
  assert.equal(state.bar.hidden, false);
  assert.equal(state.selectors['.page-line'].dataset.authorMode, 'true');
});

test('all pages are fetched before caching the matching reminders', async () => {
  const state = setup({
    local: new Map([['authorMode', 'true']]),
    fetcher: async url => ({
      ok: true, json: async () => url.endsWith('page=1') ?
        Array.from({ length: 100 }, () => ({ title: 'Unrelated' })) : [reminder(101)]
    })
  });
  await settle();
  assert.equal(state.calls.length, 2);
  assert.ok(state.calls[1].url.endsWith('page=2'));
  assert.equal(state.list.children.length, 1);
  assert.equal(JSON.parse(state.session.get(cacheKey)).reminders[0].url, reminder(101).html_url);
});

test('successes and empty results are cached for exactly 20 minutes; corrupt, future, or expired caches refresh', async () => {
  const local = new Map([['authorMode', 'true']]);
  for (const reminders of [[], [{ title: 'A reminder', url: reminder().html_url }]]) {
    const session = new Map([[cacheKey, JSON.stringify({ fetchedAt: ttl, reminders })]]);
    const fresh = setup({ local, session, now: ttl * 2 - 1 });
    assert.equal(fresh.calls.length, 0);
    assert.equal(fresh.list.children.length, reminders.length);
    assert.ok(fresh.list.children.every(item => item.className === 'author-reminder-alert'));
    const stale = setup({ local, session, now: ttl * 2 });
    await settle();
    assert.equal(stale.calls.length, 1);
  }
  for (const cache of [
    '{bad json', JSON.stringify({ fetchedAt: ttl * 3, reminders: [] }),
    JSON.stringify({ fetchedAt: ttl, reminders: [{ title: 'Bad URL', url: 'javascript:alert(1)' }] }),
    JSON.stringify({ fetchedAt: 'recent', reminders: [] })
  ]) {
    const state = setup({ local, session: new Map([[cacheKey, cache]]) });
    await settle();
    assert.equal(state.calls.length, 1);
  }
});

test('refresh clears a fresh cache, fetches without browser caching, and removes resolved reminders', async () => {
  const session = new Map([
    [cacheKey, JSON.stringify({ fetchedAt: ttl * 2, reminders: [{ title: reminder().title, url: reminder().html_url }] })],
    ['unrelated-setting', 'keep'],
  ]);
  const state = setup({
    local: new Map([['authorMode', 'true'], ['showUnpublished', 'true']]), session,
    fetcher: async () => ({ ok: true, json: async () => [{ ...reminder(), state: 'closed' }] }),
  });
  assert.equal(state.calls.length, 0);
  assert.equal(state.list.children.length, 1);
  assert.equal(state.refresh.disabled, false);
  state.refresh.fire('click');
  assert.equal(state.session.has(cacheKey), false);
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0].options.cache, 'no-store');
  assert.equal(state.calls[0].options.credentials, 'omit');
  assert.equal(state.calls[0].options.headers.Authorization, undefined);
  assert.equal(state.refresh.disabled, true);
  assert.equal(state.refresh.textContent, 'Refreshing...');
  assert.equal(state.refresh.attributes.get('aria-busy'), 'true');
  await settle();
  assert.equal(state.list.children.length, 0);
  assert.match(state.status.textContent, /No open newsletter reminders/);
  assert.equal(state.refresh.disabled, false);
  assert.equal(state.refresh.textContent, 'Refresh reminders');
  assert.equal(state.refresh.attributes.get('aria-busy'), 'false');
  assert.equal(JSON.parse(state.session.get(cacheKey)).reminders.length, 0);
  assert.equal(state.session.get('unrelated-setting'), 'keep');
  assert.equal(state.local.get('authorMode'), 'true');
  assert.equal(state.local.get('showUnpublished'), 'true');
  assert.equal(state.preview.checked, true);
  assert.equal(state.archive.classes.has('show-drafts'), true);
  assert.equal(state.bar.hidden, false);
  const reload = setup({ local: state.local, session: state.session });
  assert.equal(reload.calls.length, 0);
});

test('refresh retries cached failures and forces every page to bypass the browser cache', async () => {
  const state = setup({
    local: new Map([['authorMode', 'true']]),
    session: new Map([[cacheKey, JSON.stringify({ fetchedAt: ttl * 2, reminders: null })]]),
    fetcher: async url => ({
      ok: true, json: async () => url.endsWith('page=1') ?
        Array.from({ length: 100 }, () => ({ title: 'Unrelated' })) : [reminder(101)],
    }),
  });
  assert.match(state.status.textContent, /unavailable/);
  assert.equal(state.calls.length, 0);
  state.refresh.fire('click');
  await settle();
  assert.equal(state.calls.length, 2);
  assert.ok(state.calls.every(call => call.options.cache === 'no-store'));
  assert.equal(state.list.children.length, 1);
  assert.equal(JSON.parse(state.session.get(cacheKey)).reminders[0].url, reminder(101).html_url);
  assert.equal(state.refresh.disabled, false);
});

test('refresh prevents overlapping requests and exit ignores its late response', async () => {
  let resolve;
  const state = setup({
    local: new Map([['authorMode', 'true']]),
    session: new Map([[cacheKey, JSON.stringify({ fetchedAt: ttl * 2, reminders: [] })]]),
    fetcher: () => new Promise(done => { resolve = done; }),
  });
  state.refresh.fire('click');
  state.refresh.fire('click');
  state.window.fire('pageshow');
  assert.equal(state.calls.length, 1);
  assert.equal(state.refresh.disabled, true);
  state.exit.fire('click');
  assert.equal(state.calls[0].options.signal.aborted, true);
  assert.equal(state.refresh.disabled, true);
  assert.equal(state.refresh.textContent, 'Refresh reminders');
  resolve({ ok: true, json: async () => [reminder()] });
  await settle();
  assert.equal(state.list.children.length, 0);
  assert.equal(state.session.has(cacheKey), false);
  assert.equal(state.bar.hidden, true);
  assert.equal(state.timers.size, 0);
});

test('failed refreshes reenable the button and do not break Author Mode', async () => {
  for (const fetcher of [
    async () => { throw new Error('Network unavailable'); },
    async () => ({ ok: false, status: 403 }),
    async () => ({ ok: false, status: 429 }),
  ]) {
    const state = setup({
      local: new Map([['authorMode', 'true']]),
      session: new Map([[cacheKey, JSON.stringify({ fetchedAt: ttl * 2, reminders: [] })]]),
      fetcher,
    });
    state.refresh.fire('click');
    await settle();
    assert.match(state.status.textContent, /unavailable/);
    assert.equal(state.refresh.disabled, false);
    assert.equal(state.bar.hidden, false);
    assert.equal(JSON.parse(state.session.get(cacheKey)).reminders, null);
    assert.equal(state.warnings.length, 1);
  }
});

test('refresh remains functional when session storage cannot be cleared or written', async () => {
  const state = setup({
    local: new Map([['authorMode', 'true']]),
    session: new Map([[cacheKey, JSON.stringify({ fetchedAt: ttl * 2, reminders: [] })]]),
    sessionFailure: 'write',
  });
  state.refresh.fire('click');
  await settle();
  assert.equal(state.calls.length, 1);
  assert.match(state.status.textContent, /No open/);
  assert.equal(state.refresh.disabled, false);
  assert.equal(state.warnings.length, 2);
});

test('refresh refuses a same-page opt-out and also works in the standalone author bar', async () => {
  const session = new Map([[cacheKey, JSON.stringify({ fetchedAt: ttl * 2, reminders: [] })]]);
  const optedOut = setup({ local: new Map([['authorMode', 'true']]), session });
  optedOut.local.delete('authorMode');
  optedOut.refresh.fire('click');
  assert.equal(optedOut.calls.length, 0);
  assert.equal(optedOut.bar.hidden, true);
  assert.equal(optedOut.refresh.disabled, true);
  const standalone = setup({ local: new Map([['authorMode', 'true']]), session, standalone: true });
  standalone.refresh.fire('click');
  await settle();
  assert.equal(standalone.calls.length, 1);
  assert.equal(standalone.refresh.disabled, false);
  assert.equal(standalone.bar.hidden, false);
});

test('refresh is a labeled button with the same accessible control styling as exit', () => {
  assert.match(read('_includes/author_bar.html'),
    /<button class="author-mode-refresh" type="button" disabled>Refresh reminders<\/button>/);
  const css = read('resources/css/author-mode.css');
  assert.match(css, /\.author-mode-refresh,\.author-mode-exit\{[^}]*min-height:44px/);
  assert.match(css, /\.author-mode-refresh:focus-visible/);
  assert.match(css, /\.author-bar-actions\{[^}]+display:flex/);
});

test('network, HTTP 403/429, and malformed responses degrade without breaking Author Mode and cache failures', async () => {
  for (const fetcher of [
    async () => { throw new Error('Network unavailable'); },
    async () => ({ ok: false, status: 403 }),
    async () => ({ ok: false, status: 429 }),
    async () => ({ ok: true, json: async () => ({ message: 'Not a list' }) }),
    async () => ({ ok: true, json: async () => { throw new SyntaxError('Invalid JSON'); } })
  ]) {
    const state = setup({ local: new Map([['authorMode', 'true']]), fetcher });
    await settle();
    assert.equal(state.bar.hidden, false);
    assert.match(state.status.textContent, /unavailable/);
    assert.notEqual(state.list.children[0].className, 'author-reminder-alert');
    assert.equal(state.list.children[0].children[0].href, 'https://github.com/itstorque/itstorque.github.io/issues');
    assert.equal(JSON.parse(state.session.get(cacheKey)).reminders, null);
    assert.equal(state.warnings.length, 1);
    const reload = setup({ local: state.local, session: state.session, fetcher });
    assert.equal(reload.calls.length, 0);
    assert.match(reload.status.textContent, /unavailable/);
    reload.exit.fire('click');
    assert.equal(reload.bar.hidden, true);
  }
});

test('exit immediately clears the flag, hides all author UI, and ignores a late API response', async () => {
  let resolve;
  const state = setup({
    local: new Map([['authorMode', 'true'], ['showUnpublished', 'true']]),
    fetcher: () => new Promise(done => { resolve = done; })
  });
  assert.equal(state.archive.classes.has('show-drafts'), true);
  state.exit.fire('click');
  assert.equal(state.local.has('authorMode'), false);
  assert.equal(state.bar.hidden, true);
  assert.equal(state.archive.classes.has('show-drafts'), false);
  assert.equal(state.selectors['.page-line'].dataset.authorMode, undefined);
  assert.equal(state.calls[0].options.signal.aborted, true);
  resolve({ ok: true, json: async () => [reminder()] });
  await settle();
  assert.equal(state.list.children.length, 0);
  assert.equal(state.session.has(cacheKey), false);
  assert.equal(state.timers.size, 0);
  assert.deepEqual(state.changes, [true, false]);
});

test('storage events synchronize tabs, including clearing storage, without requests after exit', async () => {
  const state = setup();
  state.local.set('authorMode', 'true');
  state.window.fire('storage', { key: 'authorMode' });
  await settle();
  assert.equal(state.bar.hidden, false);
  state.local.set('showUnpublished', 'true');
  state.window.fire('storage', { key: 'showUnpublished' });
  assert.equal(state.archive.classes.has('show-drafts'), true);
  state.local.clear();
  state.window.fire('storage', { key: null });
  assert.equal(state.bar.hidden, true);
  state.window.fire('pageshow');
  assert.equal(state.calls.length, 1);
});

test('storage errors fail closed, cannot enable unsaved mode, and do not prevent immediate exit', async () => {
  for (const localFailure of ['read', 'write']) {
    const state = setup({ localFailure });
    state.toggle.fire('click');
    assert.equal(state.bar.hidden, true);
    assert.equal(state.error.hidden, false);
    assert.equal(state.calls.length, 0);
  }
  const active = setup({ local: new Map([['authorMode', 'true']]), localFailure: 'write' });
  active.exit.fire('click');
  assert.equal(active.bar.hidden, true);
  assert.equal(active.error.hidden, false);
  await settle();
  const uncached = setup({ local: new Map([['authorMode', 'true']]), sessionFailure: 'write' });
  await settle();
  assert.match(uncached.status.textContent, /No open/);
  assert.equal(uncached.warnings.length, 1);
});

test('a ten-second timeout degrades gracefully, while page exit aborts without caching a failure', async () => {
  const fetcher = (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('Aborted')));
  });
  const timed = setup({ local: new Map([['authorMode', 'true']]), fetcher });
  const timer = timed.timers.values().next().value;
  assert.equal(timer.delay, 10000);
  timer.callback();
  await settle();
  assert.match(timed.status.textContent, /unavailable/);
  const navigating = setup({ local: new Map([['authorMode', 'true']]), fetcher });
  navigating.window.fire('pagehide');
  await settle();
  assert.equal(navigating.session.has(cacheKey), false);
  navigating.window.fire('pageshow');
  assert.equal(navigating.calls.length, 2);
  navigating.exit.fire('click');
  await settle();
});

test('legacy/default pages show reminders even without the duck scene', async () => {
  const state = setup({ local: new Map([['authorMode', 'true']]), standalone: true });
  await settle();
  assert.equal(state.bar.hidden, false);
  state.exit.fire('click');
  assert.equal(state.bar.hidden, true);
});

test('the route is unlisted with noindex, the duck has a conditional helmet, and the archive has gated badges', () => {
  const page = read('author.html');
  assert.match(page, /permalink: \/author\//);
  assert.match(page, /sitemap: false/);
  assert.match(page, /noindex: true/);
  assert.match(read('_includes/head.html'), /resources\/author-mode.js.*defer/);
  assert.match(read('_layouts/classic.html'), /include author_bar.html/);
  assert.match(read('_layouts/default.html'), /include author_bar.html/);
  assert.doesNotMatch(read('_includes/nav.html'), /\/author/);
  assert.doesNotMatch(read('robots.txt'), /\/author/);
  assert.match(read('sitemap.xml'), /page.sitemap == false or page.noindex == true/);
  assert.match(read('_includes/pixel_duck.html'), /class="pixel-duck-helmet"/);
  const css = read('resources/css/author-mode.css');
  assert.match(css, /\.pixel-duck-helmet\{display:none\}/);
  assert.match(css, /\[data-author-mode="true"\] .pixel-duck-helmet\{display:block\}/);
  assert.match(read('_layouts/classic_archive.html'), /unpublished-badge">Unpublished/);
  assert.doesNotMatch(read('_layouts/classic_archive.html') + read('blog.md'), /urlParams|URLSearchParams/);
});

test('the built route has noindex and is absent from the sitemap, robots, and navigation', {
  skip: !process.env.AUTHOR_MODE_BUILD_CHECK
}, () => {
  const page = read('_site/author/index.html');
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.match(page, /id="author-mode-state">Off/);
  assert.match(page, /class="author-bar" hidden/);
  assert.match(page, /class="author-mode-refresh" type="button" disabled>Refresh reminders/);
  assert.doesNotMatch(page.match(/<nav[\s\S]*?<\/nav>/)[0], /\/author/);
  assert.doesNotMatch(read('_site/sitemap.xml'), /\/author/);
  assert.doesNotMatch(read('_site/robots.txt'), /\/author/);
  assert.match(read('_site/index.html'), /class="author-bar" hidden/);
});
