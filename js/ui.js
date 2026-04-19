// ui.js
// Touch event handling and normalization

export class UI {
  constructor(canvas) {
    this.canvas = canvas;
    this.touches = [];
    this.width = 600;
    this.topMargin = 5;
    this.leftMargin = 5;
    this.time = 0;

    this.onTouchChange = null; // callback

    canvas.addEventListener('touchstart', (e) => this.startTouches(e), { passive: false });
    canvas.addEventListener('touchmove', (e) => this.moveTouches(e), { passive: false });
    canvas.addEventListener('touchend', (e) => this.endTouches(e), { passive: false });
    canvas.addEventListener('touchcancel', (e) => this.endTouches(e), { passive: false });

    // Mouse support for desktop testing
    canvas.addEventListener('mousedown', (e) => this.startMouse(e));
    canvas.addEventListener('mousemove', (e) => this.moveMouse(e));
    canvas.addEventListener('mouseup', (e) => this.endMouse(e));

    this.mouseDown = false;
    this.mouseTouch = { alive: false, endTime: 0 };
  }

  setDimensions(width, leftMargin, topMargin) {
    this.width = width;
    this.leftMargin = leftMargin;
    this.topMargin = topMargin;
  }

  toCanvasCoords(pageX, pageY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (pageX - rect.left) / rect.width * 600,
      y: (pageY - rect.top) / rect.height * 600
    };
  }

  startTouches(event) {
    event.preventDefault();
    const changedTouches = event.changedTouches;
    for (let j = 0; j < changedTouches.length; j++) {
      const coords = this.toCanvasCoords(changedTouches[j].clientX, changedTouches[j].clientY);
      const touch = {
        startTime: this.time,
        endTime: 0,
        fricativeIntensity: 0,
        alive: true,
        id: changedTouches[j].identifier,
        x: coords.x,
        y: coords.y
      };
      this.touches.push(touch);
    }
    if (this.onTouchChange) this.onTouchChange();
  }

  getTouchById(id) {
    for (let j = 0; j < this.touches.length; j++) {
      if (this.touches[j].id === id && this.touches[j].alive) return this.touches[j];
    }
    return null;
  }

  moveTouches(event) {
    event.preventDefault();
    const changedTouches = event.changedTouches;
    for (let j = 0; j < changedTouches.length; j++) {
      const touch = this.getTouchById(changedTouches[j].identifier);
      if (touch) {
        const coords = this.toCanvasCoords(changedTouches[j].clientX, changedTouches[j].clientY);
        touch.x = coords.x;
        touch.y = coords.y;
      }
    }
    if (this.onTouchChange) this.onTouchChange();
  }

  endTouches(event) {
    event.preventDefault();
    const changedTouches = event.changedTouches;
    for (let j = 0; j < changedTouches.length; j++) {
      const touch = this.getTouchById(changedTouches[j].identifier);
      if (touch) {
        touch.alive = false;
        touch.endTime = this.time;
      }
    }
    if (this.onTouchChange) this.onTouchChange();
  }

  startMouse(event) {
    this.mouseDown = true;
    const coords = this.toCanvasCoords(event.clientX, event.clientY);
    const touch = {
      startTime: this.time,
      endTime: 0,
      fricativeIntensity: 0,
      alive: true,
      id: 'mouse' + Math.random(),
      x: coords.x,
      y: coords.y
    };
    this.mouseTouch = touch;
    this.touches.push(touch);
    if (this.onTouchChange) this.onTouchChange();
  }

  moveMouse(event) {
    if (!this.mouseTouch.alive) return;
    const coords = this.toCanvasCoords(event.clientX, event.clientY);
    this.mouseTouch.x = coords.x;
    this.mouseTouch.y = coords.y;
    if (this.onTouchChange) this.onTouchChange();
  }

  endMouse(event) {
    if (!this.mouseTouch.alive) return;
    this.mouseTouch.alive = false;
    this.mouseTouch.endTime = this.time;
    if (this.onTouchChange) this.onTouchChange();
  }

  updateTouches(time) {
    this.time = time;
    const fricativeAttackTime = 0.1;
    for (let j = this.touches.length - 1; j >= 0; j--) {
      const touch = this.touches[j];
      if (!touch.alive && time > touch.endTime + 1) {
        this.touches.splice(j, 1);
      } else if (touch.alive) {
        touch.fricativeIntensity = Math.max(0, Math.min(1, (time - touch.startTime) / fricativeAttackTime));
      } else {
        touch.fricativeIntensity = Math.max(0, Math.min(1, 1 - (time - touch.endTime) / fricativeAttackTime));
      }
    }
  }
}
