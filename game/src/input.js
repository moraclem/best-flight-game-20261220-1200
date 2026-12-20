// Named flight actions from keyboard and mouse; the model reads actions,
// never raw keys, so bindings stay in one place.
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0.5, y: 0.5, down: false };
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!held.has(k)) pressed.add(k);
    held.add(k);
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => held.delete(e.key.toLowerCase()));
  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
  });
  canvas.addEventListener("mousedown", () => { mouse.down = true; pressed.add("mouse"); });
  canvas.addEventListener("wheel", (e) => {
    throttle = clamp(throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
    e.preventDefault();
  }, { passive: false });
  window.addEventListener("mouseup", () => { mouse.down = false; });
  let throttle = 0.72;
  return {
    readFlightActions(dt) {
      if (held.has("shift")) throttle = Math.min(1, throttle + dt * 0.55);
      if (held.has("control")) throttle = Math.max(0, throttle - dt * 0.55);
      if (held.has("pageup")) throttle = Math.min(1, throttle + dt * 0.8);
      if (held.has("pagedown")) throttle = Math.max(0, throttle - dt * 0.8);
      let roll = (held.has("d") || held.has("arrowright") ? 1 : 0) -
        (held.has("a") || held.has("arrowleft") ? 1 : 0);
      let pitch = (held.has("s") || held.has("arrowdown") ? 1 : 0) -
        (held.has("w") || held.has("arrowup") ? 1 : 0);
      if (mouse.down) {
        roll = (mouse.x - 0.5) * 2.4;
        pitch = (0.5 - mouse.y) * 2.0;
      }
      return { roll: clamp(roll, -1, 1), pitch: clamp(pitch, -1, 1), throttle };
    },
    wasPressed(key) { return pressed.has(key); },
    endFrame() { pressed.clear(); },
    setThrottle(v) { throttle = v; },
  };
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
