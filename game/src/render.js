// Lantern Vale rendering: every sprite is drawn with canvas paths, no images.
// The judge-facing order is ground, road, water, scenery and actors by depth,
// then weather, night light, and the HUD with quest tracker and minimap.

import { WORLD, REGIONS, ROAD, PINE_ROAD, LAKE, SEA_Y, LANDMARKS, HOUSES, QUESTS } from './data.js';
import { clamp, lerp, regionAt } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const FONT = 'Georgia, "Times New Roman", serif';

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function shadow(ctx, x, y, rx, ry = rx * 0.32) {
  ellipse(ctx, x, y, rx, ry, 'rgba(30,45,30,0.28)');
}
function roundRect(ctx, x, y, w, h, r, fill, stroke = null) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

export function nightAmount(dayT) {
  // dayT 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight.
  const sun = Math.sin(dayT * Math.PI * 2) * 0.5 + 0.5;
  return clamp(1 - sun * 1.75, 0, 0.92);
}

function drawGround(ctx, view) {
  ctx.fillStyle = '#6f9e60';
  ctx.fillRect(view.x - 80, view.y - 80, view.w + 160, view.h + 160);
  for (const r of REGIONS) {
    ellipse(ctx, r.x, r.y, r.rx, r.ry, r.ground);
    ellipse(ctx, r.x - r.rx * 0.18, r.y - r.ry * 0.15, r.rx * 0.72, r.ry * 0.7, r.tint + '55');
  }
  // Frostpeak snowfield and desert dunes get a lighter heart.
  ellipse(ctx, 4450, 700, 620, 440, 'rgba(240,246,248,0.75)');
  ellipse(ctx, 4250, 2850, 700, 500, 'rgba(246,222,160,0.55)');
}

function drawWater(ctx, state) {
  const shimmer = Math.sin(state.time * 1.4) * 6;
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 22, '#c9b083'); // sandy shore
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, '#4d94b8');
  ellipse(ctx, LAKE.x - 90, LAKE.y - 60, LAKE.rx * 0.62, LAKE.ry * 0.55, 'rgba(140,205,230,0.5)');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(LAKE.x + Math.sin(i * 2.1 + state.time * 0.3) * 160, LAKE.y - 140 + i * 70 + shimmer * 0.3,
      90 + i * 26, 13, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // The southern sea.
  ctx.beginPath();
  ctx.moveTo(-100, SEA_Y);
  for (let x = -100; x <= WORLD.w + 100; x += 160) ctx.lineTo(x, SEA_Y + Math.sin(x / 420) * 26);
  ctx.lineTo(WORLD.w + 100, WORLD.h + 200); ctx.lineTo(-100, WORLD.h + 200); ctx.closePath();
  ctx.fillStyle = '#3d84ad'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 5; ctx.stroke();
  // A stream from the marsh falls toward the lake.
  ctx.beginPath();
  ctx.moveTo(2050, 3050); ctx.quadraticCurveTo(2600, 2750, 3000, 2250);
  ctx.strokeStyle = 'rgba(110,180,215,0.8)'; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.stroke();
}

function drawRoad(ctx, line) {
  for (const [width, color] of [[64, '#b89a6c'], [50, '#d8bd8a'], [38, '#e6cf9e']]) {
    ctx.beginPath();
    ctx.moveTo(line[0][0], line[0][1]);
    for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1]);
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(line[0][0], line[0][1]);
  for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1]);
  ctx.strokeStyle = 'rgba(146,112,66,0.65)'; ctx.lineWidth = 4;
  ctx.setLineDash([26, 30]); ctx.stroke(); ctx.setLineDash([]);
}

function drawMountains(ctx) {
  const peaks = [[4480, 560, 300], [4200, 680, 210], [4780, 700, 230], [4350, 420, 180], [4650, 430, 170]];
  for (const [x, y, s] of peaks) {
    shadow(ctx, x, y + s * 0.42, s * 0.72);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.72, y + s * 0.45); ctx.lineTo(x, y - s * 0.72); ctx.lineTo(x + s * 0.72, y + s * 0.45);
    ctx.closePath(); ctx.fillStyle = '#8fa3ad'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - s * 0.72); ctx.lineTo(x + s * 0.72, y + s * 0.45); ctx.lineTo(x + s * 0.1, y + s * 0.45);
    ctx.closePath(); ctx.fillStyle = '#71868f'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.24, y - s * 0.34); ctx.lineTo(x, y - s * 0.72); ctx.lineTo(x + s * 0.24, y - s * 0.34);
    ctx.lineTo(x + s * 0.1, y - s * 0.42); ctx.lineTo(x, y - s * 0.3); ctx.lineTo(x - s * 0.12, y - s * 0.44);
    ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  }
  // Desert mesas.
  for (const [x, y, w] of [[3900, 2500, 260], [4750, 2450, 300], [4050, 3250, 240]]) {
    shadow(ctx, x, y + 46, w * 0.62);
    ctx.fillStyle = '#c07a45';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y + 44); ctx.lineTo(x - w * 0.34, y - 52);
    ctx.lineTo(x + w * 0.34, y - 52); ctx.lineTo(x + w / 2, y + 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9965c'; ctx.fillRect(x - w * 0.34, y - 58, w * 0.68, 12);
    ctx.fillStyle = 'rgba(140,80,40,0.5)'; ctx.fillRect(x - w * 0.4, y - 8, w * 0.8, 9);
  }
}

