(() => {
  const line = document.querySelector('.page-line');
  if (!line || line.dataset.pixelDuckReady) return;
  line.dataset.pixelDuckReady = 'initializing';
  const toggle = line.querySelector('.page-line-toggle');
  const scene = line.querySelector('.page-line-scene');
  const duck = line.querySelector('.page-line-walker');
  const sprite = duck.querySelector('.pixel-duck');
  const drops = document.querySelector('.duck-drops');
  const parade = line.querySelector('.duck-parade');
  const bubble = line.querySelector('.duck-bubble');
  const articleEnd = document.querySelector('.article-end');
  const horrified = line.dataset.duckMood === 'horrified';
  const horrifiedTakes = [
    "You're cooking WHAT?! Those could be my cousins!",
    'Optimal for whom?! Certainly not the egg!',
    'I came here for a walk, not a family horror story.'
  ];
  const configuredTakes = window.DUCK_HOT_TAKES;
  const validBank = Array.isArray(configuredTakes) && configuredTakes.length > 0 &&
    configuredTakes.every(take => typeof take === 'string' && take.trim().length > 0);
  const hotTakes = validBank ? [...new Set(configuredTakes)] : [];
  if (!validBank) console.error('The duck hot-take bank must contain at least one nonempty string.');

  const idleAfter = 30000;
  const attentionRadius = 160;
  const maxTreasures = 24;
  const treasureSize = 22;
  const openStateKey = 'duck-bar-open';
  const konami = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  let lastTake = -1;
  let lastActivity = Date.now();
  let lastKeyAt = 0;
  let keys = [];
  let dropBag = [];
  let landingOrder = 0;
  let idleTimer;
  let dropTimer;
  let speechTimer;
  let pinTimer;
  let paradeTimer;
  let celebrated = false;
  let suspended = false;
  let endObserver;
  let canPersist = true;
  let reactedToPage = false;

  function isActive() {
    return line.dataset.expanded === 'true' && !document.hidden && !suspended;
  }

  function setSleeping(sleeping) {
    line.toggleAttribute('data-sleeping', sleeping);
    duck.setAttribute('aria-label', horrified ? 'Ask the horrified duck about the eggs' :
      sleeping ? 'Wake the duck for a hot take' : 'Ask the duck for a hot take');
  }

  function scheduleIdle() {
    clearTimeout(idleTimer);
    if (!isActive() || horrified) return;
    idleTimer = setTimeout(() => {
      idleTimer = undefined;
      const remaining = idleAfter - (Date.now() - lastActivity);
      if (remaining > 0) scheduleIdle();
      else {
        hideSpeech();
        setSleeping(true);
        clearTimeout(dropTimer);
      }
    }, Math.max(0, idleAfter - (Date.now() - lastActivity)));
  }

  function activity() {
    lastActivity = Date.now();
    if (!isActive()) return;
    if (line.hasAttribute('data-sleeping')) {
      setSleeping(false);
      scheduleDrop();
    }
    if (!idleTimer) scheduleIdle();
  }

  function hideSpeech() {
    clearTimeout(speechTimer);
    clearTimeout(pinTimer);
    if (!horrified) line.removeAttribute('data-horrified');
    bubble.hidden = true;
    bubble.textContent = '';
    line.removeAttribute('data-speaking');
  }

  function positionBubble() {
    const center = duck.getBoundingClientRect().left + 20;
    const width = Math.min(288, Math.max(0, line.clientWidth - 16));
    const left = Math.max(8, Math.min(line.clientWidth - width - 8, center - width / 2));
    bubble.style.setProperty('--duck-bubble-left', `${left}px`);
    bubble.style.setProperty('--pixel-bubble-tail', `${Math.max(8, Math.min(width - 16, center - left))}px`);
  }

  function speak(text) {
    hideSpeech();
    line.setAttribute('data-speaking', '');
    positionBubble();
    bubble.hidden = false;
    bubble.textContent = text;
    speechTimer = setTimeout(hideSpeech, Math.max(4000, Math.min(9000, text.length * 90)));
  }

  function reactToPage() {
    if (!horrified || reactedToPage || !isActive()) return;
    reactedToPage = true;
    lastTake = 0;
    speak(horrifiedTakes[0]);
  }

  function reactToPin() {
    setExpanded(true);
    const post = line.dataset.pinPost;
    const onPost = window.location.pathname.replace(/(\/index\.html|\/)?$/, '/') === post;
    speak(onPost ? "That's my PIN! It's right here in the post!" : "That's my PIN! Who leaked it?!");
    line.setAttribute('data-horrified', '');
    if (!onPost) pinTimer = setTimeout(() => window.location.assign(post), 2500);
  }

  function clearParade() {
    clearTimeout(paradeTimer);
    parade.replaceChildren();
    line.removeAttribute('data-parade');
  }

  function pauseScene() {
    clearTimeout(idleTimer);
    idleTimer = undefined;
    clearTimeout(dropTimer);
    hideSpeech();
    clearParade();
    clearAttention();
  }

  function clearAttention() {
    line.removeAttribute('data-hovered');
    line.removeAttribute('data-ignore-hover');
  }

  function trackCursor(event) {
    if (event.pointerType === 'touch' || !isActive() ||
      !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) return;
    const rect = duck.getBoundingClientRect();
    const dx = event.clientX - rect.left - 20;
    const dy = event.clientY - rect.top - 22;
    if (Math.hypot(dx, dy) > attentionRadius) {
      clearAttention();
      return;
    }
    line.setAttribute('data-hovered', '');
    const facing = getComputedStyle(sprite).transform.startsWith('matrix(-1') ? -1 : 1;
    const gaze = dx / 20 * facing;
    const gazeY = (event.clientY - rect.top - 14) / 20;
    sprite.style.setProperty('--duck-head-angle', `${-8 + Math.max(-1, Math.min(1, gaze)) * 6}deg`);
    sprite.style.setProperty('--duck-gaze-x', `${Math.max(-.5, Math.min(.5, gaze * .5))}px`);
    sprite.style.setProperty('--duck-gaze-y', `${Math.max(-.4, Math.min(.4, gazeY * .4))}px`);
  }

  function savedExpanded() {
    if (canPersist) {
      try {
        return window.sessionStorage.getItem(openStateKey) === 'true';
      } catch (error) {
        canPersist = false;
        console.warn('Could not restore duck navigation state. The bar still works on this page.', error);
      }
    }
    return line.dataset.expanded === 'true';
  }

  function saveExpanded(expanded) {
    if (!canPersist) return;
    try {
      if (expanded) window.sessionStorage.setItem(openStateKey, 'true');
      else window.sessionStorage.removeItem(openStateKey);
    } catch (error) {
      canPersist = false;
      console.warn('Could not save duck navigation state. The bar still works on this page.', error);
    }
  }

  function setExpanded(expanded, persist = true) {
    const authorMode = line.dataset.authorMode === 'true';
    if (authorMode) {
      expanded = true;
      persist = false;
    }
    if (expanded && line.dataset.expanded !== 'true') {
      const phase = Math.random();
      const position = phase < .5 ? phase * 2 : (1 - phase) * 2;
      line.style.setProperty('--page-line-walk-phase', String(phase));
      line.style.setProperty('--page-line-spawn-position', `${position * 100}%`);
      line.style.setProperty('--page-line-spawn-facing', phase < .5 ? '1' : '-1');
    }
    line.dataset.expanded = String(expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', expanded ? 'Hide little pixel duck' : 'Show a little pixel duck');
    scene.hidden = !expanded;
    scene.inert = !expanded;
    if (authorMode) {
      if (drops.contains(document.activeElement)) duck.focus({ preventScroll: true });
      drops.replaceChildren();
    }
    drops.hidden = !expanded || authorMode;
    drops.inert = !expanded || authorMode;
    if (expanded) {
      line.toggleAttribute('data-horrified', horrified);
      lastActivity = Date.now();
      setSleeping(false);
      scheduleIdle();
      scheduleDrop();
      reactToPage();
    } else {
      if (scene.contains(document.activeElement) || drops.contains(document.activeElement)) {
        toggle.focus({ preventScroll: true });
      }
      pauseScene();
      drops.replaceChildren();
      setSleeping(false);
      line.removeAttribute('data-horrified');
      reactedToPage = false;
    }
    if (persist) saveExpanded(expanded);
  }

  function restoreExpanded() {
    line.dataset.pixelDuckReady = 'initializing';
    setExpanded(savedExpanded(), false);
    // Commit restored dimensions before enabling click transitions.
    line.getBoundingClientRect();
    line.dataset.pixelDuckReady = 'true';
  }

  window.addEventListener('author-mode-change', event => {
    toggle.disabled = event.detail.active;
    setExpanded(event.detail.active, !event.detail.active);
    const exit = line.querySelector('.author-mode-exit');
    if (!event.detail.active && exit && document.activeElement === exit) {
      toggle.focus({ preventScroll: true });
    }
  });

  function setPace() {
    const distance = Math.max(0, line.clientWidth - 64);
    line.style.setProperty('--page-line-walk-duration', `${Math.max(4, distance * 2 / 55)}s`);
    if (!bubble.hidden) positionBubble();
    positionTreasures();
  }

  function nextDrop() {
    if (!dropBag.length) {
      dropBag = ['acorn', 'rubber-duck', 'feather', 'paintbrush'];
      for (let index = dropBag.length - 1; index > 0; index--) {
        const swap = Math.floor(Math.random() * (index + 1));
        [dropBag[index], dropBag[swap]] = [dropBag[swap], dropBag[index]];
      }
    }
    return dropBag.pop();
  }

  function canDropTreasure() {
    return isActive() && line.dataset.authorMode !== 'true' && !line.hasAttribute('data-sleeping');
  }

  function positionTreasures() {
    if (!drops.children.length) return;
    const width = drops.clientWidth;
    const pile = [];
    // A paused brush or a longer fall shouldn't hold up a treasure that lands first.
    const treasures = Array.from(drops.children).sort((a, b) =>
      (a.dataset.landed || Infinity) - (b.dataset.landed || Infinity));
    for (const treasure of treasures) {
      const left = Math.max(0, Math.min(width - 44, treasure.dataset.center * width - 22));
      let bottom = 0;
      for (const below of pile) {
        if (Math.abs(left - below.left) < treasureSize) {
          bottom = Math.max(bottom, below.bottom + treasureSize);
        }
      }
      treasure.style.left = `${left}px`;
      treasure.style.setProperty('--stack', `${bottom}px`);
      if (treasure.dataset.landed) pile.push({ left, bottom });
    }
  }

  function dropTreasure() {
    if (!canDropTreasure()) return;
    const item = nextDrop();
    const treasure = document.createElement(item === 'paintbrush' ? 'button' : 'span');
    treasure.className = 'duck-drop';
    treasure.dataset.item = item;
    if (drops.children.length >= maxTreasures) {
      const oldest = Array.from(drops.children).find(child => child !== document.activeElement);
      if (oldest) oldest.remove();
    }
    const center = duck.getBoundingClientRect().left + 20;
    treasure.dataset.center = center / Math.max(1, line.clientWidth);
    const releaseBottom = window.scrollY + line.offsetHeight + treasureSize;
    const distance = Math.max(0, drops.clientHeight - releaseBottom);
    treasure.style.setProperty('--release-bottom', `${releaseBottom}px`);
    treasure.style.setProperty('--fall-time', `${6 * Math.sqrt(distance / window.innerHeight)}s`);
    treasure.addEventListener('animationend', event => {
      if (event.target !== treasure || event.animationName !== 'duck-drop-fall') return;
      treasure.dataset.landed = ++landingOrder;
      positionTreasures();
    });
    const image = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    image.setAttribute('viewBox', '0 0 16 16');
    image.setAttribute('aria-hidden', 'true');
    image.setAttribute('focusable', 'false');
    use.setAttribute('href', `#duck-${item}`);
    image.append(use);
    treasure.append(image);
    if (item === 'paintbrush') {
      treasure.type = 'button';
      treasure.setAttribute('aria-label', 'Paint the site in Duck Mode');
      treasure.title = 'A stolen paintbrush. Try Duck Mode!';
      treasure.addEventListener('click', () => {
        activity();
        try {
          if (typeof window.activateDuckMode !== 'function') throw new Error('The Duck Mode theme controller is unavailable.');
          window.activateDuckMode();
          treasure.remove();
          positionTreasures();
          duck.focus({ preventScroll: true });
          speak('DUCK MODE!');
        } catch (error) {
          console.error('Could not activate Duck Mode.', error);
          speak('Duck Mode could not start. Try the paintbrush again.');
        }
      });
    } else treasure.setAttribute('aria-hidden', 'true');
    drops.append(treasure);
    positionTreasures();
    scheduleDrop();
  }

  function scheduleDrop() {
    clearTimeout(dropTimer);
    if (canDropTreasure()) {
      dropTimer = setTimeout(dropTreasure, 9000 + Math.random() * 7000);
    }
  }

  function startParade() {
    setExpanded(true);
    clearParade();
    line.setAttribute('data-parade', '');
    for (let index = 0; index < 20; index++) {
      const marcher = document.createElement('span');
      marcher.className = 'duck-parade-duck';
      marcher.dataset.direction = index % 2 ? 'left' : 'right';
      marcher.style.setProperty('--duck-parade-duration', `${10 + Math.random() * 6}s`);
      marcher.style.setProperty('--duck-parade-delay', `${index * .08}s`);
      marcher.style.setProperty('--duck-parade-scale', String(.65 + Math.random() * .35));
      marcher.append(sprite.cloneNode(true));
      parade.append(marcher);
    }
    paradeTimer = setTimeout(clearParade, 18000);
  }

  function celebrateEnd() {
    if (celebrated || document.hidden || suspended || !articleEnd) return;
    const rect = articleEnd.getBoundingClientRect();
    if (rect.top > window.innerHeight || rect.bottom < 48) return;
    celebrated = true;
    if (endObserver) endObserver.disconnect();
    setExpanded(true);
    speak(horrified ? 'You made it. The eggs did not. I am NOT okay.' : 'you made it!');
  }

  function syncVisibility() {
    line.toggleAttribute('data-paused', document.hidden || suspended);
    if (document.hidden || suspended) pauseScene();
    else {
      lastActivity = Date.now();
      setSleeping(false);
      scheduleIdle();
      scheduleDrop();
      reactToPage();
      celebrateEnd();
    }
  }

  toggle.addEventListener('click', () => setExpanded(line.dataset.expanded !== 'true'));
  duck.addEventListener('click', () => {
    activity();
    line.toggleAttribute('data-ignore-hover', line.hasAttribute('data-hovered'));
    if (!validBank && !horrified) {
      speak('My hot-take bank needs fixing. Check duck-hot-takes.js.');
      return;
    }
    const takes = horrified ? horrifiedTakes : hotTakes;
    let index = Math.floor(Math.random() * (takes.length - (lastTake < 0 || takes.length === 1 ? 0 : 1)));
    if (takes.length > 1 && lastTake >= 0 && index >= lastTake) index++;
    lastTake = index;
    speak(takes[index]);
  });
  duck.addEventListener('pointerenter', trackCursor);
  document.addEventListener('pointermove', event => {
    activity();
    trackCursor(event);
  }, { passive: true });
  document.addEventListener('pointerleave', clearAttention);
  window.addEventListener('blur', clearAttention);
  document.addEventListener('pointerdown', activity, { passive: true });
  document.addEventListener('keydown', event => {
    activity();
    if (event.key === 'Escape') {
      hideSpeech();
      if (line.dataset.expanded === 'true') setExpanded(false);
      keys = [];
      return;
    }
    if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) {
      keys = [];
      return;
    }
    if (Date.now() - lastKeyAt > 5000) keys = [];
    lastKeyAt = Date.now();
    keys.push(event.key.toLowerCase());
    keys = keys.slice(-10);
    if (keys.slice(-5).join('') === 'quack' || keys.join(',') === konami.join(',')) {
      keys = [];
      startParade();
    } else if (keys.slice(-4).join('') === window.DUCK_PIN) {
      keys = [];
      reactToPin();
    }
  });
  window.addEventListener('scroll', () => {
    activity();
    if (!endObserver) celebrateEnd();
  }, { passive: true });
  window.addEventListener('resize', setPace);
  document.addEventListener('visibilitychange', syncVisibility);
  window.addEventListener('pagehide', () => { suspended = true; syncVisibility(); });
  window.addEventListener('pageshow', event => {
    suspended = false;
    if (event.persisted) restoreExpanded();
    syncVisibility();
  });
  if (articleEnd && 'IntersectionObserver' in window) {
    endObserver = new window.IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) celebrateEnd();
    });
    endObserver.observe(articleEnd);
  }
  setPace();
  if (window.performance.getEntriesByType('navigation')[0]?.type === 'reload') saveExpanded(false);
  restoreExpanded();
  syncVisibility();
  toggle.disabled = line.dataset.authorMode === 'true';
})();
