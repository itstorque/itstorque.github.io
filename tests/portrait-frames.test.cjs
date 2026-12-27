const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const layout = fs.readFileSync(path.join(root, '_layouts/classic_home.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'resources/css/classic.css'), 'utf8');
const source = layout.match(/<script>([\s\S]+?)<\/script>/)[1];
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
    this.textContent = '';
  }
  set textContent(value) { this.children = value === '' ? [] : [value]; }
  get textContent() {
    return this.children.map(child => typeof child === 'string' ? child : child.textContent).join('');
  }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, listener) { this.listeners[name] = listener; }
}

function setup({ random = () => .999 } = {}) {
  const elements = Object.fromEntries([
    '.portrait-frame', 'img', '.portrait-caption-text',
    '.portrait-photo', '.portrait-next', '.portrait-previous'
  ].map(selector => [selector, new Element()]));
  const portrait = { querySelector: selector => elements[selector] };
  vm.runInNewContext(source, {
    Math: Object.assign(Object.create(Math), { random }),
    document: {
      querySelector: selector => {
        assert.equal(selector, '.portrait');
        return portrait;
      },
      createElement: () => new Element(),
      createElementNS: () => new Element()
    }
  });
  return {
    frame: elements['.portrait-frame'],
    image: elements.img,
    caption: elements['.portrait-caption-text'],
    click: selector => elements[selector].listeners.click()
  };
}

test('the first pass is frameless until the final photo reveals its assigned frame', () => {
  assert.match(layout, /<div class="portrait-frame">/);
  assert.doesNotMatch(layout, /<div class="portrait-frame"[^>]+data-frame/);
  const state = setup();
  assert.equal(state.frame.dataset.frame, undefined);
  for (let index = 1; index < files.length; index++) {
    state.click('.portrait-photo');
    assert.equal(state.image.src, `/resources/portraits/${files[index]}`);
    assert.equal(state.frame.dataset.frame, index === 5 ? 'double-oval' : undefined);
  }
  assert.equal(state.caption.textContent, 'oops, end of this roll!');
  state.click('.portrait-next');
  assert.equal(state.image.src, '/resources/portraits/portrait-main.jpg');
  assert.equal(state.image.alt, 'Torque Dandachi');
  assert.equal(state.frame.dataset.frame, 'curls');
});

test('each photo retains its fixed frame across repeated forward rolls', () => {
  const state = setup();
  const photoFrames = frames.slice(0, files.length);
  for (let index = 0; index < 5; index++) state.click('.portrait-next');
  for (let cycle = 0; cycle < 3; cycle++) {
    for (let photo = 0; photo < files.length; photo++) {
      state.click('.portrait-next');
      assert.equal(state.frame.dataset.frame, photoFrames[photo]);
      assert.equal(state.image.src, `/resources/portraits/${files[photo]}`);
      if (photo === 0) assert.equal(state.image.alt, 'Torque Dandachi');
      if (photo === 5) assert.equal(state.caption.textContent, 'oops, end of this roll!');
    }
  }
});

test('previous navigation requires five steps to activate frames and never deactivates them', () => {
  const state = setup();
  for (let step = 1; step <= 5; step++) {
    state.click('.portrait-previous');
    assert.equal(state.image.src, `/resources/portraits/${files[files.length - step]}`);
    assert.equal(state.frame.dataset.frame, step === 5 ? 'scrolls' : undefined);
    if (step === 1) assert.equal(state.caption.textContent, 'oops, end of this roll!');
  }

  for (let photo = 2; photo < files.length; photo++) {
    state.click('.portrait-next');
    assert.equal(state.frame.dataset.frame, frames[photo]);
  }
  state.click('.portrait-next');
  assert.equal(state.image.src, '/resources/portraits/portrait-main.jpg');
  assert.equal(state.frame.dataset.frame, 'curls');
  state.click('.portrait-previous');
  assert.equal(state.image.src, '/resources/portraits/portrait-3.jpg');
  assert.equal(state.frame.dataset.frame, 'double-oval');
});