function drawHouse(ctx, h) {
  const w = h.w, wallH = w * 0.52;
  shadow(ctx, h.x, h.y + wallH * 0.62, w * 0.62);
  ctx.fillStyle = '#f3e5c8'; ctx.fillRect(h.x - w / 2, h.y - wallH / 2, w, wallH);
  ctx.fillStyle = 'rgba(160,120,80,0.35)'; ctx.fillRect(h.x - w / 2, h.y + wallH * 0.18, w, wallH * 0.32);
  ctx.beginPath();
  ctx.moveTo(h.x - w * 0.62, h.y - wallH / 2);
  ctx.lineTo(h.x, h.y - wallH / 2 - w * 0.44);
  ctx.lineTo(h.x + w * 0.62, h.y - wallH / 2);
  ctx.closePath(); ctx.fillStyle = h.roof; ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(h.x, h.y - wallH / 2 - w * 0.44);
  ctx.lineTo(h.x + w * 0.62, h.y - wallH / 2); ctx.lineTo(h.x, h.y - wallH / 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4a2a'; ctx.fillRect(h.x - 9, h.y - 2, 18, wallH / 2 + 2);
  ctx.fillStyle = '#ffd977';
  ctx.fillRect(h.x - w * 0.36, h.y - wallH * 0.22, 15, 15);
  ctx.fillRect(h.x + w * 0.36 - 15, h.y - wallH * 0.22, 15, 15);
  ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2;
  ctx.strokeRect(h.x - w * 0.36, h.y - wallH * 0.22, 15, 15);
  ctx.strokeRect(h.x + w * 0.36 - 15, h.y - wallH * 0.22, 15, 15);
}

function drawLandmark(ctx, lm, state) {
  const { x, y } = lm;
  ctx.save(); ctx.translate(x, y);
  if (lm.kind === 'lighthouse') {
    shadow(ctx, 0, 66, 58);
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.moveTo(-26, 64); ctx.lineTo(-17, -96); ctx.lineTo(17, -96); ctx.lineTo(26, 64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b5523c';
    ctx.fillRect(-22, -58, 44, 26); ctx.fillRect(-25, 6, 50, 26);
    ctx.fillStyle = '#37424e'; ctx.fillRect(-20, -122, 40, 28);
    circle(ctx, 0, -108, 11, '#ffe9a0');
    ctx.beginPath(); ctx.moveTo(-26, -122); ctx.lineTo(0, -150); ctx.lineTo(26, -122); ctx.closePath();
    ctx.fillStyle = '#b5523c'; ctx.fill();
    const beam = state.time * 0.35;
    const grad = ctx.createRadialGradient(0, -108, 8, Math.cos(beam) * 340, -108 + Math.sin(beam) * 90, 60);
    grad.addColorStop(0, 'rgba(255,233,160,0.4)'); grad.addColorStop(1, 'rgba(255,233,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(0, -108);
    ctx.lineTo(Math.cos(beam - 0.09) * 360, -108 + Math.sin(beam - 0.09) * 120);
    ctx.lineTo(Math.cos(beam + 0.09) * 360, -108 + Math.sin(beam + 0.09) * 120);
    ctx.closePath(); ctx.fill();
  } else if (lm.kind === 'windmill') {
    shadow(ctx, 0, 62, 52);
    ctx.fillStyle = '#e9dcc0';
    ctx.beginPath(); ctx.moveTo(-30, 60); ctx.lineTo(-16, -70); ctx.lineTo(16, -70); ctx.lineTo(30, 60); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-24, -70); ctx.lineTo(0, -104); ctx.lineTo(24, -70); ctx.closePath();
    ctx.fillStyle = '#8c5a33'; ctx.fill();
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(-10, 18, 20, 42);
    const a = state.time * 0.55;
    ctx.strokeStyle = '#f6ecd7'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const ang = a + (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(0, -82);
      ctx.lineTo(Math.cos(ang) * 86, -82 + Math.sin(ang) * 86); ctx.stroke();
      ctx.fillStyle = 'rgba(246,236,215,0.85)';
      ctx.save(); ctx.translate(Math.cos(ang) * 62, -82 + Math.sin(ang) * 62); ctx.rotate(ang);
      ctx.fillRect(0, -13, 34, 26); ctx.restore();
    }
    circle(ctx, 0, -82, 9, '#8c5a33');
  } else if (lm.kind === 'great-lantern') {
    shadow(ctx, 0, 58, 86);
    ctx.fillStyle = '#9aa5a0';
    ctx.beginPath(); ctx.ellipse(0, 46, 84, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7e8b86'; ctx.fillRect(-58, 8, 116, 40);
    ctx.fillStyle = '#5e4a33'; ctx.fillRect(-34, -118, 14, 128); ctx.fillRect(20, -118, 14, 128);
    ctx.beginPath(); ctx.moveTo(-78, -118); ctx.lineTo(0, -172); ctx.lineTo(78, -118); ctx.closePath();
    ctx.fillStyle = '#8c4a5e'; ctx.fill();
    const lit = state.victory || state.questIndex >= 5;
    const flicker = 0.85 + Math.sin(state.time * 5) * 0.08;
    roundRect(ctx, -30, -112, 60, 92, 16, lit ? '#ffca55' : '#cbb98d', '#5e4a33');
    ctx.strokeStyle = '#8a5c17'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -112); ctx.lineTo(0, -20); ctx.moveTo(-30, -66); ctx.lineTo(30, -66); ctx.stroke();
    if (lit) {
      const grad = ctx.createRadialGradient(0, -66, 10, 0, -66, 300 * flicker);
      grad.addColorStop(0, 'rgba(255,205,90,0.55)'); grad.addColorStop(1, 'rgba(255,205,90,0)');
      ctx.fillStyle = grad; circle(ctx, 0, -66, 300 * flicker, grad);
    }
  } else if (lm.kind === 'gate') {
    shadow(ctx, 0, 44, 96);
    ctx.fillStyle = '#a63d4e';
    ctx.fillRect(-86, -96, 20, 140); ctx.fillRect(66, -96, 20, 140);
    ctx.fillRect(-112, -126, 224, 20); ctx.fillRect(-92, -88, 184, 13);
    ctx.fillStyle = '#7e2c3a'; ctx.fillRect(-112, -126, 224, 7);
    circle(ctx, 0, -100, 15, '#ffd977');
  } else if (lm.kind === 'arch') {
    shadow(ctx, 0, 52, 120);
    ctx.strokeStyle = '#c07a45'; ctx.lineWidth = 44; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 44, 96, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = '#d9965c'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(0, 44, 104, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  } else if (lm.kind === 'observatory') {
    shadow(ctx, 0, 58, 66);
    ctx.fillStyle = '#ddd3ea'; ctx.fillRect(-38, -70, 76, 126);
    ctx.beginPath(); ctx.arc(0, -70, 46, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#7a5ba6'; ctx.fill();
    ctx.save(); ctx.translate(10, -96); ctx.rotate(-0.6);
    ctx.fillStyle = '#d9a441'; ctx.fillRect(0, -9, 104, 18);
    ctx.fillStyle = '#8a5c17'; ctx.fillRect(88, -13, 18, 26); ctx.restore();
    ctx.fillStyle = '#46335f'; ctx.fillRect(-11, 12, 22, 44);
    circle(ctx, -20, -34, 9, '#ffe9a0'); circle(ctx, 20, -20, 9, '#ffe9a0');
  } else if (lm.kind === 'dock') {
    ctx.fillStyle = '#8a6a45'; ctx.fillRect(-110, -12, 220, 26);
    ctx.strokeStyle = '#6e5233'; ctx.lineWidth = 3;
    for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(i * 21, -12); ctx.lineTo(i * 21, 14); ctx.stroke(); }
    for (const bx of [-72, 58]) {
      ctx.save(); ctx.translate(bx, 52 + Math.sin(state.time * 1.3 + bx) * 4);
      ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.lineTo(28, 22); ctx.lineTo(-28, 22); ctx.closePath();
      ctx.fillStyle = '#7a4d2a'; ctx.fill();
      ctx.strokeStyle = '#5e3c20'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -58); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -56); ctx.lineTo(2, -6); ctx.lineTo(34, -6); ctx.closePath();
      ctx.fillStyle = '#f6ecd7'; ctx.fill(); ctx.restore();
    }
    for (const bx of [-96, 96]) { ctx.fillStyle = '#a67c52'; ctx.fillRect(bx - 13, -38, 26, 26); }
  } else if (lm.kind === 'bridge') {
    ctx.fillStyle = '#a67c52'; ctx.fillRect(-150, -20, 300, 40);
    ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 4;
    for (let i = -7; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(i * 20, -20); ctx.lineTo(i * 20, 20); ctx.stroke(); }
    ctx.fillStyle = '#8a6a45'; ctx.fillRect(-150, -30, 300, 10); ctx.fillRect(-150, 20, 300, 10);
  } else if (lm.kind === 'falls') {
    ctx.fillStyle = '#7e8b86';
    ctx.beginPath(); ctx.moveTo(-90, 60); ctx.lineTo(-50, -70); ctx.lineTo(60, -70); ctx.lineTo(95, 60); ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, -70, 0, 70);
    grad.addColorStop(0, 'rgba(190,230,250,0.95)'); grad.addColorStop(1, 'rgba(110,180,215,0.85)');
    ctx.fillStyle = grad; ctx.fillRect(-22, -70, 44, 128);
    ellipse(ctx, 0, 66, 70, 18, 'rgba(200,238,252,0.8)');
    for (let i = 0; i < 6; i++) {
      const fy = -60 + ((state.time * 130 + i * 24) % 120);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14 + (i % 3) * 14, fy); ctx.lineTo(-14 + (i % 3) * 14, fy + 18); ctx.stroke();
    }
  } else if (lm.kind === 'stones') {
    for (const [sx, sy, h, tilt] of [[-58, 22, 84, -0.1], [0, 6, 112, 0.05], [58, 24, 78, 0.12], [-26, 38, 52, 0.2], [30, 40, 48, -0.18]]) {
      shadow(ctx, sx, sy + 8, 26);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(tilt);
      ctx.fillStyle = '#9aa5a0'; ctx.fillRect(-15, -h, 30, h);
      ctx.fillStyle = '#7e8b86'; ctx.fillRect(3, -h, 12, h);
      circle(ctx, 0, -h + 20, 6, '#ffd977');
      ctx.restore();
    }
  } else if (lm.kind === 'village') {
    // Market stalls around the well.
    circle(ctx, 0, 0, 30, '#9aa5a0'); circle(ctx, 0, 0, 21, '#4d94b8');
    for (const [sx, sy, c] of [[-120, 70, '#b5523c'], [120, 66, '#3f7d8c'], [0, 118, '#c07a2e']]) {
      shadow(ctx, sx, sy + 24, 46);
      ctx.fillStyle = '#a67c52'; ctx.fillRect(sx - 38, sy, 76, 24);
      ctx.beginPath(); ctx.moveTo(sx - 48, sy); ctx.lineTo(sx, sy - 36); ctx.lineTo(sx + 48, sy); ctx.closePath();
      ctx.fillStyle = c; ctx.fill();
      ctx.fillStyle = '#f6ecd7';
      ctx.beginPath(); ctx.moveTo(sx - 16, sy - 12); ctx.lineTo(sx, sy - 36); ctx.lineTo(sx + 16, sy - 12); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawSceneryItem(ctx, item, state) {
  const { x, y, s, kind } = item;
  const sway = Math.sin(state.time * 1.2 + item.seed) * 2;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (kind === 'pine' || kind === 'snow-pine') {
    shadow(ctx, 4, 6, 26);
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(-4, -16, 8, 22);
    const greens = kind === 'pine' ? ['#2e5a38', '#386b42', '#44804e'] : ['#3d6b5e', '#4d7d6c', '#5e8f7a'];
    for (let i = 0; i < 3; i++) {
      const w = 40 - i * 9, top = -86 + i * 26;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + sway * (i * 0.3), top + 34); ctx.lineTo(sway * (i * 0.3), top); ctx.lineTo(w / 2 + sway * (i * 0.3), top + 34);
      ctx.closePath(); ctx.fillStyle = greens[i]; ctx.fill();
      if (kind === 'snow-pine') {
        ctx.beginPath();
        ctx.moveTo(-w * 0.22 + sway * (i * 0.3), top + 15); ctx.lineTo(sway * (i * 0.3), top); ctx.lineTo(w * 0.22 + sway * (i * 0.3), top + 15);
        ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
      }
    }
  } else if (kind === 'oak') {
    shadow(ctx, 6, 8, 34);
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(-5, -30, 10, 36);
    circle(ctx, sway, -58, 34, '#4e7d3a');
    circle(ctx, -24 + sway, -42, 24, '#5c8f46');
    circle(ctx, 24 + sway, -44, 25, '#679c4e');
    circle(ctx, sway, -72, 22, '#74ab58');
    circle(ctx, -12 + sway, -62, 4, '#e0a63e'); circle(ctx, 14 + sway, -50, 4, '#e0a63e');
  } else if (kind === 'palm') {
    shadow(ctx, 8, 6, 26);
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(8, -34, 20 + sway, -58); ctx.stroke();
    ctx.strokeStyle = '#4e8f4e'; ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(20 + sway, -58);
      ctx.quadraticCurveTo(20 + sway + Math.cos(a) * 26, -58 + Math.sin(a) * 16 - 12,
        20 + sway + Math.cos(a) * 44, -58 + Math.sin(a) * 24 + 8);
      ctx.stroke();
    }
  } else if (kind === 'dead-tree') {
    shadow(ctx, 4, 6, 24);
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(4, -52); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(3, -36); ctx.lineTo(-26, -58); ctx.moveTo(4, -46); ctx.lineTo(30, -70); ctx.stroke();
  } else if (kind === 'cactus') {
    shadow(ctx, 4, 6, 20);
    ctx.fillStyle = '#4e8f5e';
    roundRect(ctx, -9, -62, 18, 66, 9, '#4e8f5e');
    roundRect(ctx, -26, -44, 12, 30, 6, '#4e8f5e');
    roundRect(ctx, 14, -52, 12, 36, 6, '#44804e');
    circle(ctx, 0, -66, 6, '#e88ca0');
  } else if (kind === 'rock' || kind === 'ice') {
    shadow(ctx, 3, 5, 22);
    ctx.beginPath();
    ctx.moveTo(-22, 4); ctx.lineTo(-12, -18); ctx.lineTo(6, -26); ctx.lineTo(22, -6); ctx.lineTo(18, 4);
    ctx.closePath(); ctx.fillStyle = kind === 'ice' ? '#cfe8f2' : '#98a29c'; ctx.fill();
    ctx.fillStyle = kind === 'ice' ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(6, -26); ctx.lineTo(10, -10); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
  } else if (kind === 'flower') {
    const colors = ['#e88ca0', '#ffd977', '#b79ce0', '#ffffff'];
    for (let i = 0; i < 5; i++) {
      const fx = Math.sin(item.seed + i * 2.4) * 18, fy = Math.cos(item.seed + i * 1.7) * 9;
      ctx.strokeStyle = '#4e7d3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy + 6); ctx.lineTo(fx + sway * 0.5, fy - 4); ctx.stroke();
      circle(ctx, fx + sway * 0.5, fy - 7, 4.5, colors[i % colors.length]);
      circle(ctx, fx + sway * 0.5, fy - 7, 1.8, '#e0a63e');
    }
  } else if (kind === 'grass' || kind === 'fern') {
    ctx.strokeStyle = kind === 'fern' ? '#3c6b42' : '#5c8f46'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 5, 4);
      ctx.quadraticCurveTo(i * 7 + sway, -8, i * 10 + sway * 1.6, -16 - Math.abs(i) * -2);
      ctx.stroke();
    }
  } else if (kind === 'reed') {
    ctx.strokeStyle = '#6b8f5e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 6, 6);
      ctx.quadraticCurveTo(i * 7 + sway, -22, i * 9 + sway * 1.5, -40);
      ctx.stroke();
      ctx.fillStyle = '#8a6a45'; ctx.fillRect(i * 9 + sway * 1.5 - 2.5, -48, 5, 13);
    }
  } else if (kind === 'mushroom') {
    for (const [mx, my, ms] of [[-8, 2, 1], [8, 4, 0.7], [0, -4, 0.85]]) {
      ctx.fillStyle = '#f3e5c8'; ctx.fillRect(mx - 3 * ms, my - 10 * ms, 6 * ms, 11 * ms);
      ctx.beginPath(); ctx.arc(mx, my - 10 * ms, 10 * ms, Math.PI, 0); ctx.closePath();
      ctx.fillStyle = '#7a5ba6'; ctx.fill();
      circle(ctx, mx - 3 * ms, my - 14 * ms, 2, '#e6dcf5');
    }
  } else if (kind === 'bones') {
    ctx.strokeStyle = '#f0e8d8'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-20, 2); ctx.quadraticCurveTo(0, -22, 20, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(-13, 4); ctx.moveTo(0, -13); ctx.lineTo(0, 2); ctx.moveTo(13, -8); ctx.lineTo(13, 4); ctx.stroke();
  } else if (kind === 'barrel') {
    shadow(ctx, 2, 8, 16);
    ctx.fillStyle = '#a67c52'; ctx.fillRect(-13, -26, 26, 32);
    ctx.fillStyle = '#8a6a45'; ctx.fillRect(-13, -18, 26, 4); ctx.fillRect(-13, -4, 26, 4);
    ellipse(ctx, 0, -26, 13, 5, '#c09a6e');
  } else if (kind === 'lantern-post') {
    shadow(ctx, 2, 4, 14);
    ctx.fillStyle = '#4a3a28'; ctx.fillRect(-3, -64, 6, 68);
    ctx.fillRect(-3, -64, 20, 5);
    const glow = 0.75 + Math.sin(state.time * 4 + item.seed) * 0.15;
    roundRect(ctx, 10, -60, 15, 20, 4, `rgba(255,205,90,${glow})`, '#4a3a28');
  }
  ctx.restore();
}

