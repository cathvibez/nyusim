import { ariItems, belongings, heistOrder } from '../content/backpack';
import { COLLECTIBLES, isFound } from '../content/collectibles';
import { PHOTO_SPOTS, photoCount } from '../content/photos';
import { formatMoney } from './money';
import { addMoney, bumpFriend, emit, persist, save } from './state';
import { cardLabel } from './subway';

export const stolenItem = () => heistOrder[save.squirrel.heistWins % heistOrder.length];

export function packRecoveredItem(seconds: number) {
  if (save.squirrel.carry) return;
  save.squirrel.carry = { id: stolenItem(), seconds };
  persist();
}

export function returnToAri() {
  const quest = save.squirrel;
  const item = quest.carry;
  if (!item) return;
  delete quest.carry;
  quest.heistWins++;
  quest.heistBest = quest.heistBest ? Math.min(quest.heistBest, item.seconds) : item.seconds;
  const reward = quest.heistWins === 1 ? 8 : 4;
  addMoney(reward);
  bumpFriend('ari');
  emit('todo');
  return { ...item, reward };
}

export interface PackedItem {
  name: string;
  detail: string;
  sprite?: string;
  emoji?: string;
  art?: string;
  notebook?: boolean;
}

// Project existing ownership into the bag so spending, handing in items and
// redoing a day never leave a second, stale copy of a card or a wallet.
export function carriedItems(): PackedItem[] {
  const items: PackedItem[] = [];
  const carry = save.squirrel.carry;
  if (carry) {
    const item = ariItems[carry.id];
    items.push({ ...item, name: `Ari’s ${item.name}`, detail: 'Return this to Ari southeast of the fountain. Follow the purple arrow.' });
  }
  if (save.week?.prints?.route === 'prints' && !save.week.prints.photo) items.push(belongings.prints);
  items.push({ ...belongings.wallet, detail: '$' + formatMoney(save.money) }, belongings.phone);
  if (save.birthdayPhoto?.place === 'wallet') items.push({
    name: '抓周 · My first birthday', detail: save.birthdayPhoto.object + ' · Kept in my wallet', emoji: '🖼️',
  });
  if (save.flags.nyuId) items.push(belongings.studentId);
  if (save.subway?.card && !isFound('metrocard')) items.push({ name: 'MetroCard', art: 'metrocard', detail: cardLabel() });
  const photos = photoCount();
  if (photos) items.push({ ...belongings.photos, detail: `Welcome Week album · ${photos} / ${PHOTO_SPOTS.length}` });
  items.push({ ...belongings.notebook, notebook: true, detail: '' });
  for (const c of COLLECTIBLES) {
    if (!isFound(c.id)) continue;
    const balance = c.id === 'metrocard' && save.subway?.card ? cardLabel() + ' · ' : '';
    items.push({ name: c.name, detail: balance + c.fact, art: c.id, emoji: c.emoji });
  }
  return items;
}
