// Everything the player sees: the valley, its creatures and light, and the
// HUD in the same hand-drawn art. All sprites are drawn in code — no images.
import { BUILD, FONT, ITEMS, PALETTE, VIEW, WORLD } from './config.js';
import { clockLabel, darkness, isNight } from './world.js';

/** Deterministic hash of a tile coordinate, for ground variation. */
function tileHash(tx, ty) {
  let h = (tx * 374761393 + ty * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * Math.min(1, frac), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

export function cameraFor(world) {
  const p = world.player;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
  return { x, y };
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
      if (h < 0.22) {
        ctx.fillStyle = h < 0.11 ? PALETTE.grassDark : PALETTE.grassLight;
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
  const pond = { x: 1920, y: 330, rx: 250, ry: 140 };
  ctx.fillStyle = PALETTE.pondEdge;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx + 10, pond.ry + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.pond;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.pondDeep;
  ctx.beginPath();
  ctx.ellipse(pond.x - 40 - cam.x, pond.y + 20 - cam.y, pond.rx * 0.6, pond.ry * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const yy = pond.y - 50 + i * 48 + Math.sin(world.elapsed * 0.8 + i * 2) * 4;
    ctx.beginPath();
    ctx.ellipse(pond.x - 60 + i * 50 - cam.x, yy - cam.y, 46, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Grass tufts and flowers.
  ctx.strokeStyle = '#4a7a38';
  ctx.lineWidth = 2;
  for (const t of world.tufts) {
    const sx = t.x - cam.x;
    const sy = t.y - cam.y;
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
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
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
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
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
  const sx = t.x - cam.x;
  const sy = t.y - cam.y;
  const sway = Math.sin(elapsed * 0.9 + t.sway) * 3;
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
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
  if (hpFrac < 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 18, sy - 78, 36, 5);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(sx - 17, sy - 77, 34 * hpFrac, 3);
  }
}

function drawRock(ctx, r, cam) {
  const sx = r.x - cam.x;
  const sy = r.y - cam.y;
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6, r.size, 8, 0, 0, Math.PI * 2);
  ctx.fill();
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
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 18, sy - r.size - 16, 36, 5);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(sx - 17, sy - r.size - 15, 34 * hpFrac, 3);
  }
}

function drawBush(ctx, b, cam) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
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
  const grad = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 26 * scale);
  grad.addColorStop(0, 'rgba(255, 210, 62, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 154, 46, 0.75)');
  grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y - 8, 26 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireHot;
  ctx.beginPath();
  ctx.moveTo(x, y - 10 - h);
  ctx.quadraticCurveTo(x + 9 * scale, y - 12, x + 3 * scale, y - 4);
  ctx.quadraticCurveTo(x - 3 * scale, y - 2, x - 6 * scale, y - 6);
  ctx.quadraticCurveTo(x - 9 * scale, y - 14, x, y - 10 - h);
  ctx.fill();
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(x, y - 6 - h * 0.55);
  ctx.quadraticCurveTo(x + 6 * scale, y - 8, x, y - 2);
  ctx.quadraticCurveTo(x - 6 * scale, y - 8, x, y - 6 - h * 0.55);
  ctx.fill();
}

function drawCampfire(ctx, f, cam, elapsed) {
  const sx = f.x - cam.x;
  const sy = f.y - cam.y;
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
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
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
  const sx = t.x - cam.x;
  const sy = t.y - cam.y;
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 2, sy - 22, 4, 24);
  flame(ctx, sx, sy - 20, 0.55, elapsed, t.x);
}

function drawWolf(ctx, w, cam, elapsed) {
  const sx = w.x - cam.x;
  const sy = w.y - cam.y;
  const bob = Math.sin(elapsed * 10 + w.x) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 10, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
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
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 18, sy - 30, 36, 5);
    ctx.fillStyle = '#ff5340';
    ctx.fillRect(sx - 17, sy - 29, 34 * (w.hp / 50), 3);
  }
}

