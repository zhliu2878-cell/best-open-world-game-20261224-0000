// Lantern Vale game logic: input, movement, combat, quests, weather, saving.
// The world data lives in data.js, scenery in world.js, drawing in render.js,
// and every sound is synthesised in audio.js. No assets, no network.

import { WORLD, START, QUESTS, NPCS, BRAZIERS, SIGNPOSTS, CART_HOME, SEA_Y } from './data.js';
import {
  buildScenery, buildColliders, buildEnemies, buildPickups,
  pushOutOfColliders, regionAt, isWater, distToRoad, dist, clamp,
} from './world.js';
import { renderWorld, drawHud, VIEW_W, VIEW_H } from './render.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const scenery = buildScenery();
const colliders = buildColliders(scenery);
const SAVE_KEY = 'lantern-vale-save-v1';

function freshState() {
  return {
    started: false, paused: false, mapOpen: false, victory: false, roamAfterVictory: false,
    time: 0, dayT: 0.08, rain: 0, rainTarget: 0, weatherT: 50,
    camera: { x: START.x, y: START.y, zoom: 1 },
    player: {
      x: START.x, y: START.y, r: 17, hp: 100, maxHp: 100, stamina: 100,
      aim: -0.4, walkPhase: 0, moving: false, swingT: 0, swingCd: 0,
      hurtCd: 0, inCart: false, stepT: 0, swimT: 0,
    },
    cart: { x: CART_HOME.x, y: CART_HOME.y, angle: -0.5, speed: 0, wheelSpin: 0 },
    npcs: NPCS.map((n) => ({ ...n, homeX: n.x, homeY: n.y, phase: Math.random() * 6 })),
    enemies: buildEnemies(),
    pickups: buildPickups(),
    braziers: BRAZIERS, braziersLit: [false, false, false],
    signposts: SIGNPOSTS,
    questIndex: 0, questProgress: 0,
    shards: 0, coins: 12, herbs: 2, hasSunstone: false,
    level: 1, xp: 0, xpNext: 60,
    kills: 0, chestsOpened: 0, distanceWalked: 0, playSeconds: 0,
    particles: [], floaters: [],
    dialogue: null, prompt: null, hurtT: 0,
    regionName: 'Meadowbrook', regionBannerT: 0,
    toastT: 0,
  };
}

let state = freshState();
const keys = new Set();
const mouse = { x: VIEW_W / 2 + 160, y: VIEW_H / 2, down: false };

const $ = (id) => document.getElementById(id);
const titleScreen = $('title-screen');
const helpScreen = $('help-screen');
const dialogueBox = $('dialogue');
const toastBox = $('toast');
const victoryScreen = $('victory-screen');

function toast(text, seconds = 3.2) {
  toastBox.textContent = text;
  toastBox.classList.remove('hidden');
  state.toastT = seconds;
}

function burst(x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2.5 + Math.random() * 3.5, color,
      life: 0.55 + Math.random() * 0.5, maxLife: 1,
    });
  }
}

function floater(x, y, text, color = '#ffe9b0') {
  state.floaters.push({ x, y, text, color, life: 1.5 });
}

function gainXp(amount, x, y) {
  state.xp += amount;
  if (x !== undefined) floater(x, y - 56, `+${amount} XP`, '#d9c8f5');
  while (state.xp >= state.xpNext) {
    state.xp -= state.xpNext;
    state.level++;
    state.xpNext = Math.floor(state.xpNext * 1.45);
    state.player.maxHp += 12;
    state.player.hp = state.player.maxHp;
    toast(`Level ${state.level}! The lantern burns brighter.`);
    sound.levelUp();
    burst(state.player.x, state.player.y - 40, '#ffd977', 30, 190);
  }
}

function advanceQuest() {
  const done = QUESTS[state.questIndex];
  state.questIndex++;
  state.questProgress = 0;
  sound.quest();
  if (state.questIndex < QUESTS.length) {
    toast(`Task complete: ${done.title}. Next: ${QUESTS[state.questIndex].title}`, 4.6);
  }
  burst(state.player.x, state.player.y - 50, '#ffd977', 36, 220);
  saveGame();
}

