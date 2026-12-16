// Subway UI modals used by the interactive W 4 St SubwayScene:
// turnstile payment, 5-language MetroCard Vending Machine (with purchase confirmation),
// Swipe guy confirmation, live arrival/call board, and DUMBO Polaroid snap.
import { EXCURSIONS, excursions, type Excursion } from '../../content/excursions';
import { visit } from './visit';
import { el, modal } from '../../ui/dom';
import { save, addMoney, persist, currentDay } from '../../game/state';
import {
  FARE, sub, giveCard, activateUnlimited, isCardUnlimited, unlimitedDaysLeft,
  cardCanPay, cardPay, cardLabel,
} from '../../game/subway';
import { PHOTO_SPOTS, takePhoto, hasPhoto, polaroidHtml, photoCount } from '../../content/photos';
import { LINES, LINE_BY_ID, LineId, SubwayDir, randomFareJoke } from './subwayData';

// ---------------------------------------------------------------- 5-language MetroCard Vending Machine
type Lang = 'en' | 'es' | 'zh' | 'ko' | 'fr';
const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
  { id: 'zh', name: '中文' },
  { id: 'ko', name: '한국어' },
  { id: 'fr', name: 'Français' },
];
const T: Record<Lang, Record<string, string>> = {
  en: {
    title: 'MetroCard Vending Machine', pick: 'Select an option', single: 'Single ride', add20: 'Add $20 value',
    week: '7-Day Unlimited', confirmTitle: 'Confirm Purchase', confirm: '✓ Confirm & Pay', cancel: '✕ Cancel',
    fee: 'New card fee', total: 'Total', balanceAfter: 'Wallet after', paid: 'Thank you. Please take your MetroCard.',
    broke: 'Card declined. Insufficient funds.', back: 'Done', lang: 'Language',
  },
  es: {
    title: 'Máquina expendedora de MetroCard', pick: 'Seleccione una opción', single: 'Viaje sencillo', add20: 'Añadir $20 de saldo',
    week: 'Ilimitada de 7 días', confirmTitle: 'Confirmar compra', confirm: '✓ Confirmar y pagar', cancel: '✕ Cancelar',
    fee: 'Tarifa de tarjeta nueva', total: 'Total', balanceAfter: 'Saldo restante', paid: 'Gracias. Por favor, tome su MetroCard.',
    broke: 'Tarjeta rechazada. Fondos insuficientes.', back: 'Listo', lang: 'Idioma',
  },
  zh: {
    title: 'MetroCard 自动售票机', pick: '请选择', single: '单程票', add20: '充值 $20',
    week: '7天无限次', confirmTitle: '确认购买', confirm: '✓ 确认付款', cancel: '✕ 取消',
    fee: '新卡费', total: '总计', balanceAfter: '付款后余额', paid: '谢谢。请取走您的 MetroCard。',
    broke: '卡被拒绝。余额不足。', back: '完成', lang: '语言',
  },
  ko: {
    title: 'MetroCard 자동판매기', pick: '옵션을 선택하세요', single: '1회 승차권', add20: '$20 충전',
    week: '7일 무제한', confirmTitle: '구매 확인', confirm: '✓ 확인 및 결제', cancel: '✕ 취소',
    fee: '새 카드 발급비', total: '합계', balanceAfter: '결제 후 잔액', paid: '감사합니다. MetroCard를 받아 가세요.',
    broke: '카드가 거절되었습니다. 잔액 부족.', back: '완료', lang: '언어',
  },
  fr: {
    title: 'Distributeur de MetroCard', pick: 'Choisissez une option', single: 'Trajet simple', add20: 'Ajouter 20 $',
    week: 'Illimité 7 jours', confirmTitle: 'Confirmer l’achat', confirm: '✓ Confirmer et payer', cancel: '✕ Annuler',
    fee: 'Frais nouvelle carte', total: 'Total', balanceAfter: 'Solde restant', paid: 'Merci. Veuillez prendre votre MetroCard.',
    broke: 'Carte refusée. Fonds insuffisants.', back: 'Terminé', lang: 'Langue',
  },
};

export const bullet = (id: LineId) => {
  const l = LINE_BY_ID[id];
  return el('span', { className: 'sub-bullet', text: id, attrs: { style: `background:${l.color}` } });
};

const stationHead = (title: string, sub2?: string) => el('div', { className: 'sub-head' }, [
  el('div', { className: 'sub-sign' }, [
    el('b', { text: title }),
    el('div', { className: 'sub-bullets' }, LINES.map((l) => bullet(l.id))),
  ]),
  sub2 ? el('p', { className: 'fine', text: sub2 }) : el('span'),
]);

