// The movie owns its canvas, audio and input until the park takes over.
// Keep this separate from save.seenIntro, which controls the park welcome.
const seenKey = 'nyusim.flightSeen.v1';
const params = new URLSearchParams(location.search);
const opening = document.getElementById('opening')!;
const skip = document.getElementById('skip-flight')!;

function shouldPlay() {
  if (params.has('intro')) return true;
  if (['free', 'view', 'dayretry', 'story'].some(key => params.has(key))) return false;
  try { return localStorage.getItem(seenKey) !== '1'; }
  catch { return true; }
}

function enterPark() {
  opening.remove();
  document.getElementById('loading')!.hidden = false;
  void import('../main');
}

function playOpening() {
  const frame = document.createElement('iframe');
  frame.title = 'NYU Sim opening flight';
  frame.src = './flight.html?opening';
  const events = new AbortController();
  const options = { signal: events.signal };

  function finish(remember: boolean) {
    if (events.signal.aborted) return;
    events.abort();
    clearTimeout(startup);
    if (remember) {
      try { localStorage.setItem(seenKey, '1'); } catch { /* Storage is optional. */ }
    }
    if (params.has('intro')) {
      const url = new URL(location.href);
      url.searchParams.delete('intro');
      history.replaceState(history.state, '', url);
    }
    enterPark();
  }

  // A missing page, module or illustration must never block the game.
  const startup = window.setTimeout(() => finish(false), 20000);
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data === 'flight-ready') clearTimeout(startup);
    if (event.data === 'flight-ended') finish(true);
    if (event.data === 'flight-error') finish(false);
  }, options);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') finish(true);
  }, options);
  skip.addEventListener('click', () => finish(true), options);
  skip.hidden = false;
  opening.prepend(frame);
  frame.focus();
}

if (shouldPlay()) playOpening();
else enterPark();
