// input.js — keyboard and mouse, translated into pilot intent.
// Stick: arrows or A/D roll, up/down pitch (pull = climb). Throttle W/S or Shift/Ctrl.

export class PilotInput {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseSteer = false;
    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.throttleTarget = 0.55;
    this.clicks = [];
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (!this.keys.has(key)) this.pressed.add(key);
      this.keys.add(key);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left) / rect.width;
      this.mouseY = (event.clientY - rect.top) / rect.height;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (event.clientX - rect.left) / rect.width * canvas.width,
        y: (event.clientY - rect.top) / rect.height * canvas.height,
      });
    });
    canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.throttleTarget = clamp01(this.throttleTarget - Math.sign(event.deltaY) * 0.06);
    }, { passive: false });
  }

  down(...names) { return names.some((name) => this.keys.has(name)); }

  takePressed(name) {
    if (!this.pressed.has(name)) return false;
    this.pressed.delete(name);
    return true;
  }

  takeClick() { return this.clicks.shift() || null; }

  endFrame() { this.pressed.clear(); }

  // Fold keys and mouse into the controls the flight model reads.
  readControls(plane, dt) {
    if (this.down('w', 'shift')) this.throttleTarget = clamp01(this.throttleTarget + dt * 0.5);
    if (this.down('s', 'control')) this.throttleTarget = clamp01(this.throttleTarget - dt * 0.5);
    if (this.takePressed('0')) this.throttleTarget = 0;
    if (this.takePressed('9')) this.throttleTarget = 1;

    let roll = 0;
    if (this.down('a', 'arrowleft')) roll -= 1;
    if (this.down('d', 'arrowright')) roll += 1;
    let pitch = 0;
    if (this.down('arrowup')) pitch += 1;    // pull back, climb
    if (this.down('arrowdown')) pitch -= 1;
    if (this.mouseSteer) {
      roll += clampUnit((this.mouseX - 0.5) * 2.6);
      pitch += clampUnit((0.5 - this.mouseY) * 2.4);
    }
    let yaw = 0;
    if (this.down('q')) yaw -= 1;
    if (this.down('e')) yaw += 1;
    return {
      throttleTarget: this.throttleTarget,
      roll: clampUnit(roll),
      pitch: clampUnit(pitch),
      yaw,
      scoop: this.down('b'),
      brake: this.down(' '),
    };
  }
}

export function clamp01(value) { return Math.max(0, Math.min(1, value)); }
export function clampUnit(value) { return Math.max(-1, Math.min(1, value)); }