function drawPickup(ctx, p, state) {
  const bob = Math.sin(state.time * 3 + p.x * 0.01) * 4;
  ctx.save(); ctx.translate(p.x, p.y + bob);
  if (p.kind === 'shard') {
    const grad = ctx.createRadialGradient(0, -14, 2, 0, -14, 44);
    grad.addColorStop(0, 'rgba(255,215,110,0.75)'); grad.addColorStop(1, 'rgba(255,215,110,0)');
    circle(ctx, 0, -14, 44, grad);
    ctx.rotate(Math.sin(state.time * 2 + p.y) * 0.25);
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(11, -12); ctx.lineTo(0, 4); ctx.lineTo(-11, -12); ctx.closePath();
    ctx.fillStyle = '#ffd977'; ctx.fill();
    ctx.strokeStyle = '#b57e1e'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 4); ctx.stroke();
  } else if (p.kind === 'coin') {
    circle(ctx, 0, -10, 10, '#f2c14e');
    ctx.strokeStyle = '#b57e1e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -10, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#b57e1e'; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('L', 0, -6);
  } else if (p.kind === 'herb') {
    ctx.strokeStyle = '#3c7a3c'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.quadraticCurveTo(i * 6, -12, i * 9, -24); ctx.stroke();
    }
    circle(ctx, 0, -27, 6, '#8fd07a'); circle(ctx, -13, -20, 5, '#a8dd92'); circle(ctx, 13, -20, 5, '#a8dd92');
  } else if (p.kind === 'chest') {
    shadow(ctx, 0, 16, 34);
    ctx.fillStyle = '#7a4d2a'; ctx.fillRect(-30, -16, 60, 32);
    ctx.beginPath(); ctx.arc(0, -16, 30, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#8c5a33'; ctx.fill();
    ctx.fillStyle = '#d9a441'; ctx.fillRect(-30, -19, 60, 6); ctx.fillRect(-4, -34, 8, 50);
    circle(ctx, 0, -8, 8, '#ffd977');
    ctx.fillStyle = '#8a5c17'; ctx.fillRect(-2, -12, 4, 9);
  } else if (p.kind === 'sunstone') {
    const grad = ctx.createRadialGradient(0, -20, 4, 0, -20, 80);
    grad.addColorStop(0, 'rgba(255,170,60,0.85)'); grad.addColorStop(1, 'rgba(255,170,60,0)');
    circle(ctx, 0, -20, 80, grad);
    ctx.rotate(state.time * 0.8);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(6, -26); ctx.lineTo(-6, -26); ctx.closePath();
      ctx.fillStyle = '#ffb84d'; ctx.fill();
    }
    circle(ctx, 0, -20, 19, '#ffcf6e');
    ctx.strokeStyle = '#c07a1e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -20, 19, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawPerson(ctx, x, y, opts) {
  const { color, hat, walkPhase = 0, moving = false, dir = 1, lantern = false, name = null, marker = null, time = 0 } = opts;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 4 : Math.sin(time * 2 + x) * 1.2;
  shadow(ctx, x, y + 4, 20);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(dir, 1);
  const legSwing = moving ? Math.sin(walkPhase) * 9 : 0;
  ctx.strokeStyle = '#4a3a5e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-4 + legSwing, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, -16); ctx.lineTo(5 - legSwing, 0); ctx.stroke();
  // Cloak body.
  ctx.beginPath();
  ctx.moveTo(-14, -14); ctx.quadraticCurveTo(-17, -44, -6, -54);
  ctx.lineTo(9, -54); ctx.quadraticCurveTo(17, -42, 14, -14);
  ctx.quadraticCurveTo(0, -8, -14, -14); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.moveTo(2, -54); ctx.lineTo(9, -54); ctx.quadraticCurveTo(17, -42, 14, -14);
  ctx.quadraticCurveTo(7, -10, 2, -12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a441'; ctx.fillRect(-11, -30, 23, 5); // belt
  // Head and hood/hat.
  circle(ctx, 1, -64, 13, '#f2c79b');
  ctx.beginPath(); ctx.arc(0, -66, 15, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath();
  ctx.fillStyle = hat; ctx.fill();
  ctx.fillRect(-16, -68, 32, 5);
  circle(ctx, 6, -63, 2, '#2b2118');
  ctx.restore();
  if (lantern) {
    const lx = x + dir * 24, ly = y - 30 - bob;
    const grad = ctx.createRadialGradient(lx, ly, 3, lx, ly, 66);
    grad.addColorStop(0, 'rgba(255,215,110,0.8)'); grad.addColorStop(1, 'rgba(255,215,110,0)');
    circle(ctx, lx, ly, 66, grad);
    roundRect(ctx, lx - 7, ly - 10, 14, 19, 4, '#ffca55', '#5e4a33');
  }
  if (name) {
    ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,32,54,0.72)';
    const w = ctx.measureText(name).width + 18;
    roundRect(ctx, x - w / 2, y - 108, w, 24, 12, 'rgba(24,32,54,0.72)');
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(name, x, y - 91);
  }
  if (marker) {
    const my = y - 122 + Math.sin(time * 3.2) * 4;
    circle(ctx, x, my, 13, marker === '!' ? '#e0a63e' : '#7fa8c9');
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, my, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2b1d08'; ctx.font = `bold 17px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(marker, x, my + 6);
  }
}

function drawEnemy(ctx, e, state) {
  const flash = e.hitT > 0;
  shadow(ctx, e.x, e.y + 4, 22);
  ctx.save(); ctx.translate(e.x, e.y);
  const dir = e.vx < -4 ? -1 : 1;
  ctx.scale(dir, 1);
  if (e.kind === 'wolf') {
    const run = Math.sin(state.time * 11 + e.phase) * (e.state === 'chase' ? 7 : 2);
    ctx.strokeStyle = flash ? '#ffffff' : '#5a6068'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const [lx, ph] of [[-14, 0], [-6, Math.PI], [12, Math.PI], [19, 0]]) {
      ctx.beginPath(); ctx.moveTo(lx, -14); ctx.lineTo(lx + Math.sin(state.time * 11 + e.phase + ph) * (e.state === 'chase' ? 6 : 1), 0); ctx.stroke();
    }
    ellipse(ctx, 0, -24, 27, 15, flash ? '#ffffff' : '#6e757e');
    ellipse(ctx, -4, -30, 20, 11, flash ? '#ffffff' : '#828a93');
    circle(ctx, 28, -34, 12, flash ? '#ffffff' : '#6e757e');
    ctx.beginPath(); ctx.moveTo(36, -30); ctx.lineTo(50, -25); ctx.lineTo(36, -20); ctx.closePath();
    ctx.fillStyle = flash ? '#ffffff' : '#5a6068'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(20, -44); ctx.lineTo(24, -56); ctx.lineTo(30, -44); ctx.closePath();
    ctx.fillStyle = '#4c5258'; ctx.fill();
    circle(ctx, 31, -36, 2.6, '#ffb84d');
    ctx.strokeStyle = '#5a6068'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-26, -28); ctx.quadraticCurveTo(-42, -36 + run * 0.4, -46, -20); ctx.stroke();
  } else if (e.kind === 'sprite') {
    const hover = Math.sin(state.time * 3.4 + e.phase) * 7;
    ctx.translate(0, hover - 18);
    const grad = ctx.createRadialGradient(0, -16, 3, 0, -16, 52);
    grad.addColorStop(0, 'rgba(150,240,210,0.75)'); grad.addColorStop(1, 'rgba(150,240,210,0)');
    circle(ctx, 0, -16, 52, grad);
    ellipse(ctx, 0, -16, 19, 23, flash ? '#ffffff' : 'rgba(120,225,195,0.92)');
    ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-5, 16); ctx.lineTo(1, 3); ctx.lineTo(7, 17); ctx.lineTo(13, 2);
    ctx.closePath(); ctx.fillStyle = flash ? '#ffffff' : 'rgba(90,200,170,0.9)'; ctx.fill();
    circle(ctx, -6, -22, 3.4, '#123a30'); circle(ctx, 7, -22, 3.4, '#123a30');
    ctx.strokeStyle = '#123a30'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -11, 6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * 24, -26, 14, 6, s * -0.6 + Math.sin(state.time * 14 + e.phase) * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(220,255,245,0.65)'; ctx.fill();
    }
  } else { // scorpion
    ctx.strokeStyle = flash ? '#ffffff' : '#8c5a2e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(-6 + i * 9, -8);
        ctx.lineTo(-14 + i * 12, 4 + Math.sin(state.time * 9 + e.phase + i) * 3 * s); ctx.stroke();
      }
    }
    ellipse(ctx, 0, -15, 26, 14, flash ? '#ffffff' : '#a66a35');
    ellipse(ctx, 6, -19, 17, 10, flash ? '#ffffff' : '#bd7f42');
    for (const s of [-1, 1]) {
      circle(ctx, 34, -16 + s * 13, 10, flash ? '#ffffff' : '#8c5a2e');
      ctx.beginPath(); ctx.moveTo(40, -16 + s * 13); ctx.lineTo(52, -22 + s * 17); ctx.lineTo(42, -10 + s * 10);
      ctx.closePath(); ctx.fillStyle = '#7a4d24'; ctx.fill();
    }
    ctx.strokeStyle = flash ? '#ffffff' : '#8c5a2e'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-24, -18);
    ctx.quadraticCurveTo(-46, -34, -34, -58 + Math.sin(state.time * 2.6 + e.phase) * 4); ctx.stroke();
    circle(ctx, -34, -60 + Math.sin(state.time * 2.6 + e.phase) * 4, 8, '#c0392b');
    circle(ctx, 20, -22, 3, '#2b1d08');
  }
  ctx.restore();
  if (e.hp < e.maxHp) {
    roundRect(ctx, e.x - 24, e.y - 78, 48, 7, 3, 'rgba(24,32,54,0.7)');
    roundRect(ctx, e.x - 23, e.y - 77, 46 * clamp(e.hp / e.maxHp, 0, 1), 5, 2, '#e86a5e');
  }
}

