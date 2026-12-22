'use strict';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const art = {};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let touch = matchMedia('(pointer: coarse)').matches;
let game = new Surf(), mode = 'ready', target = 0, facing = 1, best = 0;
let width, height, mid, horizon, sea, halfLane, size, ocean;
let time = 0, last = 0, pickup = -1, lastX, drag;
const held = new Set();
const round = Math.round, sin = Math.sin;
const navy = '#211c47', cream = '#fffad5', gold = '#ffcf3e';

try { best = Number(localStorage.getItem('surf-cat-best')) || 0; } catch {}

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x), round(y), round(w), round(h));
}

function sprite(image, x, y, w, h) {
  ctx.drawImage(image, round(x - w / 2), round(y - h / 2), round(w), round(h));
}

function text(str, x, y, s = 1) {
  const start = round(x - (str.length * 6 - 1) * s / 2);
  for (let i = 0; i < str.length; i++) {
    ctx.drawImage(art.type, (str.charCodeAt(i) - 32) * 6, 0, 5, 7,
      start + i * 6 * s, round(y), 5 * s, 7 * s);
  }
}

function panel(x, y, w, h, color = navy) {
  rect(x - w / 2 + 3, y, w - 6, h, color);
  rect(x - w / 2 + 1, y + 1, w - 2, h - 2, color);
  rect(x - w / 2, y + 3, w, h - 6, color);
}

function resize() {
  const ratio = canvas.clientWidth / canvas.clientHeight;
  width = canvas.width = Math.max(230, round(270 * ratio));
  height = canvas.height = round(width / ratio);
  ctx.imageSmoothingEnabled = false;
  mid = round(width / 2);
  horizon = round(height * (ratio < 1 ? 0.34 : 0.4));
  halfLane = width * 0.395;
  size = Math.min(.9, width / 365);
  ocean = ctx.createLinearGradient(0, horizon, 0, height);
  for (const [stop, color] of [[0, '#ffa580'], [.05, '#c87595'], [.13, '#4465ad'],
    [.29, '#008eb7'], [.54, '#10babb'], [.74, '#088dc5'], [1, '#233d97']]) {
    ocean.addColorStop(stop, color);
  }
  render();
}

// A fixed constellation of ripples flows towards the viewer with the board.
const ripples = Array.from({ length: 480 }, (_, i) => ({
  x: sin(i * 386.91) * 0.6, phase: (i * 0.61803) % 1, length: 1 + i % 11
}));

function glint(x, y, r, color = cream) {
  rect(x - r, y, r * 2 + 1, 1, color);
  rect(x, y - r, 1, r * 2 + 1, color);
  if (r >= 3) rect(x - 1, y - 1, 3, 3, color);
}

function coast(t) {
  const skyW = Math.max(width, horizon * 7);
  sprite(art.dusk, mid, horizon / 2, skyW, horizon);
  rect(0, horizon, width, height - horizon, ocean);
  const flow = game.distance * 0.022 + t * 0.05;
  for (const [i, r] of ripples.entries()) {
    const q = (r.phase + flow) % 1;
    const z = q * q;
    const y = horizon + z * (height - horizon);
    const x = mid + r.x * width * (1 + z * 0.65) + sin(i + t * 1.9) * 4;
    const w = r.length * (0.55 + z * 2.3);
    rect(x, y, w, 1 + z, ['#131e752e', '#c2ffe83d', '#fffecd52', '#24288338'][i % 4]);
    if (i % 29 === 0 && sin(i * 5 + t * 4) > 0.5) glint(x, y, 2);
  }
  for (let i = 0; i < 72; i++) {
    const u = (i / 72 + flow * 0.4) % 1;
    const x = mid + (10 + 26 * u) * sin(i * 51.2 + t * 1.5);
    const len = (1 - u) * 32 * (1 + 0.7 * sin(i * 17 + t * 4)) + 1;
    rect(x - len / 2, horizon + u * u * (sea - horizon) * 0.9, len, 1,
      i % 2 ? '#ffef92' : '#ffb377');
  }
  const cape = Math.min(150, width * 0.34);
  const drift = game.x * 4;
  for (const dir of [-1, 1]) {
    const edge = dir < 0 ? 0 : width;
    const w = cape * (dir < 0 ? 1 : 0.91);
    const h = w * 108 / 140;
    sprite(dir < 0 ? art.cape0 : art.cape1, edge - dir * (w / 2 - 7) - drift, horizon - h * 0.36, w, h);
    for (let i = 0; i < 3; i++) {
      const x = mid + dir * (width * .18 + 14 * i + sin(t / 2 + i) * 6);
      const y = horizon * .72 - i * 4 + 2 * sin(t + i + dir);
      const dy = round(sin(3 * t + i + dir));
      rect(x, y, 1, 1, navy);
      for (const sign of [-1, 1]) {
        rect(x + sign * 2 - 1, y - 1, 3, 1, navy);
        rect(x + sign * 4 - 1, y - 1 - dy, 2, 1, navy);
      }
    }
  }
}