const walletRow = () => el('div', { className: 'sub-wallet' }, [
  el('span', { text: `💵 $${save.money.toFixed(2)}` }),
  el('span', { text: `🎫 ${cardLabel()}` }),
]);

const travelOpt = (icon: string, name: string, note: string, fn: () => void, disabled = false) => {
  const b = el('button', { className: 'travel-opt', onClick: fn }, [
    el('span', { className: 'travel-ico', text: icon }),
    el('span', { className: 'travel-name' }, [el('b', { text: name }), el('small', { text: note })]),
  ]);
  if (disabled) b.setAttribute('disabled', '');
  return b;
};

// ---------------------------------------------------------------- Turnstile payment modal
export function openTurnstileModal(opts: {
  onPass: (method: 'metrocard' | 'omny', msg: string) => void;
  onOpenMachine: () => void;
  onClose: () => void;
}) {
  let passed = false;
  const m = modal('subway', () => { if (!passed) opts.onClose(); }, { button: true });
  const { card } = m;

  const confirmOmny = () => {
    const canPay = save.money >= FARE;
    const after = Math.max(0, save.money - FARE);
    card.replaceChildren(
      stationHead('Confirm OMNY Tap', `Day ${currentDay()} · W 4 St`),
      walletRow(),
      el('div', { className: 'sub-confirm-box' }, [
        el('b', { text: `Tap credit card for $${FARE.toFixed(2)}?` }),
        el('small', { text: canPay ? `Wallet after tap: $${after.toFixed(2)}` : 'Insufficient funds in your wallet.' }),
      ]),
      el('div', { className: 'btn-row' }, [
        el('button', { text: 'Cancel', onClick: () => render() }),
        (() => {
          const btn = el('button', {
            className: 'primary',
            text: `✓ Confirm $${FARE.toFixed(2)}`,
            onClick: () => {
              if (save.money < FARE) return render('Declined. Your bank has questions.');
              addMoney(-FARE);
              const s = sub();
              s.unlocked = true;
              s.rides = (s.rides ?? 0) + 1;
              persist();
              passed = true;
              m.close();
              opts.onPass('omny', 'Tap. Beep. GO!');
            },
          });
          if (!canPay) btn.setAttribute('disabled', '');
          return btn;
        })(),
      ]),
    );
  };

  const swipe = () => {
    const unlimited = isCardUnlimited();
    if (!cardPay()) return;
    passed = true;
    m.close();
    opts.onPass('metrocard', unlimited ? 'Unlimited pass swiped ($0.00 deducted). GO!' : 'MetroCard swiped. GO!');
  };
  const render = (msg?: string) => {
    const s = sub();
    const unlimited = isCardUnlimited();
    const left = unlimitedDaysLeft();
    const swipeNote = !s.card
      ? 'You don’t have one yet'
      : unlimited
        ? `7-Day Unlimited · $0.00 deducted (${left} ${left === 1 ? 'day' : 'days'} left)`
        : cardCanPay()
          ? `$${FARE.toFixed(2)} a ride · swipe through`
          : 'Not enough on it. Top up at the machine.';

    card.replaceChildren(
      stationHead('Turnstile · W 4 St', `Day ${currentDay()} · Fare: $${FARE.toFixed(2)}`),
      walletRow(),
      msg ? el('p', { className: 'sub-msg', text: msg }) : el('span'),
      el('p', { className: 'sub-fare', text: randomFareJoke() }),
      el('div', { className: 'travel-opts' }, [
        travelOpt(
          '🎫',
          unlimited ? 'Swipe 7-Day Unlimited (Free)' : 'Swipe your MetroCard',
          swipeNote,
          () => {
            if (unlimited) return swipe();
            card.replaceChildren(
              stationHead('Confirm MetroCard swipe', `Day ${currentDay()} · W 4 St`),
              el('p', { text: `MetroCard after $${(s.card!.balance-FARE).toFixed(2)} · Wallet $${save.money.toFixed(2)} unchanged` }),
              el('div', { className:'btn-row' }, [
                el('button', { text:'Cancel', onClick: () => render() }),
                el('button', { className:'primary', text:`Confirm $${FARE.toFixed(2)}`, onClick:swipe }),
              ]),
            );
          },
          !cardCanPay(),
        ),
        travelOpt(
          '💳',
          'Tap your credit card',
          `OMNY · $${FARE.toFixed(2)}`,
          () => confirmOmny(),
        ),
        travelOpt(
          '🏧',
          'Use the MetroCard machine',
          'Buy a new card, add value, or get 7-Day Unlimited.',
          () => {
            passed = true;
            m.close();
            opts.onOpenMachine();
          },
        ),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Step back', onClick: () => m.close() })]),
    );
  };
  render();
}

// ---------------------------------------------------------------- Swipe Guy ($1) confirm modal
export function openSwipeGuyModal(opts: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  let confirmed = false;
  const m = modal('subway', () => { if (!confirmed) opts.onCancel(); }, { button: true });
  const { card } = m;
  const canPay = save.money >= 1;

  card.replaceChildren(
    stationHead('“Swipe? A dollar.”', `Day ${currentDay()} · Emergency Gate`),
    walletRow(),
    el('div', { className: 'sub-confirm-box' }, [
      el('b', { text: 'Pay $1.00 for a swipe through the gate?' }),
      el('small', { text: canPay ? `Wallet after: $${(save.money - 1).toFixed(2)} · No questions asked.` : 'You don’t even have $1.00.' }),
    ]),
    el('div', { className: 'btn-row' }, [
      el('button', { text: 'No thanks', onClick: () => m.close() }),
      (() => {
        const btn = el('button', {
          className: 'primary',
          text: '✓ Pay $1.00',
          onClick: () => {
            confirmed = true;
            m.close();
            opts.onConfirm();
          },
        });
        if (!canPay) btn.setAttribute('disabled', '');
        return btn;
      })(),
    ]),
  );
}

// ---------------------------------------------------------------- MetroCard Vending Machine modal
interface PendingPurchase {
  label: string;
  price: number;
  note?: string;
  apply: () => void;
}

export function openMachineModal(onDone: (bought: boolean) => void) {
  let bought = false;
  let lang: Lang = (sub().lang as Lang) || 'en';
  const m = modal('subway', () => onDone(bought), { button: true });
  const { card } = m;

  const confirmPurchase = (item: PendingPurchase) => {
    const t = T[lang];
    const newCardFee = sub().card ? 0 : 1;
    const total = item.price + newCardFee;
    const canAfford = save.money >= total;
    const after = Math.max(0, save.money - total);

    const rows = [
      el('div', { className: 'mvm-confirm-row' }, [el('span', { text: item.label }), el('b', { text: `$${item.price.toFixed(2)}` })]),
      ...(newCardFee ? [el('div', { className: 'mvm-confirm-row' }, [el('span', { text: t.fee }), el('b', { text: '$1.00' })])] : []),
      el('div', { className: 'mvm-confirm-row total' }, [el('span', { text: t.total }), el('b', { text: `$${total.toFixed(2)}` })]),
      el('div', { className: 'mvm-confirm-row' }, [
        el('span', { text: t.balanceAfter }),
        el('b', { text: canAfford ? `$${after.toFixed(2)}` : t.broke }),
      ]),
    ];

    const payBtn = el('button', {
      className: 'mvm-btn confirm',
      text: `${t.confirm} · $${total.toFixed(2)}`,
      onClick: () => {
        if (save.money < total) return render('menu', t.broke);
        addMoney(-total);
        item.apply();
        bought = true;
        render('menu', t.paid);
      },
    });
    if (!canAfford) payBtn.setAttribute('disabled', '');

    card.replaceChildren(
      el('div', { className: 'mvm' }, [
        el('div', { className: 'mvm-screen' }, [
          el('b', { text: `${t.title} · ${t.confirmTitle}` }),
          el('div', { className: 'mvm-confirm' }, rows),
          item.note ? el('small', { className: 'mvm-note', text: item.note }) : el('span'),
          el('div', { className: 'mvm-grid' }, [
            payBtn,
            el('button', { className: 'mvm-btn alt', text: t.cancel, onClick: () => render('menu') }),
          ]),
          el('small', { className: 'mvm-fine', text: `📅 Day ${currentDay()} · 💵 $${save.money.toFixed(2)} · ${cardLabel()}` }),
        ]),
      ]),
    );
  };

  const render = (screen: 'lang' | 'menu' = sub().lang ? 'menu' : 'lang', msg?: string) => {
    const t = T[lang];
    if (screen === 'lang') {
      card.replaceChildren(
        el('div', { className: 'mvm' }, [
          el('div', { className: 'mvm-screen' }, [
            el('b', { text: 'Select language · Seleccione idioma · 选择语言 · 언어 선택 · Langue' }),
            el('div', { className: 'mvm-grid' }, LANGS.map((l) => el('button', {
              className: 'mvm-btn',
              text: l.name,
              onClick: () => { lang = l.id; sub().lang = l.id; persist(); render('menu'); },
            }))),
          ]),
        ]),
        el('div', { className: 'btn-row' }, [el('button', { text: 'Step back', onClick: () => m.close() })]),
      );
      return;
    }

    const d = currentDay();
    card.replaceChildren(
      el('div', { className: 'mvm' }, [
        el('div', { className: 'mvm-screen' }, [
          el('b', { text: t.title }),
          el('small', { text: msg ?? t.pick }),
          el('div', { className: 'mvm-grid' }, [
            el('button', {
              className: 'mvm-btn',
              text: `${t.single} · $${FARE.toFixed(2)}`,
              onClick: () => confirmPurchase({
                label: t.single,
                price: FARE,
                apply: () => giveCard('machine', FARE),
              }),
            }),
            el('button', {
              className: 'mvm-btn',
              text: `${t.add20} · $20`,
              onClick: () => confirmPurchase({
                label: t.add20,
                price: 20,
                apply: () => giveCard('machine', 20),
              }),
            }),
            el('button', {
              className: 'mvm-btn',
              text: `${t.week} · $35`,
              onClick: () => confirmPurchase({
                label: t.week,
                price: 35,
                note: `Valid Day ${d} through Day ${d + 6} — unlimited free swipes (no deduction per ride).`,
                apply: () => activateUnlimited(7),
              }),
            }),
            el('button', { className: 'mvm-btn alt', text: `🌐 ${t.lang}`, onClick: () => render('lang') }),
          ]),
          el('small', { className: 'mvm-fine', text: `📅 Day ${d} · 💵 $${save.money.toFixed(2)} · ${cardLabel()}${sub().card ? '' : ' · new card fee $1'}` }),
          el('small', { className: 'mvm-fine', text: 'Prices subject to change. (They will change. Upward.)' }),
        ]),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { className: bought ? 'primary' : '', text: `← ${t.back}`, onClick: () => m.close() })]),
    );
  };
  render();
}

// ---------------------------------------------------------------- Platform Countdown & Call-a-Train modal
export interface TrainStatus {
  dir: SubwayDir;
  line: LineId;
  state: string;
}

export function openCountdownModal(opts: {
  initialDir: SubwayDir;
  status: { up: TrainStatus; down: TrainStatus };
  tries: number;
  onCall: (dir: SubwayDir, line: LineId) => void;
  onClose: () => void;
}) {
  let called = false;
  let dir: SubwayDir = opts.initialDir;
  const m = modal('subway', () => { if (!called) opts.onClose(); }, { button: true });
  const { card } = m;

  const render = () => {
    const up = opts.status.up;
    const down = opts.status.down;
    card.replaceChildren(
      stationHead('W 4 St · Arrivals Board', hasPhoto('dumbo') ? 'City trips · Pick a direction' : 'Get to DUMBO, Brooklyn — wait for a train or summon one now'),
      el('div', { className: 'sub-board' }, [
        el('div', { className: 'sub-board-row' }, [
          bullet(up.line),
          el('span', { text: `⬆️ Uptown · ${LINE_BY_ID[up.line].upDest}` }),
          el('b', { text: up.state }),
        ]),
        el('div', { className: 'sub-board-row' }, [
          bullet(down.line),
          el('span', { text: `⬇️ Downtown · ${LINE_BY_ID[down.line].downDest}` }),
          el('b', { text: down.state }),
        ]),
      ]),
      el('p', { className: 'fine', text: 'Pick a direction and tap any train bullet to bring it to the platform:' }),
      el('div', { className: 'sub-dirs' }, [
        el('button', { className: `sub-dir${dir === 'up' ? ' on' : ''}`, text: '⬆️ Uptown & Queens', onClick: () => { dir = 'up'; render(); } }),
        el('button', { className: `sub-dir${dir === 'down' ? ' on' : ''}`, text: '⬇️ Downtown & Brooklyn', onClick: () => { dir = 'down'; render(); } }),
      ]),
      ...(hasPhoto('dumbo') ? [el('div', { className: 'trip-list' }, excursions.filter(id => EXCURSIONS[id].dir === dir).map(id => {
        const trip = EXCURSIONS[id];
        return el('button', { text: `${trip.line} · ${trip.name} · ${trip.min} min${save.flags['souvenir-'+id] ? ' ✓' : ''}`,
          onClick: () => { called = true; m.close(); opts.onCall(dir,trip.line); } });
      }))] : []),
      el('div', { className: 'sub-lines' }, LINES.map((l) => el('button', {
        className: 'sub-line-btn',
        attrs: { title: `${l.id} ${dir === 'up' ? l.upDest : l.downDest}` },
        onClick: () => {
          called = true;
          m.close();
          opts.onCall(dir, l.id);
        },
      }, [bullet(l.id)]))),
      opts.tries >= 2
        ? el('p', { className: 'sub-hint', text: '🧍 Local tip: “F to York St, or A/C to High St. Not the E. Never the E.”' })
        : el('span'),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Back to platform', onClick: () => m.close() })]),
    );
  };
  render();
}

// ---------------------------------------------------------------- DUMBO arrival & Polaroid snap modal
export function openDestinationModal(opts: {
  visit?: Excursion;
  line: LineId;
  arrival: string;
  min: number;
  onRideBack: (mode: 'train' | 'walk', note: string, minutes: number) => void;
}) {
  let done = false;
  const finish = (mode: 'train' | 'walk', note: string, minutes: number) => {
    if (done) return;
    done = true;
    m.close();
    opts.onRideBack(mode, note, minutes);
  };
  const trip = opts.visit ? EXCURSIONS[opts.visit] : undefined;
  const ride = trip?.min ?? 14, walk = trip?.walk ?? 50;
  const payReturn = () => {
    if (done) return;
    const unlimited = isCardUnlimited();
    if (cardPay()) {
      return finish(
        'train',
        unlimited
          ? `swiped your 7-Day Unlimited ($0.00 deducted · ${unlimitedDaysLeft()}d left)`
          : `swiped your MetroCard (${cardLabel().replace('MetroCard · ', '')} left)`,
        ride,
      );
    }
    if (save.money >= FARE) {
      sub().rides = (sub().rides ?? 0) + 1;
      addMoney(-FARE);
      return finish('train', `tapped your card ($${FARE.toFixed(2)})`, ride);
    }
    chooseReturn();
  };

  const m = modal('subway');
  const chooseReturn = () => {
    const useCard = cardCanPay();
    const cost = isCardUnlimited() ? 0 : FARE;
    const wallet = save.money - (useCard ? 0 : cost);
    const source = isCardUnlimited() ? '7-Day Unlimited' : useCard ? 'MetroCard' : 'Wallet';
    const balance = useCard ? ' · MetroCard $' + (sub().card!.balance - cost).toFixed(2) : '';
    m.card.replaceChildren(
      el('h2', { text: 'Back to W 4 St' }),
      el('p', { text: wallet < 0 ? 'Insufficient funds for the train.' :
        `${source} · $${cost.toFixed(2)} fare · Wallet after $${wallet.toFixed(2)}${balance}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: `Confirm $${cost.toFixed(2)} · Ride ${opts.line} · ${ride} min`,
          attrs: wallet < 0 ? { disabled: '' } : undefined, onClick: payReturn }),
        el('button', { text: `Walk free · ${walk} min`, onClick: () => finish('walk', `walked back (+${walk} min)`, walk) }),
      ]),
    );
  };
  const { card } = m;
  if (opts.visit) return visit(card,opts.visit,chooseReturn);
  const spot = PHOTO_SPOTS.find((p) => p.id === 'dumbo')!;
  const had = hasPhoto('dumbo');
  const frame = el('div', { className: 'pol-frame', html: `<svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice">${spot.svg}</svg>` });

  const snap = el('button', {
    className: 'primary',
    text: had ? '📸 Snap it again (you already have this one)' : '📸 Take the photo',
    onClick: () => {
      snap.disabled = true;
      frame.classList.add('flash');
      const fresh = takePhoto('dumbo');
      setTimeout(() => {
        if (!snap.isConnected) return;
        card.replaceChildren(
          el('h3', { text: fresh ? '📷 New Polaroid!' : '📷 Nice shot' }),
          el('div', { className: 'polaroid big', html: polaroidHtml(spot) }),
          el('p', { className: 'fine', text: fresh ? `City trips unlocked on the arrivals board! Saved to your Polaroid album (${photoCount()} / ${PHOTO_SPOTS.length}). Find it on your phone.` : 'Same view, still great.' }),
          el('div', { className: 'btn-row' }, [
            el('button', { className: 'primary', text: 'Return to W 4 St', onClick: chooseReturn }),
          ]),
        );
      }, 450);
    },
  });

  card.replaceChildren(
    el('div', { className: 'sub-dumbo-head' }, [
      bullet(opts.line),
      el('h3', { text: `DUMBO · +${opts.min} min` }),
    ]),
    el('p', { className: 'sub-msg', text: opts.arrival }),
    frame,
    el('div', { className: 'btn-row' }, [snap, el('button', { text: 'Return to W 4 St', onClick: chooseReturn })]),
  );
}
