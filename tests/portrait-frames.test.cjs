const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const layout = fs.readFileSync(path.join(root, '_layouts/classic_home.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'resources/css/classic.css'), 'utf8');
const source = fs.readFileSync(path.join(root, 'resources/portrait-carousel.js'), 'utf8');
const files = [
  'portrait-main.jpg', 'portrait-1.jpg', 'portrait-12.jpg',
  'portrait-2.jpg', 'portrait-6.jpg', 'portrait-3.jpg'
];
const frames = ['curls', 'scrolls', 'loops', 'arches', 'leaves', 'double-oval', 'soft-wave', 'looped-wave'];

class Element {
  constructor() {
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.dataset = {};
    this.hidden = false;
    this.textContent = '';
  }
  set textContent(value) { this.children = value === '' ? [] : [value]; }
  get textContent() {
    return this.children.map(child => typeof child === 'string' ? child : child.textContent).join('');
  }
  append(...children) {
    this.children.push(...children);
    for (const child of children) if (typeof child !== 'string') child.parentNode = this;
  }
  replaceWith(replacement) {
    const parent = this.parentNode;
    parent.children.splice(parent.children.indexOf(this), 1, replacement);
    replacement.parentNode = parent;
    this.parentNode = null;
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, listener) { (this.listeners[name] ||= []).push(listener); }
  removeEventListener(name, listener) { this.listeners[name] = (this.listeners[name] || []).filter(item => item !== listener); }
  fire(name) {
    let result;
    for (const listener of [...this.listeners[name] || []]) result = listener();
    return result;
  }
}

const settle = async () => { for (let index = 0; index < 30; index++) await Promise.resolve(); };
const asset = (tier, index) => `/resources/portraits/${tier}/${files[index]}`;

function setup({ random = () => .999, deferred = new Set(), failures = new Set(), decode = true, saveData = false, readyState = 'complete' } = {}) {
  const requests = [];
  const pending = new Map();
  const warnings = [];
  class Photo extends Element {
    constructor() {
      super();
      if (!decode) this.decode = undefined;
    }
    set src(value) {
      this.url = value;
      this.complete = false;
      this.naturalWidth = 0;
      requests.push(this);
      if (!decode) queueMicrotask(() => this.start(true));
    }
    get src() { return this.url; }
    start(events = false) {
      return new Promise((resolve, reject) => {
        const finish = () => {
          this.complete = true;
          this.naturalWidth = 320;
          if (events) this.fire('load');
          resolve(this);
        };
        const fail = () => {
          if (events) this.fire('error');
          if (events) resolve();
          else reject(new Error('Photo unavailable'));
        };
        if (failures.has(this.src)) fail();
        else if (deferred.has(this.src)) pending.set(this.src, { resolve: finish, reject: fail });
        else finish();
      });
    }
    decode() { return this.decodingPromise ||= this.start(); }
  }
  const elements = Object.fromEntries([
    '.portrait-frame', '.portrait-caption-text', '.portrait-load-status',
    '.portrait-photo', '.portrait-next', '.portrait-previous'
  ].map(selector => [selector, new Element()]));
  const image = new Photo();
  image.fetchPriority = 'high';
  image.src = asset('previews', 0);
  elements['.portrait-photo'].append(image);
  elements['.portrait-caption-text'].textContent = 'A photo of me at the SF Ikea :)';
  elements['.portrait-load-status'].hidden = true;
  const portrait = new Element();
  portrait.dataset.portraitBase = '/resources/portraits/';
  portrait.querySelector = selector => selector === 'img' ? elements['.portrait-photo'].children[0] : elements[selector];
  const window = new Element();
  window.navigator = { connection: { saveData } };
  const context = vm.createContext({
    Math: Object.assign(Object.create(Math), { random }),
    Image: Photo, window, console: { warn: (...args) => warnings.push(args) },
    document: {
      readyState,
      querySelector: selector => {
        assert.equal(selector, '.portrait');
        return portrait;
      },
      createElement: () => new Element(),
      createElementNS: () => new Element()
    }
  });
  vm.runInContext(source, context);
  return {
    portrait, window, requests, warnings,
    frame: elements['.portrait-frame'],
    get image() { return portrait.querySelector('img'); },
    caption: elements['.portrait-caption-text'],
    status: elements['.portrait-load-status'],
    click: async selector => { await elements[selector].fire('click'); await settle(); },
    resolve: url => pending.get(url).resolve(),
    reject: url => pending.get(url).reject(),
    evaluate: () => vm.runInContext(source, context),
    settle
  };
}

test('the first pass is frameless until the final photo reveals its assigned frame', async () => {
  assert.match(layout, /<div class="portrait-frame">/);
  assert.doesNotMatch(layout, /<div class="portrait-frame"[^>]+data-frame/);
  const state = setup();
  assert.equal(state.frame.dataset.frame, undefined);
  for (let index = 1; index < files.length; index++) {
    await state.click('.portrait-photo');
    assert.equal(state.image.src, asset('web', index));
    assert.equal(state.frame.dataset.frame, index === 5 ? 'double-oval' : undefined);
  }
  assert.equal(state.caption.textContent, 'oops, end of this roll!');
  await state.click('.portrait-next');
  assert.equal(state.image.src, asset('web', 0));
  assert.equal(state.image.alt, 'Torque Dandachi');
  assert.equal(state.frame.dataset.frame, 'curls');
});

test('each photo retains its fixed frame across repeated forward rolls', async () => {
  const state = setup();
  const photoFrames = frames.slice(0, files.length);
  for (let index = 0; index < 5; index++) await state.click('.portrait-next');
  for (let cycle = 0; cycle < 3; cycle++) {
    for (let photo = 0; photo < files.length; photo++) {
      await state.click('.portrait-next');
      assert.equal(state.frame.dataset.frame, photoFrames[photo]);
      assert.equal(state.image.src, asset('web', photo));
      if (photo === 0) assert.equal(state.image.alt, 'Torque Dandachi');
      if (photo === 5) assert.equal(state.caption.textContent, 'oops, end of this roll!');
    }
  }
});

test('previous navigation requires five steps to activate frames and never deactivates them', async () => {
  const state = setup();
  for (let step = 1; step <= 5; step++) {
    await state.click('.portrait-previous');
    assert.equal(state.image.src, asset('web', files.length - step));
    assert.equal(state.frame.dataset.frame, step === 5 ? 'scrolls' : undefined);
    if (step === 1) assert.equal(state.caption.textContent, 'oops, end of this roll!');
  }

  for (let photo = 2; photo < files.length; photo++) {
    await state.click('.portrait-next');
    assert.equal(state.frame.dataset.frame, frames[photo]);
  }
  await state.click('.portrait-next');
  assert.equal(state.image.src, asset('web', 0));
  assert.equal(state.frame.dataset.frame, 'curls');
  await state.click('.portrait-previous');
  assert.equal(state.image.src, asset('web', 5));
  assert.equal(state.frame.dataset.frame, 'double-oval');
});

test('opposite-direction steps cancel activation progress in both directions', async () => {
  for (const [outward, inward, expected] of [
    ['.portrait-next', '.portrait-previous', 'scrolls'],
    ['.portrait-previous', '.portrait-next', 'double-oval']
  ]) {
    const state = setup();
    for (let step = 0; step < 4; step++) {
      await state.click(outward);
      assert.equal(state.frame.dataset.frame, undefined);
    }
    for (let step = 0; step < 8; step++) {
      await state.click(inward);
      assert.equal(state.frame.dataset.frame, undefined);
    }
    await state.click(inward);
    assert.equal(state.frame.dataset.frame, expected);
  }
});

test('fixed frame assignments are identical in both navigation directions', async () => {
  const state = setup();
  for (let index = 0; index < 6; index++) await state.click('.portrait-next');
  const forward = [{ frame: 'curls', file: asset('web', 0) }];
  for (let index = 1; index < 36; index++) {
    await state.click('.portrait-next');
    forward.push({ frame: state.frame.dataset.frame, file: state.image.src });
  }
  for (let index = forward.length - 2; index >= 0; index--) {
    await state.click('.portrait-previous');
    assert.equal(state.frame.dataset.frame, forward[index].frame);
    assert.equal(state.image.src, forward[index].file);
  }
});

test('backtracking before activation remains frameless, and reloading resets activation', async () => {
  const state = setup();
  for (let index = 0; index < 4; index++) await state.click('.portrait-next');
  for (let index = 0; index < 4; index++) {
    await state.click('.portrait-previous');
    assert.equal(state.frame.dataset.frame, undefined);
  }
  for (let index = 0; index < 5; index++) await state.click('.portrait-next');
  assert.equal(state.frame.dataset.frame, 'double-oval');
  const reloaded = setup();
  assert.equal(reloaded.frame.dataset.frame, undefined);
  await reloaded.click('.portrait-next');
  assert.equal(reloaded.frame.dataset.frame, undefined);
});

test('caption links and descriptive alt text survive framed rolls', async () => {
  const state = setup();
  for (let index = 0; index < 7; index++) await state.click('.portrait-photo');
  assert.equal(state.frame.dataset.frame, 'scrolls');
  assert.equal(state.caption.textContent, 'Me and my friend Ayo ');
  const link = state.caption.children[1];
  assert.equal(link.href, 'https://low-dim.top');
  assert.equal(link.children[2].attributes.class, 'link-icon');
  assert.equal(link.children[2].attributes['aria-hidden'], 'true');
  assert.equal(link.children[2].children[0].attributes.href, '#arrow-up-right');
  await state.click('.portrait-photo');
  assert.equal(state.image.alt, 'Two people presenting in front of a projected artwork');
  assert.match(state.caption.textContent.replace(/\s+/g, ' '), /Me and my partner in life and crime presenting our installation at a gallery in SF/);
});

test('the shuffle assigns distinct frames once per visit and never reassigns on navigation', async () => {
  let calls = 0;
  const state = setup({ random: () => { calls++; return 0; } });
  assert.equal(calls, frames.length - 1);
  for (let index = 0; index < 5; index++) await state.click('.portrait-next');
  const assigned = [];
  for (let index = 0; index < files.length; index++) {
    await state.click('.portrait-next');
    assigned.push(state.frame.dataset.frame);
  }
  assert.deepEqual(assigned, ['scrolls', 'loops', 'arches', 'leaves', 'double-oval', 'soft-wave']);
  assert.equal(new Set(assigned).size, files.length);
  for (let index = 0; index < 36; index++) await state.click('.portrait-previous');
  assert.equal(calls, frames.length - 1);

  let reloadCalls = 0;
  const reloaded = setup({ random: () => reloadCalls++ === 0 ? 0 : .999 });
  for (let index = 0; index < 6; index++) await reloaded.click('.portrait-next');
  assert.equal(reloaded.frame.dataset.frame, 'looped-wave');
  assert.notEqual(reloaded.frame.dataset.frame, assigned[0]);
});

test('all previews warm up once, while only the current web image and neighbours preload', async () => {
  const state = setup();
  await state.settle();
  const previews = state.requests.filter(image => image.src.includes('/previews/'));
  const web = state.requests.filter(image => image.src.includes('/web/'));
  assert.equal(previews.length, 6);
  assert.equal(new Set(previews.map(image => image.src)).size, 6);
  assert.equal(web.length, 3);
  assert.equal(state.image.src, asset('web', 0));
  const saving = setup({ saveData: true });
  await saving.settle();
  assert.equal(saving.requests.filter(image => image.src.includes('/web/')).length, 1);
  assert.equal(saving.requests.filter(image => image.src.includes('/previews/')).length, 6);
  const before = state.requests.length;
  state.evaluate();
  await state.settle();
  assert.equal(state.requests.length, before);
});

test('background preloads do not delay the initial page load', async () => {
  const state = setup({ readyState: 'loading' });
  await state.settle();
  assert.equal(state.image.src, asset('previews', 0));
  assert.equal(state.requests.length, 1);
  state.window.fire('load');
  await state.settle();
  assert.equal(state.image.src, asset('web', 0));
  assert.equal(state.requests.filter(photo => photo.src.includes('/previews/')).length, 6);
});

test('a slow preview keeps the old coherent photo; its web upgrade preserves caption nodes', async () => {
  const state = setup({ deferred: new Set([asset('previews', 1), asset('web', 1)]), saveData: true });
  await state.settle();
  const before = state.image;
  const click = state.click('.portrait-next');
  await state.settle();
  assert.equal(state.image, before);
  assert.equal(state.caption.textContent, 'A photo of me at the SF Ikea :)');
  assert.equal(state.frame.dataset.frame, undefined);
  assert.equal(state.portrait.attributes['aria-busy'], 'true');
  state.resolve(asset('previews', 1));
  await click;
  assert.equal(state.image.src, asset('previews', 1));
  assert.equal(state.caption.textContent, 'Me and my friend Ayo ');
  assert.equal(state.portrait.dataset.photoQuality, 'previews');
  assert.equal(state.portrait.attributes['aria-busy'], 'false');
  const link = state.caption.children[1];
  state.resolve(asset('web', 1));
  await state.settle();
  assert.equal(state.image.src, asset('web', 1));
  assert.equal(state.caption.children[1], link);
  assert.equal(state.portrait.dataset.photoQuality, 'web');
});

test('out-of-order previews cannot overwrite the newest selection', async () => {
  const state = setup({ deferred: new Set([asset('previews', 1), asset('previews', 2)]), saveData: true });
  await state.settle();
  const first = state.click('.portrait-next');
  const second = state.click('.portrait-next');
  await state.settle();
  state.resolve(asset('previews', 2));
  await second;
  const image = state.image;
  const caption = state.caption.textContent;
  assert.equal(image.src, asset('web', 2));
  assert.match(caption, /installation at a gallery/);
  state.resolve(asset('previews', 1));
  await first;
  assert.equal(state.image, image);
  assert.equal(state.caption.textContent, caption);
});

test('a late high-resolution upgrade cannot change a newer photo', async () => {
  const state = setup({ deferred: new Set([asset('web', 1)]), saveData: true });
  await state.settle();
  await state.click('.portrait-next');
  assert.equal(state.image.src, asset('previews', 1));
  await state.click('.portrait-next');
  const image = state.image;
  const caption = state.caption.textContent;
  state.resolve(asset('web', 1));
  await state.settle();
  assert.equal(state.image, image);
  assert.equal(state.caption.textContent, caption);
  await state.click('.portrait-previous');
  assert.equal(state.image.src, asset('web', 1));
  assert.equal(state.requests.filter(photo => photo.src === asset('web', 1)).length, 1);
});

test('failures retain the matching photo, allow navigation, and prefer a working sharper image', async () => {
  const fallback = setup({ failures: new Set([asset('previews', 1)]), saveData: true });
  await fallback.settle();
  await fallback.click('.portrait-next');
  assert.equal(fallback.image.src, asset('web', 1));
  assert.equal(fallback.caption.textContent, 'Me and my friend Ayo ');
  assert.equal(fallback.status.hidden, true);
  assert.ok(fallback.warnings.length);

  const previewOnly = setup({ failures: new Set([asset('web', 1)]), saveData: true });
  await previewOnly.settle();
  await previewOnly.click('.portrait-next');
  assert.equal(previewOnly.image.src, asset('previews', 1));
  assert.equal(previewOnly.caption.textContent, 'Me and my friend Ayo ');
  assert.equal(previewOnly.portrait.dataset.photoQuality, 'previews');
  assert.ok(previewOnly.warnings.length);

  const failed = setup({ failures: new Set([asset('previews', 1), asset('web', 1)]), saveData: true });
  await failed.settle();
  const oldImage = failed.image;
  await failed.click('.portrait-next');
  assert.equal(failed.image, oldImage);
  assert.equal(failed.caption.textContent, 'A photo of me at the SF Ikea :)');
  assert.equal(failed.status.hidden, false);
  assert.match(failed.status.textContent, /Could not load/);
  assert.equal(failed.portrait.attributes['aria-busy'], 'false');
  await failed.click('.portrait-next');
  assert.equal(failed.image.src, asset('web', 2));
  assert.equal(failed.status.hidden, true);
});

test('page exit blocks late swaps and bfcache restoration resumes the selected photo', async () => {
  const state = setup({ deferred: new Set([asset('previews', 1), asset('web', 1)]), saveData: true });
  await state.settle();
  const click = state.click('.portrait-next');
  state.window.fire('pagehide');
  state.resolve(asset('previews', 1));
  await click;
  assert.equal(state.image.src, asset('web', 0));
  assert.equal(state.caption.textContent, 'A photo of me at the SF Ikea :)');
  state.window.fire('pageshow');
  await state.settle();
  assert.equal(state.image.src, asset('previews', 1));
  assert.equal(state.caption.textContent, 'Me and my friend Ayo ');
  state.resolve(asset('web', 1));
  await state.settle();
  assert.equal(state.image.src, asset('web', 1));
});

test('load events support browsers without decode and a failed initial preview recovers', async () => {
  const events = setup({ decode: false });
  await events.settle();
  await events.click('.portrait-next');
  assert.equal(events.image.src, asset('web', 1));
  assert.equal(events.image.listeners.load.length, 0);
  assert.equal(events.image.listeners.error.length, 0);
  const initial = setup({ failures: new Set([asset('previews', 0)]) });
  await initial.settle();
  assert.equal(initial.image.src, asset('web', 0));
  assert.equal(initial.caption.textContent, 'A photo of me at the SF Ikea :)');
  assert.equal(initial.portrait.attributes['aria-busy'], 'false');
});

test('cached web images do not downgrade, and repeated rolls do not refetch assets', async () => {
  const state = setup();
  await state.settle();
  await state.click('.portrait-next');
  assert.equal(state.image.src, asset('web', 1));
  for (let index = 0; index < 30; index++) await state.click('.portrait-next');
  assert.equal(state.requests.length, 12);
  assert.equal(new Set(state.requests.map(image => image.src)).size, 12);
  assert.match(layout, /portraits\/previews\/portrait-main\.jpg/);
  assert.match(layout, /decoding="async" fetchpriority="high"/);
  assert.match(layout, /resources\/portrait-carousel\.js.*defer/);
});

test('all eight frames use theme-colored alpha masks and preserve the photo box', () => {
  frames.forEach((frame, index) => {
    const file = `${index + 1}-${frame}.svg`;
    const svg = fs.readFileSync(path.join(root, 'resources/portraits/frames', file), 'utf8');
    assert.match(svg, /viewBox="0 0 685 759"/);
    assert.match(svg, /<path /);
    if (index < 5) {
      for (const [original, thicker] of [['3.5', '7'], ['1.3', '2.6'], ['3', '6'], ['2.4', '4.8']]) {
        assert.ok(svg.includes(`path[stroke-width="${original}"]{stroke-width:${thicker}}`));
      }
    } else {
      assert.match(svg, /stroke-width="(?:6|7)"/);
      assert.match(svg, /stroke-width="4\.8"/);
    }
    assert.ok(css.includes(`.portrait-frame[data-frame="${frame}"]{--portrait-mask:url("../portraits/frames/${file}")}`));
  });
  assert.match(css, /\.portrait-frame\[data-frame\]::after\{content:"";position:absolute;inset:0;pointer-events:none;background:var\(--c-pop\)/);
  assert.ok(css.includes('-webkit-mask:var(--portrait-mask) center/100% 100% no-repeat'));
  assert.ok(css.includes('mask:var(--portrait-mask) center/100% 100% no-repeat;mask-mode:alpha'));
  assert.match(css, /\.portrait img\{[^}]+aspect-ratio:4\/4\.5/);
  assert.match(css, /\.portrait-frame\[data-frame\] img\{clip-path:inset\(6\.1% 6\.7%\)\}/);
  assert.ok(css.includes('.portrait-frame[data-frame="double-oval"] img{clip-path:ellipse(43.3% 43.9% at 50% 50%)}'));
  const oval = fs.readFileSync(path.join(root, 'resources/portraits/frames/6-double-oval.svg'), 'utf8');
  assert.match(oval, /<ellipse cx="342\.5" cy="379\.5" rx="296\.5" ry="333\.5"/);
  assert.doesNotMatch(css, /\.portrait-frame\[data-frame\] img\{[^}]*(?:width|height|transform):/);
  assert.ok(css.includes('.portrait img{aspect-ratio:4/3.5}'));
});
