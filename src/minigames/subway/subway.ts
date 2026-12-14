// W 4 St–Washington Sq station: get through the turnstile (five ways to pay), figure out which train
// goes to DUMBO, and snap the Manhattan Bridge for the Polaroid album.
import { el, modal, toast } from '../../ui/dom';
import { save, session, addMoney, persist } from '../../game/state';
import { FARE, sub, giveCard, cardCanPay, cardPay, cardLabel } from '../../game/subway';
import { PHOTO_SPOTS, takePhoto, hasPhoto, polaroidHtml, photoCount } from '../../content/photos';

// ---------------------------------------------------------------- the ticket machine speaks five languages
type Lang = 'en' | 'es' | 'zh' | 'ko' | 'fr';
const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' }, { id: 'es', name: 'Español' }, { id: 'zh', name: '中文' }, { id: 'ko', name: '한국어' }, { id: 'fr', name: 'Français' },
];
const T: Record<Lang, Record<string, string>> = {
  en: { title: 'MetroCard Vending Machine', pick: 'Select an option', single: 'Single ride', add20: 'Add $20 value', week: '7-Day Unlimited', pay: 'Pay', paid: 'Thank you. Please take your MetroCard.', broke: 'Card declined. Insufficient funds.', back: 'Back', lang: 'Language' },
  es: { title: 'Máquina expendedora de MetroCard', pick: 'Seleccione una opción', single: 'Viaje sencillo', add20: 'Añadir $20 de saldo', week: 'Ilimitada de 7 días', pay: 'Pagar', paid: 'Gracias. Por favor, tome su MetroCard.', broke: 'Tarjeta rechazada. Fondos insuficientes.', back: 'Atrás', lang: 'Idioma' },
  zh: { title: 'MetroCard 自动售票机', pick: '请选择', single: '单程票', add20: '充值 $20', week: '7天无限次', pay: '付款', paid: '谢谢。请取走您的 MetroCard。', broke: '卡被拒绝。余额不足。', back: '返回', lang: '语言' },
  ko: { title: 'MetroCard 자동판매기', pick: '옵션을 선택하세요', single: '1회 승차권', add20: '$20 충전', week: '7일 무제한', pay: '결제', paid: '감사합니다. MetroCard를 받아 가세요.', broke: '카드가 거절되었습니다. 잔액 부족.', back: '뒤로', lang: '언어' },
  fr: { title: 'Distributeur de MetroCard', pick: 'Choisissez une option', single: 'Trajet simple', add20: 'Ajouter 20 $', week: 'Illimité 7 jours', pay: 'Payer', paid: 'Merci. Veuillez prendre votre MetroCard.', broke: 'Carte refusée. Fonds insuffisants.', back: 'Retour', lang: 'Langue' },
};

// ---------------------------------------------------------------- the fare only goes one way
const FARE_JOKES = [
  `Fare: $${FARE.toFixed(2)}. It was $2.90 last year. $2.75 before that. $1.50 when your parents were here. It only goes up.`,
  `🔊 “Attention passengers: the fare is now $${FARE.toFixed(2)}. Please hold on to your wallets as the fare increases.”`,
  `Fare: $${FARE.toFixed(2)}. Somewhere, a subway token from 1953 that cost 15¢ is laughing at you.`,
  `Fare: $${FARE.toFixed(2)}, for now. Rumor has it the next hike is already penciled in.`,
];

// ---------------------------------------------------------------- the lines at W 4 St
const LINES: { id: string; color: string; dark?: boolean }[] = [
  { id: 'A', color: '#0039a6' }, { id: 'C', color: '#0039a6' }, { id: 'E', color: '#0039a6' },
  { id: 'B', color: '#ff6319' }, { id: 'D', color: '#ff6319' }, { id: 'F', color: '#ff6319' }, { id: 'M', color: '#ff6319' },
];
const bullet = (id: string) => {
  const l = LINES.find((x) => x.id === id)!;
  return el('span', { className: 'sub-bullet', text: id, attrs: { style: `background:${l.color}` } });
};

