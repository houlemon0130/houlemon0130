const test = require('node:test');
const assert = require('node:assert/strict');
const Surf = require('../docs/surf.js');

test('opening guides the player, then a center reef ends an idle run', () => {
  const game = new Surf(() => 0.5);
  assert.ok(game.objects.some(obj => obj.d > 90));
  game.step(3, 0);
  assert.ok(game.distance > 30 && game.distance < 31);
  assert.equal(game.stars, 2);
  assert.equal(game.score, 80);
  assert.ok(game.objects.every(obj => obj.d > 0));
  game.step(2, 0);
  assert.equal(game.crashed, false);
  game.step(3, 0);
  assert.equal(game.crashed, true);
  const end = JSON.stringify(game);
  game.jump();
  game.step(1, 1);
  assert.equal(JSON.stringify(game), end);
});

test('steering eases into a turn and levels out at the boundary', () => {
  const game = new Surf(() => 0);
  game.step(0.1, 1);
  assert.ok(game.x > 0 && game.x < 1 && game.lean > 0 && game.lean <= 1);
  game.step(1, 1);
  assert.ok(game.x > 0.99 && game.x <= 1 && Math.abs(game.lean) < 0.01);
  game.step(0.1, -1);
  assert.ok(game.x < 0 && game.lean < 0 && game.lean >= -1);
});

test('a late jump clears the reef once, without a midair restart', () => {
  const game = new Surf(() => 0.5);
  game.step(6.1, 0);
  game.jump();
  game.step(0.4, 0);
  assert.ok(game.air > 0.99 && game.air <= 1);
  assert.equal(game.crashed, false);
  assert.ok(game.objects.some(obj => obj.type === 'rock' && obj.d < 0));
  game.jump();
  game.step(0.4, 0);
  assert.equal(game.air, 0);
  game.step(0.2, 0);
  assert.ok(game.objects.every(obj => obj.d > -8));
  game.jump();
  game.step(0.1, 0);
  assert.ok(game.air > 0);
});

test('landing allows another jump on the same frame at 120 Hz', () => {
  const game = new Surf(() => 0.5);
  game.jump();
  for (let i = 0; i < 96; i++) game.step(1 / 120, 0);
  assert.equal(game.air, 0);
  game.jump();
  game.step(1 / 120, 0);
  assert.ok(game.air > 0);
});

test('no fixed position avoids the reef cycle, even at the edges', () => {
  for (let i = -100; i <= 100; i++) {
    const game = new Surf(() => 0.99);
    game.step(18, i / 100);
    assert.equal(game.crashed, true, 'x = ' + i / 100);
  }
});

test('every star is reachable without jumping, including at top speed', () => {
  let seed = 123;
  for (const random of [() => 0, () => 0.999, () => (seed = seed * 16807 % 2147483647) / 2147483647]) {
    const game = new Surf(random);
    let collected = 0;
    for (let frame = 0; frame < 3600; frame++) {
      const star = game.objects.find(obj => obj.type === 'star');
      const before = game.distance;
      game.step(1 / 30, star.x);
      if (star.d <= 0) collected++;
      assert.equal(game.crashed, false);
      assert.equal(game.stars, collected);
      assert.ok(game.objects.length < 32);
      if (before > 900) assert.ok(Math.abs((game.distance - before) * 30 - 19) < 1e-8);
    }
    assert.ok(game.distance > 1900 && collected > 100);
  }
});

test('jumping on the warning clears each oncoming rock even at top speed', () => {
  const game = new Surf(() => .49);
  let warnings = 0;
  for (let frame = 0; frame < 3600; frame++) {
    if (game.objects.some(o => game.danger(o))) {
      warnings++;
      game.jump();
      assert.ok(!game.objects.some(o => game.danger(o)));
    }
    game.step(1 / 30, 0);
    assert.equal(game.crashed, false);
  }
  assert.ok(warnings > 12 && game.speed === 19);
});
