// tract-ui.js
// Tract visualization and touch interaction
// Ported from original TractUI + Tract touch handling

const PALE_PINK = '#FFEEF5';

export class TractUI {
  constructor(ctx, tractConfig) {
    this.ctx = ctx;
    this.originX = 340;
    this.originY = 449;
    this.radius = 298;
    this.scale = 60;
    this.tongueIndex = 12.9;
    this.tongueDiameter = 2.43;
    this.innerTongueControlRadius = 2.05;
    this.outerTongueControlRadius = 3.5;
    this.tongueTouch = 0;
    this.angleScale = 0.64;
    this.angleOffset = -0.24;
    this.noseOffset = 0.8;
    this.gridOffset = 1.7;
    this.fillColour = 'pink';
    this.lineColour = '#C070C6';

    this.n = tractConfig.n;
    this.bladeStart = tractConfig.bladeStart;
    this.tipStart = tractConfig.tipStart;
    this.lipStart = tractConfig.lipStart;
    this.noseStart = tractConfig.noseStart;
    this.noseLength = tractConfig.noseLength;

    this.tongueLowerIndexBound = this.bladeStart + 2;
    this.tongueUpperIndexBound = this.tipStart - 3;
    this.tongueIndexCentre = 0.5 * (this.tongueLowerIndexBound + this.tongueUpperIndexBound);

    this.diameter = new Float64Array(this.n);
    this.restDiameter = new Float64Array(this.n);
    this.targetDiameter = new Float64Array(this.n);
    this.noseDiameter = new Float64Array(this.noseLength);
    this.maxAmplitude = new Float64Array(this.n);
    this.noseMaxAmplitude = new Float64Array(this.noseLength);

    for (let i = 0; i < this.n; i++) {
      let d = 0;
      if (i < 7 * this.n / 44 - 0.5) d = 0.6;
      else if (i < 12 * this.n / 44) d = 1.1;
      else d = 1.5;
      this.diameter[i] = this.restDiameter[i] = this.targetDiameter[i] = d;
    }
    for (let i = 0; i < this.noseLength; i++) {
      const dd = 2 * (i / this.noseLength);
      if (dd < 1) this.noseDiameter[i] = 0.4 + 1.6 * dd;
      else this.noseDiameter[i] = 0.5 + 1.5 * (2 - dd);
      this.noseDiameter[i] = Math.min(this.noseDiameter[i], 1.9);
    }

    this.setRestDiameter();
    for (let i = 0; i < this.n; i++) {
      this.diameter[i] = this.targetDiameter[i] = this.restDiameter[i];
    }

    this.time = 0;
  }

  _getAngle(i) {
    return this.angleOffset + i * this.angleScale * Math.PI / (this.lipStart - 1);
  }

  _getWobble(i) {
    const wobble = (this.maxAmplitude[this.n - 1] + this.noseMaxAmplitude[this.noseLength - 1]);
    return wobble * 0.03 * Math.sin(2 * i - 50 * this.time) * i / this.n;
  }

  _getXY(i, d, withWobble = true) {
    let angle = this._getAngle(i);
    let wobble = 0;
    if (withWobble) wobble = this._getWobble(i);
    angle += wobble;
    const r = this.radius - this.scale * d + 100 * wobble;
    return {
      x: this.originX - r * Math.cos(angle),
      y: this.originY - r * Math.sin(angle)
    };
  }

  moveTo(i, d) {
    const p = this._getXY(i, d);
    this.ctx.moveTo(p.x, p.y);
  }

  lineTo(i, d) {
    const p = this._getXY(i, d);
    this.ctx.lineTo(p.x, p.y);
  }

  drawText(i, d, text) {
    const angle = this._getAngle(i);
    const r = this.radius - this.scale * d;
    this.ctx.save();
    this.ctx.translate(this.originX - r * Math.cos(angle), this.originY - r * Math.sin(angle) + 2);
    this.ctx.rotate(angle - Math.PI / 2);
    this.ctx.fillText(text, 0, 0);
    this.ctx.restore();
  }

