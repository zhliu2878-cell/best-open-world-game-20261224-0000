// Lantern Vale world building: seeded scenery, terrain questions, inhabitants.
// Everything is placed by a fixed seed so the vale is the same on every visit.

import { WORLD, REGIONS, ROAD, PINE_ROAD, LAKE, SEA_Y, HOUSES, SHARDS, CHESTS } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function inEllipse(x, y, e) {
  const dx = (x - e.x) / e.rx, dy = (y - e.y) / e.ry;
  return dx * dx + dy * dy < 1;
}

export function regionAt(x, y) {
  let best = REGIONS[1], bestScore = Infinity;
  for (const r of REGIONS) {
    const dx = (x - r.x) / r.rx, dy = (y - r.y) / r.ry;
    const score = dx * dx + dy * dy;
    if (score < bestScore) { bestScore = score; best = r; }
  }
  return best;
}

export function isWater(x, y) {
  return inEllipse(x, y, LAKE) || y > SEA_Y + Math.sin(x / 420) * 26;
}

// Distance from a point to the road network, for speed and scenery placement.
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}

export function distToRoad(x, y) {
  let best = Infinity;
  for (const line of [ROAD, PINE_ROAD]) {
    for (let i = 0; i < line.length - 1; i++) {
      const d = distToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

// Scenery: trees, rocks, flowers, reeds, cacti, snow pines, grass tufts.
export function buildScenery() {
  const rnd = mulberry32(20261224);
  const items = [];
  const kindsByRegion = {
    pinewood: ['pine', 'pine', 'pine', 'rock', 'fern'],
    meadow: ['oak', 'flower', 'flower', 'grass', 'rock'],
    harbor: ['palm', 'grass', 'rock', 'barrel'],
    shrine: ['oak', 'flower', 'lantern-post', 'grass'],
    lake: ['oak', 'reed', 'flower', 'grass'],
    marsh: ['reed', 'reed', 'dead-tree', 'fern', 'mushroom'],
    desert: ['cactus', 'rock', 'bones', 'grass'],
    frost: ['snow-pine', 'snow-pine', 'rock', 'ice'],
  };
  for (let i = 0; i < 2600; i++) {
    const x = 60 + rnd() * (WORLD.w - 120);
    const y = 60 + rnd() * (WORLD.h - 120);
    if (isWater(x, y) || distToRoad(x, y) < 58) continue;
    const region = regionAt(x, y);
    const kinds = kindsByRegion[region.id];
    const kind = kinds[Math.floor(rnd() * kinds.length)];
    items.push({ kind, x, y, s: 0.75 + rnd() * 0.7, seed: rnd() * 1000, region: region.id });
  }
  // Lantern posts along the road, so the route glows at night.
  for (const line of [ROAD, PINE_ROAD]) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i], [bx, by] = line[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 330);
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        const side = (i + s) % 2 === 0 ? 1 : -1;
        const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        items.push({
          kind: 'lantern-post',
          x: lerp(ax, bx, t) + Math.cos(ang) * 52 * side,
          y: lerp(ay, by, t) + Math.sin(ang) * 52 * side,
          s: 1, seed: i * 10 + s, region: 'road',
        });
      }
    }
  }
  items.sort((a, b) => a.y - b.y);
  return items;
}

// Solid circles the traveller cannot walk through: houses, big trees, landmarks.
export function buildColliders(scenery) {
  const circles = HOUSES.map((h) => ({ x: h.x, y: h.y, r: h.w * 0.42 }));
  for (const item of scenery) {
    if (item.kind === 'pine' || item.kind === 'oak' || item.kind === 'snow-pine' || item.kind === 'palm') {
      circles.push({ x: item.x, y: item.y, r: 13 * item.s });
    } else if (item.kind === 'rock' && item.s > 1.15) {
      circles.push({ x: item.x, y: item.y, r: 16 * item.s });
    }
  }
  circles.push({ x: 2650, y: 560, r: 58 });   // Great Lantern plinth
  circles.push({ x: 520, y: 3260, r: 44 });   // lighthouse
  circles.push({ x: 1620, y: 1780, r: 40 });  // windmill
  circles.push({ x: 4620, y: 2980, r: 52 });  // observatory
  return circles;
}

export function pushOutOfColliders(body, colliders) {
  for (const c of colliders) {
    const d = dist(body.x, body.y, c.x, c.y);
    const min = c.r + body.r;
    if (d > 0.01 && d < min) {
      body.x = c.x + ((body.x - c.x) / d) * min;
      body.y = c.y + ((body.y - c.y) / d) * min;
    }
  }
}

// Wildlife and trouble, homed to their regions.
export function buildEnemies() {
  const rnd = mulberry32(777);
  const homes = [
    ...Array.from({ length: 6 }, () => ({ kind: 'wolf', x: 600 + rnd() * 900, y: 350 + rnd() * 900 })),
    ...Array.from({ length: 7 }, () => ({ kind: 'sprite', x: 1750 + rnd() * 1300, y: 2850 + rnd() * 600 })),
    ...Array.from({ length: 6 }, () => ({ kind: 'scorpion', x: 3700 + rnd() * 1200, y: 2350 + rnd() * 950 })),
    ...Array.from({ length: 4 }, () => ({ kind: 'wolf', x: 3950 + rnd() * 1000, y: 350 + rnd() * 800 })),
    ...Array.from({ length: 4 }, () => ({ kind: 'sprite', x: 2750 + rnd() * 900, y: 1200 + rnd() * 700 })),
  ];
  const stats = {
    wolf: { hp: 34, speed: 118, dmg: 9, xp: 16, r: 20 },
    sprite: { hp: 26, speed: 92, dmg: 8, xp: 14, r: 17 },
    scorpion: { hp: 42, speed: 78, dmg: 12, xp: 20, r: 19 },
  };
  return homes.map((h, i) => ({
    id: i, kind: h.kind, homeX: h.x, homeY: h.y, x: h.x, y: h.y,
    vx: 0, vy: 0, ...stats[h.kind], maxHp: stats[h.kind].hp,
    state: 'idle', wanderT: rnd() * 3, hitT: 0, attackT: 0, alive: true, respawnT: 0,
    phase: rnd() * Math.PI * 2,
  }));
}

export function buildPickups() {
  const rnd = mulberry32(4242);
  const pickups = [];
  SHARDS.forEach(([x, y], i) => pickups.push({ kind: 'shard', x, y, id: 'shard-' + i, taken: false }));
  for (let i = 0; i < 26; i++) {
    const x = 200 + rnd() * (WORLD.w - 400), y = 200 + rnd() * (WORLD.h - 500);
    if (!isWater(x, y)) pickups.push({ kind: 'coin', x, y, id: 'coin-' + i, taken: false });
  }
  const herbSpots = [[3050, 1500], [3550, 2100], [2200, 3000], [2550, 3350], [1500, 2300],
    [1000, 1200], [2900, 900], [4100, 2600], [900, 3050], [4400, 1000]];
  herbSpots.forEach(([x, y], i) => pickups.push({ kind: 'herb', x, y, id: 'herb-' + i, taken: false }));
  CHESTS.forEach((c, i) => pickups.push({ kind: 'chest', x: c.x, y: c.y, loot: c.loot, id: 'chest-' + i, taken: false }));
  pickups.push({ kind: 'sunstone', x: 4350, y: 2620, id: 'sunstone', taken: false });
  return pickups;
}