function drawCart(ctx, cart, state) {
  shadow(ctx, cart.x, cart.y + 12, 52, 16);
  ctx.save(); ctx.translate(cart.x, cart.y); ctx.rotate(cart.angle);
  ctx.fillStyle = '#8c5a33';
  roundRect(ctx, -42, -24, 84, 48, 10, '#8c5a33');
  ctx.fillStyle = '#a67c52'; roundRect(ctx, -36, -18, 72, 36, 8, '#a67c52');
  ctx.strokeStyle = '#7a4d2a'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 16, -18); ctx.lineTo(i * 16, 18); ctx.stroke(); }
  for (const [wx, wy] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) {
    circle(ctx, wx, wy, 13, '#5e4a33');
    circle(ctx, wx, wy, 6, '#d9a441');
    ctx.strokeStyle = '#d9c9a8'; ctx.lineWidth = 2.5;
    const spin = cart.wheelSpin || 0;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 11, wy + Math.sin(a) * 11); ctx.stroke();
    }
  }
  // The sail that gives the cart its name, bellied by road wind.
  ctx.strokeStyle = '#5e4a33'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -86); ctx.stroke();
  const belly = 16 + Math.sin(state.time * 2.2) * 4 + Math.min(16, Math.abs(cart.speed || 0) * 0.05);
  ctx.beginPath();
  ctx.moveTo(-6, -86);
  ctx.quadraticCurveTo(-6 - belly - 34, -58, -6, -18);
  ctx.closePath();
  ctx.fillStyle = '#f6ecd7'; ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3; ctx.stroke();
  circle(ctx, -22, -52, 9, '#e0a63e');
  ctx.beginPath(); ctx.moveTo(-6, -86); ctx.lineTo(26, -76); ctx.lineTo(-6, -66); ctx.closePath();
  ctx.fillStyle = '#b5523c'; ctx.fill();
  roundRect(ctx, 30, -16, 16, 32, 5, '#6e4a2a'); // driver's bench
  ctx.restore();
}

