// "Lost & Found": hidden items around the Square. Data only (no Phaser) so the phone app can use it too.
import { save, persist, addMoney } from '../game/state';

export type Tier = 'easy' | 'medium' | 'hard';

export interface Collectible {
  id: string;
  emoji: string;
  name: string;
  tier: Tier;
  /** Shown in the phone app while it's still missing. */
  hint: string;
  /** One-line insider fact shown when you pick it up. */
  fact: string;
}

export const COLLECTIBLES: Collectible[] = [
  { id: 'elm_acorn', emoji: '🌰', name: "Hangman's Elm acorn", tier: 'easy',
    hint: 'The oldest tree in the park keeps to its corner.',
    fact: 'The English elm in the NW corner is ~330 years old, older than the park. The hanging story is probably a myth.' },
  { id: 'garibaldi_button', emoji: '🔘', name: "Garibaldi's lost button", tier: 'easy',
    hint: 'A general on the east side is missing something.',
    fact: 'Garibaldi has stood here since 1888. Legend says he draws his sword whenever an honest student walks by.' },
  { id: 'metrocard', emoji: '💳', name: 'Soggy MetroCard', tier: 'easy',
    hint: 'Somebody dropped their fare where everyone cools off.',
    fact: 'The fountain was moved in 2009 to line up perfectly with the Arch. Locals still argue about it.' },
  { id: 'arch_key', emoji: '🗝️', name: 'Arch stairwell key', tier: 'medium',
    hint: 'Look beyond the Arch, on the Fifth Avenue side.',
    fact: 'There is a staircase inside the east leg of the Arch. In 1917 artists climbed it and declared the Village a free republic.' },
  { id: 'chess_pawn', emoji: '♟️', name: 'Runaway pawn', tier: 'medium',
    hint: 'A hustler is one piece short of a set.',
    fact: 'The southwest corner chess tables have hosted speed games for decades, rain or shine.' },
  { id: 'bobst_bookmark', emoji: '🔖', name: 'Bobst bookmark', tier: 'hard',
    hint: 'Twelve stories of books cast a long shadow. Check behind it.',
    fact: 'Bobst holds 3+ million volumes. The atrium screens were added after students kept leaning over the rails.' },
  { id: 'judson_rope', emoji: '🪢', name: 'Judson bell rope', tier: 'hard',
    hint: 'A church on the south side hides its back door well.',
    fact: 'Judson Memorial Church (1893) was designed by Stanford White, the same architect as the Arch.' },
  { id: 'potters_bone', emoji: '🦴', name: "Potter's field bone", tier: 'hard',
    hint: 'Nobody walks on the grass… except the people buried under it.',
    fact: 'Before it was a park, this was a potter’s field. An estimated 20,000 people are still buried beneath it.' },
];

export const REWARD: Record<Tier, number> = { easy: 2, medium: 5, hard: 10 };
export const SET_BONUS = 25;
export const SET_TITLE = 'Park Archivist';

export const foundMap = (): Record<string, number> => (save.collectibles ??= {});
export const isFound = (id: string) => !!foundMap()[id];
export const foundCount = () => COLLECTIBLES.filter((c) => isFound(c.id)).length;

/** Marks it found and pays out. Returns the new count, or null if it was already found. */
export function collect(id: string): { count: number; reward: number; complete: boolean } | null {
  const c = COLLECTIBLES.find((x) => x.id === id);
  if (!c || isFound(id)) return null;
  foundMap()[id] = Date.now();
  const count = foundCount();
  const complete = count === COLLECTIBLES.length;
  const reward = REWARD[c.tier] + (complete ? SET_BONUS : 0);
  addMoney(reward); // persists
  persist();
  return { count, reward, complete };
}
