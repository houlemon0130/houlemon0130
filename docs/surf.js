class Surf {
  constructor(random = Math.random) {
    this.random = random;
    this.x = this.y = this.vx = this.lean = 0;
    this.vy = 78;
    this.time = 0;
    this.air = this.flight = this.cooldown = this.boost = this.invuln = 0;
    this.hearts = 2;
    this.fish = this.combo = this.comboTime = 0;
    this.shield = this.crashed = false;
    this.objects = [];
    this.add('island', 162, -162);
    this.add('rock', -84, -186);
    this.add('island', -211, 46);
    this.add('island', 223, 173);
    this.add('rock', 111, 19);
    this.add('rock', -57, 97);
    this.add('log', -160, 214);
    this.add('log', -109, -55);
    this.add('rock', 252, -45);
    this.trail(0, 48, [0, 10, 30, 55, 72]);
    this.add('boost', 78, 228);
    this.add('ramp', -94, 165);

    this.add('rock', 152, 292);
    this.add('island', -226, 368);
    this.add('log', -81, 329);
    this.add('rock', 0, 413);
    this.add('ramp', 78, 367);
    this.add('island', 224, 489);
    this.trail(-78, 427, [0, -19, -28, -22, -6]);
    this.add('rock', 60, 538);
    this.add('boost', -63, 609);
    this.add('log', -193, 622);
    this.add('rock', 209, 653);
    this.add('rock', -96, 716);
    this.trail(117, 688, [0, -18, -28, -26, -12]);
    this.add('island', -232, 811);
    this.add('log', 0, 831);
    this.add('rock', 219, 893);
    this.add('ramp', -101, 910);
    if (random() < .5) {
      for (const obj of this.objects) obj.x = -obj.x;
    }

    this.next = -240;
    this.fill();
  }

  get distance() { return Math.floor(this.y / 8); }
  get score() { return this.distance + this.fish * 25; }

  add(type, x, y) {
    this.objects.push({ type, x, y });
  }

  trail(x, y, offsets) {
    offsets.forEach((dx, i) => this.add('fish', x + dx, y + i * 36));
  }

  fill() {
    // At full turn |vx/vy| <= 4/3. Even after 870 px of travel each
    // strip still covers the camera and at least 540 px on either side.
    while (this.next < this.y + 510) {
      const y = this.next;
      this.next += 120;
      const offset = y < 960 ? 0 : this.random() * 300;
      const start = Math.floor((this.x - 1800 - offset) / 300) * 300 + offset;
      for (let left = start; left < this.x + 1800; left += 300) {
        if (y < 960 && left >= -300 && left < 300) continue;
        const x = left + 50 + this.random() * 200;
        const roll = this.random();
        const type = roll < .18 ? 'island' : roll < .49 ? 'log' : 'rock';
        const row = y + 46 + this.random() * 28;
        if (type === 'log' && y >= 960) {
          const center = Math.max(left + 76, Math.min(left + 224, x));
          this.objects.push({type, x: center, y: row, center});
        } else {
          this.add(type, x, row);
        }

        const side = x < left + 150 ? 1 : -1;
        const path = left + 150 + side * (65 + this.random() * 35);
        const item = this.random();
        if (item < .28) this.trail(path, y + 24, [-15 * side, 0, 9 * side]);
        else if (item < .38) this.add('boost', path, y + 60);
        else if (item < .48) this.add('ramp', path, y + 60);
      }
    }
  }

  jump() {
    if (!this.crashed && !this.cooldown) this.takeoff();
  }

  takeoff() {
    this.flight = .65;
    this.cooldown = 1.6;
  }

  // Ellipse radii include the board, with a little forgiveness at the edges.
  static radii = {
    rock: [24, 18], log: [29, 13], island: [45, 28],
    fish: [20, 17], ramp: [30, 20], boost: [23, 20],
  };

  contact() {
    for (let i = this.objects.length - 1; i >= 0; i--) {
      const obj = this.objects[i];
      if (obj.center !== undefined) obj.x = obj.center + 26 * Math.sin(this.time * 1.85 + obj.y);
      const dy = obj.y - this.y;
      if (dy < -240) {
        this.objects.splice(i, 1);
        continue;
      }
      if (Math.abs(dy) > 28 || Math.abs(obj.x - this.x) > 45) continue;
      const [rx, ry] = Surf.radii[obj.type];
      if (((obj.x - this.x) / rx) ** 2 + (dy / ry) ** 2 > 1) continue;

      if (obj.type === 'fish') {
        this.fish++;
        this.combo++;
        this.comboTime = 3;
        if (this.combo % 5 === 0) this.shield = true;
      } else if (obj.type === 'boost') {
        this.boost = 1.8;
      } else if (obj.type === 'ramp') {
        if (this.flight) continue;
        this.takeoff();
      } else {
        if (this.flight || this.invuln) continue;
        this.combo = this.comboTime = 0;
        this.invuln = 1.5;
        if (this.shield) this.shield = false;
        else if (--this.hearts === 0) this.crashed = true;
        if (this.crashed) return;
        continue;
      }
      this.objects.splice(i, 1);
    }
  }

  step(dt, steer = 0) {
    const target = Math.max(-1, Math.min(1, steer));
    while (dt > 1e-9 && !this.crashed) {
      const t = Math.min(dt, 1 / 120);
      dt -= t;
      this.time += t;
      this.lean += (target - this.lean) * (1 - Math.exp(-10 * t));
      const speed = Math.min(130, 78 + this.y / 100) * (this.boost ? 1.48 : 1);
      this.vx = speed * .8 * this.lean;
      this.vy = Math.sqrt(speed ** 2 - this.vx ** 2);
      this.x += this.vx * t;
      this.y += this.vy * t;

      const tick = time => time > t + 1e-9 ? time - t : 0;
      this.flight = tick(this.flight);
      this.cooldown = tick(this.cooldown);
      this.boost = tick(this.boost);
      this.invuln = tick(this.invuln);
      this.comboTime = tick(this.comboTime);
      if (!this.comboTime) this.combo = 0;
      const phase = this.flight / .65;
      this.air = 4 * phase * (1 - phase);
      this.fill();
      this.contact();
    }
  }
}

if (typeof module !== 'undefined') module.exports = Surf;