/** Where each downtown train actually takes you, trying to get to DUMBO. */
const DOWNTOWN: Record<string, { ok: boolean; min: number; text: string }> = {
  F: { ok: true, min: 14, text: 'York St. Up the stairs, and there it is: the Manhattan Bridge framed between two brick buildings.' },
  A: { ok: true, min: 16, text: 'High St. A short walk down Washington St and you’re in DUMBO.' },
  C: { ok: true, min: 18, text: 'High St (the C took its time). A short walk down to the water and you’re in DUMBO.' },
  E: { ok: false, min: 10, text: 'World Trade Center. Last stop. The E doesn’t go to Brooklyn. You ride back to W 4 St.' },
  B: { ok: false, min: 18, text: 'DeKalb Av. That’s Downtown Brooklyn, not DUMBO. A Brooklynite points you back to the platform.' },
  D: { ok: false, min: 20, text: 'Atlantic Av–Barclays Ctr. Great for a Nets game. Not DUMBO. Back you go.' },
  M: { ok: false, min: 20, text: 'The M crossed the Williamsburg Bridge. Marcy Av. Cute neighborhood, wrong one. Back to W 4 St.' },
};

export function openSubway(onDone: () => void) {
  const m = modal('subway', onDone, { button: true });
  const { card } = m;
  let lang: Lang = (sub().lang as Lang) || 'en';
  let floorTried = false;

  const head = (title: string, sub2?: string) => el('div', { className: 'sub-head' }, [
    el('div', { className: 'sub-sign' }, [el('b', { text: title }), el('div', { className: 'sub-bullets' }, LINES.map((l) => bullet(l.id)))]),
    sub2 ? el('p', { className: 'fine', text: sub2 }) : el('span'),
  ]);
  const wallet = () => el('div', { className: 'sub-wallet' }, [
    el('span', { text: `💵 $${save.money.toFixed(2)}` }),
    el('span', { text: `🎫 ${cardLabel()}` }),
  ]);
  const opt = (icon: string, name: string, note: string, fn: () => void, disabled = false) => {
    const b = el('button', { className: 'travel-opt', onClick: fn }, [
      el('span', { className: 'travel-ico', text: icon }),
      el('span', { className: 'travel-name' }, [el('b', { text: name }), el('small', { text: note })]),
    ]);
    if (disabled) b.setAttribute('disabled', '');
    return b;
  };
  const spend = (minutes: number) => { session.clock += minutes; };

  // ---- the turnstile
  const gate = (msg?: string) => {
    const s = sub();
    card.replaceChildren(
      head('W 4 St–Washington Sq', 'Downtown & Brooklyn · Uptown & Queens'),
      wallet(),
      msg ? el('p', { className: 'sub-msg', text: msg }) : el('span'),
      el('p', { className: 'sub-fare', text: FARE_JOKES[Math.floor(Math.random() * FARE_JOKES.length)] }),
      el('div', { className: 'travel-opts' }, [
        opt('🎫', 'Swipe your MetroCard', s.card ? (cardCanPay() ? `$${FARE.toFixed(2)} a ride` : 'Not enough on it. Top it up at the machine.') : 'You don’t have one yet', () => { if (cardPay()) platform('MetroCard swiped. GO.'); }, !cardCanPay()),
        opt('💳', 'Tap your credit card', `OMNY · $${FARE.toFixed(2)}`, () => {
          if (save.money < FARE) return gate('Declined. Your bank has questions.');
          addMoney(-FARE); s.unlocked = true; s.rides = (s.rides ?? 0) + 1; persist();
          platform('Tap. Beep. GO.');
        }),
        opt('🏧', 'Buy a MetroCard at the machine', 'Five languages. One very slow card reader.', () => machine()),
        opt('🫣', 'Pick a card up off the floor', floorTried ? 'You already checked. The floor has nothing else to give.' : 'Gross. But free.', () => floor(), floorTried),
        opt('🤫', '“Swipe? A dollar.”', 'The guy by the turnstile. $1, no questions asked.', () => {
          if (save.money < 1) return gate('He looks at your wallet. He looks at you. He walks away.');
          addMoney(-1); s.unlocked = true; s.rides = (s.rides ?? 0) + 1; persist();
          platform('He swipes you through and is gone before you can say thanks. $1.');
        }),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Leave the station', onClick: () => m.close() })]),
    );
  };

  // ---- the ticket machine
  const machine = (screen: 'lang' | 'menu' = sub().lang ? 'menu' : 'lang', msg?: string) => {
    const t = T[lang];
    if (screen === 'lang') {
      card.replaceChildren(
        el('div', { className: 'mvm' }, [
          el('div', { className: 'mvm-screen' }, [
            el('b', { text: 'Select language · Seleccione idioma · 选择语言 · 언어 선택 · Langue' }),
            el('div', { className: 'mvm-grid' }, LANGS.map((l) => el('button', { className: 'mvm-btn', text: l.name, onClick: () => { lang = l.id; sub().lang = l.id; persist(); machine('menu'); } }))),
          ]),
        ]),
        el('div', { className: 'btn-row' }, [el('button', { text: '← Turnstile', onClick: () => gate() })]),
      );
      return;
    }
    const buy = (price: number, fn: () => void) => {
      const cost = price + (sub().card ? 0 : 1); // new card fee
      if (save.money < cost) return machine('menu', t.broke);
      addMoney(-cost);
      fn();
      machine('menu', t.paid);
    };
    card.replaceChildren(
      el('div', { className: 'mvm' }, [
        el('div', { className: 'mvm-screen' }, [
          el('b', { text: t.title }),
          el('small', { text: msg ?? t.pick }),
          el('div', { className: 'mvm-grid' }, [
            el('button', { className: 'mvm-btn', text: `${t.single} · $${FARE.toFixed(2)}`, onClick: () => buy(FARE, () => giveCard('machine', FARE)) }),
            el('button', { className: 'mvm-btn', text: `${t.add20} · $20`, onClick: () => buy(20, () => giveCard('machine', 20)) }),
            el('button', { className: 'mvm-btn', text: `${t.week} · $35`, onClick: () => buy(35, () => { giveCard('machine', 0); sub().card!.unlimitedUntil = session.clock + 7 * 24 * 60; persist(); }) }),
            el('button', { className: 'mvm-btn alt', text: `🌐 ${t.lang}`, onClick: () => machine('lang') }),
          ]),
          el('small', { className: 'mvm-fine', text: `💵 $${save.money.toFixed(2)} · ${cardLabel()}${sub().card ? '' : ' · new card fee $1'}` }),
          el('small', { className: 'mvm-fine', text: 'Prices subject to change. (They will change. Upward.)' }),
        ]),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { text: `← ${t.back}`, onClick: () => gate() })]),
    );
  };

  // ---- the floor
  const floor = () => {
    floorTried = true;
    const r = Math.random();
    if (r < 0.55) {
      giveCard('floor', FARE);
      return gate('🫣 A MetroCard, slightly sticky. Somehow it still has one ride on it. Free is free.');
    }
    if (r < 0.85) return gate('🫣 A MetroCard with $0.40 on it. And a gum wrapper. You leave both.');
    gate('🫣 That’s not a MetroCard. That’s a Blockbuster card from 2004. Wow.');
  };

  // ---- the platform: which train goes to DUMBO?
  const platform = (msg: string, tries = 0) => {
    sub().unlocked = true; persist();
    let dir: 'up' | 'down' | null = null;
    const lines = el('div', { className: 'sub-lines' });
    const pickLine = () => {
      lines.replaceChildren(...LINES.map((l) => el('button', { className: 'sub-line-btn', onClick: () => ride(l.id) }, [bullet(l.id)])));
    };
    const ride = (id: string) => {
      if (dir === 'up') {
        spend(8);
        return platformRetry(`🚇 ${id} uptown... 14 St. Wait, Brooklyn is the other way. You hop out and cross the platform. (+8 min)`, tries + 1);
      }
      const r = DOWNTOWN[id];
      spend(r.min);
      if (r.ok) return dumbo(r.text, r.min);
      platformRetry(`🚇 ${r.text} (+${r.min} min)`, tries + 1);
    };
    card.replaceChildren(
      head('W 4 St–Washington Sq', msg),
      el('h3', { text: 'Get to DUMBO, Brooklyn' }),
      el('p', { className: 'fine', text: 'The Manhattan Bridge view on Washington St. Which train do you take?' }),
      el('div', { className: 'sub-dirs' }, [
        el('button', { className: 'sub-dir', text: '⬆️ Uptown & Queens', onClick: (e) => { dir = 'up'; mark(e); pickLine(); } }),
        el('button', { className: 'sub-dir', text: '⬇️ Downtown & Brooklyn', onClick: (e) => { dir = 'down'; mark(e); pickLine(); } }),
      ]),
      lines,
      tries >= 2 ? el('p', { className: 'sub-hint', text: '🧍 A local, without looking up from their phone: “F to York St. Or A/C to High St. Not the E. Never the E.”' }) : el('span'),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Leave the station', onClick: () => m.close() })]),
    );
    function mark(e: Event) {
      card.querySelectorAll('.sub-dir').forEach((b) => b.classList.remove('on'));
      (e.currentTarget as HTMLElement).classList.add('on');
    }
  };
  const platformRetry = (msg: string, tries: number) => platform(msg, tries);

  // ---- DUMBO: the photo
  const dumbo = (arrival: string, min: number) => {
    const spot = PHOTO_SPOTS.find((p) => p.id === 'dumbo')!;
    const had = hasPhoto('dumbo');
    const frame = el('div', { className: 'pol-frame', html: `<svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice">${spot.svg}</svg>` });
    const snap = el('button', { className: 'primary', text: had ? '📸 Snap it again (you already have this one)' : '📸 Take the photo', onClick: () => {
      frame.classList.add('flash');
      const fresh = takePhoto('dumbo');
      setTimeout(() => {
        card.replaceChildren(
          el('h3', { text: fresh ? '📷 New Polaroid!' : '📷 Nice shot' }),
          el('div', { className: 'polaroid big', html: polaroidHtml(spot) }),
          el('p', { className: 'fine', text: fresh ? `Saved to your Polaroid album (${photoCount()} / ${PHOTO_SPOTS.length}). Find it on your phone.` : 'Same view, still great.' }),
          el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: '🚇 Ride back to W 4 St', onClick: () => rideBack() })]),
        );
      }, 450);
    } });
    card.replaceChildren(
      el('h3', { text: `DUMBO · +${min} min` }),
      el('p', { className: 'sub-msg', text: arrival }),
      frame,
      el('div', { className: 'btn-row' }, [snap]),
    );
  };

  const rideBack = () => {
    const back = (how: string, min: number) => { spend(min); toast(`🚇 Back at W 4 St · ${how}`, 'good', 3600); m.close(); };
    if (cardPay()) return back(`swiped your MetroCard (${cardLabel().replace('MetroCard · ', '')} left)`, 14);
    if (save.money >= FARE) { addMoney(-FARE); return back(`tapped your card ($${FARE.toFixed(2)})`, 14); }
    back('walked back over the Manhattan Bridge (+50 min)', 50);
  };

  const first = !sub().visited;
  sub().visited = true; persist();
  gate(first ? 'Your first time in the subway. Deep breath. You need a way through the turnstile.' : undefined);
}
