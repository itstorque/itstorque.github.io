(() => {
  const fundamental = 2 * Math.PI * 2.2;
  const damping = 4.2;
  const lifetime = 1.4;

  function validate(position, amplitude, count) {
    if (!Number.isFinite(position) || position < 0 || position > 1) {
      throw new RangeError('The string position must be between 0 and 1.');
    }
    if (!Number.isFinite(amplitude) || !Number.isInteger(count) || count < 1 || count > 256) {
      throw new RangeError('The amplitude must be finite and the mode count must be an integer from 1 to 256.');
    }
  }

  function pluckModes(position, amplitude, count = 64) {
    validate(position, amplitude, count);
    if (position === 0 || position === 1 || amplitude === 0) return [];
    const modes = [];
    for (let number = 1; number <= count; number++) {
      const sine = Math.sin(number * Math.PI * position);
      if (Math.abs(sine) < 1e-12) continue;
      modes.push({
        number,
        coefficient: 2 * amplitude * sine / (Math.PI ** 2 * number ** 2 * position * (1 - position))
      });
    }
    return modes;
  }

  function harmonicModes(position, amplitude, count = 8) {
    validate(position, amplitude, count);
    return [{ number: Math.min(count, Math.floor(position * count) + 1), coefficient: amplitude }];
  }

  function temporalFactor(number, seconds) {
    const frequency = Math.sqrt((number * fundamental) ** 2 - damping ** 2);
    return Math.exp(-damping * seconds) *
      (Math.cos(frequency * seconds) + damping / frequency * Math.sin(frequency * seconds));
  }

  function displacement(modes, position, seconds) {
    if (!Number.isFinite(position) || position < 0 || position > 1 || !Number.isFinite(seconds) || seconds < 0) {
      throw new RangeError('The sample position must be between 0 and 1 and time must be nonnegative.');
    }
    if (position === 0 || position === 1) return 0;
    return modes.reduce((sum, mode) =>
      sum + mode.coefficient * Math.sin(mode.number * Math.PI * position) * temporalFactor(mode.number, seconds), 0);
  }

  function createSampler(modes, segments) {
    const basis = modes.map(mode => Float64Array.from({ length: segments + 1 }, (_, index) =>
      index === 0 || index === segments ? 0 : Math.sin(mode.number * Math.PI * index / segments)));
    return seconds => {
      const samples = new Float64Array(segments + 1);
      modes.forEach((mode, modeIndex) => {
        const factor = mode.coefficient * temporalFactor(mode.number, seconds);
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

  function strumAmplitude(speed) {
    if (!Number.isFinite(speed) || speed < 0) {
      throw new RangeError('The crossing speed must be finite and nonnegative.');
    }
    return .75 + 11.25 * -Math.expm1(-speed / 900);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { pluckModes, harmonicModes, displacement, createSampler, findCrossing, normalSpeed, strumAmplitude };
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
  let previous = null;
  let frame = null;

  document.querySelectorAll('hr, section, article, header, footer, h1, h2, h3, summary, .article-end').forEach(element => {
    const style = getComputedStyle(element);
    const isRule = element.tagName === 'HR';
    if (!isRule && (parseFloat(style.borderLeftWidth) > 0 || parseFloat(style.borderRightWidth) > 0)) return;
    for (const side of ['top', 'bottom']) {
      const width = parseFloat(style.getPropertyValue(`border-${side}-width`));
      const borderStyle = style.getPropertyValue(`border-${side}-style`);
      if (width > 0 && width <= 3 && !['none', 'hidden'].includes(borderStyle)) {
        states.push({ element, side, width, borderStyle });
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
  }

  function reset() {
    previous = null;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    active.forEach(restore);
  }

  function draw(state, line, seconds) {
    const width = line.right - line.left;
    const samples = state.sample(seconds);
    state.svg.setAttribute('viewBox', `0 0 ${width} 40`);
    state.svg.style.left = `${line.left}px`;
    state.svg.style.top = `${line.y - 20}px`;
    state.svg.style.width = `${width}px`;
    state.path.setAttribute('d', Array.from(samples, (value, index) =>
      `${index === 0 ? 'M' : 'L'}${(index * width / state.segments).toFixed(3)},${(20 + value).toFixed(3)}`).join(' '));
  }

  function animate(timestamp) {
    frame = null;
    active.forEach(state => {
      const seconds = (timestamp - state.started) / 1000;
      const line = geometry(state);
      if (seconds >= lifetime || !line || !state.element.isConnected) restore(state);
      else draw(state, line, Math.max(0, seconds));
    });
    if (active.size) frame = requestAnimationFrame(animate);
  }

  function strum(state, line, crossing, speed) {
    const width = line.right - line.left;
    const amplitude = crossing.direction * strumAmplitude(speed);
    const modes = model === 'harmonic'
      ? harmonicModes(crossing.position, amplitude)
      : pluckModes(crossing.position, amplitude, Math.max(1, Math.min(64, Math.floor(width / 8))));
    if (!modes.length) return;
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
    state.svg.dataset.strumModel = model;
    state.svg.dataset.strumPosition = crossing.position.toFixed(6);
    state.svg.dataset.strumModes = modes.map(mode => mode.number).join(',');
    state.svg.dataset.strumSpeed = speed.toFixed(3);
    state.svg.dataset.strumAmplitude = amplitude.toFixed(3);
    state.segments = Math.max(32, Math.min(512, Math.ceil(width / 4)));
    state.sample = createSampler(modes, state.segments);
    state.started = performance.now();
    active.add(state);
    draw(state, line, 0);
    if (frame === null) frame = requestAnimationFrame(animate);
  }

  function move(event) {
    if (reducedMotion.matches || !hover.matches || !['mouse', 'pen'].includes(event.pointerType) || event.buttons) {
      previous = null;
      return;
    }
    const events = event.getCoalescedEvents ? [...event.getCoalescedEvents(), event] : [event];
    events.forEach(sample => {
      const current = { x: sample.clientX, y: sample.clientY, time: sample.timeStamp };
      if (previous) {
        states.forEach(state => {
          const line = geometry(state);
          if (!line) return;
          const crossing = findCrossing(previous, current, line);
          if (crossing) strum(state, line, crossing, normalSpeed(previous, current));
        });
      }
      previous = current;
    });
  }

  window.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', () => { previous = null; });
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
