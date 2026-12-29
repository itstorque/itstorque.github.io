(() => {
  const trigger = document.querySelector('.blog-quirk-trigger');
  if (!trigger || trigger.dataset.quirkReady) return;
  trigger.dataset.quirkReady = 'true';
  const frog = document.querySelector('.blog-frog');
  const bubble = document.querySelector('.frog-bubble');
  const status = document.querySelector('.frog-status');
  let audio;
  let buffer;
  let voice;
  let resetTimer;
  let playId = 0;

  function say(message) {
    bubble.textContent = message;
    status.textContent = message;
  }

  function createRibbitBuffer() {
    const result = audio.createBuffer(1, Math.ceil(audio.sampleRate * .7), audio.sampleRate);
    const samples = result.getChannelData(0);
    for (let index = 0; index < samples.length; index++) {
      const time = index / audio.sampleRate;
      const offset = time < .3 ? time : time - .34;
      if (offset < 0 || offset > .24) continue;
      const envelope = Math.sin(Math.PI * offset / .24) ** 2;
      const phase = 2 * Math.PI * (125 * offset - 65 * offset * offset / .48);
      const croak = Math.sin(phase) + .5 * Math.sin(2 * phase) + .25 * Math.sin(3 * phase);
      const flutter = .7 + .3 * Math.sin(2 * Math.PI * 42 * offset);
      samples[index] = .2 * envelope * croak * flutter;
    }
    return result;
  }

  function ribbit() {
    const id = ++playId;
    clearTimeout(resetTimer);
    frog.classList.remove('is-ribbiting');
    frog.getBoundingClientRect();
    frog.classList.add('is-ribbiting');
    bubble.hidden = false;
    say('Ribbit!');
    resetTimer = setTimeout(() => {
      frog.classList.remove('is-ribbiting');
      bubble.hidden = true;
    }, 900);

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      say('Ribbit! Audio is not supported in this browser.');
      return;
    }
    try {
      if (!audio) audio = new AudioContext();
    } catch (error) {
      say('Ribbit! Audio could not start. Try clicking again.');
      console.error('Could not initialize the frog audio context.', error);
      return;
    }
    if (voice) {
      voice.onended = null;
      voice.stop();
      voice.disconnect();
      voice = null;
    }
    return audio.resume().then(() => {
      if (id !== playId) return;
      if (!buffer) buffer = createRibbitBuffer();
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      source.onended = () => {
        source.disconnect();
        if (voice === source) voice = null;
      };
      voice = source;
      source.start();
    }, error => {
      if (id === playId) say('Ribbit! Audio could not play. Try clicking again.');
      console.error('Could not resume the frog audio context.', error);
    });
  }

  trigger.addEventListener('click', ribbit);
})();
