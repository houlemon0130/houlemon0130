const test = require('node:test');
const assert = require('node:assert/strict');
const Surf = require('../docs/surf.js');

function seeded(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

function course(...objects) {
  const game = new Surf(seeded(123));
  game.objects = objects;
  return game;
}

test('opening shows both shores and a playable fish curve leading to a boost', () => {
  const game = new Surf(seeded(7));
  const view = game.objects.filter(o => Math.abs(o.x) < 320 && o.y >= -115 && o.y < 245);
  for (const sign of [-1, 1]) assert.ok(view.some(o => o.type === 'island' && o.x * sign > 0));
  for (const type of ['rock', 'log', 'boost', 'ramp']) assert.ok(view.some(o => o.type === type));
  const trail = view.filter(o => o.type === 'fish');
  assert.equal(trail.length, 5);
  assert.ok(trail.every(o => Math.abs(o.x) < 135));
  for (let i = 0; i < 100; i++) {
    const next = trail.find(o => o.y > game.y) || view.find(o => o.type === 'boost');
    game.step(1 / 30, (next.x - game.x) / 17);
  }
  assert.equal(game.fish, 5);
  assert.equal(game.combo, 5);
  assert.equal(game.shield, true);
  assert.ok(game.boost > 1 && game.vy > 110);
  assert.equal(game.hearts, 2);
  assert.equal(game.score, Math.floor(game.y / 8) + 125);
});

test('idle run loses two hearts in 8–15 seconds, then freezes until replaced', () => {
  for (const random of [() => 0, () => .999, seeded(17)]) {
    const game = new Surf(random);
    game.step(4, 0);
    assert.equal(game.hearts, 2);
    assert.equal(game.fish, 2);
    game.step(4, 0);
    assert.equal(game.hearts, 1);
    assert.equal(game.crashed, false);
    game.step(7, 0);
    assert.equal(game.hearts, 0);
    assert.equal(game.crashed, true);
    const end = JSON.stringify(game);
    game.jump();
    game.step(2, 1);
    assert.equal(JSON.stringify(game), end);
  }
});

test('steering is continuous and trades forward speed for lateral speed', () => {
  for (const sign of [-1, 1]) {
    const game = course();
    assert.equal(game.vy, 78);
    game.step(.05, sign);
    assert.ok(game.lean * sign > 0 && game.lean * sign < 1);
    game.step(5, sign * 2);
    assert.ok(game.x * sign > 300 && game.vx * sign > 60);
    assert.ok(game.vy > 0 && game.vy < 55 && Math.abs(game.lean) <= 1);
    game.step(.8, 0);
    assert.ok(Math.abs(game.vx) < .1 && game.vy > 78);
  }
});

test('manual jump clears a reef and unlocks exactly at the cooldown boundary', () => {
  const game = course({ type: 'rock', x: 0, y: 25 });
  game.jump();
  game.step(.325);
  assert.ok(game.air > .99 && game.air <= 1);
  game.jump();
  game.step(.325);
  assert.equal(game.air, 0);
  assert.equal(game.hearts, 2);
  game.jump();
  game.step(.95);
  assert.equal(game.air, 0);
  assert.equal(game.cooldown, 0);
  game.jump();
  game.step(.1);
  assert.ok(game.air > 0);
});

test('ramp launches during manual cooldown, boost expires and both are single use', () => {
  const game = course({ type: 'ramp', x: 0, y: 85 }, { type: 'boost', x: 0, y: 112 });
  game.jump();
  game.step(1.25);
  assert.ok(game.air > .5 && game.boost > 1 && game.vy > 110);
  assert.ok(game.objects.every(o => o.y > 112));
  game.step(2);
  assert.equal(game.air, 0);
  assert.equal(game.boost, 0);
  assert.ok(game.vy < 82);
});

test('shield absorbs a hit and invulnerability covers adjacent obstacles', () => {
  const game = course(...[20, 50, 80, 110, 140].map(y => ({ type: 'fish', x: 0, y })),
    { type: 'rock', x: 0, y: 180 }, { type: 'log', x: 0, y: 226 },
    { type: 'island', x: 0, y: 365 });
  game.step(3);
  assert.ok(game.invuln > 0);
  assert.equal(game.shield, false);
  assert.equal(game.hearts, 2);
  assert.equal(game.combo, 0);
  game.step(2);
  assert.equal(game.hearts, 1);
  assert.equal(game.fish, 5);
});

test('a long gap breaks the streak without losing collected fish', () => {
  const game = course(...[20, 50, 80, 110, 395].map(y => ({ type: 'fish', x: 0, y })));
  game.step(5);
  assert.equal(game.fish, 5);
  assert.equal(game.combo, 1);
  assert.equal(game.shield, false);
});

test('a large step catches a boosted log crossing but misses the island canopy and corners', () => {
  const game = course({ type: 'boost', x: 0, y: 5 }, { type: 'log', x: 0, y: 80 });
  game.step(1);
  assert.equal(game.hearts, 1);
  const island = course({ type: 'island', x: 39, y: 75 });
  island.step(.7);
  assert.equal(island.hearts, 2);
  island.step(.3);
  assert.equal(island.hearts, 1);
});

test('seeded simulation agrees at 30 and 120 Hz', () => {
  function simulate(hz) {
    const game = new Surf(seeded(765));
    for (const steer of [1, 1, .3, -.7, -1, 0]) {
      for (let i = 0; i < hz; i++) game.step(1 / hz, steer);
    }
    return game;
  }
  assert.equal(JSON.stringify(simulate(30)), JSON.stringify(simulate(120)));
});

test('long turns keep both sides populated, leave gaps and recycle old strips', () => {
  for (const random of [() => 0, () => .999, seeded(31)]) {
    const game = new Surf(random);
    game.invuln = 200;
    for (let i = 0; i < 140; i++) {
      game.step(1, i < 70 ? 1 : -1);
      assert.ok(game.objects.length < 400);
      assert.ok(game.objects.every(o => o.y >= game.y - 240));
      if (game.y < 1320) continue;
      const hazards = game.objects.filter(o => ['rock', 'log', 'island'].includes(o.type));
      for (let y = Math.ceil((game.y - 230) / 120) * 120; y < game.y + 510; y += 120) {
        const strip = hazards.filter(o => o.y >= y && o.y < y + 120);
        assert.ok(strip[0].x < game.x - 540 && strip.at(-1).x > game.x + 540);
        for (let j = 1; j < strip.length; j++) assert.ok(strip[j].x - strip[j - 1].x >= 99);
      }
    }
    assert.ok(game.distance > 1100);
    const speed = Math.hypot(game.vx, game.vy);
    assert.ok(Math.abs(speed - 130) < .001 || Math.abs(speed - 192.4) < .001);
  }
});

test('the opening can mirror and later logs drift within their corridors', () => {
  const left = new Surf(() => .3);
  const right = new Surf(() => .9);
  assert.equal(left.objects.find(o => o.type === 'boost').x, -right.objects.find(o => o.type === 'boost').x);
  left.invuln = 60;
  left.step(12);
  const log = left.objects.find(o => o.type === 'log' && o.center !== undefined && o.y > left.y);
  const before = log.x;
  left.step(.6);
  assert.notEqual(log.x, before);
  assert.ok(Math.abs(log.x - log.center) <= 26);
});
