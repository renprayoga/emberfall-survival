// Everything the player sees: the valley, its creatures and light, and the
// HUD — all in the same hand-drawn art. Every sprite is drawn in code;
// there are no images to load.
import { FONT, ITEMS, PALETTE, VIEW, WORLD } from './config.js';
import { clockLabel, darkness, isNight } from './world.js';

/** Deterministic hash of a tile coordinate, for ground variation. */
function tileHash(tx, ty) {
  const mixed = tx * 374761393 + ty * 668265263;
  let h = mixed | 0;
  h ^= h >> 13;
  h = Math.imul(h, 1274126177);
  h ^= h >> 16;
  h >>>= 0;
  return h / 4294967296;
}

/** Screen position of a world point, as a pair. */
function at(cam, x, y) {
  return [x - cam.x, y - cam.y];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  const corners = [
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
    [x, y, x + w, y],
  ];
  for (const [ax, ay, bx, by] of corners) ctx.arcTo(ax, ay, bx, by, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.01) {
    const inner = (w - 4) * Math.min(1, frac);
    ctx.fillStyle = fill;
    roundRect(ctx, x + 2, y + 2, inner, h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

// A soft ground shadow under a sprite.
function shade(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// A small health meter: dark slot, coloured fill.
function meter(ctx, x, y, frac, color, slot) {
  ctx.fillStyle = slot;
  ctx.fillRect(x, y, 36, 5);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, 34 * frac, 3);
}

// A HUD panel: filled, then edged. The stroke width is left alone unless
// the caller passes one — later panels inherit whatever the dial or the
// previous panel left behind, and that inheritance is part of the look.
function panel(ctx, x, y, w, h, edge, width) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = edge;
  if (width !== undefined) ctx.lineWidth = width;
  ctx.stroke();
}

// One centred line of text on a title or end screen.
function centred(ctx, text, y, font, color) {
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.fillText(text, VIEW.width / 2, y);
}

export function cameraFor(world) {
  const p = world.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function drawGround(ctx, world, cam) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const tile = 120;
  const x0 = Math.max(0, Math.floor(cam.x / tile));
  const y0 = Math.max(0, Math.floor(cam.y / tile));
  const x1 = Math.min(Math.ceil(WORLD.width / tile), Math.ceil((cam.x + VIEW.width) / tile));
  const y1 = Math.min(Math.ceil(WORLD.height / tile), Math.ceil((cam.y + VIEW.height) / tile));
  for (let ty = y0; ty < y1; ty += 1) {
    for (let tx = x0; tx < x1; tx += 1) {
      const h = tileHash(tx, ty);
      const tint = h < 0.11 ? PALETTE.grassDark : h < 0.22 ? PALETTE.grassLight : null;
      if (tint !== null) {
        ctx.fillStyle = tint;
        ctx.fillRect(tx * tile - cam.x, ty * tile - cam.y, tile, tile);
      } else if (h > 0.93) {
        ctx.fillStyle = PALETTE.dirt;
        ctx.beginPath();
        ctx.ellipse(tx * tile + 60 - cam.x, ty * tile + 60 - cam.y, 52, 34, h, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // The pond, with a slow shimmer.
  ctx.fillStyle = PALETTE.pondEdge;
  ctx.beginPath();
  ctx.ellipse(1920 - cam.x, 330 - cam.y, 260, 148, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.pond;
  ctx.beginPath();
  ctx.ellipse(1920 - cam.x, 330 - cam.y, 250, 140, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.pondDeep;
  ctx.beginPath();
  ctx.ellipse(1920 - 40 - cam.x, 330 + 20 - cam.y, 150, 77, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const yy = 330 - 50 + i * 48 + Math.sin(world.elapsed * 0.8 + i * 2) * 4;
    ctx.beginPath();
    ctx.ellipse(1920 - 60 + i * 50 - cam.x, yy - cam.y, 46, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Grass tufts and flowers.
  ctx.strokeStyle = '#4a7a38';
  ctx.lineWidth = 2;
  for (const t of world.tufts) {
    const [sx, sy] = at(cam, t.x, t.y);
    if (sx < -20 || sx > VIEW.width + 20 || sy < -20 || sy > VIEW.height + 20) continue;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy);
    ctx.lineTo(sx - 5, sy - t.h);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - t.h - 2);
    ctx.moveTo(sx + 4, sy);
    ctx.lineTo(sx + 5, sy - t.h);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    const [sx, sy] = at(cam, f.x, f.y);
    if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8d0';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of world.stumps) {
    const [sx, sy] = at(cam, s.x, s.y);
    ctx.fillStyle = '#7a5a35';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 2, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, t, cam, elapsed) {
  const [sx, sy] = at(cam, t.x, t.y);
  const sway = 3 * Math.sin(t.sway + elapsed * 0.9);
  shade(ctx, sx, sy + 4, 20, 7, '#2a2118');
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(sx - 5, sy - 34, 10, 36);
  const hpFrac = t.hp / t.maxHp;
  ctx.fillStyle = PALETTE.treeLeaf;
  ctx.beginPath();
  ctx.arc(sx + sway, sy - 52, 30, 0, Math.PI * 2);
  ctx.arc(sx - 20 + sway, sy - 34, 20, 0, Math.PI * 2);
  ctx.arc(sx + 20 + sway, sy - 34, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeLeafLight;
  ctx.beginPath();
  ctx.arc(sx - 8 + sway, sy - 58, 16, 0, Math.PI * 2);
  ctx.arc(sx + 12 + sway, sy - 40, 11, 0, Math.PI * 2);
  ctx.fill();
  if (hpFrac < 1) meter(ctx, sx - 18, sy - 78, hpFrac, '#ffd23e', 'rgba(0,0,0,0.5)');
}

function drawRock(ctx, r, cam) {
  const [sx, sy] = at(cam, r.x, r.y);
  shade(ctx, sx, sy + 6, r.size, 8, '#2a2118');
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(sx - r.size, sy + 4);
  ctx.lineTo(sx - r.size * 0.5, sy - r.size * 0.8);
  ctx.lineTo(sx + r.size * 0.4, sy - r.size * 0.9);
  ctx.lineTo(sx + r.size, sy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(sx + r.size * 0.1, sy - r.size * 0.85);
  ctx.lineTo(sx + r.size * 0.4, sy - r.size * 0.9);
  ctx.lineTo(sx + r.size, sy + 2);
  ctx.lineTo(sx + r.size * 0.2, sy + 2);
  ctx.closePath();
  ctx.fill();
  const hpFrac = r.hp / r.maxHp;
  if (hpFrac < 1) {
    meter(ctx, sx - 18, sy - r.size - 16, hpFrac, '#ffd23e', 'rgba(0,0,0,0.5)');
  }
}

function drawBush(ctx, b, cam) {
  const [sx, sy] = at(cam, b.x, b.y);
  shade(ctx, sx, sy + 4, 24, 8, '#2a2118');
  ctx.fillStyle = PALETTE.berryBush;
  ctx.beginPath();
  ctx.arc(sx, sy - 10, 22, 0, Math.PI * 2);
  ctx.arc(sx - 16, sy - 4, 14, 0, Math.PI * 2);
  ctx.arc(sx + 16, sy - 4, 14, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < b.berries; i += 1) {
      const a = (i / Math.max(1, b.berries)) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 13, sy - 10 + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function flame(ctx, x, y, scale, elapsed, seed) {
  const flick = Math.sin(elapsed * 9 + seed) * 0.12 + Math.sin(elapsed * 17 + seed * 2) * 0.08;
  const h = 34 * scale * (1 + flick);
  const gy = y - 8;
  const tipY = y - 10 - h;
  const midY = y - 6 - h * 0.55;
  const grad = ctx.createRadialGradient(x, gy, 2, x, gy, 26 * scale);
  grad.addColorStop(0, 'rgba(255, 210, 62, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 154, 46, 0.75)');
  grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, gy, 26 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireHot;
  ctx.beginPath();
  ctx.moveTo(x, tipY);
  ctx.quadraticCurveTo(x + 9 * scale, y - 12, x + 3 * scale, y - 4);
  ctx.quadraticCurveTo(x - 3 * scale, y - 2, x - 6 * scale, y - 6);
  ctx.quadraticCurveTo(x - 9 * scale, y - 14, x, tipY);
  ctx.fill();
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(x, midY);
  ctx.quadraticCurveTo(x + 6 * scale, y - 8, x, y - 2);
  ctx.quadraticCurveTo(x - 6 * scale, y - 8, x, midY);
  ctx.fill();
}

function drawCampfire(ctx, f, cam, elapsed) {
  const [sx, sy] = at(cam, f.x, f.y);
  ctx.fillStyle = '#6e737a';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 20, sy + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 4);
  ctx.lineTo(sx + 12, sy - 4);
  ctx.moveTo(sx - 12, sy - 4);
  ctx.lineTo(sx + 12, sy + 4);
  ctx.stroke();
  flame(ctx, sx, sy, 1, elapsed, f.x);
}

function drawSpike(ctx, s, cam) {
  const [sx, sy] = at(cam, s.x, s.y);
  shade(ctx, sx, sy + 6, 20, 6, '#2a2118');
  ctx.fillStyle = PALETTE.spike;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 12 - 5, sy + 6);
    ctx.lineTo(sx + i * 12, sy - 30);
    ctx.lineTo(sx + i * 12 + 5, sy + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#8a6b45';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy - 4);
  ctx.lineTo(sx + 20, sy - 4);
  ctx.stroke();
}

function drawTorch(ctx, t, cam, elapsed) {
  const [sx, sy] = at(cam, t.x, t.y);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 2, sy - 22, 4, 24);
  flame(ctx, sx, sy - 20, 0.55, elapsed, t.x);
}

function drawWolf(ctx, w, cam, elapsed) {
  const [sx, sy] = at(cam, w.x, w.y);
  const bob = Math.sin(elapsed * 10 + w.x) * 1.5;
  shade(ctx, sx, sy + 10, 20, 6, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = w.hitFlash > 0 ? '#c9ccd2' : PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const dir = Math.sign(w.x - (w.px ?? w.x)) || 1;
  w.px = w.x;
  ctx.beginPath();
  ctx.arc(sx + dir * 20, sy - 6 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + dir * 16, sy - 14 + bob);
  ctx.lineTo(sx + dir * 20, sy - 24 + bob);
  ctx.lineTo(sx + dir * 24, sy - 13 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx - dir * 22, sy - 2 + bob);
  ctx.quadraticCurveTo(sx - dir * 34, sy - 8 + bob, sx - dir * 30, sy - 14 + bob);
  ctx.quadraticCurveTo(sx - dir * 22, sy - 10 + bob, sx - dir * 20, sy - 4 + bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(sx + dir * 23, sy - 8 + bob, 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < 50) {
    meter(ctx, sx - 18, sy - 30, w.hp / 50, '#ff5340', 'rgba(0,0,0,0.55)');
  }
}

function drawPlayer(ctx, world, cam, elapsed) {
  const p = world.player;
  const [sx, sy] = at(cam, p.x, p.y);
  const bob = p.moving ? Math.sin(elapsed * 12) * 2 : Math.sin(elapsed * 2) * 0.8;
  shade(ctx, sx, sy + 12, 18, 6, 'rgba(0,0,0,0.45)');
  const flash = p.hurtFlash > 0 && Math.floor(elapsed * 14) % 2 === 0;
  const headY = sy - 16 + bob * 0.4;
  const hatY = sy - 20 + bob * 0.4;
  // Cloak body.
  ctx.fillStyle = flash ? '#ffffff' : PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(sx - 11, sy + 10);
  ctx.quadraticCurveTo(sx - 13, sy - 8, sx, sy - 10);
  ctx.quadraticCurveTo(sx + 13, sy - 8, sx + 11, sy + 10);
  ctx.quadraticCurveTo(sx, sy + 14, sx - 11, sy + 10);
  ctx.fill();
  // Head and wide-brim hat.
  ctx.fillStyle = flash ? '#ffffff' : PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(sx, headY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : PALETTE.playerHat;
  ctx.beginPath();
  ctx.ellipse(sx, hatY, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(sx - 6, hatY - 10, 12, 9);
  // Axe, swung on a timer.
  const swing = p.swing > 0 ? 1 - p.swing / 0.34 : 0;
  const armAngle = p.facing + (p.swing > 0 ? -1.6 + swing * 2.6 : -0.5);
  const ax = sx + 20 * Math.cos(armAngle);
  const ay = sy - 4 + 20 * Math.sin(armAngle);
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(sx + Math.cos(p.facing) * 8, sy - 4 + Math.sin(p.facing) * 8);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, Math.PI * 2);
  ctx.fill();
  if (p.eatFlash > 0) {
    ctx.fillStyle = '#7ddc6a';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('yum!', sx, sy - 38);
  }
}

function drawHud(ctx, world, ui) {
  const p = world.player;
  const dark = darkness(world);
  // Top-left: health and hunger.
  panel(ctx, 14, 12, 268, 74, PALETTE.panelEdge, 1.5);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('❤  Health', 26, 34);
  bar(ctx, 96, 20, 168, 18, p.health / 100, p.health > 30 ? '#e5484d' : '#ff5340', `${Math.ceil(p.health)}`);
  ctx.fillText('🍗  Hunger', 26, 62);
  bar(ctx, 96, 48, 168, 18, p.hunger / 100, p.hunger > 30 ? '#f2a541' : '#ff5340', `${Math.ceil(p.hunger)}`);

  // Top-centre: day, clock and sun/moon dial.
  panel(ctx, VIEW.width / 2 - 130, 12, 260, 56, PALETTE.panelEdge);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day}  ·  ${clockLabel(world)}`, VIEW.width / 2, 34);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = world.night ? '#ffb3a0' : PALETTE.muted;
  ctx.fillText(
    world.night
      ? '☾  Night — wolves hunt'
      : dark > 0.05
        ? '☀  Dusk — build before dark'
        : '☀  Day — gather and build',
    VIEW.width / 2,
    56,
  );
  // Dial: a small arc with a sun/moon dot travelling across it.
  const cx = VIEW.width / 2 + 108;
  const cy = 40;
  ctx.strokeStyle = PALETTE.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 16, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI + world.time * Math.PI;
  const dx = cx + 16 * Math.cos(a);
  const dy = cy + 8 + 16 * Math.sin(a);
  ctx.fillStyle = world.night ? '#e8e4d0' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dx, dy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: run stats.
  panel(ctx, VIEW.width - 212, 12, 198, 74, PALETTE.panelEdge);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`🐺  Wolves beaten: ${world.wolvesBeaten}`, VIEW.width - 200, 34);
  ctx.fillText(`🪵  Gathered: ${world.gathered}`, VIEW.width - 200, 56);
  ctx.fillText(`🔥  Built: ${world.built}`, VIEW.width - 200, 78);

  // Bottom: inventory.
  const slotW = 86;
  const invW = ITEMS.length * slotW + 16;
  const invX = (VIEW.width - invW) / 2;
  const invY = VIEW.height - 66;
  panel(ctx, invX, invY, invW, 54, PALETTE.panelEdge);
  let slot = 0;
  for (const item of ITEMS) {
    const x = invX + 8 + slot * slotW;
    slot += 1;
    const selected = world.player.selected === item.id;
    ctx.fillStyle = selected ? 'rgba(255, 210, 62, 0.28)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x, invY + 6, slotW - 6, 42, 7);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x + 14, invY + 27, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(item.name, x + 26, invY + 24);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`×${world.player.inv[item.id] ?? 0}`, x + 26, invY + 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `10px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(item.key, x + slotW - 12, invY + 18);
  }

  // Build menu.
  if (ui.buildOpen) {
    const bw = 560;
    const bx = (VIEW.width - bw) / 2;
    const by = VIEW.height - 140;
    panel(ctx, bx, by, bw, 58, '#ffd23e', 1.5);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Build  —  [1] Campfire  5🪵 3🪶    [2] Spike wall  4🪵    [3] Torch  2🪵', VIEW.width / 2, by + 24);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Campfire heals you and scares wolves · spikes block them · torches light the dark', VIEW.width / 2, by + 44);
  } else if (!world.over) {
    ctx.fillStyle = 'rgba(242, 234, 216, 0.85)';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · E gather · Space attack · F eat · B build · P pause', VIEW.width / 2, VIEW.height - 74);
  }

  // Message toast.
  if (world.messageT > 0 && world.message) {
    ctx.globalAlpha = Math.min(1, world.messageT);
    ctx.fillStyle = PALETTE.panel;
    const tw = ctx.measureText(world.message).width + 36;
    roundRect(ctx, VIEW.width / 2 - tw / 2, 84, tw, 34, 9);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW.width / 2, 106);
    ctx.globalAlpha = 1;
  }

  // Rain label.
  if (world.rain > 0.4) {
    ctx.fillStyle = 'rgba(242, 234, 216, 0.8)';
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('🌧  Rain — the fire still burns', VIEW.width - 16, 108);
  }
}

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centred(ctx, 'EMBERFALL', 210, `bold 64px ${FONT}`, '#ffd23e');
  centred(ctx, 'Survive the Long Night', 250, `22px ${FONT}`, PALETTE.text);
  centred(ctx, 'Gather by day. Build before dusk. The wolves own the night —', 300, `16px ${FONT}`, PALETTE.muted);
  centred(ctx, 'but the fire is yours.', 324, `16px ${FONT}`, PALETTE.muted);
  centred(ctx, 'WASD move  ·  E gather  ·  Space attack  ·  F eat  ·  B build', 380, `15px ${FONT}`, PALETTE.text);
  centred(ctx, 'Click a tree, a rock or a bush to gather it. Eat berries when hungry.', 406, `15px ${FONT}`, PALETTE.text);
  centred(ctx, '▶  Click or press Enter to begin', 470, `bold 19px ${FONT}`, '#ffd23e');
  if (best) {
    centred(
      ctx,
      `Best run: ${best.days} day${best.days === 1 ? '' : 's'} · ${best.wolves} wolves beaten`,
      510,
      `14px ${FONT}`,
      PALETTE.muted,
    );
  }
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 6, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centred(ctx, 'THE EMBER DIES', 260, `bold 52px ${FONT}`, '#ff5340');
  centred(ctx, world.overReason, 306, `19px ${FONT}`, PALETTE.text);
  centred(
    ctx,
    `You survived ${world.day} day${world.day === 1 ? '' : 's'}, beat ${world.wolvesBeaten} wolves, gathered ${world.gathered} and built ${world.built}.`,
    340,
    `19px ${FONT}`,
    PALETTE.text,
  );
  centred(ctx, 'Press R to try again', 400, `bold 18px ${FONT}`, '#ffd23e');
}

export function render(ctx, world, ui) {
  const cam = cameraFor(world);
  const dark = darkness(world);
  drawGround(ctx, world, cam);
  // Y-sorted drawables: trees, rocks, bushes, structures, wolves, player.
  const kinds = [
    [world.trees, (t) => drawTree(ctx, t, cam, world.elapsed)],
    [world.rocks, (r) => drawRock(ctx, r, cam)],
    [world.bushes, (b) => drawBush(ctx, b, cam)],
    [world.campfires, (f) => drawCampfire(ctx, f, cam, world.elapsed)],
    [world.spikes, (s) => drawSpike(ctx, s, cam)],
    [world.torches, (t) => drawTorch(ctx, t, cam, world.elapsed)],
    [
      world.drops,
      (d) => {
        const sx = d.x - cam.x;
        const sy = d.y - cam.y + Math.sin(world.elapsed * 4 + d.x) * 2;
        ctx.fillStyle = '#d97b6c';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 9, 6, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(sx + 8, sy - 4, 2, 0, Math.PI * 2);
        ctx.fill();
      },
    ],
    [world.wolves, (w) => drawWolf(ctx, w, cam, world.elapsed)],
  ];
  const drawables = [];
  for (const [list, draw] of kinds) {
    for (const thing of list) drawables.push({ y: thing.y, fn: () => draw(thing) });
  }
  drawables.push({ y: world.player.y, fn: () => drawPlayer(ctx, world, cam, world.elapsed) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Particles and floating text.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;

  // --- light: dusk warms, night darkens, fires push it back ---
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(10, 14, 40, ${dark * 0.58})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (dark > 0.4) {
      ctx.globalCompositeOperation = 'lighter';
      const lights = world.campfires.map((f) => ({ x: f.x, y: f.y, r: 230 }));
      lights.push(...world.torches.map((t) => ({ x: t.x, y: t.y, r: 120 })));
      lights.unshift({ x: world.player.x, y: world.player.y, r: 150 });
      for (const l of lights) {
        const lx = l.x - cam.x;
        const ly = l.y - cam.y;
        const g = ctx.createRadialGradient(lx, ly, 8, lx, ly, l.r);
        g.addColorStop(0, 'rgba(255, 170, 60, 0.30)');
        g.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, l.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  } else if (world.time > 0.42 && world.time < 0.55) {
    ctx.fillStyle = `rgba(255, 120, 40, ${0.1 * Math.sin(((world.time - 0.42) / 0.13) * Math.PI)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  // Rain.
  if (world.rain > 0.05) {
    ctx.strokeStyle = `rgba(180, 200, 230, ${0.35 * world.rain})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let i = 0;
    while (i < 60) {
      const rx = ((i * 173 + world.elapsed * 420) % (VIEW.width + 40)) - 20;
      const ry = (i * 97 + world.elapsed * 700) % VIEW.height;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      i += 1;
    }
    ctx.stroke();
  }

  // Vignette.
  const vg = ctx.createRadialGradient(
    VIEW.width / 2,
    VIEW.height / 2,
    VIEW.height * 0.45,
    VIEW.width / 2,
    VIEW.height / 2,
    VIEW.height * 0.95,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  if (ui.screen === 'title') drawTitle(ctx, world, ui.best);
  else drawHud(ctx, world, ui);
  if (world.over) drawOver(ctx, world);
  if (ui.paused && !world.over && ui.screen === 'play') {
    ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2);
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P to keep surviving', VIEW.width / 2, VIEW.height / 2 + 36);
  }
}
