const reefRadius = 0.155;

class Surf {
  constructor(random = Math.random) {
    this.random = random;
    this.x = this.lean = this.air = this.flight = 0;
    this.distance = this.stars = 0;
    this.crashed = false;
    this.objects = [
      { type: 'star', x: 0, d: 10 },
      { type: 'star', x: -0.08, d: 21 },
      { type: 'star', x: 0.1, d: 33 },
      { type: 'rock', x: -0.65, d: 33 },
      { type: 'star', x: 0.32, d: 48 },
      { type: 'rock', x: 0.9, d: 48 },
    ];
    this.next = 64;
    this.row = 0;
    this.fill();
  }

  get score() {
    return Math.floor(this.distance) + 25 * this.stars;
  }

  get speed() {
    return Math.min(19, 10 + this.distance / 100);
  }

  danger(obj) {
    return obj.type === 'rock' && obj.d > 0 && obj.d < this.speed * .68 &&
      Math.abs(obj.x - this.x) <= reefRadius && !this.flight;
  }

  fill() {
    if (this.next >= this.distance + 115) return;
    const lanes = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9];
    const pick = xs => xs[Math.floor(this.random() * xs.length)];
    while (this.next < this.distance + 115) {
      const d = this.next - this.distance;
      // Stride through all seven lanes, including both edges.
      const rock = lanes[(3 + this.row++ * 2) % lanes.length];
      let open = lanes.filter(x => Math.abs(x - rock) > 0.5);
      this.objects.push({ type: 'rock', x: rock, d });
      if (this.next > 100 && this.random() < 0.7) {
        const second = pick(open);
        this.objects.push({ type: 'rock', x: second, d });
        open = open.filter(x => Math.abs(x - second) > 0.5);
      }
      this.objects.push({ type: 'star', x: pick(open), d });
      this.next += 13 + this.random() * 5;
    }
  }

  jump() {
    if (!this.crashed && this.flight === 0) this.flight = 0.8;
  }

  step(dt, targetX) {
    const target = Math.max(-1, Math.min(1, targetX));
    while (dt > 0 && !this.crashed) {
      const t = Math.min(dt, 1 / 60);
      dt -= t;
      const turn = target - this.x;
      this.x += turn * (1 - Math.exp(-10 * t));
      this.lean += (Math.tanh(3 * turn) - this.lean) * (1 - Math.exp(-12 * t));
      this.flight -= t;
      if (this.flight < 1e-9) this.flight = 0;
      const phase = this.flight / 0.8;
      this.air = 4 * phase * (1 - phase);

      const travel = this.speed * t;
      this.distance += travel;
      this.objects = this.objects.filter(obj => {
        const ahead = obj.d > 0;
        obj.d -= travel;
        if (ahead && obj.d <= 0) {
          const gap = Math.abs(obj.x - this.x);
          if (obj.type === 'rock' && gap <= reefRadius && this.air < 0.12) this.crashed = true;
          if (obj.type === 'star' && gap <= 0.16) {
            this.stars++;
            return false;
          }
        }
        return obj.d > -8;
      });
      this.fill();
    }
  }
}

if (typeof module !== 'undefined') module.exports = Surf;
