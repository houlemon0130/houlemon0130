'use strict';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', {alpha: false});
const art = {};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const held = new Set();
const {round, sin, cos, abs, PI} = Math;
const ink = '#201e47', cream = '#fffbd7', gold = '#ffd547', mint = '#72ffd5';
const trail = [], spray = [];
let game = new Surf(), mode = 'surf', steer = 0, best = 0, facing = 1;
let width, height, mid, time = 0, last = 0, drag, audio;
let touch = matchMedia('(pointer: coarse)').matches;
let notice = '', noticeUntil = 0;
try { best = Number(localStorage.getItem('mango-lagoon-best')) || 0; } catch {}

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(round(x), round(y), round(w), round(h));
}

function sprite(image, x, y, scale = 1) {
  const w = round(image.width * scale), h = round(image.height * scale);
  ctx.drawImage(image, round(x - w / 2), round(y - h / 2), w, h);
}

function text(str, x, y, s = 1) {
  const start = round(x - (str.length * 6 - 1) * s / 2);
  for (let i = 0; i < str.length; i++) {
    ctx.drawImage(art.type, (str.charCodeAt(i) - 32) * 6, 0, 5, 7,
      start + i * 6 * s, round(y), 5 * s, 7 * s);
  }
}

function panel(x, y, w, h, color = ink) {
  rect(x - w / 2 + 3, y, w - 6, h, color);
  rect(x - w / 2 + 1, y + 1, w - 2, h - 2, color);
  rect(x - w / 2, y + 3, w, h - 6, color);
}

function badge(msg, x, y, s = 1, color = ink) {
  panel(x, y, (msg.length * 6 + 9) * s, 14 * s, color);
  text(msg, x, y + 3 * s, s);
}

function resize() {
  const aspect = canvas.clientWidth / canvas.clientHeight;
  width = canvas.width = Math.max(255, Math.min(940, round(360 * aspect)));
  height = canvas.height = round(width / aspect);
  mid = round(width / 2);
  ctx.imageSmoothingEnabled = false;
  render();
}

function sparkle(x, y, size) {
  rect(x - size, y, 2 * size + 1, 1, cream);
  rect(x, y - size, 1, 2 * size + 1, cream);
}

function ocean(ox, oy, t) {
  const tile = art.lagoon.width;
  for (let x = ox % tile - tile; x < width; x += tile) {
    for (let y = oy % tile - tile; y < height; y += tile) {
      ctx.drawImage(art.lagoon, x, y);
    }
  }
  for (let i = 0; i < 84; i++) {
    const x = (i * 127 + ox % 717 + 717) % 717;
    const y = (i * 317 + oy % 563 + 563) % 563;
    const a = sin(t * 2.5 + i * 53);
    if (a > .84) sparkle(x, y, a > .96 ? 2 : 1);
    else rect(x + a * 4, y, 4 + i % 9, 1, '#bcfffe60');
  }
  // Small schools below the surface move independently of the current.
  for (let i = 0; i < 4; i++) {
    const x = ((ox + i * 252 + 16 * t) % 854 + 854) % 854 - 70;
    const y = ((oy + 174 * i + t * 6) % 596 + 596) % 596 - 32;
    for (let j = 0; j < 6; j++) {
      const fx = x + 15 * sin(j * 2) + 3 * cos(j + t * 1.5);
      const fy = y + j * 6 + 2 * sin(j + t * 2);
      rect(fx, fy, 7, 2, '#073a793b');
      rect(fx - 2, fy + sin(t * 9 + j), 2, 2, '#073a793b');
    }
  }
}

function drawItem(item, x, y, t) {
  const bob = sin(t * 4 + item.x);
  switch (item.type) {
    case 'island':
      sprite(art.island, x, y - 18);
      break;
    case 'fish':
      rect(x - 7, y + 6, 15, 3, '#02579088');
      sprite(art.fish, x, y - 2 + 2 * bob, .93);
      if (bob > .42) sparkle(x + 8, y - 10, 2);
      break;
    case 'boost':
      panel(x, y - 17, 38, 35, '#00899caf');
      sprite(art.boost, x, y + 2 * sin(t * 7));
      break;
    default: {
      const rock = item.type === 'rock';
      panel(x, y + 2, rock ? 39 : 47, 11, '#18619299');
      for (let i = 0; i < 8; i++) {
        rect(x - 20 + i * 5 + bob, y + 11 + 2 * sin(t * 4 + i), 2 + i % 4, 1, '#befff2');
      }
      sprite(rock ? art.reef : art[item.type], x, y + (rock ? -3 : bob), .91);
    }
  }
}

