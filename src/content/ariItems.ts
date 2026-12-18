export const ARI_ITEMS = [
  { name: 'AirPods', sprite: 'item_earbuds' },
  { name: 'camera', sprite: 'item_camera' },
  { name: 'iced coffee', sprite: 'item_iced_coffee' },
] as const;

export const ariItem = (wins: number) => ARI_ITEMS[wins % ARI_ITEMS.length];
