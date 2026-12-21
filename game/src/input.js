// input.js — named actions from keyboard and mouse. Gameplay reads actions,
// never raw key codes, so bindings stay data and the board can list them.

export const BINDINGS = [
  ["W / S", "throttle up / down"],
  ["↑ / ↓", "pitch nose up / down"],
  ["A / D or ← / →", "bank left / right"],
  ["Q / E", "rudder"],
  ["SPACE or B", "fire de-ice boots"],
  ["C", "chase / cockpit camera"],
  ["P", "pause"], ["R", "restart sortie"], ["ENTER", "launch / confirm"],
  ["mouse drag", "steer (bank + pitch)"], ["mouse wheel", "throttle"],
];

export function newInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { down: false, dx: 0, dy: 0, wheel: 0, x: 0, y: 0, clicked: false };
  addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("pointerdown", (e) => {
    mouse.down = true; mouse.clicked = true;
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width * canvas.width;
    mouse.y = (e.clientY - r.top) / r.height * canvas.height;
  });
  addEventListener("pointerup", () => { mouse.down = false; mouse.dx = 0; mouse.dy = 0; });
  canvas.addEventListener("pointermove", (e) => {
    if (!mouse.down) return;
    mouse.dx = clampAxis(e.movementX / 14);
    mouse.dy = clampAxis(e.movementY / 14);
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    mouse.wheel += e.deltaY < 0 ? 0.08 : -0.08;
  }, { passive: false });

  const held = (...codes) => codes.some((c) => keys.has(c));
  return {
    mouse,
    takePressed(code) { const had = pressed.has(code); pressed.delete(code); return had; },
    clearFrame() { pressed.clear(); mouse.clicked = false; mouse.wheel = 0; },
    controls() {
      return {
        throttleDelta: (held("KeyW") ? 1 : 0) - (held("KeyS") ? 1 : 0) + mouse.wheel * 6,
        pitch: (held("ArrowUp") ? 1 : 0) - (held("ArrowDown") ? 1 : 0) - mouse.dy,
        roll: (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0) + mouse.dx,
        yaw: (held("KeyE") ? 1 : 0) - (held("KeyQ") ? 1 : 0),
      };
    },
  };
}

function clampAxis(v) { return Math.max(-1, Math.min(1, v)); }