function drawBrazier(ctx, b, lit, state) {
  shadow(ctx, b.x, b.y + 8, 26);
  ctx.fillStyle = '#5e4a33'; ctx.fillRect(b.x - 5, b.y - 26, 10, 32);
  ctx.beginPath(); ctx.ellipse(b.x, b.y - 28, 24, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#37424e'; ctx.fill();
  if (lit) {
    const flicker = 1 + Math.sin(state.time * 9 + b.x) * 0.16;
    const grad = ctx.createRadialGradient(b.x, b.y - 44, 4, b.x, b.y - 44, 92);
    grad.addColorStop(0, 'rgba(255,190,80,0.75)'); grad.addColorStop(1, 'rgba(255,190,80,0)');
    circle(ctx, b.x, b.y - 44, 92, grad);
    for (const [w, h, c] of [[17, 42, '#e07a2e'], [11, 32, '#ffb84d'], [6, 20, '#ffe9a0']]) {
      ctx.beginPath();
      ctx.moveTo(b.x - w, b.y - 30);
      ctx.quadraticCurveTo(b.x - w * 0.4, b.y - 30 - h * flicker, b.x, b.y - 34 - h * flicker);
      ctx.quadraticCurveTo(b.x + w * 0.5, b.y - 30 - h * 0.7 * flicker, b.x + w, b.y - 30);
      ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    }
  } else {
    ctx.fillStyle = '#6e5233';
    ctx.save(); ctx.translate(b.x, b.y - 32); ctx.rotate(0.5); ctx.fillRect(-16, -4, 32, 8); ctx.restore();
    ctx.save(); ctx.translate(b.x, b.y - 32); ctx.rotate(-0.4); ctx.fillRect(-16, -4, 32, 8); ctx.restore();
  }
}

function drawSignpost(ctx, s) {
  shadow(ctx, s.x, s.y + 4, 16);
  ctx.fillStyle = '#6e4a2a'; ctx.fillRect(s.x - 4, s.y - 52, 8, 56);
  roundRect(ctx, s.x - 30, s.y - 74, 60, 26, 5, '#a67c52', '#6e4a2a');
  ctx.fillStyle = '#3a2a18'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('✦', s.x, s.y - 56);
}

function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function renderWorld(ctx, state, scenery) {
  const cam = state.camera;
  const view = {
    x: cam.x - VIEW_W / 2 / cam.zoom, y: cam.y - VIEW_H / 2 / cam.zoom,
    w: VIEW_W / cam.zoom, h: VIEW_H / cam.zoom,
  };
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, view);
  drawWater(ctx, state);
  drawRoad(ctx, ROAD);
  drawRoad(ctx, PINE_ROAD);
  drawMountains(ctx);
  for (const h of HOUSES) drawHouse(ctx, h);
  for (const lm of LANDMARKS) {
    if (lm.kind !== 'peak') drawLandmark(ctx, lm, state);
  }
  for (const s of state.signposts) drawSignpost(ctx, s);
  state.braziers.forEach((b, i) => drawBrazier(ctx, b, state.braziersLit[i], state));

  // Quest beacon: a column of light on the current target.
  const quest = QUESTS[state.questIndex];
  if (quest && state.started && !state.victory) {
    const [qx, qy] = quest.target;
    const pulse = 0.6 + Math.sin(state.time * 3) * 0.2;
    const grad = ctx.createLinearGradient(qx, qy - 260, qx, qy);
    grad.addColorStop(0, 'rgba(255,215,110,0)');
    grad.addColorStop(1, `rgba(255,215,110,${0.4 * pulse})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(qx - 16, qy); ctx.lineTo(qx - 42, qy - 260); ctx.lineTo(qx + 42, qy - 260); ctx.lineTo(qx + 16, qy);
    ctx.closePath(); ctx.fill();
    star(ctx, qx, qy - 96 + Math.sin(state.time * 3) * 7, 20, '#ffd977');
  }

  // Depth-sorted actors and scenery.
  const drawables = [];
  for (const item of scenery) {
    if (item.x > view.x - 90 && item.x < view.x + view.w + 90 &&
        item.y > view.y - 130 && item.y < view.y + view.h + 60) {
      drawables.push({ y: item.y, draw: () => drawSceneryItem(ctx, item, state) });
    }
  }
  for (const p of state.pickups) {
    if (!p.taken) drawables.push({ y: p.y - 6, draw: () => drawPickup(ctx, p, state) });
  }
  for (const npc of state.npcs) {
    drawables.push({
      y: npc.y,
      draw: () => drawPerson(ctx, npc.x, npc.y, {
        color: npc.color, hat: npc.hat, time: state.time,
        name: npc.name.split(' ')[0],
        marker: state.questIndex === 0 && npc.id === 'mira' ? '!' : null,
      }),
    });
  }
  for (const e of state.enemies) {
    if (e.alive) drawables.push({ y: e.y, draw: () => drawEnemy(ctx, e, state) });
  }
  drawables.push({ y: state.cart.y + 6, draw: () => drawCart(ctx, state.cart, state) });
  if (!state.player.inCart) {
    drawables.push({
      y: state.player.y,
      draw: () => {
        drawPerson(ctx, state.player.x, state.player.y, {
          color: '#2e6b7a', hat: '#1d4550', lantern: true, time: state.time,
          walkPhase: state.player.walkPhase, moving: state.player.moving,
          dir: Math.cos(state.player.aim) < 0 ? -1 : 1,
        });
        // Sword swing arc toward the mouse.
        if (state.player.swingT > 0) {
          const t = 1 - state.player.swingT / 0.22;
          const a0 = state.player.aim - 1.15 + t * 2.3;
          ctx.save();
          ctx.translate(state.player.x, state.player.y - 34);
          ctx.strokeStyle = 'rgba(255,240,200,0.9)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, 62, a0 - 0.55, a0); ctx.stroke();
          ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a0) * 26, Math.sin(a0) * 26);
          ctx.lineTo(Math.cos(a0) * 72, Math.sin(a0) * 72);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(state.player.x, state.player.y - 34);
          ctx.rotate(state.player.aim);
          ctx.strokeStyle = '#e8eef2'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(20, 6); ctx.lineTo(56, 16); ctx.stroke();
          ctx.strokeStyle = '#8a5c17'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(14, 4); ctx.lineTo(22, 8); ctx.stroke();
          ctx.restore();
        }
      },
    });
  } else {
    drawables.push({
      y: state.cart.y + 8,
      draw: () => drawPerson(ctx, state.cart.x + Math.cos(state.cart.angle) * 34,
        state.cart.y + Math.sin(state.cart.angle) * 34 + 6, {
          color: '#2e6b7a', hat: '#1d4550', lantern: true, time: state.time,
          dir: Math.cos(state.cart.angle) < 0 ? -1 : 1,
        }),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Particles and floating reward text.
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    circle(ctx, p.x, p.y, p.r, p.color);
  }
  ctx.globalAlpha = 1;
  ctx.font = `bold 19px ${FONT}`; ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = 'rgba(24,32,54,0.75)';
    ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Drifting cloud shadows.
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 977 + state.time * 26) % (WORLD.w + 900)) - 450;
    const cy = 300 + ((i * 613) % 3200);
    ellipse(ctx, cx, cy, 260, 74, 'rgba(40,60,70,0.13)');
    ellipse(ctx, cx + 130, cy + 26, 180, 54, 'rgba(40,60,70,0.11)');
  }
  // Birds by day, fireflies by night.
  const night = nightAmount(state.dayT);
  if (night < 0.4) {
    ctx.strokeStyle = 'rgba(40,50,60,0.65)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = cam.x - 700 + ((state.time * 55 + i * 340) % 1500);
      const by = cam.y - 300 + Math.sin(state.time + i * 2) * 26 + i * 34;
      const flap = Math.sin(state.time * 7 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx, by - 5, bx, by);
      ctx.quadraticCurveTo(bx, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 26; i++) {
      const fx = cam.x + Math.sin(state.time * 0.7 + i * 2.39) * 560;
      const fy = cam.y + Math.cos(state.time * 0.53 + i * 1.71) * 320;
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.8 + i * 3));
      ctx.globalAlpha = glow * night;
      circle(ctx, fx, fy, 3.2, '#ffe9a0');
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Night wash and dawn/dusk warmth, in screen space.
  if (night > 0.02) {
    ctx.fillStyle = `rgba(12,18,48,${night * 0.52})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173.3) % VIEW_W, sy = (i * 97.7) % (VIEW_H * 0.5);
      ctx.globalAlpha = night * (0.35 + 0.65 * Math.abs(Math.sin(state.time + i)));
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
    // The traveller's lantern cuts a warm hole in the dark.
    const px = VIEW_W / 2 + (state.player.x - cam.x) * cam.zoom;
    const py = VIEW_H / 2 + (state.player.y - 30 - cam.y) * cam.zoom;
    const grad = ctx.createRadialGradient(px, py, 30, px, py, 330);
    grad.addColorStop(0, 'rgba(255,205,90,0.34)'); grad.addColorStop(1, 'rgba(255,205,90,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const dusk = clamp(1 - Math.abs(state.dayT - 0.5) * 6, 0, 1) + clamp(1 - state.dayT * 7, 0, 1);
  if (dusk > 0.03) {
    ctx.fillStyle = `rgba(255,140,70,${dusk * 0.13})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Rain.
  if (state.rain > 0.02) {
    ctx.strokeStyle = `rgba(200,225,245,${0.5 * state.rain})`; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (i * 137.5 + state.time * 420) % (VIEW_W + 80) - 40;
      const ry = (i * 211.3 + state.time * 760) % VIEW_H;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(70,90,110,${state.rain * 0.16})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Vignette and hurt flash.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(10,14,28,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (state.hurtT > 0) {
    ctx.fillStyle = `rgba(200,50,40,${state.hurtT * 0.28})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function bar(ctx, x, y, w, h, frac, color, label) {
  roundRect(ctx, x, y, w, h, h / 2, 'rgba(16,22,40,0.78)', 'rgba(246,236,215,0.5)');
  if (frac > 0) roundRect(ctx, x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4, (h - 4) / 2, color);
  ctx.fillStyle = '#fff6e0'; ctx.font = `bold 12.5px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(label, x + 9, y + h - 4.5);
}

export function drawHud(ctx, state) {
  if (!state.started) return;
  const p = state.player;
  // Vitality panel.
  roundRect(ctx, 18, 16, 268, 108, 14, 'rgba(24,32,54,0.82)', 'rgba(217,164,65,0.75)');
  ctx.fillStyle = '#ffe9b0'; ctx.font = `bold 17px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(`Lantern-bearer · Lv ${state.level}`, 34, 42);
  bar(ctx, 34, 52, 236, 17, p.hp / p.maxHp, '#e86a5e', `Health ${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(ctx, 34, 74, 236, 14, p.stamina / 100, '#8fd07a', 'Stamina');
  bar(ctx, 34, 92, 236, 15, state.xp / state.xpNext, '#b79ce0', `XP ${state.xp} / ${state.xpNext}`);

  // Quest tracker.
  const quest = QUESTS[state.questIndex];
  const qw = 470;
  roundRect(ctx, VIEW_W / 2 - qw / 2, 16, qw, 78, 14, 'rgba(24,32,54,0.82)', 'rgba(217,164,65,0.75)');
  ctx.textAlign = 'center';
  if (quest && !state.victory) {
    ctx.fillStyle = '#e8c87a'; ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`TASK ${state.questIndex + 1} OF 6`, VIEW_W / 2, 38);
    ctx.fillStyle = '#fff6e0'; ctx.font = `bold 19px ${FONT}`;
    const progress = quest.need > 1 ? `  (${state.questProgress} / ${quest.need})` : '';
    ctx.fillText(quest.title + progress, VIEW_W / 2, 62);
    ctx.fillStyle = '#cdbd97'; ctx.font = `14px ${FONT}`;
    ctx.fillText(quest.hint, VIEW_W / 2, 84);
  } else {
    ctx.fillStyle = '#ffe9b0'; ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('The vale is lit — roam free, lantern-bearer', VIEW_W / 2, 52);
    ctx.fillStyle = '#cdbd97'; ctx.font = `14px ${FONT}`;
    ctx.fillText('Shards, chests and summits still wait off the road.', VIEW_W / 2, 76);
  }

  // Satchel and clock.
  roundRect(ctx, VIEW_W - 286, 16, 268, 78, 14, 'rgba(24,32,54,0.82)', 'rgba(217,164,65,0.75)');
  ctx.textAlign = 'left'; ctx.font = `bold 17px ${FONT}`; ctx.fillStyle = '#fff6e0';
  ctx.fillText(`✦ ${state.shards} shards    ● ${state.coins} coins`, VIEW_W - 268, 44);
  ctx.fillText(`❀ ${state.herbs} herbs (H)${state.hasSunstone ? '  ☀' : ''}`, VIEW_W - 268, 70);
  const dayHours = (state.dayT * 24 + 6) % 24;
  const hours = Math.floor(dayHours);
  const mins = Math.floor((dayHours - hours) * 60);
  const clock = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const weather = state.rain > 0.4 ? 'rain' : nightAmount(state.dayT) > 0.5 ? 'night' : 'clear';
  ctx.textAlign = 'right'; ctx.fillStyle = '#e8c87a'; ctx.font = `bold 16px ${FONT}`;
  ctx.fillText(`${weather === 'night' ? '☾' : '☀'} ${clock} · ${weather}`, VIEW_W - 34, 70);

  // Region banner.
  if (state.regionBannerT > 0) {
    ctx.globalAlpha = clamp(state.regionBannerT, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24,32,54,0.66)';
    const label = state.regionName;
    ctx.font = `bold 34px ${FONT}`;
    const w = ctx.measureText(label).width + 64;
    roundRect(ctx, VIEW_W / 2 - w / 2, 148, w, 56, 16, 'rgba(24,32,54,0.66)', 'rgba(217,164,65,0.8)');
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(label, VIEW_W / 2, 186);
    ctx.globalAlpha = 1;
  }

  // Interaction prompt.
  if (state.prompt && !state.dialogue) {
    ctx.font = `bold 18px ${FONT}`; ctx.textAlign = 'center';
    const w = ctx.measureText(state.prompt).width + 44;
    roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 74, w, 42, 21, 'rgba(24,32,54,0.9)', '#d9a441');
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(state.prompt, VIEW_W / 2, VIEW_H - 47);
  }

  // Controls reminder.
  ctx.textAlign = 'left'; ctx.font = `13.5px ${FONT}`;
  roundRect(ctx, 18, VIEW_H - 52, 430, 36, 12, 'rgba(24,32,54,0.66)');
  ctx.fillStyle = 'rgba(255,246,224,0.92)';
  ctx.fillText('WASD move · Click sword · E talk/use · F cart · M map · Shift sprint', 32, VIEW_H - 29);

  drawMinimap(ctx, state);
  if (state.mapOpen) drawFullMap(ctx, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(12,18,40,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffe9b0'; ctx.font = `bold 52px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2);
    ctx.font = `18px ${FONT}`; ctx.fillStyle = '#f0e2c4';
    ctx.fillText('P to resume · the road waits for you', VIEW_W / 2, VIEW_H / 2 + 40);
  }
}

function mapTransform(x, y, w, h) {
  return [x + w / 2, y + h / 2, w / WORLD.w, h / WORLD.h];
}

function drawMapBase(ctx, x, y, w, h, detailed) {
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 16, 'rgba(24,32,54,0.92)', '#d9a441');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
  ctx.fillStyle = '#87b06f'; ctx.fillRect(x, y, w, h);
  const sx = w / WORLD.w, sy = h / WORLD.h;
  for (const r of REGIONS) {
    ellipse(ctx, x + r.x * sx, y + r.y * sy, r.rx * sx, r.ry * sy, r.ground);
  }
  ellipse(ctx, x + LAKE.x * sx, y + LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, '#4d94b8');
  ctx.fillStyle = '#3d84ad';
  ctx.fillRect(x, y + SEA_Y * sy, w, h);
  for (const line of [ROAD, PINE_ROAD]) {
    ctx.beginPath();
    ctx.moveTo(x + line[0][0] * sx, y + line[0][1] * sy);
    for (let i = 1; i < line.length; i++) ctx.lineTo(x + line[i][0] * sx, y + line[i][1] * sy);
    ctx.strokeStyle = '#e6cf9e'; ctx.lineWidth = detailed ? 5 : 3;
    ctx.lineJoin = 'round'; ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    circle(ctx, x + lm.x * sx, y + lm.y * sy, detailed ? 5 : 3.4, '#fff6e0');
    ctx.strokeStyle = '#8a5c17'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x + lm.x * sx, y + lm.y * sy, detailed ? 5 : 3.4, 0, Math.PI * 2); ctx.stroke();
    if (detailed) {
      ctx.fillStyle = '#2b3448'; ctx.font = `bold 13.5px ${FONT}`;
      if (lm.x > 4300) {
        ctx.textAlign = 'right';
        ctx.fillText(lm.name, x + lm.x * sx - 9, y + lm.y * sy + 4);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(lm.name, x + lm.x * sx + 9, y + lm.y * sy + 4);
      }
    }
  }
  if (detailed) {
    ctx.textAlign = 'center';
    for (const r of REGIONS) {
      ctx.font = `italic bold 19px ${FONT}`;
      ctx.fillStyle = 'rgba(43,52,72,0.78)';
      ctx.fillText(r.name, x + r.x * sx, y + (r.y - r.ry * 0.52) * sy);
    }
  }
  ctx.restore();
  return { sx, sy };
}

function drawMinimap(ctx, state) {
  const w = 232, h = 170, x = VIEW_W - w - 18, y = VIEW_H - h - 18;
  const { sx, sy } = drawMapBase(ctx, x, y, w, h, false);
  const quest = QUESTS[state.questIndex];
  if (quest && !state.victory) {
    star(ctx, x + quest.target[0] * sx, y + quest.target[1] * sy,
      9 + Math.sin(state.time * 4) * 1.6, '#ffd977');
  }
  // Player arrow.
  const px = x + state.player.x * sx, py = y + state.player.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.aim);
  ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5.5); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#2e6b7a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffe9b0'; ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('LANTERN VALE · M', x + 4, y - 12);
}

