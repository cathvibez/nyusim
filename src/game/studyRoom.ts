export type Point = { x: number; z: number };
export type Spot = Point & { name: string };
export type Obstacle = Point & { w: number; d: number };
export const entrance = { x: 0, z: 8.85 };
export const chair = (s: Spot, side = 0) => ({ x: s.x + side * 1.05, z: s.z - .79 });
export const approach = (s: Spot, side = 0) => ({ x: s.x + side*1.05, z: s.z - 1.42 });
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

export function studyLayout(library: boolean) {
  const spots: Spot[] = library ? [
    { name: 'By the stacks', x: -2.32, z: 2.9 }, { name: 'Window table', x: 2.32, z: 2.9 },
    { name: 'Reading table', x: 2.32, z: 6.65 },
  ] : [
    { name: 'Window desk', x: 0, z: 2.45 }, { name: 'My desk', x: -2.32, z: 6.65 },
    { name: 'Study nook', x: 2.32, z: 6.65 },
  ];
  const fixtures: Obstacle[] = library ? [
    { x: -3.04, z: 6.2, w: 2.95, d: 2.65 },
    { x: -4.56, z: 4.5, w: .85, d: 9 },
    { x: -2.5, z: .32, w: 5, d: .64 },
  ] : [-1,1].flatMap(side => [
    { x: side * 3.52, z: 2.05, w: 1.84, d: 3.5 },
    { x: side * 4.55, z: 5.9, w: .78, d: 2.25 },
  ]);
  const blocks = [...fixtures, ...spots.map(s => ({ ...s, w: 3.46, d: 1.65, z:s.z-.335 }))];
  function free(p: Point) {
    return Math.abs(p.x) <= 4.65 && p.z >= .54 && p.z <= 9.05 &&
      !blocks.some(b => Math.abs(p.x - b.x) < b.w/2 + .2 && Math.abs(p.z - b.z) < b.d/2 + .19);
  }
  function clear(a: Point, b: Point) {
    const n = Math.ceil(distance(a,b) * 15);
    for (let i = 1; i <= n; i++) {
      if (!free({x:a.x+(b.x-a.x)*i/n, z:a.z+(b.z-a.z)*i/n})) return false;
    }
    return true;
  }
  // Route through the same aisles used by direct keyboard movement. Smooth
  // clear stretches so students don't step through table corners.
  function route(start: Point, end: Point) {
    if (free(end) && clear(start,end)) return [end];
    const queue = [start], parent = [-1], visited = new Set<number>();
    let closest = 0;
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      if (distance(p,end) < distance(queue[closest],end)) closest = i;
      if (distance(p,end) < .25 && free(end) && clear(p,end)) {
        closest = queue.push(end)-1;
        parent.push(i);
        break;
      }
      for (const [x,z] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const next = { x:p.x+x*.14, z:p.z+z*.14 };
        const key = Math.round(next.x*100)*1000+Math.round(next.z*100);
        if (visited.has(key) || !free(next)) continue;
        visited.add(key);
        queue.push(next);
        parent.push(i);
      }
    }
    const path: Point[] = [];
    while (closest > 0) {
      path.unshift(queue[closest]);
      let previous = parent[closest];
      while (previous > 0 && clear(queue[parent[previous]],queue[closest])) previous = parent[previous];
      closest = previous;
    }
    return path;
  }
  return { library, spots, fixtures, free, route };
}
export type Layout = ReturnType<typeof studyLayout>;
