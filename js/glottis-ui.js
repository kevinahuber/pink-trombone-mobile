// glottis-ui.js
// Pitch keyboard rendering and touch interaction

const PALE_PINK = '#FFEEF5';

export class GlottisUI {
  constructor(ctx) {
    this.ctx = ctx;
    this.x = 240;
    this.y = 530;
    this.keyboardTop = 500;
    this.keyboardLeft = 0;
    this.keyboardWidth = 600;
    this.keyboardHeight = 100;
    this.semitones = 20;
    this.baseNote = 87.3071;
    this.marks = [0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0];

    this.isTouched = false;
    this.touch = 0;
    this.UIFrequency = 140;
    this.UITenseness = 0.6;
    this.loudness = 1;
    this.smoothFrequency = 140;
    this.intensity = 0;
  }

  drawKeyboard() {
    const ctx = this.ctx;
    ctx.strokeStyle = PALE_PINK;
    ctx.fillStyle = PALE_PINK;
    ctx.globalAlpha = 1.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    this.drawBar(0.0, 0.4, 8);
    ctx.globalAlpha = 0.7;
    this.drawBar(0.52, 0.72, 8);

    ctx.strokeStyle = 'orchid';
    ctx.fillStyle = 'orchid';
    for (let i = 0; i < this.semitones; i++) {
      const keyWidth = this.keyboardWidth / this.semitones;
      const x = this.keyboardLeft + (i + 0.5) * keyWidth;
      const y = this.keyboardTop;
      if (this.marks[(i + 3) % 12] === 1) {
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.4;
      } else {
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.2;
      }
      ctx.beginPath();
      ctx.moveTo(x, y + 9);
      ctx.lineTo(x, y + this.keyboardHeight * 0.4 - 9);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.moveTo(x, y + this.keyboardHeight * 0.52 + 6);
      ctx.lineTo(x, y + this.keyboardHeight * 0.72 - 6);
      ctx.stroke();
    }

    ctx.fillStyle = 'orchid';
    ctx.font = '17px Arial';
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.7;
    ctx.fillText('voicebox control', 300, 490);
    ctx.fillText('pitch', 300, 592);

    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = 'orchid';
    ctx.fillStyle = 'orchid';
    ctx.save();
    ctx.translate(410, 587);
    this.drawArrow(80, 2, 10);
    ctx.translate(-220, 0);
    ctx.rotate(Math.PI);
    this.drawArrow(80, 2, 10);
    ctx.restore();
    ctx.globalAlpha = 1.0;
  }

  drawBar(topFactor, bottomFactor, radius) {
    const ctx = this.ctx;
    ctx.lineWidth = radius * 2;
    ctx.beginPath();
    ctx.moveTo(this.keyboardLeft + radius, this.keyboardTop + topFactor * this.keyboardHeight + radius);
    ctx.lineTo(this.keyboardLeft + this.keyboardWidth - radius, this.keyboardTop + topFactor * this.keyboardHeight + radius);
    ctx.lineTo(this.keyboardLeft + this.keyboardWidth - radius, this.keyboardTop + bottomFactor * this.keyboardHeight - radius);
    ctx.lineTo(this.keyboardLeft + radius, this.keyboardTop + bottomFactor * this.keyboardHeight - radius);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  drawArrow(l, ahw, ahl) {
    const ctx = this.ctx;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-l, 0);
    ctx.lineTo(0, 0);
    ctx.lineTo(0, -ahw);
    ctx.lineTo(ahl, 0);
    ctx.lineTo(0, ahw);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  drawPitchControl() {
    const w = 9;
    const h = 15;
    if (this.x) {
      this.ctx.lineWidth = 4;
      this.ctx.strokeStyle = 'orchid';
      this.ctx.globalAlpha = 0.7;
      this.ctx.beginPath();
      this.ctx.moveTo(this.x - w, this.y - h);
      this.ctx.lineTo(this.x + w, this.y - h);
      this.ctx.lineTo(this.x + w, this.y + h);
      this.ctx.lineTo(this.x - w, this.y + h);
      this.ctx.closePath();
      this.ctx.stroke();
      this.ctx.globalAlpha = 0.15;
      this.ctx.fill();
      this.ctx.globalAlpha = 1.0;
    }
  }

  handleTouches(touches) {
    if (this.touch !== 0 && !this.touch.alive) this.touch = 0;

    if (this.touch === 0) {
      for (let j = 0; j < touches.length; j++) {
        const touch = touches[j];
        if (!touch.alive) continue;
        if (touch.y < this.keyboardTop) continue;
        this.touch = touch;
      }
    }

    if (this.touch !== 0) {
      let localY = this.touch.y - this.keyboardTop - 10;
      const localX = this.touch.x - this.keyboardLeft;
      localY = Math.max(0, Math.min(this.keyboardHeight - 26, localY));
      const semitone = this.semitones * localX / this.keyboardWidth + 0.5;
      this.UIFrequency = this.baseNote * Math.pow(2, semitone / 12);
      if (this.intensity === 0) this.smoothFrequency = this.UIFrequency;
      const t = Math.max(0, Math.min(1, 1 - localY / (this.keyboardHeight - 28)));
      this.UITenseness = 1 - Math.cos(t * Math.PI * 0.5);
      this.loudness = Math.pow(this.UITenseness, 0.25);
      this.x = this.touch.x;
      this.y = localY + this.keyboardTop + 10;
    }

    this.isTouched = (this.touch !== 0);
    return {
      frequency: this.UIFrequency,
      tenseness: this.UITenseness,
      loudness: this.loudness,
      isTouched: this.isTouched
    };
  }
}
