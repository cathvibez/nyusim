// The in-game phone: hub for mini-games, stats and help.
import { el, modal } from './dom';
import { save, session, resetSave, fmtClock } from '../game/state';

export interface PhoneApps {
  albert(): void;
  race(): void;
  map(): void;
}

export function openPhone(apps: PhoneApps) {
  session.busy = true;
  const { card, close } = modal('phone', () => (session.busy = false));
  card.classList.add('phone-card');
  const screen = el('div', { className: 'phone-screen' });
  card.append(el('div', { className: 'phone-notch' }), screen);

  const home = () => {
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-status', html: `<span>${fmtClock(session.clock)}</span><span>NYU-WiFi ▂▄▆ · $${save.money.toFixed(0)}</span>` }),
      el('div', { className: 'phone-hello', html: '<b>NYU Sim</b><br><small>Survive the Square</small>' }),
    );
    const grid = el('div', { className: 'app-grid' });
    const app = (icon: string, label: string, color: string, fn: () => void, badge?: string) => {
      const b = el('button', { className: 'app', onClick: fn }, [
        el('div', { className: 'app-icon', text: icon }),
        el('div', { className: 'app-label', text: label }),
      ]);
      (b.firstChild as HTMLElement).style.background = color;
      if (badge) b.append(el('span', { className: 'app-badge', text: badge }));
      grid.append(b);
    };
    app('🗓️', 'Albert', '#57068c', () => { close(); apps.albert(); }, save.albert.runs ? undefined : '!');
    app('⏱️', 'Next Class', '#e63946', () => { close(); apps.race(); });
    app('🗺️', 'Map & Bike', '#2a9d8f', () => { close(); apps.map(); });
    app('📊', 'Stats', '#f4a261', stats);
    app('❓', 'How to play', '#457b9d', help);
    app('⚙️', 'Settings', '#6c757d', settings);
    screen.append(grid, el('button', { className: 'phone-home', text: 'Close', onClick: close }));
  };

  const page = (title: string, body: HTMLElement) => {
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-page-head' }, [el('button', { className: 'back', text: '‹ Back', onClick: home }), el('b', { text: title })]),
      body,
    );
  };

  const stats = () => {
    const best = Object.entries(save.race.best).map(([k, v]) => `<li>${k}: ${v.toFixed(0)}s to spare</li>`).join('') || '<li>No classes made yet</li>';
    page('Stats', el('div', { className: 'phone-body', html: `
      <h4>💵 Wallet</h4><p>$${save.money.toFixed(2)}</p>
      <h4>♟️ Chess corner</h4><p>${save.chess.wins}W · ${save.chess.losses}L · ${save.chess.draws}D<br>Beaten: ${save.chess.beaten.join(', ') || 'nobody yet'}</p>
      <h4>⏱️ 15-minute dash</h4><p>${save.race.onTime}/${save.race.runs} on time</p><ul>${best}</ul>
      <h4>🥙 Lunch Rush</h4><p>${save.lunch.served} customers served · best shift $${save.lunch.bestTips.toFixed(2)}</p>
      <h4>🎹 Jazz Hands</h4><p>${save.piano.runs} sets played · best score ${save.piano.bestScore}</p>
      <h4>🎤 Look-alike judging</h4><p>Best ${save.lookalike.bestCorrect}/5 · lifetime ${save.lookalike.net >= 0 ? '+' : '−'}$${Math.abs(save.lookalike.net)}</p>
      <h4>🗓️ Albert</h4><p>Best schedule score: ${save.albert.bestScore}<br>${save.albert.bestSchedule.join('<br>')}</p>
      <h4>🤝 Friends</h4><p>${Object.entries(save.friendship).map(([k, v]) => `${k} ×${v}`).join(' · ') || 'Go say hi to people'}</p>
    ` }));
  };

  const help = () => {
    page('How to play', el('div', { className: 'phone-body', html: `
      <p><b>Move:</b> WASD / arrows, or the joystick on mobile. <b>Shift</b> or 🏃 to sprint (uses stamina).</p>
      <p><b>Talk:</b> walk up to someone and press <b>E</b> (or tap 💬).</p>
      <p><b>♟️ Chess:</b> the hustlers in the southwest corner of the park play for money.</p>
      <p><b>⏱️ Next Class:</b> race across the Square before the clock hits :00. Dodge tourists and TikTokers. Sami's halal boosts your sprint.</p>
      <p><b>🗓️ Albert:</b> log in at Bobst (or from here) and survive registration day.</p>
      <p class="fine">Fan-made and unofficial. Not affiliated with New York University. Map data © OpenStreetMap contributors (ODbL). Pixel sprites: custom Nano Banana set · Orchestra samples: VSCO 2 Community Edition (Versilian Studios, CC0). All characters are fictional.</p>
    ` }));
  };

  const settings = () => {
    const body = el('div', { className: 'phone-body' });
    body.append(
      el('p', { text: 'Progress is saved in this browser automatically.' }),
      el('button', { className: 'danger', text: 'Reset save data', onClick: () => { if (confirm('Erase all progress?')) resetSave(); } }),
    );
    page('Settings', body);
  };

  home();
  return close;
}