function wave(t, side) {
  const edge = side === 1 ? width : 0;
  const length = height - horizon;
  for (let i = 1; i < length; i++) {
    const f = i / length;
    const phase = Math.sqrt(f) * 27 - t * 2.2 + side - game.distance * .15;
    const swell = sin(phase) + .4 * sin(phase * 2.1);
    const span = width * (.065 + .047 * swell) * Math.min(1, f * 6);
    const lip = Math.min(span, 3 + 5 * f + 2 * sin(phase * 5));
    const x = edge - side * span, y = horizon + i;
    rect(edge, y, -side * span, 1, '#144bb798');
    rect(x, y, side * lip * 2, 1, '#26cddcd0');
    rect(x, y, side * lip, 1, '#a1ffe6');
    rect(x, y, side * lip * .5, 1, '#faffec');
    if (i % 4 === 0) rect(x - side * 10 * sin(phase * 3), y, 3, 1, '#ceffe7');
  }
}

function wake(x, y, t, lean, scale) {
  for (let i = 0; i < 90; i++) {
    const u = (i / 90 + t * 1.45) % 1;
    const k = i % 2 ? 1 : -1;
    const dx = k * (6 + u * (46 + 18 * sin(i * 37))) - u * 60 * lean;
    const dy = u * (height - y + 18) - 12 * sin(u * Math.PI);
    rect(x + dx * scale, y + dy, 2 + 10 * u, 1 + 3 * u, i % 3 ? '#90f6e8' : '#fffde1');
    if (u < .53) rect(x + k * (13 + u * 54) * scale, y - 32 * u * sin(i * 6.7), 2, 2, cream);
  }
}

function object(type, x, y, q, t) {
  if (type === 'rock') {
    sprite(art.reef, x, y - 12 * q, q * 50, q * 31);
  } else {
    rect(x - 5 * q, y, 10 * q, 2 * q, '#1d458ba3');
    y -= (15 + 2 * sin(t * 5 + x)) * q;
    sprite(art.star, x, y, 25 * q, 24 * q);
    if (q > .5) glint(x + q * 11, y - 7 * q, round(1 + sin(t * 6) + q));
  }
}

function surfer(x, t, scale) {
  const lift = game.air * (sea - horizon) * 0.52 + (game.crashed ? 32 * scale : 0);
  if (game.air < .15 && !game.crashed) wake(x, sea, t, game.lean, scale);
  rect(x - 21 * scale, sea, 42 * scale, 3, '#0c417591');
  ctx.save();
  ctx.translate(round(x), round(sea - lift + sin(t * 5) * 1.5));
  ctx.scale(facing, 1);
  ctx.rotate(facing * game.lean * .24 - game.air * .22 + (game.crashed ? .8 : 0));
  sprite(art.mango, 0, -22 * scale, 62 * scale, 52 * scale);
  ctx.restore();
}

function promptLine(str, y, scale) {
  const w = (str.length * 6 + 19) * scale;
  panel(mid, y + 3, w, 15 * scale, '#113470');
  panel(mid, y, w, 15 * scale);
  text(str, mid, y + 4 * scale, scale);
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      rect(mid + side * (w / 2 - (3.5 + Math.abs(i)) * scale) - scale / 2,
        y + (7 + i) * scale, scale, scale, gold);
    }
  }
}

