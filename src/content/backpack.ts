export const ariItems = {
  airpods: { name: 'AirPods', sprite: 'item_earbuds' },
  camera: { name: 'camera', sprite: 'item_camera' },
  coffee: { name: 'iced coffee', sprite: 'item_iced_coffee' },
};
export type AriItem = keyof typeof ariItems;
export const heistOrder: AriItem[] = ['airpods', 'camera', 'coffee'];

export const belongings = {
  notebook: { name: 'Park notebook', sprite: 'item_books' },
  phone: { name: 'Phone', sprite: 'item_smartphone', detail: 'Messages, reminders and your class schedule.' },
  wallet: { name: 'Wallet', emoji: '👛' },
  studentId: { name: 'NYU ID', emoji: '🪪', detail: 'Your student ID from Kimmel.' },
  prints: { name: 'Photo prints', emoji: '✉️', detail: 'Bring the prints to June under the Arch.' },
  photos: { name: 'Polaroids', emoji: '📸' },
};