function drawWake(t) {
  for (const p of trail) {
    const age = t - p.t;
    const side = 7 + age * 24;
    const x = p.x - game.x, y = p.y - game.y;
    rect(x - side, y - 1, side * 2, 3, '#80fff22a');
    for (const dir of [-1, 1]) {
      const dx = x + dir * (side + 2 * sin(p.t * 49));
      rect(dx - 2, y, 5, 2, age < .36 ? '#eaffec' : '#99fdf99a');
      rect(dx + dir * age * 12, y + 3, 2, 2, '#afffeeaa');
    }
  }
  }

function rider(t) {
  const g = game, scale = .78;
  const hover = 38 * g.air;
  drawWake(t);
  panel(0, -6, 20, 17, '#164e7773');
  if (g.shield) {
    ctx.fillStyle = '#a8fffb40';
    ctx.strokeStyle = '#baffea';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -10 - hover, 26 + sin(5*t), 0, PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, -hover + 1.2 * sin(t * 5));
  if (g.invuln && !reduced.matches && !g.crashed) ctx.globalAlpha = .7 + .25 * cos(t * 15);
  ctx.rotate(-g.lean * .71 + (g.crashed ? 1.5 : 0));
  sprite(art.board, 0, 3, scale * 1.19);
  ctx.rotate(g.lean * .57 + g.air * .18);
  ctx.scale(facing, 1);
  sprite(art.mango, 0, -17 * scale, scale);
  ctx.restore();
  if (g.cooldown > 0 && !g.air) {
    rect(-10, 26, 20, 2, ink);
    rect(-10, 26, 20 * (1 - g.cooldown / 1.6), 2, mint);
  }
  for (const drop of spray) {
    const age = t - drop.t;
    const x = drop.x - g.x + age * drop.vx;
    const y = drop.y - g.y + age * (drop.vy + age * 210);
    rect(x, y, 2, 2, drop.color);
  }
  if (noticeUntil > t && mode === 'surf') badge(notice, 0, -52 - hover - (noticeUntil - t) * 10);
}

function hud() {
  const s = width < 400 ? 1 : 2;
  panel(37, 9, 54, 24);
  for (let i = 0; i < 2; i++) {
    const x = 25 + 23 * i, color = i < game.hearts ? '#ff5363' : '#515176';
    for (const dir of [-1, 1]) rect(x + dir * 4 - 3, 14, 6, 3, color);
    for (let j = 0; j < 10; j++) {
      const radius = Math.min(8, 10 - j);
      rect(x - radius, 17 + j, radius * 2, 1, color);
    }
    if (i < game.hearts) rect(x - 5, 16, 3, 2, cream);
  }
  panel(width - 39, 9, 58, 24);
  sprite(art.fish, width - 56, 18, .71);
  text(String(game.fish), width - 33, 15);
  for (let i = 0; i < 5; i++) {
    rect(width - 62 + i * 10, 27, 8, 3, game.shield ? mint : i < game.combo % 5 ? gold : '#534d78');
  }
  badge(game.distance + 'M', mid, 8, s);
  if (game.boost) rect(mid - 24, s * 14 + 10, 48 * game.boost / 1.8, 3, mint);
}

function render() {
  const t = time;
  const px = mid + round(game.lean * Math.min(32, width * .064));
  const py = round(height * .32);
  const ox = px - round(game.x), oy = py - round(game.y);
  ocean(ox, oy, t);
  for (const o of game.objects) {
    const x = o.x + ox, y = o.y + oy;
    if (x > -65 && x < width + 65 && y > -60 && y < height + 85) drawItem(o, x, y, t);
  }
  ctx.save();
  ctx.translate(px, py);
  rider(t);
  ctx.restore();
  hud();
  if (mode === 'surf') {
    if (game.distance < 30) {
      const msg = touch ? 'DRAG TO STEER / TAP TO JUMP' : 'MOVE TO STEER / CLICK TO JUMP';
      badge(msg, mid, height - 23);
    }
    return;
  }
  const over = mode === 'over';
  const y = Math.min(height - 96, round(height * .61));
  if (over && height >= 295) sprite(art.logo, mid, y - 39, .83);
  panel(mid, y, 228, 86);
  text(over ? 'WIPEOUT!' : 'PAUSED', mid, y + 12, 2);
  text(over ? 'SCORE ' + game.score + '   BEST ' + best : 'COLLECT 5 FISH FOR A SHIELD', mid, y + 37);
  badge((touch ? 'TAP' : 'CLICK') + (over ? ' TO RETRY' : ' TO RESUME'), mid, y + 57, 1, '#b23f55');
}

function splash(n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * PI * 2;
    spray.push({x:game.x, y:game.y, t:time, vx:sin(a)*86, vy:cos(a)*65-44, color});
  }
}

