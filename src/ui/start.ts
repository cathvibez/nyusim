import { applyLanguage } from './language';
// The movie owns its canvas, audio and input until the park takes over.
// Keep this separate from save.seenIntro, which controls the park welcome.
const seenKey = 'nyusim.flightSeen.v1';
const params = new URLSearchParams(location.search);
const opening = document.getElementById('opening')!;

function shouldPlay() {
  if (/^(?:[2-9]|1[0-9])$/.test(params.get('week')??'')) return false;
  if (params.has('intro')) return true;
  if (['free', 'view', 'dayretry', 'story'].some(key => params.has(key))) return false;
  return true;
}

function enterPark() {
  opening.remove();
  document.getElementById('loading')!.hidden = false;
  void import('../main');
}

function land() {
  opening.replaceChildren();
  void import('./jfk').then(({ arrive }) => arrive(opening, () => {
    if (params.has('jfk')) {
      const url = new URL(location.href);
      url.searchParams.delete('jfk');
      history.replaceState(history.state, '', url);
    } else {
      try { localStorage.setItem(seenKey, '1'); } catch { /* Storage is optional. */ }
    }
    enterPark();
  })).catch(enterPark);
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
    let showAirport = remember;
    if (remember) {
      try {
        // Returning players keep their current day, including on a flight replay.
        showAirport = !localStorage.getItem('nyusim.save.v1') && localStorage.getItem(seenKey) !== '1';
        localStorage.setItem(seenKey, showAirport ? 'landed' : '1');
      } catch { /* Storage is optional. */ }
    }
    if (params.has('intro')) {
      const url = new URL(location.href);
      url.searchParams.delete('intro');
      history.replaceState(history.state, '', url);
    }
    if (showAirport) land();
    else enterPark();
  }

  // A missing page, module or illustration must never block the game.
  const startup = window.setTimeout(() => finish(false), 30000);
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data === 'flight-ready') clearTimeout(startup);
    if (event.data === 'flight-ended') finish(true);
    if (event.data === 'flight-error') finish(false);
  }, options);
  const skip = document.createElement('button');
  skip.id = 'skip-flight';
  skip.textContent = 'Skip';
  skip.addEventListener('click', () => finish(true), options);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.repeat) finish(true);
  }, options);
  opening.append(frame, skip);
  frame.focus();
}

function landed() {
  try { return localStorage.getItem(seenKey) === 'landed' && !!sessionStorage.getItem('nyusim.jfk.v1'); }
  catch { return false; }
}

async function previewNight() {
  const [{firstNight}, {morningWindow}] = await Promise.all([import('./firstNight'), import('./morning')]);
  await firstNight();
  await morningWindow(async()=>{},()=>{});
  location.reload();
}

applyLanguage();
if(params.has('night')) void previewNight();
else if (params.has('jfk')) land();
else if (shouldPlay()) {
  if (!params.has('intro') && landed()) land();
  else playOpening();
}
else enterPark();
