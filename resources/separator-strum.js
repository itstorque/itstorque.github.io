(() => {
  const settingsDefaults = Object.freeze({
    frequency: 4.2, damping: 1.8, lifetime: 4.4, threshold: 28,
    maxVelocity: 300, sensitivity: 1000, maxModes: 64, model: 'pluck'
  });
  const settingsLimits = {
    frequency: [.25, 10], damping: [0, 20], lifetime: [.2, 10], threshold: [2, 40],
    maxVelocity: [0, 600], sensitivity: [20, 5000], maxModes: [1, 128]
  };
  const releaseThreshold = settingsDefaults.threshold;

  function resolveSettings(overrides = {}) {
    if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
      throw new TypeError('String settings must be an object.');
    }
    for (const name of Object.keys(overrides)) {
      if (!Object.prototype.hasOwnProperty.call(settingsDefaults, name)) throw new RangeError(`Unknown string setting: ${name}.`);
    }
    const settings = { ...settingsDefaults, ...overrides };
    for (const [name, [minimum, maximum]] of Object.entries(settingsLimits)) {
      if (!Number.isFinite(settings[name]) || settings[name] < minimum || settings[name] > maximum) {
        throw new RangeError(`${name} must be between ${minimum} and ${maximum}.`);
      }
    }
    if (!Number.isInteger(settings.maxModes)) throw new RangeError('maxModes must be an integer.');
    if (!['pluck', 'harmonic'].includes(settings.model)) throw new RangeError('model must be pluck or harmonic.');
    return settings;
  }

  function validate(position, amplitude, count, velocity = 0) {
    if (!Number.isFinite(position) || position < 0 || position > 1) {
      throw new RangeError('The string position must be between 0 and 1.');
    }
    if (!Number.isFinite(amplitude) || !Number.isFinite(velocity) || !Number.isInteger(count) || count < 1 || count > 256) {
      throw new RangeError('Amplitude and velocity must be finite and the mode count must be an integer from 1 to 256.');
    }
  }

  function pluckModes(position, amplitude, count = 64, velocity = 0) {
    validate(position, amplitude, count, velocity);
    if (position === 0 || position === 1 || amplitude === 0 && velocity === 0) return [];
    const modes = [];
    for (let number = 1; number <= count; number++) {
      const sine = Math.sin(number * Math.PI * position);
      if (Math.abs(sine) < 1e-12) continue;
      const factor = 2 * sine / (Math.PI ** 2 * number ** 2 * position * (1 - position));
      modes.push({
        number,
        coefficient: amplitude * factor,
        ...(velocity === 0 ? {} : { velocity: velocity * factor })
      });
    }
    return modes;
  }

  function harmonicModes(position, amplitude, count = 8, velocity = 0) {
    validate(position, amplitude, count, velocity);
    return [{
      number: Math.min(count, Math.floor(position * count) + 1),
      coefficient: amplitude,
      ...(velocity === 0 ? {} : { velocity })
    }];
  }

  function temporalFactor(mode, seconds, settings) {
    const natural = mode.number * 2 * Math.PI * settings.frequency;
    const damping = settings.damping;
    const discriminant = natural ** 2 - damping ** 2;
    const initial = (mode.velocity || 0) + damping * mode.coefficient;
    if (Math.abs(discriminant) <= 1e-10 * Math.max(natural ** 2, damping ** 2, 1)) {
      return Math.exp(-damping * seconds) * (mode.coefficient + initial * seconds);
    }
    if (discriminant > 0) {
      const frequency = Math.sqrt(discriminant);
      return Math.exp(-damping * seconds) *
        (mode.coefficient * Math.cos(frequency * seconds) + initial / frequency * Math.sin(frequency * seconds));
    }
    const rate = Math.sqrt(-discriminant);
    return .5 * (mode.coefficient + initial / rate) * Math.exp((-damping + rate) * seconds) +
      .5 * (mode.coefficient - initial / rate) * Math.exp((-damping - rate) * seconds);
  }

  function displacement(modes, position, seconds, overrides = settingsDefaults) {
    if (!Number.isFinite(position) || position < 0 || position > 1 || !Number.isFinite(seconds) || seconds < 0) {
      throw new RangeError('The sample position must be between 0 and 1 and time must be nonnegative.');
    }
    const settings = resolveSettings(overrides);
    if (position === 0 || position === 1) return 0;
    return modes.reduce((sum, mode) =>
      sum + Math.sin(mode.number * Math.PI * position) * temporalFactor(mode, seconds, settings), 0);
  }

  function createSampler(modes, segments, overrides = settingsDefaults) {
    const settings = resolveSettings(overrides);
    const basis = modes.map(mode => Float64Array.from({ length: segments + 1 }, (_, index) =>
      index === 0 || index === segments ? 0 : Math.sin(mode.number * Math.PI * index / segments)));
    return seconds => {
      const samples = new Float64Array(segments + 1);
      modes.forEach((mode, modeIndex) => {
        const factor = temporalFactor(mode, seconds, settings);
        for (let index = 1; index < segments; index++) samples[index] += factor * basis[modeIndex][index];
      });
      return samples;
    };
  }

  function findCrossing(previous, current, line) {
    if (!previous || line.right <= line.left || previous.y === current.y || previous.y === line.y) return null;
    const fraction = (line.y - previous.y) / (current.y - previous.y);
    if (fraction < 0 || fraction > 1) return null;
    const x = previous.x + fraction * (current.x - previous.x);
    if (x < line.left || x > line.right) return null;
    return { position: (x - line.left) / (line.right - line.left), direction: Math.sign(current.y - previous.y) };
  }

  function normalSpeed(previous, current) {
    const distance = current.y - previous.y;
    const elapsed = current.time - previous.time;
    if (!Number.isFinite(distance) || !Number.isFinite(previous.time) || !Number.isFinite(current.time)) {
      throw new RangeError('Pointer samples must have finite coordinates and timestamps.');
    }
    // Coalesced samples can share a timestamp; this is not an infinitely fast swipe.
    return elapsed > 0 ? Math.abs(distance) * 1000 / elapsed : 0;
  }

  function releaseVelocity(speed, overrides = settingsDefaults) {
    if (!Number.isFinite(speed) || speed < 0) {
      throw new RangeError('The crossing speed must be finite and nonnegative.');
    }
    const settings = resolveSettings(overrides);
    return settings.maxVelocity * Math.tanh(speed / settings.sensitivity);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      pluckModes, harmonicModes, displacement, createSampler, findCrossing, normalSpeed,
      releaseVelocity, releaseThreshold, resolveSettings, settingsDefaults
    };
    return;
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hover = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const requestedModel = new URLSearchParams(window.location.search).get('strum');
  const model = requestedModel === 'harmonic' ? 'harmonic' : 'pluck';
  if (requestedModel && !['pluck', 'harmonic'].includes(requestedModel)) {
    console.warn(`Unknown separator strum model "${requestedModel}"; using the plucked-string model.`);
  }
  const namespace = 'http://www.w3.org/2000/svg';
  const states = [];
  const active = new Set();
  const held = new Set();
  let previous = null;
  let frame = null;

  const settingAttributes = {
    frequency: 'strumFrequency', damping: 'strumDamping', lifetime: 'strumLifetime',
    threshold: 'strumThreshold', maxVelocity: 'strumMaxVelocity', sensitivity: 'strumSensitivity',
    maxModes: 'strumMaxModes', model: 'strumModel'
  };

  function readSettings(element) {
    const overrides = { model };
    for (const [name, attribute] of Object.entries(settingAttributes)) {
      const value = element.dataset[attribute];
      if (value === undefined) continue;
      if (value.trim() === '') throw new RangeError(`${name} cannot be empty.`);
      overrides[name] = name === 'model' ? value.trim() : Number(value);
    }
    return resolveSettings(overrides);
  }

  function notify(state, phase) {
    if (typeof CustomEvent === 'undefined' || !state.element.dispatchEvent) return;
    state.element.dispatchEvent(new CustomEvent('strum:state', {
      bubbles: true,
      detail: {
        phase, position: state.position ?? .5, displacement: phase === 'idle' ? 0 : state.height,
        speed: state.speed || 0, velocity: state.velocity || 0, modeCount: state.modes?.length || 0
      }
    }));
  }

  function configure(state) {
    if (state.svg) restore(state);
    try {
      state.settings = readSettings(state.element);
    } catch (error) {
      state.settings = null;
      console.error('Invalid separator string settings.', error);
      if (typeof CustomEvent !== 'undefined' && state.element.dispatchEvent) {
        state.element.dispatchEvent(new CustomEvent('strum:error', { bubbles: true, detail: { message: error.message } }));
      }
      return;
    }
    state.position = .5;
    state.height = 0;
    state.speed = 0;
    state.velocity = 0;
    state.modes = [];
    notify(state, 'idle');
  }

  document.querySelectorAll('hr, section, article, header, footer, h1, h2, h3, summary, .article-end, [data-strum-string]').forEach(element => {
    const style = getComputedStyle(element);
    const isRule = element.tagName === 'HR';
    if (!isRule && (parseFloat(style.borderLeftWidth) > 0 || parseFloat(style.borderRightWidth) > 0)) return;
    for (const side of ['top', 'bottom']) {
      const width = parseFloat(style.getPropertyValue(`border-${side}-width`));
      const borderStyle = style.getPropertyValue(`border-${side}-style`);
      if (width > 0 && width <= 3 && !['none', 'hidden'].includes(borderStyle)) {
        const state = { element, side, width, borderStyle };
        configure(state);
        states.push(state);
        if (isRule) break;
      }
    }
  });

  function geometry(state) {
    const rect = state.element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 && state.element.tagName !== 'HR') return null;
    return {
      left: rect.left,
      right: rect.right,
      y: state.side === 'top' ? rect.top + state.width / 2 : rect.bottom - state.width / 2
    };
  }

  function restore(state) {
    state.svg.remove();
    const property = `border-${state.side}-color`;
    if (state.originalColor) state.element.style.setProperty(property, state.originalColor, state.originalPriority);
    else state.element.style.removeProperty(property);
    state.svg = null;
    active.delete(state);
    held.delete(state);
    notify(state, 'idle');
  }

  function reset() {
    previous = null;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    active.forEach(restore);
    held.forEach(restore);
  }

  function positionOverlay(state, line, center = 40) {
    const width = line.right - line.left;
    state.svg.setAttribute('viewBox', `0 0 ${width} ${center * 2}`);
    state.svg.style.left = `${line.left}px`;
    state.svg.style.top = `${line.y - center}px`;
    state.svg.style.width = `${width}px`;
    state.svg.style.height = `${center * 2}px`;
  }

  function draw(state, line, seconds) {
    const width = line.right - line.left;
    const samples = state.sample(seconds);
    let center = 40;
    for (const value of samples) center = Math.max(center, Math.ceil(Math.abs(value) + 8));
    positionOverlay(state, line, center);
    state.path.setAttribute('d', Array.from(samples, (value, index) =>
      `${index === 0 ? 'M' : 'L'}${(index * width / state.segments).toFixed(3)},${(center + value).toFixed(3)}`).join(' '));
  }

  function drawHeld(state, line) {
    const center = Math.max(40, Math.ceil(Math.abs(state.height) + 8));
    positionOverlay(state, line, center);
    const width = line.right - line.left;
    state.path.setAttribute('d', `M0,${center} L${(state.position * width).toFixed(3)},${(center + state.height).toFixed(3)} L${width},${center}`);
    state.svg.dataset.strumPosition = state.position.toFixed(6);
    state.svg.dataset.strumAmplitude = state.height.toFixed(3);
    notify(state, 'held');
  }

  function animate(timestamp) {
    frame = null;
    active.forEach(state => {
      const seconds = (timestamp - state.started) / 1000;
      const line = geometry(state);
      if (seconds >= state.settings.lifetime || !line || !state.element.isConnected) restore(state);
      else draw(state, line, Math.max(0, seconds));
    });
    if (active.size) frame = requestAnimationFrame(animate);
  }

  function ensureOverlay(state) {
    if (!state.svg) {
      const property = `border-${state.side}-color`;
      const color = getComputedStyle(state.element).getPropertyValue(property);
      state.originalColor = state.element.style.getPropertyValue(property);
      state.originalPriority = state.element.style.getPropertyPriority(property);
      state.svg = document.createElementNS(namespace, 'svg');
      state.svg.setAttribute('class', 'separator-strum');
      state.svg.setAttribute('aria-hidden', 'true');
      state.svg.setAttribute('focusable', 'false');
      state.svg.style.color = color;
      state.path = document.createElementNS(namespace, 'path');
      state.path.setAttribute('fill', 'none');
      state.path.setAttribute('stroke', 'currentColor');
      state.path.setAttribute('stroke-width', state.width);
      if (state.borderStyle === 'dashed') state.path.setAttribute('stroke-dasharray', `${state.width * 3} ${state.width * 2}`);
      if (state.borderStyle === 'dotted') state.path.setAttribute('stroke-dasharray', `${state.width} ${state.width * 2}`);
      state.svg.append(state.path);
      document.body.append(state.svg);
      state.element.style.setProperty(property, 'transparent', 'important');
    }
    state.svg.dataset.strumModel = state.settings.model;
    state.svg.dataset.strumThreshold = String(state.settings.threshold);
  }

  function release(state, speed = 0) {
    const line = geometry(state);
    if (!line || state.height === 0) {
      restore(state);
      return;
    }
    const width = line.right - line.left;
    const settings = state.settings;
    const velocity = state.direction * releaseVelocity(speed, settings);
    const modes = settings.model === 'harmonic'
      ? harmonicModes(state.position, state.height, Math.min(8, settings.maxModes), velocity)
      : pluckModes(state.position, state.height, Math.max(1, Math.min(settings.maxModes, Math.floor(width / 8))), velocity);
    if (!modes.length) {
      restore(state);
      return;
    }
    held.delete(state);
    state.svg.dataset.strumPhase = 'ringing';
    state.svg.dataset.strumPosition = state.position.toFixed(6);
    state.svg.dataset.strumModes = modes.map(mode => mode.number).join(',');
    state.svg.dataset.strumSpeed = speed.toFixed(3);
    state.svg.dataset.strumAmplitude = state.height.toFixed(3);
    state.svg.dataset.strumReleaseVelocity = velocity.toFixed(3);
    state.segments = Math.max(32, Math.min(512, Math.ceil(width / 4)));
    state.sample = createSampler(modes, state.segments, settings);
    state.modes = modes;
    state.speed = speed;
    state.velocity = velocity;
    state.started = performance.now();
    active.add(state);
    draw(state, line, 0);
    notify(state, 'ringing');
    if (frame === null) frame = requestAnimationFrame(animate);
  }

  function catchString(state, line, crossing) {
    if (crossing.position === 0 || crossing.position === 1) return false;
    ensureOverlay(state);
    active.delete(state);
    if (!active.size && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    state.position = crossing.position;
    state.direction = crossing.direction;
    state.height = 0;
    state.modes = [];
    state.speed = 0;
    state.velocity = 0;
    state.svg.dataset.strumPhase = 'held';
    state.svg.dataset.strumModes = '';
    state.svg.dataset.strumSpeed = '0.000';
    state.svg.dataset.strumReleaseVelocity = '0.000';
    held.add(state);
    drawHeld(state, line);
    return true;
  }

  function pull(state, line, current) {
    const threshold = state.settings.threshold;
    const height = current.y - line.y;
    if (state.direction === 0 && Math.abs(height) > state.width / 2) state.direction = Math.sign(height);
    if (height * state.direction >= threshold) {
      if (current.y === previous.y) {
        restore(state);
        return;
      }
      const criticalY = line.y + state.direction * threshold;
      const fraction = (criticalY - previous.y) / (current.y - previous.y);
      const criticalX = previous.x + fraction * (current.x - previous.x);
      if (fraction >= 0 && fraction <= 1 && criticalX > line.left && criticalX < line.right) {
        state.position = (criticalX - line.left) / (line.right - line.left);
        state.height = state.direction * threshold;
        release(state, normalSpeed(previous, current));
        return;
      }
    }
    if (current.x <= line.left || current.x >= line.right) {
      release(state);
      return;
    }
    if (height * state.direction < 0 || Math.abs(height) >= threshold) {
      restore(state);
      return;
    }
    state.position = (current.x - line.left) / (line.right - line.left);
    state.height = height;
    drawHeld(state, line);
  }

  function leave() {
    previous = null;
    held.forEach(state => release(state));
  }

  function move(event) {
    if (reducedMotion.matches || !hover.matches) {
      reset();
      return;
    }
    if (!['mouse', 'pen'].includes(event.pointerType) || event.buttons) {
      leave();
      return;
    }
    const events = event.getCoalescedEvents ? [...event.getCoalescedEvents(), event] : [event];
    events.forEach(sample => {
      const current = { x: sample.clientX, y: sample.clientY, time: sample.timeStamp };
      states.forEach(state => {
        if (!state.settings) return;
        const line = geometry(state);
        if (!line) {
          if (held.has(state)) restore(state);
          return;
        }
        if (held.has(state)) {
          pull(state, line, current);
          return;
        }
        if (!previous) {
          if (Math.abs(current.y - line.y) <= state.width / 2 &&
            current.x > line.left && current.x < line.right) {
            catchString(state, line, { position: (current.x - line.left) / (line.right - line.left), direction: 0 });
            pull(state, line, current);
          }
          return;
        }
        const crossing = findCrossing(previous, current, line);
        if (crossing && catchString(state, line, crossing)) pull(state, line, current);
      });
      previous = current;
    });
  }

  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('strum:configure', event => {
    states.filter(state => state.element === event.target).forEach(configure);
    previous = null;
    if (!active.size && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
  });
  document.addEventListener('pointerleave', leave);
  window.addEventListener('pointercancel', leave);
  document.addEventListener('scroll', reset, { passive: true, capture: true });
  window.addEventListener('resize', reset);
  window.addEventListener('pagehide', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  reducedMotion.addEventListener('change', reset);
  hover.addEventListener('change', reset);
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(reset);
    observer.observe(document.body);
    states.forEach(state => observer.observe(state.element));
  }
})();