function render() {
  const t = reduced.matches && mode !== 'surf' ? 0 : time;
  const s = width >= 400 ? 2 : 1;
  sea = round(height * (mode === 'ready' ? .73 : .827));
  const x = mid + game.x * halfLane;
  coast(t);
  wave(t, -1);
  wave(t, 1);
  if (mode === 'ready') {
    const logo = Math.min(218, width * .77);
    const y = horizon * .316 + sin(t * 2) * 1.3;
    sprite(art.logo, mid, y, logo, logo * art.logo.height / art.logo.width);
    for (const i of [-1, 1]) {
      glint(mid + i * (logo / 2 + 6), y - 8 * i, round(4 + sin(t * 4 + i)));
      glint(mid + i * (logo / 2 + 14), y + 2 - 5 * i, 1);
    }
    const portrait = height > width;
    object('rock', width * .17, sea + 4, size * 1.2, t);
    object('rock', width * .83, sea - (portrait ? 96 : 30), size * .95, t);
    for (const i of [-1, 1]) {
      object('star', mid + i * width * .23, sea - (portrait ? 54 : 23), size, t);
      object('star', mid + i * width * .145, sea - (portrait ? 108 : 48), size * .72, t);
    }
    surfer(x, t, Math.min(1.52, width / 183));
    promptLine(touch ? 'DRAG TO SURF' : 'MOVE TO SURF', round(height * .81), 2);
    panel(mid, height * .946 - 3, 88, 13);
    text(touch ? 'TAP TO JUMP' : 'CLICK TO JUMP', mid, height * .946);
    return;
  }

  let hazard = false;
  for (let i = game.objects.length - 1; i >= 0; i--) {
    const o = game.objects[i];
    if (o.d > 60) continue;
    const q = 14 / (14 + o.d);
    object(o.type, mid + o.x * halfLane * (.65 + .35 * q), horizon + (sea - horizon) * q, size * q, t);
    if (game.danger(o)) hazard = true;
  }
  surfer(x, t, size);
  if (hazard && mode === 'surf') {
    panel(x, sea - 48 * size - 30, 39, 15, '#b71942');
    text('JUMP!', x, sea - 48 * size - 26);
  } else if (time - pickup < .54 && mode === 'surf') {
    const top = sea - 55 * size - (time - pickup) * 26 - game.air * (sea - horizon) * .52;
    panel(x, top, 23, 11);
    text('+25', x, top + 2);
  }
  const score = String(game.score).padStart(5, '0');
  const meter = Math.floor(game.distance) + 'M';
  panel(32 * s, 6, 55 * s, 13 * s);
  sprite(art.star, 12 * s, 6 + 6 * s, 11 * s, 11 * s);
  text(score, 37 * s, 6 + 3 * s, s);
  const end = width - (meter.length * 3 + 9) * s;
  panel(end, 6, (meter.length * 6 + 9) * s, 13 * s);
  text(meter, end, 6 + 3 * s, s);
  if (mode === 'surf') return;

  const paused = mode === 'paused';
  const top = round(height * .205);
  panel(mid, top, 201, 64);
  text(paused ? 'PAUSED' : 'WIPEOUT!', mid, top + 10, 2);
  text(paused ? 'CATCH STARS  /  DODGE REEFS' : 'SCORE ' + game.score + '  /  BEST ' + best, mid, top + 32);
  text(paused ? (touch ? 'TAP TO RESUME' : 'MOVE TO RESUME') : touch ? 'TAP TO RETRY' : 'CLICK TO RETRY', mid, top + 48);
}

function pause() {
  held.clear();
  drag = lastX = undefined;
  if (mode === 'surf') mode = 'paused';
}

function steer(clientX) {
  if (mode === 'over') return;
  const x = clientX * width / canvas.clientWidth;
  target = Math.max(-1, Math.min(1, (x - mid) / halfLane));
  mode = 'surf';
}

function press() {
  if (mode === 'over') {
    game = new Surf();
    facing = 1;
    target = 0;
    pickup = -1;
  } else if (mode === 'surf') {
    game.jump();
  }
  mode = 'surf';
}

canvas.onpointerdown = e => {
  if (!width || e.button !== 0) return;
  if (!e.isPrimary) {
    if (drag && mode === 'surf') {
      game.jump();
      drag.tap = false;
    }
    return;
  }
  touch = e.pointerType !== 'mouse';
  if (touch) {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, tap: mode === 'surf' };
    if (drag.tap) return;
  }
  press();
  steer(e.clientX);
};
canvas.onpointermove = e => {
  if (!width || !e.isPrimary || mode === 'over') return;
  if (e.pointerType === 'mouse') {
    if (e.clientX === lastX || (!e.movementX && lastX === undefined && mode === 'ready')) {
      lastX = e.clientX;
      return;
    }
    lastX = e.clientX;
  } else {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) > 7) drag.tap = false;
    if (drag.tap) return;
  }
  steer(e.clientX);
};
canvas.onpointerup = e => {
  if (!e.isPrimary || !drag) return;
  if (drag.tap && mode === 'surf') game.jump();
  drag = undefined;
};
canvas.onpointerleave = e => { if (e.pointerType === 'mouse') pause(); };
canvas.onpointercancel = pause;
window.onblur = pause;
document.onvisibilitychange = () => { if (document.hidden) pause(); };

window.onkeydown = e => {
  if (!['ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'Enter') press();
  else if (mode !== 'over') {
    held.add(e.code);
    mode = 'surf';
  }
};
window.onkeyup = e => held.delete(e.code);

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (mode === 'surf' || mode === 'ready') time += dt;
  if (mode === 'surf') {
    const stars = game.stars;
    const dir = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'));
    target = Math.max(-1, Math.min(1, target + dir * dt * 2.3));
    game.step(dt, target);
    if (Math.abs(game.lean) > .12) facing = Math.sign(game.lean);
    if (game.stars !== stars) pickup = time;
    if (game.crashed) {
      mode = 'over';
      held.clear();
      best = Math.max(best, game.score);
      try { localStorage.setItem('surf-cat-best', best); } catch {}
    }
  }
  const changed = mode !== canvas.dataset.mode;
  if (changed) canvas.dataset.mode = mode;
  if (changed || mode === 'surf' || (mode === 'ready' && !reduced.matches)) render();
  requestAnimationFrame(frame);
}

Promise.all(['dusk', 'cape0', 'cape1', 'logo', 'mango', 'reef', 'star', 'type'].map(name => {
  const image = art[name] = new Image();
  image.src = name + '.png';
  return image.decode();
})).then(() => {
  resize();
  window.onresize = resize;
  requestAnimationFrame(frame);
});
