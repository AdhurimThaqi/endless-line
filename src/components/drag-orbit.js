// drag-orbit: turns the entity with touch or mouse drag (3D fallback, F2).
// Own small component instead of an orbit-controls package with its own A-Frame version constraints.
// Horizontal drag spins around Y; vertical drag tilts towards the viewer, within limits.

export function registerDragOrbit(AFRAME) {
  if (AFRAME.components['drag-orbit']) return;
  const DEG = Math.PI / 180;

  AFRAME.registerComponent('drag-orbit', {
    schema: {
      speed: { default: 0.4 }, // degrees per pixel
      yaw: { default: 0 },
      tilt: { default: 0 },
      minTilt: { default: -10 },
      maxTilt: { default: 45 },
      enabled: { default: true }, // off while inspect mode is open
    },

    init() {
      this.yaw = this.data.yaw;
      this.tilt = this.data.tilt;
      this.pointer = null;
      this.onDown = this.onDown.bind(this);
      this.onMove = this.onMove.bind(this);
      this.onUp = this.onUp.bind(this);
      this.apply();

      const attach = () => {
        this.canvas = this.el.sceneEl.canvas;
        this.canvas.addEventListener('pointerdown', this.onDown);
        this.canvas.addEventListener('pointermove', this.onMove);
        this.canvas.addEventListener('pointerup', this.onUp);
        this.canvas.addEventListener('pointercancel', this.onUp);
      };
      if (this.el.sceneEl.canvas) attach();
      else this.el.sceneEl.addEventListener('render-target-loaded', attach, { once: true });
    },

    remove() {
      if (!this.canvas) return;
      this.canvas.removeEventListener('pointerdown', this.onDown);
      this.canvas.removeEventListener('pointermove', this.onMove);
      this.canvas.removeEventListener('pointerup', this.onUp);
      this.canvas.removeEventListener('pointercancel', this.onUp);
    },

    onDown(event) {
      if (this.pointer !== null || !this.data.enabled) return; // one finger only
      this.pointer = event.pointerId;
      this.last = { x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture?.(event.pointerId);
    },

    onMove(event) {
      if (event.pointerId !== this.pointer) return;
      const { speed, minTilt, maxTilt } = this.data;
      this.yaw += (event.clientX - this.last.x) * speed;
      this.tilt = Math.min(maxTilt, Math.max(minTilt, this.tilt + (event.clientY - this.last.y) * speed));
      this.last = { x: event.clientX, y: event.clientY };
      this.apply();
    },

    onUp(event) {
      if (event.pointerId === this.pointer) this.pointer = null;
    },

    apply() {
      // Euler order XYZ: spin around Y first, then tilt around the viewer's X axis.
      this.el.object3D.rotation.set(this.tilt * DEG, this.yaw * DEG, 0);
    },
  });
}
