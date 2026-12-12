// Keyboard and mouse, translated into intentions the game loop can read.

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.held = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.pointer = { x: -100, y: -100, down: false };
    this.fast = false;

    window.addEventListener('keydown', (event) => {
      if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.held.add(event.code);
      this.fast = event.shiftKey;
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
      this.fast = event.shiftKey;
    });
    window.addEventListener('blur', () => { this.held.clear(); this.fast = false; });

    canvas.addEventListener('pointermove', (event) => {
      this.pointer = { ...this.toView(event), down: this.pointer.down };
    });
    canvas.addEventListener('pointerdown', (event) => {
      const at = this.toView(event);
      this.pointer = { ...at, down: true };
      this.clicks.push(at);
    });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
  }

  toView(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.view.width,
      y: ((event.clientY - rect.top) / rect.height) * this.view.height,
    };
  }

  // The held direction, most recent key winning so corners feel responsive.
  direction() {
    let dx = 0, dy = 0;
    for (const code of this.held) {
      const dir = KEY_DIRS[code];
      if (dir) { dx = dir[0]; dy = dir[1]; }
    }
    return { dx, dy };
  }

  takePress(code) {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  takeClicks() {
    const clicks = this.clicks;
    this.clicks = [];
    return clicks;
  }

  endFrame() {
    this.pressed.clear();
  }
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