  drawTextStraight(i, d, text) {
    const angle = this._getAngle(i);
    const r = this.radius - this.scale * d;
    this.ctx.save();
    this.ctx.translate(this.originX - r * Math.cos(angle), this.originY - r * Math.sin(angle) + 2);
    this.ctx.fillText(text, 0, 0);
    this.ctx.restore();
  }

  drawCircle(i, d, radius) {
    const angle = this._getAngle(i);
    const r = this.radius - this.scale * d;
    this.ctx.beginPath();
    this.ctx.arc(this.originX - r * Math.cos(angle), this.originY - r * Math.sin(angle), radius, 0, 2 * Math.PI);
    this.ctx.fill();
  }

  getIndex(x, y) {
    const xx = x - this.originX;
    const yy = y - this.originY;
    let angle = Math.atan2(yy, xx);
    while (angle > 0) angle -= 2 * Math.PI;
    return (Math.PI + angle - this.angleOffset) * (this.lipStart - 1) / (this.angleScale * Math.PI);
  }

  getDiameter(x, y) {
    const xx = x - this.originX;
    const yy = y - this.originY;
    return (this.radius - Math.sqrt(xx * xx + yy * yy)) / this.scale;
  }

  draw(time) {
    this.time = time;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';

    this.drawTongueControl();
    const velum = this.noseDiameter[0];
    const velumAngle = velum * 4;

    // Filled oral cavity
    this.ctx.beginPath();
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = this.fillColour;
    this.ctx.fillStyle = this.fillColour;
    this.moveTo(1, 0);
    for (let i = 1; i < this.n; i++) this.lineTo(i, this.diameter[i]);
    for (let i = this.n - 1; i >= 2; i--) this.lineTo(i, 0);
    this.ctx.closePath();
    this.ctx.stroke();
    this.ctx.fill();

    // Filled nasal cavity
    this.ctx.beginPath();
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = this.fillColour;
    this.ctx.fillStyle = this.fillColour;
    this.moveTo(this.noseStart, -this.noseOffset);
    for (let i = 1; i < this.noseLength; i++)
      this.lineTo(i + this.noseStart, -this.noseOffset - this.noseDiameter[i] * 0.9);
    for (let i = this.noseLength - 1; i >= 1; i--)
      this.lineTo(i + this.noseStart, -this.noseOffset);
    this.ctx.closePath();
    this.ctx.fill();

    // Velum triangle
    this.ctx.beginPath();
    this.ctx.lineWidth = 2;
    this.ctx.strokeStyle = this.fillColour;
    this.ctx.fillStyle = this.fillColour;
    this.moveTo(this.noseStart - 2, 0);
    this.lineTo(this.noseStart, -this.noseOffset);
    this.lineTo(this.noseStart + velumAngle, -this.noseOffset);
    this.lineTo(this.noseStart + velumAngle - 2, 0);
    this.ctx.closePath();
    this.ctx.stroke();
    this.ctx.fill();

    // Text labels
    this.ctx.fillStyle = 'white';
    this.ctx.font = '20px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.globalAlpha = 1.0;
    this.drawText(this.n * 0.10, 0.425, 'throat');
    this.drawText(this.n * 0.71, -1.8, 'nasal');
    this.drawText(this.n * 0.71, -1.3, 'cavity');
    this.ctx.font = '22px Arial';
    this.drawText(this.n * 0.6, 0.9, 'oral');
    this.drawText(this.n * 0.7, 0.9, 'cavity');

    // Amplitudes
    this.drawAmplitudes();

    // Oral contour lines
    this.ctx.beginPath();
    this.ctx.lineWidth = 5;
    this.ctx.strokeStyle = this.lineColour;
    this.ctx.lineJoin = 'round';
    this.ctx.lineCap = 'round';
    this.moveTo(1, this.diameter[0]);
    for (let i = 2; i < this.n; i++) this.lineTo(i, this.diameter[i]);
    this.moveTo(1, 0);
    for (let i = 2; i <= this.noseStart - 2; i++) this.lineTo(i, 0);
    this.moveTo(this.noseStart + velumAngle - 2, 0);
    for (let i = this.noseStart + Math.ceil(velumAngle) - 2; i < this.n; i++)
      this.lineTo(i, 0);
    this.ctx.stroke();

    // Nose contour lines
    this.ctx.beginPath();
    this.ctx.lineWidth = 5;
    this.ctx.strokeStyle = this.lineColour;
    this.ctx.lineJoin = 'round';
    this.moveTo(this.noseStart, -this.noseOffset);
    for (let i = 1; i < this.noseLength; i++)
      this.lineTo(i + this.noseStart, -this.noseOffset - this.noseDiameter[i] * 0.9);
    this.moveTo(this.noseStart + velumAngle, -this.noseOffset);
    for (let i = Math.ceil(velumAngle); i < this.noseLength; i++)
      this.lineTo(i + this.noseStart, -this.noseOffset);
    this.ctx.stroke();

    // Velum contour
    this.ctx.globalAlpha = velum * 5;
    this.ctx.beginPath();
    this.moveTo(this.noseStart - 2, 0);
    this.lineTo(this.noseStart, -this.noseOffset);
    this.moveTo(this.noseStart + velumAngle - 2, 0);
    this.lineTo(this.noseStart + velumAngle, -this.noseOffset);
    this.ctx.stroke();

    // Lip label
    this.ctx.fillStyle = 'orchid';
    this.ctx.font = '20px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.globalAlpha = 0.7;
    this.drawText(this.n * 0.95, 0.8 + 0.8 * this.diameter[this.n - 1], ' lip');
    this.ctx.globalAlpha = 1.0;

    // Background labels
    this.drawBackgroundLabels();
  }

