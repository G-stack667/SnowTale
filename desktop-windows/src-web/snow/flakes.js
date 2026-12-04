export class SnowField {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.flakes = [];
    this.paused = false;
    this.settings = {
      count: 260,
      size: 2.4,
      wind: 0,
    };
    this.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.syncCount();
  }

  resize() {
    const { innerWidth: width, innerHeight: height } = window;
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.width = width;
    this.height = height;
  }

  setSetting(key, value) {
    this.settings[key] = Number(value);
    if (key === "count") this.syncCount();
  }

  syncCount() {
    const target = this.settings.count;
    while (this.flakes.length < target) this.flakes.push(this.createFlake(true));
    if (this.flakes.length > target) this.flakes.length = target;
  }

  createFlake(anywhere = false) {
    return {
      x: Math.random() * this.width,
      y: anywhere ? Math.random() * this.height : -10 - Math.random() * 40,
      radius: this.settings.size * (0.45 + Math.random() * 0.85),
      speed: 0.65 + Math.random() * 1.35,
      drift: Math.random() * Math.PI * 2,
      opacity: 0.45 + Math.random() * 0.55,
    };
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  update(delta) {
    if (this.paused) return;

    const wind = this.settings.wind / 100;
    for (const flake of this.flakes) {
      flake.drift += delta * 0.0018;
      flake.y += flake.speed * delta * 0.09;
      flake.x += Math.sin(flake.drift) * 0.35 + wind * 0.9;

      if (flake.y > this.height + 12) Object.assign(flake, this.createFlake());
      if (flake.x < -16) flake.x = this.width + 12;
      if (flake.x > this.width + 16) flake.x = -12;
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    for (const flake of this.flakes) {
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${flake.opacity})`;
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  frame(previous = performance.now()) {
    const now = performance.now();
    this.update(now - previous);
    this.draw();
    requestAnimationFrame(() => this.frame(now));
  }
}
