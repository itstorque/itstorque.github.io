(() => {
  const portrait = document.querySelector('.portrait');
  if (!portrait || portrait.dataset.carouselReady) return;
  const base = portrait.dataset.portraitBase;
  if (!base) {
    console.warn('The portrait carousel is missing its image directory.');
    return;
  }
  portrait.dataset.carouselReady = 'true';
  const frame = portrait.querySelector('.portrait-frame');
  let image = portrait.querySelector('img');
  const caption = portrait.querySelector('.portrait-caption-text');
  const status = portrait.querySelector('.portrait-load-status');
  const photos = [
    { file: 'portrait-main.jpg', caption: 'A photo of me at the SF Ikea :)' },
    { file: 'portrait-1.jpg', caption: ['Me and my friend ', { text: 'Ayo', href: 'https://low-dim.top' }] },
    { file: 'portrait-12.jpg', caption: ['Me and ', { text: 'my partner in life and crime', href: 'https://sophiadg.com' }, ' presenting our installation at a ', { text: 'gallery in SF', href: 'https://www.tiat.place/exhibitions/computer-love' }, '.'], alt: 'Two people presenting in front of a projected artwork' },
    { file: 'portrait-2.jpg', caption: ['Our ', { text: 'Product Launch', href: 'https://news.mit.edu/2021/hello-2009-product-class-1208' }, " at MIT's Mechanical Engineering capstone class"] },
    { file: 'portrait-6.jpg', caption: 'Safety third!' },
    { file: 'portrait-3.jpg', caption: 'oops, end of this roll!' }
  ];
  const frames = ['curls', 'scrolls', 'loops', 'arches', 'leaves', 'double-oval', 'soft-wave', 'looped-wave'];
  for (let index = frames.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [frames[index], frames[swap]] = [frames[swap], frames[index]];
  }
  const cache = new Map();
  let current = 0;
  let displayed = 0;
  let progress = 0;
  let framesActivated = false;
  let version = 0;
  let suspended = false;
  let awaitingSelection = true;
  let previewsStarted = false;

  function readyImage(candidate) {
    if (typeof candidate.decode === 'function') return candidate.decode().then(() => candidate);
    return new Promise((resolve, reject) => {
      if (candidate.complete) {
        if (candidate.naturalWidth) resolve(candidate);
        else reject(new Error('Portrait image could not load'));
        return;
      }
      const finish = success => {
        candidate.removeEventListener('load', loaded);
        candidate.removeEventListener('error', failed);
        if (success) resolve(candidate);
        else reject(new Error('Portrait image could not load'));
      };
      const loaded = () => finish(true);
      const failed = () => finish(false);
      candidate.addEventListener('load', loaded);
      candidate.addEventListener('error', failed);
    });
  }

  const urlFor = (tier, index) => `${base}${tier}/${photos[index].file}`;
  function remember(url, candidate) {
    const entry = { image: candidate, ready: false };
    entry.promise = readyImage(candidate).then(loaded => {
      entry.ready = true;
      return loaded;
    }, error => {
      if (cache.get(url) === entry) cache.delete(url);
      throw error;
    });
    cache.set(url, entry);
    return entry;
  }

  function loadImage(tier, index, priority) {
    const url = urlFor(tier, index);
    const cached = cache.get(url);
    if (cached) {
      if (priority === 'high') cached.image.fetchPriority = 'high';
      return cached.promise;
    }
    const candidate = new Image();
    candidate.decoding = 'async';
    candidate.fetchPriority = priority;
    candidate.src = url;
    return remember(url, candidate).promise;
  }

  function preloadPreviews() {
    if (previewsStarted || suspended) return;
    previewsStarted = true;
    for (let index = 1; index < photos.length; index++) {
      loadImage('previews', index, 'low').catch(error => {
        console.warn(`Could not preload portrait preview: ${photos[index].file}`, error);
      });
    }
  }

  function preloadNeighbours(index) {
    if (window.navigator?.connection?.saveData) return;
    for (const next of [(index + 1) % photos.length, (index + photos.length - 1) % photos.length]) {
      loadImage('web', next, 'low').catch(error => {
        console.warn(`Could not preload portrait: ${photos[next].file}`, error);
      });
    }
  }

  function replaceImage(candidate, index, quality) {
    candidate.alt = photos[index].alt || (index === 0 ? 'Torque Dandachi' : `Photo of Torque Dandachi: ${photos[index].file}`);
    if (image !== candidate) image.replaceWith(candidate);
    image = candidate;
    portrait.dataset.photoQuality = quality;
  }

  function renderCaption(photo) {
    caption.textContent = '';
    const parts = Array.isArray(photo.caption) ? photo.caption : [photo.caption];
    for (const part of parts) {
      if (typeof part === 'string') {
        caption.append(part);
        continue;
      }
      const link = document.createElement('a');
      link.href = part.href;
      link.textContent = part.text;
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('class', 'link-icon');
      icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#arrow-up-right');
      icon.append(use);
      link.append(' ', icon);
      caption.append(link);
    }
  }

  const isCurrent = (index, token) => !suspended && token === version && index === current;
  async function upgradePhoto(index, token) {
    let sharper;
    try {
      sharper = await loadImage('web', index, 'high');
    } catch (error) {
      console.warn(`Sharper portrait unavailable; keeping its preview: ${photos[index].file}`, error);
      return;
    }
    if (!isCurrent(index, token)) return;
    replaceImage(sharper, index, 'web');
    preloadNeighbours(index);
  }

  function present(candidate, index, quality, token) {
    if (!isCurrent(index, token)) return;
    replaceImage(candidate, index, quality);
    renderCaption(photos[index]);
    if (framesActivated) frame.dataset.frame = frames[index];
    displayed = index;
    awaitingSelection = false;
    portrait.setAttribute('aria-busy', 'false');
    status.hidden = true;
    const background = () => {
      if (!isCurrent(index, token)) return;
      preloadPreviews();
      if (quality === 'previews') upgradePhoto(index, token);
      else preloadNeighbours(index);
    };
    if (document.readyState === 'complete') background();
    else window.addEventListener('load', background, { once: true });
  }

  async function showPhoto(step, preferWeb = false) {
    current = (current + step + photos.length) % photos.length;
    if (!framesActivated) {
      progress += step;
      framesActivated = Math.abs(progress) >= photos.length - 1;
    }
    const index = current;
    const token = ++version;
    awaitingSelection = true;
    portrait.setAttribute('aria-busy', 'true');
    status.hidden = true;
    let candidate;
    let quality = 'web';
    try {
      if (preferWeb || cache.get(urlFor('web', index))?.ready) {
        candidate = await loadImage('web', index, 'high');
      } else {
        try {
          candidate = await loadImage('previews', index, 'high');
          quality = 'previews';
        } catch (error) {
          console.warn(`Portrait preview unavailable; trying the sharper image: ${photos[index].file}`, error);
          candidate = await loadImage('web', index, 'high');
        }
      }
    } catch (error) {
      console.warn(`Could not display portrait: ${photos[index].file}`, error);
      if (isCurrent(index, token)) {
        awaitingSelection = false;
        portrait.setAttribute('aria-busy', 'false');
        status.textContent = 'Could not load that photo. Please try again.';
        status.hidden = false;
      }
      return;
    }
    present(candidate, index, quality, token);
  }

  portrait.querySelector('.portrait-photo').addEventListener('click', () => showPhoto(1));
  portrait.querySelector('.portrait-next').addEventListener('click', () => showPhoto(1));
  portrait.querySelector('.portrait-previous').addEventListener('click', () => showPhoto(-1));
  window.addEventListener('pagehide', () => {
    suspended = true;
    version++;
    portrait.setAttribute('aria-busy', 'false');
  });
  window.addEventListener('pageshow', () => {
    if (!suspended) return;
    suspended = false;
    if (awaitingSelection) showPhoto(0);
    else if (current === displayed) {
      preloadPreviews();
      if (portrait.dataset.photoQuality === 'previews') upgradePhoto(current, version);
      else if (portrait.dataset.photoQuality === 'web') preloadNeighbours(current);
    }
  });
  portrait.setAttribute('aria-busy', 'true');
  remember(urlFor('previews', 0), image).promise.then(loaded => present(loaded, 0, 'previews', 0), error => {
    console.warn('Initial portrait preview unavailable; trying the sharper image.', error);
    if (isCurrent(0, 0)) showPhoto(0, true);
  });
})();