  drawBackgroundLabels() {
    this.ctx.fillStyle = 'orchid';
    this.ctx.font = '20px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.globalAlpha = 0.7;
    this.drawText(this.n * 0.44, -0.28, 'soft');
    this.drawText(this.n * 0.51, -0.28, 'palate');
    this.drawText(this.n * 0.77, -0.28, 'hard');
    this.drawText(this.n * 0.84, -0.28, 'palate');
    this.drawText(this.n * 0.95, -0.28, ' lip');
    this.ctx.font = '17px Arial';
    this.drawTextStraight(this.n * 0.18, 3, ' tongue control');
    this.ctx.textAlign = 'left';
    this.drawText(this.n * 1.03, -1.07, 'nasals');
    this.drawText(this.n * 1.03, -0.28, 'stops');
    this.drawText(this.n * 1.03, 0.51, 'fricatives');
    this.ctx.strokeStyle = 'orchid';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.moveTo(this.n * 1.03, 0);
    this.lineTo(this.n * 1.07, 0);
    this.moveTo(this.n * 1.03, -this.noseOffset);
    this.lineTo(this.n * 1.07, -this.noseOffset);
    this.ctx.stroke();
    this.ctx.globalAlpha = 1.0;
  }

  drawAmplitudes() {
    this.ctx.strokeStyle = 'orchid';
    this.ctx.lineCap = 'butt';
    this.ctx.globalAlpha = 0.3;
    for (let i = 2; i < this.n - 1; i++) {
      this.ctx.beginPath();
      this.ctx.lineWidth = Math.sqrt(this.maxAmplitude[i]) * 3;
      this.moveTo(i, 0);
      this.lineTo(i, this.diameter[i]);
      this.ctx.stroke();
    }
    for (let i = 1; i < this.noseLength - 1; i++) {
      this.ctx.beginPath();
      this.ctx.lineWidth = Math.sqrt(this.noseMaxAmplitude[i]) * 3;
      this.moveTo(i + this.noseStart, -this.noseOffset);
      this.lineTo(i + this.noseStart, -this.noseOffset - this.noseDiameter[i] * 0.9);
      this.ctx.stroke();
    }
    this.ctx.globalAlpha = 1;
  }

