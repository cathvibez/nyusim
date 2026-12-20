import { roommate } from '../content/dorm';
import { bumpFriend, currentDay, persist, save } from './state';

export const homeSpots = [
  { name: 'My bed', icon: '☾', x: -3.5, z: 2, target: { x: -3.46, z: 4.25 } },
  { name: 'Wardrobe', icon: '👕', x: -4.18, z: 5.48, target: { x: -3.7, z: 4.5 } },
  { name: 'Talk to Noor', icon: '…', x: 3.5, z: 1.15, target: { x: 2.25, z: 3.68 } },
] as const;
export type HomeSpot = typeof homeSpots[number];

export function chatWithNoor(topic: number) {
  const first = save.roommateChat?.day !== currentDay();
  save.roommateChat = { day: currentDay(), topic };
  if (first) bumpFriend(roommate.id);
  else persist();
  return first;
}