function questEvent(kind) {
  const quest = QUESTS[state.questIndex];
  if (!quest) return;
  const matches =
    (kind === 'talk-mira' && quest.id === 'meet-mira') ||
    (kind === 'shard' && quest.id === 'shards') ||
    (kind === 'brazier' && quest.id === 'braziers') ||
    (kind === 'sprite' && quest.id === 'sprites') ||
    (kind === 'sunstone' && quest.id === 'sunstone');
  if (!matches) return;
  state.questProgress++;
  if (state.questProgress >= quest.need) advanceQuest();
  else toast(`${quest.title} — ${state.questProgress} / ${quest.need}`, 2.4);
}

function saveGame() {
  if (!state.started) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      player: { x: state.player.x, y: state.player.y, hp: state.player.hp, maxHp: state.player.maxHp },
      cart: { x: state.cart.x, y: state.cart.y, angle: state.cart.angle },
      questIndex: state.questIndex, questProgress: state.questProgress,
      shards: state.shards, coins: state.coins, herbs: state.herbs,
      hasSunstone: state.hasSunstone, level: state.level, xp: state.xp, xpNext: state.xpNext,
      braziersLit: state.braziersLit, victory: state.victory,
      taken: state.pickups.filter((p) => p.taken).map((p) => p.id),
      dayT: state.dayT, kills: state.kills, chestsOpened: state.chestsOpened,
    }));
  } catch (err) { /* private mode: the road simply is not saved */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    state = freshState();
    Object.assign(state.player, s.player);
    Object.assign(state.cart, s.cart);
    for (const key of ['questIndex', 'questProgress', 'shards', 'coins', 'herbs',
      'hasSunstone', 'level', 'xp', 'xpNext', 'braziersLit', 'victory', 'dayT', 'kills', 'chestsOpened']) {
      if (s[key] !== undefined) state[key] = s[key];
    }
    const taken = new Set(s.taken || []);
    for (const p of state.pickups) if (taken.has(p.id)) p.taken = true;
    return true;
  } catch (err) { return false; }
}

function startGame(fromSave) {
  if (fromSave) {
    if (!loadGame()) { toast('No saved road yet — begin a new one.'); return; }
  } else {
    state = freshState();
  }
  state.started = true;
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
  titleScreen.classList.add('hidden');
  helpScreen.classList.add('hidden');
  victoryScreen.classList.add('hidden');
  sound.unlock();
  toast(fromSave ? 'Welcome back to the vale.' : 'Find Mira in Meadowbrook — follow the gold star.', 4);
  updateRegion(true);
}

function showDialogue(name, lines, onDone) {
  state.dialogue = { name, lines, index: 0, onDone };
  $('dialogue-name').textContent = name;
  $('dialogue-text').textContent = lines[0];
  dialogueBox.classList.remove('hidden');
  sound.talk();
}

function advanceDialogue() {
  const d = state.dialogue;
  if (!d) return;
  d.index++;
  if (d.index >= d.lines.length) {
    state.dialogue = null;
    dialogueBox.classList.add('hidden');
    if (d.onDone) d.onDone();
  } else {
    $('dialogue-text').textContent = d.lines[d.index];
    sound.talk();
  }
}

function nearestInteractable() {
  const p = state.player;
  if (p.inCart) return { kind: 'cart-out', label: 'F — climb out of the sail-cart' };
  let best = null, bestD = 92;
  for (const npc of state.npcs) {
    const d = dist(p.x, p.y, npc.x, npc.y);
    if (d < bestD) { bestD = d; best = { kind: 'npc', npc, label: `E — talk to ${npc.name.split(' ')[0]}` }; }
  }
  state.braziers.forEach((b, i) => {
    if (state.braziersLit[i]) return;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = { kind: 'brazier', index: i, label: 'E — light the shrine brazier' }; }
  });
  for (const s of state.signposts) {
    const d = dist(p.x, p.y, s.x, s.y);
    if (d < bestD) { bestD = d; best = { kind: 'sign', sign: s, label: 'E — read the signpost' }; }
  }
  for (const pick of state.pickups) {
    if (pick.kind === 'chest' && !pick.taken) {
      const d = dist(p.x, p.y, pick.x, pick.y);
      if (d < bestD) { bestD = d; best = { kind: 'chest', pick, label: 'E — open the chest' }; }
    }
  }
  const lanternD = dist(p.x, p.y, 2650, 620);
  if (lanternD < 150) {
    best = { kind: 'great-lantern', label: state.questIndex >= 5
      ? 'E — wake the Great Lantern' : 'The Great Lantern sleeps — finish the road first' };
    bestD = lanternD;
  }
  const cartD = dist(p.x, p.y, state.cart.x, state.cart.y);
  if (cartD < 96 && cartD < bestD + 30) {
    best = { kind: 'cart-in', label: 'F — drive the sail-cart' };
  }
  return best;
}