function signal(message, color, pitch) {
  notice = message;
  noticeUntil = time + .6;
  splash(18, color);
  if (audio?.state !== 'running') return;
  const note = audio.createOscillator(), volume = audio.createGain(), now = audio.currentTime;
  note.type = 'triangle';
  note.frequency.setValueAtTime(pitch, now);
  note.frequency.exponentialRampToValueAtTime(pitch > 300 ? pitch * 1.55 : 60, now + .1);
  volume.gain.setValueAtTime(.08, now);
  volume.gain.exponentialRampToValueAtTime(.001, now + .14);
  note.connect(volume).connect(audio.destination);
  note.start();
  note.stop(now + .15);
}

function advance(dt) {
  const {hearts, fish, shield, boost, flight} = game;
  game.step(dt, steer);
  if (abs(game.lean) > .14) facing = Math.sign(game.lean);
  if (hearts > game.hearts) signal('-1', '#ff6164', 161);
  else if (game.shield !== shield) signal(shield ? 'SAVED!' : 'SHIELD!', mint, 775);
  else if (game.fish > fish) signal('+25', gold, 480 + game.combo % 5 * 65);
  else if (game.boost > boost) signal('TURBO!', mint, 570);
  else if (game.flight > flight) signal('AIR!', cream, 515);
  else if (flight && !game.flight) splash(12, cream);

  if (!game.flight && (!trail.length || time - trail.at(-1).t >= .012)) {
    trail.push({x:game.x, y:game.y, t:time});
    if (game.boost > 0) splash(1, mint);
  }
  while (trail.length && time - trail[0].t > .75) trail.shift();
  while (spray.length && time - spray[0].t > .42) spray.shift();
  if (game.crashed) {
    mode = 'over';
    held.clear();
    best = Math.max(best, game.score);
    try { localStorage.setItem('mango-lagoon-best', best); } catch {}
  }
}

function pause() {
  held.clear();
  drag = undefined;
  steer = 0;
  if (mode === 'surf') mode = 'paused';
}

function press() {
  if (window.AudioContext) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
  if (mode === 'over') {
    game = new Surf();
    steer = noticeUntil = 0;
    trail.length = spray.length = 0;
    facing = 1;
  } else if (mode === 'surf') {
    game.jump();
  }
  mode = 'surf';
}

function point(x) {
  const offset = (x - canvas.getBoundingClientRect().left) / canvas.clientWidth - .5;
  steer = Math.sign(offset) * Math.min(1, Math.max(0, abs(offset) - .038) * 3.4);
}

canvas.onpointerdown = e => {
  if (!width || e.button !== 0) return;
  if (!e.isPrimary) {
    if (drag && mode === 'surf') {
      press();
      drag.tap = false;
    }
    return;
  }
  touch = e.pointerType !== 'mouse';
  if (touch) {
    canvas.setPointerCapture(e.pointerId);
    drag = {x:e.clientX, tap:mode === 'surf'};
    if (drag.tap) return;
  }
  press();
  point(e.clientX);
};
canvas.onpointermove = e => {
  if (!width || !e.isPrimary || mode === 'over' || mode === 'paused') return;
  if (e.pointerType !== 'mouse') {
    if (!drag) return;
    if (abs(e.clientX - drag.x) > 5) drag.tap = false;
    if (drag.tap) return;
  }
  point(e.clientX);
};
canvas.onpointerup = e => {
  if (!e.isPrimary || !drag) return;
  if (drag.tap && mode === 'surf') press();
  drag = undefined;
  steer = 0;
};
canvas.onpointerleave = e => { if (e.pointerType === 'mouse') pause(); };
canvas.onpointercancel = pause;
window.onblur = pause;
document.onvisibilitychange = () => { if (document.hidden) pause(); };

window.onkeydown = e => {
  if (!width || !['ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Escape'].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (mode === 'paused') mode = 'surf';
    else pause();
  } else if (e.code === 'Space' || e.code === 'Enter') press();
  else if (mode !== 'over') {
    held.add(e.code);
    steer = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'));
    mode = 'surf';
  }
};
window.onkeyup = e => {
  if (held.delete(e.code)) steer = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'));
};

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (mode === 'surf') {
    time += dt;
    advance(dt);
  }
  const changed = mode !== canvas.dataset.mode;
  if (changed) canvas.dataset.mode = mode;
  if (changed || mode === 'surf') render();
  requestAnimationFrame(frame);
}

Promise.all(['mango','board','boost','ramp','log','reef','fish','island','lagoon','logo','type'].map(name => {
  const image = art[name] = new Image();
  image.src = name + '.png';
  return image.decode();
})).then(() => {
  resize();
  window.onresize = resize;
  requestAnimationFrame(frame);
});
