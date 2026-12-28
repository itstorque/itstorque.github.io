(() => {
  const avatar = document.getElementById('not-found-avatar');
  if (!avatar || avatar.dataset.notFoundReady) return;
  avatar.dataset.notFoundReady = 'true';
  const status = document.getElementById('not-found-avatar-status');
  const regenerate = document.getElementById('not-found-regenerate');
  let generation = 0;

  avatar.addEventListener('load', () => {
    avatar.hidden = false;
    avatar.setAttribute('aria-busy', 'false');
    regenerate.disabled = false;
    status.hidden = true;
    status.textContent = '';
  });
  avatar.addEventListener('error', () => {
    avatar.hidden = true;
    avatar.setAttribute('aria-busy', 'false');
    regenerate.disabled = false;
    status.textContent = "The face couldn't load. Try regenerating it; the home and blog links still work.";
    status.hidden = false;
    console.warn('Could not load the 404 Shape Face avatar from DiceBear.');
  });

  function generateFace() {
    regenerate.disabled = true;
    avatar.hidden = false;
    avatar.setAttribute('aria-busy', 'true');
    status.hidden = true;
    status.textContent = '';
    avatar.src = `https://api.dicebear.com/11.x/shape-face/svg?seed=${Date.now()}-${generation++}&size=320`;
  }

  regenerate.addEventListener('click', generateFace);
  generateFace();
})();