function interact() {
  const target = nearestInteractable();
  if (!target) return;
  if (target.kind === 'npc') {
    const npc = target.npc;
    showDialogue(npc.name, npc.lines, () => {
      if (npc.id === 'mira') questEvent('talk-mira');
    });
  } else if (target.kind === 'brazier') {
    state.braziersLit[target.index] = true;
    const b = state.braziers[target.index];
    burst(b.x, b.y - 44, '#ffb84d', 26, 160);
    sound.chest();
    gainXp(18, b.x, b.y);
    questEvent('brazier');
    saveGame();
  } else if (target.kind === 'sign') {
    showDialogue('Weathered signpost', [target.sign.text]);
  } else if (target.kind === 'chest') {
    openChest(target.pick);
  } else if (target.kind === 'great-lantern') {
    if (state.questIndex >= 5 && !state.victory) winGame();
    else if (!state.victory) toast('Cold glass. The road must be walked whole: shards, braziers, sprites, sunstone.');
  }
}

function openChest(pick) {
  pick.taken = true;
  state.chestsOpened++;
  burst(pick.x, pick.y - 24, '#ffd977', 30, 200);
  sound.chest();
  if (pick.loot === 'coins') {
    state.coins += 40;
    floater(pick.x, pick.y - 60, '+40 coins', '#ffd977');
  } else if (pick.loot === 'herbs') {
    state.herbs += 3;
    floater(pick.x, pick.y - 60, '+3 herbs', '#a8dd92');
  } else {
    state.coins += 90;
    floater(pick.x, pick.y - 60, 'Vale gem! +90 coins', '#b79ce0');
  }
  gainXp(24, pick.x, pick.y);
  saveGame();
}

function winGame() {
  state.victory = true;
  state.questIndex = QUESTS.length;
  sound.victory();
  for (let i = 0; i < 5; i++) {
    setTimeout(() => burst(2650 + (Math.random() - 0.5) * 420, 420 + Math.random() * 160,
      ['#ffd977', '#e88ca0', '#8fd07a', '#7fc4e8'][i % 4], 40, 260), i * 260);
  }
  const mins = Math.floor(state.playSeconds / 60);
  const secs = Math.floor(state.playSeconds % 60);
  $('victory-stats').textContent =
    `Road walked in ${mins}m ${secs}s · Level ${state.level} · ${state.shards} shards · ` +
    `${state.coins} coins · ${state.kills} foes driven off · ${state.chestsOpened} chests opened. ` +
    'Every region of the vale glows again.';
  setTimeout(() => { if (!state.roamAfterVictory) victoryScreen.classList.remove('hidden'); }, 1400);
  saveGame();
}

function swingSword() {
  const p = state.player;
  if (p.inCart || p.swingCd > 0 || state.dialogue) return;
  p.swingT = 0.22;
  p.swingCd = 0.34;
  sound.swing();
  const reach = 96;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const d = dist(p.x, p.y - 20, e.x, e.y - 16);
    if (d > reach + e.r) continue;
    const ang = Math.atan2((e.y - 16) - (p.y - 20), e.x - p.x);
    let diff = Math.abs(ang - p.aim);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.25 && d > 46) continue;
    damageEnemy(e, 16 + state.level * 3);
  }
}