test('opposite-direction steps cancel activation progress in both directions', () => {
  for (const [outward, inward, expected] of [
    ['.portrait-next', '.portrait-previous', 'scrolls'],
    ['.portrait-previous', '.portrait-next', 'double-oval']
  ]) {
    const state = setup();
    for (let step = 0; step < 4; step++) {
      state.click(outward);
      assert.equal(state.frame.dataset.frame, undefined);
    }
    for (let step = 0; step < 8; step++) {
      state.click(inward);
      assert.equal(state.frame.dataset.frame, undefined);
    }
    state.click(inward);
    assert.equal(state.frame.dataset.frame, expected);
  }
});

test('fixed frame assignments are identical in both navigation directions', () => {
  const state = setup();
  for (let index = 0; index < 6; index++) state.click('.portrait-next');
  const forward = [{ frame: 'curls', file: '/resources/portraits/portrait-main.jpg' }];
  for (let index = 1; index < 36; index++) {
    state.click('.portrait-next');
    forward.push({ frame: state.frame.dataset.frame, file: state.image.src });
  }
  for (let index = forward.length - 2; index >= 0; index--) {
    state.click('.portrait-previous');
    assert.equal(state.frame.dataset.frame, forward[index].frame);
    assert.equal(state.image.src, forward[index].file);
  }
});

test('backtracking before activation remains frameless, and reloading resets activation', () => {
  const state = setup();
  for (let index = 0; index < 4; index++) state.click('.portrait-next');
  for (let index = 0; index < 4; index++) {
    state.click('.portrait-previous');
    assert.equal(state.frame.dataset.frame, undefined);
  }
  for (let index = 0; index < 5; index++) state.click('.portrait-next');
  assert.equal(state.frame.dataset.frame, 'double-oval');
  const reloaded = setup();
  assert.equal(reloaded.frame.dataset.frame, undefined);
  reloaded.click('.portrait-next');
  assert.equal(reloaded.frame.dataset.frame, undefined);
});

test('caption links and descriptive alt text survive framed rolls', () => {
  const state = setup();
  for (let index = 0; index < 7; index++) state.click('.portrait-photo');
  assert.equal(state.frame.dataset.frame, 'scrolls');
  assert.equal(state.caption.textContent, 'Me and my friend Ayo ');
  const link = state.caption.children[1];
  assert.equal(link.href, 'https://low-dim.top');
  assert.equal(link.children[2].attributes.class, 'link-icon');
  assert.equal(link.children[2].attributes['aria-hidden'], 'true');
  assert.equal(link.children[2].children[0].attributes.href, '#arrow-up-right');
  state.click('.portrait-photo');
  assert.equal(state.image.alt, 'Two people presenting in front of a projected artwork');
  assert.match(state.caption.textContent.replace(/\s+/g, ' '), /Me and my partner in life and crime presenting our installation at a gallery in SF/);
});

test('the shuffle assigns distinct frames once per visit and never reassigns on navigation', () => {
  let calls = 0;
  const state = setup({ random: () => { calls++; return 0; } });
  assert.equal(calls, frames.length - 1);
  for (let index = 0; index < 5; index++) state.click('.portrait-next');
  const assigned = [];
  for (let index = 0; index < files.length; index++) {
    state.click('.portrait-next');
    assigned.push(state.frame.dataset.frame);
  }
  assert.deepEqual(assigned, ['scrolls', 'loops', 'arches', 'leaves', 'double-oval', 'soft-wave']);
  assert.equal(new Set(assigned).size, files.length);
  for (let index = 0; index < 36; index++) state.click('.portrait-previous');
  assert.equal(calls, frames.length - 1);

  let reloadCalls = 0;
  const reloaded = setup({ random: () => reloadCalls++ === 0 ? 0 : .999 });
  for (let index = 0; index < 6; index++) reloaded.click('.portrait-next');
  assert.equal(reloaded.frame.dataset.frame, 'looped-wave');
  assert.notEqual(reloaded.frame.dataset.frame, assigned[0]);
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