  drawTongueControl() {
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.strokeStyle = PALE_PINK;
    this.ctx.fillStyle = PALE_PINK;
    this.ctx.globalAlpha = 1.0;
    this.ctx.beginPath();
    this.ctx.lineWidth = 45;
    this.moveTo(this.tongueLowerIndexBound, this.innerTongueControlRadius);
    for (let i = this.tongueLowerIndexBound + 1; i <= this.tongueUpperIndexBound; i++)
      this.lineTo(i, this.innerTongueControlRadius);
    this.lineTo(this.tongueIndexCentre, this.outerTongueControlRadius);
    this.ctx.closePath();
    this.ctx.stroke();
    this.ctx.fill();

    const a = this.innerTongueControlRadius;
    const c = this.outerTongueControlRadius;
    const b = 0.5 * (a + c);
    const r = 3;
    this.ctx.fillStyle = 'orchid';
    this.ctx.globalAlpha = 0.3;
    this.drawCircle(this.tongueIndexCentre, a, r);
    this.drawCircle(this.tongueIndexCentre - 4.25, a, r);
    this.drawCircle(this.tongueIndexCentre - 8.5, a, r);
    this.drawCircle(this.tongueIndexCentre + 4.25, a, r);
    this.drawCircle(this.tongueIndexCentre + 8.5, a, r);
    this.drawCircle(this.tongueIndexCentre - 6.1, b, r);
    this.drawCircle(this.tongueIndexCentre + 6.1, b, r);
    this.drawCircle(this.tongueIndexCentre, b, r);
    this.drawCircle(this.tongueIndexCentre, c, r);

    this.ctx.globalAlpha = 1.0;
    const angle = this.angleOffset + this.tongueIndex * this.angleScale * Math.PI / (this.lipStart - 1);
    const rad = this.radius - this.scale * this.tongueDiameter;
    const x = this.originX - rad * Math.cos(angle);
    const y = this.originY - rad * Math.sin(angle);
    this.ctx.lineWidth = 4;
    this.ctx.strokeStyle = 'orchid';
    this.ctx.globalAlpha = 0.7;
    this.ctx.beginPath();
    this.ctx.arc(x, y, 18, 0, 2 * Math.PI);
    this.ctx.stroke();
    this.ctx.globalAlpha = 0.15;
    this.ctx.fill();
    this.ctx.globalAlpha = 1.0;
  }

  setRestDiameter() {
    for (let i = this.bladeStart; i < this.lipStart; i++) {
      const t = 1.1 * Math.PI * (this.tongueIndex - i) / (this.tipStart - this.bladeStart);
      const fixedTongueDiameter = 2 + (this.tongueDiameter - 2) / 1.5;
      let curve = (1.5 - fixedTongueDiameter + this.gridOffset) * Math.cos(t);
      if (i === this.bladeStart - 2 || i === this.lipStart - 1) curve *= 0.8;
      if (i === this.bladeStart || i === this.lipStart - 2) curve *= 0.94;
      this.restDiameter[i] = 1.5 - curve;
    }
  }