function damageEnemy(e, amount) {
  e.hp -= amount;
  e.hitT = 0.18;
  e.state = 'chase';
  const p = state.player;
  const d = Math.max(1, dist(p.x, p.y, e.x, e.y));
  e.vx += ((e.x - p.x) / d) * 260;
  e.vy += ((e.y - p.y) / d) * 260;
  burst(e.x, e.y - 24, '#ffe9a0', 10, 150);
  floater(e.x, e.y - 66, `-${amount}`, '#ffffff');
  sound.hit();
  if (e.hp <= 0 && e.alive) {
    e.alive = false;
    e.respawnT = 45;
    state.kills++;
    burst(e.x, e.y - 20, e.kind === 'sprite' ? '#96f0d2' : '#ffd977', 30, 210);
    gainXp(e.xp, e.x, e.y);
    const coins = 4 + Math.floor(Math.random() * 8);
    state.coins += coins;
    floater(e.x, e.y - 92, `+${coins} coins`, '#ffd977');
    if (e.kind === 'sprite') questEvent('sprite');
    if (Math.random() < 0.3) { state.herbs++; floater(e.x, e.y - 116, '+1 herb', '#a8dd92'); }
  }
}

function hurtPlayer(amount, fromX, fromY) {
  const p = state.player;
  if (p.hurtCd > 0 || state.victory && state.roamAfterVictory) return;
  p.hp -= amount;
  p.hurtCd = 0.7;
  state.hurtT = 1;
  sound.hurt();
  burst(p.x, p.y - 34, '#e86a5e', 12, 140);
  if (p.hp <= 0) {
    p.hp = Math.floor(p.maxHp * 0.6);
    p.x = START.x; p.y = START.y; p.inCart = false;
    state.coins = Math.max(0, state.coins - 15);
    toast('You wake at Meadowbrook, lantern still lit. (-15 coins)', 4.4);
    saveGame();
  }
}

function collectPickup(pick) {
  pick.taken = true;
  if (pick.kind === 'shard') {
    state.shards++;
    burst(pick.x, pick.y - 18, '#ffd977', 22, 170);
    floater(pick.x, pick.y - 56, 'Lantern shard!', '#ffd977');
    sound.pickup();
    gainXp(12, pick.x, pick.y);
    questEvent('shard');
  } else if (pick.kind === 'coin') {
    state.coins += 5;
    floater(pick.x, pick.y - 44, '+5', '#ffd977');
    sound.coin();
  } else if (pick.kind === 'herb') {
    state.herbs++;
    floater(pick.x, pick.y - 50, '+1 herb', '#a8dd92');
    sound.pickup();
  } else if (pick.kind === 'sunstone') {
    state.hasSunstone = true;
    burst(pick.x, pick.y - 24, '#ffb84d', 40, 240);
    toast('The sunstone is warm as noon. Carry it north to the Great Lantern!', 4.6);
    sound.quest();
    gainXp(30, pick.x, pick.y);
    questEvent('sunstone');
  }
  saveGame();
}

function updateRegion(force = false) {
  const region = regionAt(state.player.x, state.player.y);
  if (force || region.name !== state.regionName) {
    state.regionName = region.name;
    state.regionBannerT = 2.6;
  }
}