function drawPlayer(ctx, world, cam, elapsed) {
  const p = world.player;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(elapsed * 12) * 2 : Math.sin(elapsed * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const flash = p.hurtFlash > 0 && Math.floor(elapsed * 14) % 2 === 0;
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
  ctx.arc(sx, sy - 16 + bob * 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : PALETTE.playerHat;
  ctx.beginPath();
  ctx.ellipse(sx, sy - 20 + bob * 0.4, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(sx - 6, sy - 30 + bob * 0.4, 12, 9);
  // Axe, swung on a timer.
  const swing = p.swing > 0 ? 1 - p.swing / 0.34 : 0;
  const armAngle = p.facing + (p.swing > 0 ? -1.6 + swing * 2.6 : -0.5);
  const ax = sx + Math.cos(armAngle) * 20;
  const ay = sy - 4 + Math.sin(armAngle) * 20;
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
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 14, 12, 268, 74, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('❤  Health', 26, 34);
  bar(ctx, 96, 20, 168, 18, p.health / 100, p.health > 30 ? '#e5484d' : '#ff5340', `${Math.ceil(p.health)}`);
  ctx.fillText('🍗  Hunger', 26, 62);
  bar(ctx, 96, 48, 168, 18, p.hunger / 100, p.hunger > 30 ? '#f2a541' : '#ff5340', `${Math.ceil(p.hunger)}`);

  // Top-centre: day, clock and sun/moon dial.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width / 2 - 130, 12, 260, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day}  ·  ${clockLabel(world)}`, VIEW.width / 2, 34);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = world.night ? '#ffb3a0' : PALETTE.muted;
  ctx.fillText(world.night ? '☾  Night — wolves hunt' : (dark > 0.05 ? '☀  Dusk — build before dark' : '☀  Day — gather and build'), VIEW.width / 2, 56);
  // Dial: a small arc with a sun/moon dot travelling across it.
  const cx = VIEW.width / 2 + 108;
  const cy = 40;
  ctx.strokeStyle = PALETTE.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy + 8, 16, Math.PI, 0);
  ctx.stroke();
  const a = Math.PI + world.time * Math.PI;
  const dx = cx + Math.cos(a) * 16;
  const dy = cy + 8 + Math.sin(a) * 16;
  ctx.fillStyle = world.night ? '#e8e4d0' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dx, dy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Top-right: run stats.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, VIEW.width - 212, 12, 198, 74, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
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
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, invX, invY, invW, 54, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ITEMS.forEach((item, i) => {
    const x = invX + 8 + i * slotW;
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
  });

  // Build menu.
  if (ui.buildOpen) {
    const bw = 560;
    const bx = (VIEW.width - bw) / 2;
    const by = VIEW.height - 140;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, bx, by, bw, 58, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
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
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERFALL', VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('Survive the Long Night', VIEW.width / 2, 250);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Gather by day. Build before dusk. The wolves own the night —', VIEW.width / 2, 300);
  ctx.fillText('but the fire is yours.', VIEW.width / 2, 324);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('WASD move  ·  E gather  ·  Space attack  ·  F eat  ·  B build', VIEW.width / 2, 380);
  ctx.fillText('Click a tree, a rock or a bush to gather it. Eat berries when hungry.', VIEW.width / 2, 406);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('▶  Click or press Enter to begin', VIEW.width / 2, 470);
  if (best) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`Best run: ${best.days} day${best.days === 1 ? '' : 's'} · ${best.wolves} wolves beaten`, VIEW.width / 2, 510);
  }
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 6, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5340';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('THE EMBER DIES', VIEW.width / 2, 260);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(world.overReason, VIEW.width / 2, 306);
  ctx.fillText(`You survived ${world.day} day${world.day === 1 ? '' : 's'}, beat ${world.wolvesBeaten} wolves, gathered ${world.gathered} and built ${world.built}.`, VIEW.width / 2, 340);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('Press R to try again', VIEW.width / 2, 400);
}

export function render(ctx, world, ui) {
  const cam = cameraFor(world);
  const dark = darkness(world);
  drawGround(ctx, world, cam);
  // Y-sorted drawables: trees, rocks, bushes, structures, wolves, player.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, cam, world.elapsed) });
  for (const r of world.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, cam) });
  for (const b of world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, cam) });
  for (const f of world.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(ctx, f, cam, world.elapsed) });
  for (const s of world.spikes) drawables.push({ y: s.y, fn: () => drawSpike(ctx, s, cam) });
  for (const t of world.torches) drawables.push({ y: t.y, fn: () => drawTorch(ctx, t, cam, world.elapsed) });
  for (const d of world.drops) {
    drawables.push({
      y: d.y,
      fn: () => {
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
    });
  }
  for (const w of world.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, cam, world.elapsed) });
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
      const lights = [{ x: world.player.x, y: world.player.y, r: 150 }];
      for (const f of world.campfires) lights.push({ x: f.x, y: f.y, r: 230 });
      for (const t of world.torches) lights.push({ x: t.x, y: t.y, r: 120 });
      for (const l of lights) {
        const g = ctx.createRadialGradient(l.x - cam.x, l.y - cam.y, 8, l.x - cam.x, l.y - cam.y, l.r);
        g.addColorStop(0, 'rgba(255, 170, 60, 0.30)');
        g.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(l.x - cam.x, l.y - cam.y, l.r, 0, Math.PI * 2);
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
    for (let i = 0; i < 60; i += 1) {
      const rx = ((i * 173 + world.elapsed * 420) % (VIEW.width + 40)) - 20;
      const ry = (i * 97 + world.elapsed * 700) % VIEW.height;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
    }
    ctx.stroke();
  }

  // Vignette.
  const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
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