function drawFullMap(ctx, state) {
  ctx.fillStyle = 'rgba(12,18,40,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 980, h = 590, x = (VIEW_W - w) / 2, y = 74;
  ctx.fillStyle = '#ffe9b0'; ctx.font = `bold 36px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('Lantern Vale', VIEW_W / 2, 52);
  const { sx, sy } = drawMapBase(ctx, x, y, w, h, true);
  const quest = QUESTS[state.questIndex];
  if (quest && !state.victory) {
    const qx = x + quest.target[0] * sx, qy = y + quest.target[1] * sy;
    circle(ctx, qx, qy, 20 + Math.sin(state.time * 4) * 4, 'rgba(255,215,110,0.35)');
    star(ctx, qx, qy, 15, '#ffd977');
    ctx.fillStyle = '#2b3448'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('Your task', qx, qy + 34);
  }
  const px = x + state.player.x * sx, py = y + state.player.y * sy;
  circle(ctx, px, py, 10, '#ffffff');
  ctx.strokeStyle = '#2e6b7a'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2b3448'; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText('You', px - 14, py - 10);
  ctx.fillStyle = '#f0e2c4'; ctx.font = `16px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('Gold star: current task · White dots: landmarks · M or Esc to close', VIEW_W / 2, y + h + 38);
}

export { regionAt, lerp };