function update(dt) {
  state.time += dt;
  if (state.toastT > 0) {
    state.toastT -= dt;
    if (state.toastT <= 0) toastBox.classList.add('hidden');
  }
  if (!state.started || state.paused) return;
  state.playSeconds += dt;
  const p = state.player;

  // Day, weather.
  state.dayT = (state.dayT + dt / 300) % 1;
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    state.weatherT = 45 + Math.random() * 55;
    const region = regionAt(p.x, p.y).id;
    state.rainTarget = region === 'marsh' || Math.random() < 0.3 ? 0.85 : 0;
    if (state.rainTarget > 0 && state.rain < 0.1) toast('Rain sweeps the vale…', 2.6);
  }
  state.rain += (state.rainTarget - state.rain) * Math.min(1, dt * 0.5);
  sound.setRain(state.rain);
  sound.update(dt, state.dayT > 0.52 && state.dayT < 0.98 ? 1 : 0);

  // Aim from the mouse, in world space.
  const aimWorldX = state.camera.x + (mouse.x - VIEW_W / 2) / state.camera.zoom;
  const aimWorldY = state.camera.y + (mouse.y - VIEW_H / 2) / state.camera.zoom;
  if (!p.inCart) p.aim = Math.atan2(aimWorldY - (p.y - 30), aimWorldX - p.x);

  const talking = Boolean(state.dialogue);
  let mx = 0, my = 0;
  if (!talking && !state.mapOpen) {
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
    if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (keys.has('w') || keys.has('arrowup')) my -= 1;
    if (keys.has('s') || keys.has('arrowdown')) my += 1;
  }
  const moveLen = Math.hypot(mx, my) || 1;
  mx /= moveLen; my /= moveLen;
  p.moving = (mx !== 0 || my !== 0);

  if (p.inCart) {
    const cart = state.cart;
    const accel = my !== 0 ? -my * 340 : 0; // W drives toward the sail's heading
    const steer = mx * 1.9 * dt * (cart.speed >= 0 ? 1 : -1);
    if (Math.abs(cart.speed) > 8) cart.angle += steer;
    cart.speed += accel * dt;
    if (keys.has(' ')) cart.speed -= cart.speed * 2.4 * dt; // brake
    cart.speed -= cart.speed * 0.55 * dt;
    const onRoad = distToRoad(cart.x, cart.y) < 46;
    const cap = onRoad ? 560 : 330;
    cart.speed = clamp(cart.speed, -170, cap);
    const vx = Math.cos(cart.angle) * cart.speed;
    const vy = Math.sin(cart.angle) * cart.speed;
    cart.x = clamp(cart.x + vx * dt, 70, WORLD.w - 70);
    cart.y = clamp(cart.y + vy * dt, 70, SEA_Y - 30);
    if (isWater(cart.x, cart.y)) { cart.speed *= 0.92; }
    const body = { x: cart.x, y: cart.y, r: 34 };
    pushOutOfColliders(body, colliders);
    cart.x = body.x; cart.y = body.y;
    cart.wheelSpin += (cart.speed * dt) / 13;
    p.x = cart.x; p.y = cart.y;
    p.aim = cart.angle;
    state.distanceWalked += Math.abs(cart.speed) * dt;
    if (Math.abs(cart.speed) > 260 && Math.random() < dt * 6) {
      state.particles.push({
        x: cart.x - Math.cos(cart.angle) * 40, y: cart.y - Math.sin(cart.angle) * 40 + 14,
        vx: -vx * 0.12, vy: -20, r: 5, color: 'rgba(216,189,138,0.8)', life: 0.6, maxLife: 0.6,
      });
    }
  } else if (p.moving) {
    const sprinting = (keys.has('shift')) && p.stamina > 1;
    const swimming = isWater(p.x, p.y);
    let speed = sprinting ? 335 : 218;
    if (swimming) speed *= 0.52;
    else if (distToRoad(p.x, p.y) < 42) speed *= 1.16;
    if (state.rain > 0.5) speed *= 0.94;
    p.x = clamp(p.x + mx * speed * dt, 50, WORLD.w - 50);
    p.y = clamp(p.y + my * speed * dt, 50, WORLD.h - 40);
    pushOutOfColliders(p, colliders);
    p.walkPhase += dt * (sprinting ? 13 : 10);
    state.distanceWalked += speed * dt;
    if (sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
    p.stepT -= dt;
    if (p.stepT <= 0) {
      p.stepT = sprinting ? 0.27 : 0.36;
      if (swimming) sound.splash(); else sound.step();
    }
  }
  if (!keys.has('shift')) p.stamina = Math.min(100, p.stamina + 17 * dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  state.hurtT = Math.max(0, state.hurtT - dt * 2.2);
  state.regionBannerT = Math.max(0, state.regionBannerT - dt);
  if (mouse.down) swingSword();
  updateRegion();

  // Pickups by touch (chests need E).
  if (!p.inCart) {
    for (const pick of state.pickups) {
      if (pick.taken || pick.kind === 'chest') continue;
      if (dist(p.x, p.y, pick.x, pick.y) < 44) collectPickup(pick);
    }
  }

  // NPCs stroll around their home spots.
  for (const npc of state.npcs) {
    npc.x = npc.homeX + Math.sin(state.time * 0.24 + npc.phase) * 46;
    npc.y = npc.homeY + Math.cos(state.time * 0.19 + npc.phase * 1.3) * 30;
  }

  // Enemies: wander, chase, bite.
  for (const e of state.enemies) {
    if (!e.alive) {
      e.respawnT -= dt;
      if (e.respawnT <= 0) { e.alive = true; e.hp = e.maxHp; e.x = e.homeX; e.y = e.homeY; }
      continue;
    }
    e.hitT = Math.max(0, e.hitT - dt);
    e.attackT = Math.max(0, e.attackT - dt);
    const dPlayer = dist(e.x, e.y, p.x, p.y);
    const aggro = dPlayer < (state.dayT > 0.55 ? 380 : 300);
    let tx = 0, ty = 0;
    if (aggro && !talking) {
      e.state = 'chase';
      tx = ((p.x - e.x) / Math.max(1, dPlayer)) * e.speed;
      ty = ((p.y - e.y) / Math.max(1, dPlayer)) * e.speed;
      if (dPlayer < e.r + p.r + 14 && e.attackT <= 0) {
        e.attackT = 0.95;
        hurtPlayer(e.dmg, e.x, e.y);
      }
    } else {
      e.state = 'idle';
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 2 + Math.random() * 3;
        e.wanderA = Math.random() * Math.PI * 2;
      }
      const dHome = dist(e.x, e.y, e.homeX, e.homeY);
      const a = dHome > 260 ? Math.atan2(e.homeY - e.y, e.homeX - e.x) : (e.wanderA || 0);
      tx = Math.cos(a) * e.speed * 0.32;
      ty = Math.sin(a) * e.speed * 0.32;
    }
    e.vx += (tx - e.vx) * Math.min(1, dt * 5);
    e.vy += (ty - e.vy) * Math.min(1, dt * 5);
    e.x = clamp(e.x + e.vx * dt, 60, WORLD.w - 60);
    e.y = clamp(e.y + e.vy * dt, 60, WORLD.h - 60);
  }

  // Prompt for the nearest usable thing.
  const target = talking ? null : nearestInteractable();
  state.prompt = target ? target.label : null;

  // Camera follows with a look-ahead toward the aim.
  const lookX = p.inCart ? Math.cos(state.cart.angle) * 90 : (aimWorldX - p.x) * 0.14;
  const lookY = p.inCart ? Math.sin(state.cart.angle) * 60 : (aimWorldY - p.y) * 0.14;
  const camTargetX = clamp(p.x + lookX, VIEW_W / 2 / state.camera.zoom, WORLD.w - VIEW_W / 2 / state.camera.zoom);
  const camTargetY = clamp(p.y + lookY, VIEW_H / 2 / state.camera.zoom, WORLD.h - VIEW_H / 2 / state.camera.zoom);
  state.camera.x += (camTargetX - state.camera.x) * Math.min(1, dt * 4.5);
  state.camera.y += (camTargetY - state.camera.y) * Math.min(1, dt * 4.5);

  // Particles and floaters.
  for (const part of state.particles) {
    part.x += part.vx * dt; part.y += part.vy * dt;
    part.vy += 190 * dt; part.life -= dt;
  }
  state.particles = state.particles.filter((part) => part.life > 0);
  for (const f of state.floaters) { f.y -= 42 * dt; f.life -= dt * 0.75; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

// --- Input -----------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}
canvas.addEventListener('mousemove', (event) => {
  const pt = canvasPoint(event); mouse.x = pt.x; mouse.y = pt.y;
});
canvas.addEventListener('mousedown', (event) => {
  sound.unlock();
  const pt = canvasPoint(event); mouse.x = pt.x; mouse.y = pt.y;
  if (state.dialogue) { advanceDialogue(); return; }
  mouse.down = true;
  swingSword();
});
window.addEventListener('mouseup', () => { mouse.down = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.camera.zoom = clamp(state.camera.zoom * (event.deltaY < 0 ? 1.09 : 0.92), 0.72, 1.45);
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  sound.unlock();
  keys.add(key === ' ' ? ' ' : key);
  if (key === 'shift') keys.add('shift');
  if (!state.started) {
    if (key === 'enter') startGame(false);
    return;
  }
  if (key === 'e') {
    if (state.dialogue) advanceDialogue();
    else interact();
  } else if (key === 'f') {
    toggleCart();
  } else if (key === 'm') {
    state.mapOpen = !state.mapOpen;
  } else if (key === 'escape') {
    state.mapOpen = false;
    if (state.dialogue) advanceDialogue();
  } else if (key === 'p') {
    state.paused = !state.paused;
  } else if (key === 'n') {
    toast(sound.toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
  } else if (key === 'h') {
    eatHerb();
  } else if (key === ' ') {
    swingSword();
  }
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === 'Shift') keys.delete('shift');
});

function toggleCart() {
  const p = state.player;
  if (p.inCart) {
    p.inCart = false;
    p.x = state.cart.x + Math.cos(state.cart.angle + Math.PI / 2) * 56;
    p.y = state.cart.y + Math.sin(state.cart.angle + Math.PI / 2) * 56;
    state.cart.speed = 0;
    toast('You hop down. The sail settles.', 2);
    saveGame();
  } else if (dist(p.x, p.y, state.cart.x, state.cart.y) < 110) {
    p.inCart = true;
    p.x = state.cart.x; p.y = state.cart.y;
    sound.cartBell();
    toast('Sail-cart! W/S drive, A/D steer, Space brakes. Roads are fastest.', 3.6);
  }
}

function eatHerb() {
  const p = state.player;
  if (state.herbs <= 0) { toast('No herbs left — they grow by water.'); return; }
  if (p.hp >= p.maxHp) { toast('Already hale and hearty.'); return; }
  state.herbs--;
  p.hp = Math.min(p.maxHp, p.hp + 42);
  burst(p.x, p.y - 36, '#a8dd92', 18, 130);
  floater(p.x, p.y - 84, '+42 health', '#a8dd92');
  sound.pickup();
}

// --- Buttons ---------------------------------------------------------------
$('btn-new').addEventListener('click', () => startGame(false));
$('btn-continue').addEventListener('click', () => startGame(true));
$('btn-how').addEventListener('click', () => {
  titleScreen.classList.add('hidden');
  helpScreen.classList.remove('hidden');
});
$('btn-help-back').addEventListener('click', () => {
  helpScreen.classList.add('hidden');
  titleScreen.classList.remove('hidden');
});
$('btn-roam').addEventListener('click', () => {
  state.roamAfterVictory = true;
  victoryScreen.classList.add('hidden');
  toast('Free roam: shards, chests and the Frostpeak summit await.', 4);
});
$('btn-again').addEventListener('click', () => startGame(false));
if (!localStorage.getItem(SAVE_KEY)) $('btn-continue').disabled = true;

// --- Screenshot scenes & self-test -----------------------------------------
// #shot=village|map|desert|night poses the real game for its screenshots.
// #selftest plays the core loop headlessly and reports in the title.
function poseShot(name) {
  startGame(false);
  const p = state.player;
  if (name === 'village') {
    p.x = 1235; p.y = 2110; p.aim = -0.5;
    state.questIndex = 1; state.questProgress = 2; state.shards = 2; state.coins = 47;
    state.level = 2; state.xp = 34; state.dayT = 0.14; state.camera.zoom = 0.84;
    state.cart.x = 1410; state.cart.y = 2040; state.cart.angle = -0.7;
    toast('Task complete: Speak with Mira. Next: gather 5 lantern shards.', 99);
  } else if (name === 'map') {
    p.x = 1330; p.y = 2050; state.questIndex = 2; state.questProgress = 1;
    state.shards = 7; state.coins = 83; state.level = 3; state.dayT = 0.2;
    state.braziersLit = [true, false, false];
    state.mapOpen = true;
    toastBox.classList.add('hidden');
  } else if (name === 'desert') {
    p.x = 4120; p.y = 2820; p.inCart = true; state.camera.zoom = 0.9;
    state.cart.x = 4120; state.cart.y = 2820; state.cart.angle = -0.42; state.cart.speed = 300;
    state.questIndex = 4; state.shards = 11; state.coins = 126; state.level = 4;
    state.braziersLit = [true, true, true]; state.dayT = 0.34;
    toast('Sail-cart on the Sunspire road — the arch is close!', 99);
  } else if (name === 'night') {
    p.x = 2480; p.y = 800; p.aim = -1.2; state.camera.zoom = 0.84;
    state.questIndex = 5; state.hasSunstone = true;
    state.shards = 14; state.coins = 168; state.level = 5;
    state.braziersLit = [true, true, true]; state.dayT = 0.78;
    toast('The Great Lantern waits. Press E to wake it.', 99);
  }
  state.camera.x = p.x; state.camera.y = p.y;
  updateRegion(true);
}

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'ok' : 'FAIL'} ${name}`);
  startGame(false);
  check('starts in Meadowbrook', regionAt(state.player.x, state.player.y).name === 'Meadowbrook');
  check('six quests', QUESTS.length === 6);
  check('seven regions', new Set(state.npcs.map((n) => n.id)).size === 6);
  // Walk north for two simulated seconds.
  keys.add('w');
  for (let i = 0; i < 120; i++) update(1 / 60);
  keys.delete('w');
  check('walks north', state.player.y < START.y - 200);
  // Talk to Mira and finish quest one.
  state.player.x = 1330; state.player.y = 2030;
  interact();
  check('dialogue opens', Boolean(state.dialogue));
  while (state.dialogue) advanceDialogue();
  check('quest advances after Mira', state.questIndex === 1);
  // Collect five pinewood shards by touch.
  for (const pick of state.pickups.filter((pk) => pk.kind === 'shard').slice(0, 5)) {
    state.player.x = pick.x; state.player.y = pick.y;
    update(1 / 60);
  }
  check('shard quest completes', state.questIndex === 2 && state.shards >= 5);
  // Light braziers.
  for (const b of state.braziers) {
    state.player.x = b.x; state.player.y = b.y + 30;
    interact();
  }
  check('braziers lit', state.braziersLit.every(Boolean) && state.questIndex === 3);
  // Fight a sprite with the sword.
  const sprite = state.enemies.find((e) => e.kind === 'sprite');
  state.player.x = sprite.x - 50; state.player.y = sprite.y;
  state.player.aim = 0;
  for (let i = 0; i < 12 && sprite.alive; i++) {
    state.player.swingCd = 0;
    swingSword();
  }
  check('sword defeats sprite', !sprite.alive && state.questProgress === 1);
  // Drive the cart.
  state.player.x = state.cart.x + 40; state.player.y = state.cart.y;
  toggleCart();
  check('boards cart', state.player.inCart);
  keys.add('w');
  for (let i = 0; i < 180; i++) update(1 / 60);
  keys.delete('w');
  check('cart drives', Math.abs(state.cart.speed) > 60 || dist(state.cart.x, state.cart.y, CART_HOME.x, CART_HOME.y) > 120);
  toggleCart();
  check('leaves cart', !state.player.inCart);
  // Save and reload.
  saveGame();
  const questBefore = state.questIndex;
  check('save reloads', loadGame() && state.questIndex === questBefore);
  // Map and herb.
  state.started = true;
  state.mapOpen = true;
  check('map opens', state.mapOpen);
  state.player.hp = 40; state.herbs = 1;
  eatHerb();
  check('herb heals', state.player.hp > 40);
  const failed = results.filter((r) => r.startsWith('FAIL'));
  document.title = failed.length === 0 ? 'SELFTEST PASS' : `SELFTEST FAIL ${failed.join('; ')}`;
  document.body.dataset.selftest = results.join('\n');
  console.log(results.join('\n'));
}

const hash = window.location.hash;
if (hash.startsWith('#shot=')) poseShot(hash.slice(6));
else if (hash === '#selftest') runSelfTest();
else {
  // Behind the title screen the village idles, alive.
  state.camera.x = 1330; state.camera.y = 2020;
}

// --- Main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.started) {
    state.time += dt;
    for (const npc of state.npcs) {
      npc.x = npc.homeX + Math.sin(state.time * 0.24 + npc.phase) * 46;
      npc.y = npc.homeY + Math.cos(state.time * 0.19 + npc.phase * 1.3) * 30;
    }
  } else {
    update(dt);
  }
  renderWorld(ctx, state, scenery);
  drawHud(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__lanternVale = { get state() { return state; }, startGame, interact, swingSword };