  handleTouches(touches) {
    if (this.tongueTouch !== 0 && !this.tongueTouch.alive) this.tongueTouch = 0;

    if (this.tongueTouch === 0) {
      for (let j = 0; j < touches.length; j++) {
        const touch = touches[j];
        if (!touch.alive) continue;
        if (touch.fricativeIntensity === 1) continue;
        const index = this.getIndex(touch.x, touch.y);
        const diameter = this.getDiameter(touch.x, touch.y);
        if (index >= this.tongueLowerIndexBound - 4 && index <= this.tongueUpperIndexBound + 4 &&
            diameter >= this.innerTongueControlRadius - 0.5 &&
            diameter <= this.outerTongueControlRadius + 0.5) {
          this.tongueTouch = touch;
        }
      }
    }

    if (this.tongueTouch !== 0) {
      const index = this.getIndex(this.tongueTouch.x, this.tongueTouch.y);
      const diameter = this.getDiameter(this.tongueTouch.x, this.tongueTouch.y);
      const fromPoint = Math.pow(
        Math.max(0, Math.min(1, (this.outerTongueControlRadius - diameter) /
          (this.outerTongueControlRadius - this.innerTongueControlRadius))),
        0.58
      ) - 0.2 * ((() => {
        const f = Math.max(0, Math.min(1, (this.outerTongueControlRadius - diameter) /
          (this.outerTongueControlRadius - this.innerTongueControlRadius)));
        return f * f - f;
      })());
      this.tongueDiameter = Math.max(this.innerTongueControlRadius,
        Math.min(this.outerTongueControlRadius, diameter));
      const out = fromPoint * 0.5 * (this.tongueUpperIndexBound - this.tongueLowerIndexBound);
      this.tongueIndex = Math.max(this.tongueIndexCentre - out,
        Math.min(this.tongueIndexCentre + out, index));
    }

    this.setRestDiameter();
    for (let i = 0; i < this.n; i++)
      this.targetDiameter[i] = this.restDiameter[i];

    let velumTarget = 0.01;
    const constrictions = [];

    for (let j = 0; j < touches.length; j++) {
      const touch = touches[j];
      if (!touch.alive) continue;
      const index = this.getIndex(touch.x, touch.y);
      const diameter = this.getDiameter(touch.x, touch.y);

      if (index > this.noseStart && diameter < -this.noseOffset) {
        velumTarget = 0.4;
      }

      if (diameter < -0.85 - this.noseOffset) continue;
      let d = diameter - 0.3;
      if (d < 0) d = 0;

      let width = 2;
      if (index < 25) width = 10;
      else if (index >= this.tipStart) width = 5;
      else width = 10 - 5 * (index - 25) / (this.tipStart - 25);

      if (index >= 2 && index < this.n && d < 3) {
        const intIndex = Math.round(index);
        for (let i = -Math.ceil(width) - 1; i < width + 1; i++) {
          if (intIndex + i < 0 || intIndex + i >= this.n) continue;
          let relpos = Math.abs((intIndex + i) - index) - 0.5;
          let shrink;
          if (relpos <= 0) shrink = 0;
          else if (relpos > width) shrink = 1;
          else shrink = 0.5 * (1 - Math.cos(Math.PI * relpos / width));
          if (d < this.targetDiameter[intIndex + i]) {
            this.targetDiameter[intIndex + i] = d + (this.targetDiameter[intIndex + i] - d) * shrink;
          }
        }

        constrictions.push({
          index: index,
          diameter: d,
          fricativeIntensity: touch.fricativeIntensity
        });
      }
    }

    return { targetDiameter: this.targetDiameter, velumTarget, constrictions };
  }

  updateFromWorklet(data) {
    if (data.maxAmplitude) {
      for (let i = 0; i < this.n; i++) this.maxAmplitude[i] = data.maxAmplitude[i];
    }
    if (data.noseMaxAmplitude) {
      for (let i = 0; i < this.noseLength; i++) this.noseMaxAmplitude[i] = data.noseMaxAmplitude[i];
    }
    if (data.diameter) {
      for (let i = 0; i < this.n; i++) this.diameter[i] = data.diameter[i];
    }
    if (data.noseDiameter) {
      for (let i = 0; i < this.noseLength; i++) this.noseDiameter[i] = data.noseDiameter[i];
    }
  }
}
