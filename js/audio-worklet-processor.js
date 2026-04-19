// audio-worklet-processor.js
// Pink Trombone DSP - runs on audio thread
// Ported from Neil Thapen's Pink Trombone v1.1

// === Math Utilities ===

function clamp(number, min, max) {
  if (number < min) return min;
  else if (number > max) return max;
  else return number;
}

function moveTowards(current, target, amountUp, amountDown) {
  if (amountDown === undefined) amountDown = amountUp;
  if (current < target) return Math.min(current + amountUp, target);
  else return Math.max(current - amountDown, target);
}

// === Simplex Noise ===
// Based on Stefan Gustavson's implementation, public domain

const noise = (function() {
  function Grad(x, y, z) {
    this.x = x; this.y = y; this.z = z;
  }
  Grad.prototype.dot2 = function(x, y) {
    return this.x * x + this.y * y;
  };

  const grad3 = [
    new Grad(1,1,0), new Grad(-1,1,0), new Grad(1,-1,0), new Grad(-1,-1,0),
    new Grad(1,0,1), new Grad(-1,0,1), new Grad(1,0,-1), new Grad(-1,0,-1),
    new Grad(0,1,1), new Grad(0,-1,1), new Grad(0,1,-1), new Grad(0,-1,-1)
  ];

  const p = [151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180];

  const perm = new Array(512);
  const gradP = new Array(512);

  function seed(s) {
    if (s > 0 && s < 1) s *= 65536;
    s = Math.floor(s);
    if (s < 256) s |= s << 8;
    for (let i = 0; i < 256; i++) {
      let v;
      if (i & 1) v = p[i] ^ (s & 255);
      else v = p[i] ^ ((s >> 8) & 255);
      perm[i] = perm[i + 256] = v;
      gradP[i] = gradP[i + 256] = grad3[v % 12];
    }
  }

  seed(Date.now());

  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;

  function simplex2(xin, yin) {
    let n0, n1, n2;
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - i + t;
    const y0 = yin - j + t;
    let i1, j1;
    if (x0 > y0) { i1 = 1; j1 = 0; }
    else { i1 = 0; j1 = 1; }
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    const gi0 = gradP[ii + perm[jj]];
    const gi1 = gradP[ii + i1 + perm[jj + j1]];
    const gi2 = gradP[ii + 1 + perm[jj + 1]];
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 < 0) n0 = 0;
    else { t0 *= t0; n0 = t0 * t0 * gi0.dot2(x0, y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 < 0) n1 = 0;
    else { t1 *= t1; n1 = t1 * t1 * gi1.dot2(x1, y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 < 0) n2 = 0;
    else { t2 *= t2; n2 = t2 * t2 * gi2.dot2(x2, y2); }
    return 70 * (n0 + n1 + n2);
  }

  function simplex1(x) {
    return simplex2(x * 1.2, -x * 0.7);
  }

  return { simplex1, simplex2, seed };
})();

// === Glottis (Voice Source) ===

const Glottis = {
  timeInWaveform: 0,
  oldFrequency: 140,
  newFrequency: 140,
  UIFrequency: 140,
  smoothFrequency: 140,
  oldTenseness: 0.6,
  newTenseness: 0.6,
  UITenseness: 0.6,
  totalTime: 0,
  vibratoAmount: 0.005,
  vibratoFrequency: 6,
  intensity: 0,
  loudness: 1,
  isTouched: false,
  autoWobble: false,
  alwaysVoice: true,
  alpha: 0,
  E0: 0,
  epsilon: 0,
  shift: 0,
  Delta: 0,
  Te: 0,
  omega: 0,
  waveformLength: 0,
  frequency: 140,
  Rd: 0,

  init(sampleRate) {
    this.sampleRate = sampleRate;
    this.setupWaveform(0);
  },

  runStep(lambda, noiseSource) {
    const timeStep = 1.0 / this.sampleRate;
    this.timeInWaveform += timeStep;
    this.totalTime += timeStep;
    if (this.timeInWaveform > this.waveformLength) {
      this.timeInWaveform -= this.waveformLength;
      this.setupWaveform(lambda);
    }
    let out = this.normalizedLFWaveform(this.timeInWaveform / this.waveformLength);
    let aspiration = this.intensity * (1 - Math.sqrt(this.UITenseness)) * this.getNoiseModulator() * noiseSource;
    aspiration *= 0.2 + 0.02 * noise.simplex1(this.totalTime * 1.99);
    out += aspiration;
    return out;
  },

  getNoiseModulator() {
    const voiced = 0.1 + 0.2 * Math.max(0, Math.sin(Math.PI * 2 * this.timeInWaveform / this.waveformLength));
    return this.UITenseness * this.intensity * voiced + (1 - this.UITenseness * this.intensity) * 0.3;
  },

  finishBlock() {
    let vibrato = 0;
    vibrato += this.vibratoAmount * Math.sin(2 * Math.PI * this.totalTime * this.vibratoFrequency);
    vibrato += 0.02 * noise.simplex1(this.totalTime * 4.07);
    vibrato += 0.04 * noise.simplex1(this.totalTime * 2.15);
    if (this.autoWobble) {
      vibrato += 0.2 * noise.simplex1(this.totalTime * 0.98);
      vibrato += 0.4 * noise.simplex1(this.totalTime * 0.5);
    }
    if (this.UIFrequency > this.smoothFrequency)
      this.smoothFrequency = Math.min(this.smoothFrequency * 1.1, this.UIFrequency);
    if (this.UIFrequency < this.smoothFrequency)
      this.smoothFrequency = Math.max(this.smoothFrequency / 1.1, this.UIFrequency);
    this.oldFrequency = this.newFrequency;
    this.newFrequency = this.smoothFrequency * (1 + vibrato);
    this.oldTenseness = this.newTenseness;
    this.newTenseness = this.UITenseness
      + 0.1 * noise.simplex1(this.totalTime * 0.46)
      + 0.05 * noise.simplex1(this.totalTime * 0.36);
    if (!this.isTouched && this.alwaysVoice)
      this.newTenseness += (3 - this.UITenseness) * (1 - this.intensity);
    if (this.isTouched || this.alwaysVoice)
      this.intensity += 0.13;
    else
      this.intensity -= 0.05;
    this.intensity = clamp(this.intensity, 0, 1);
  },

  setupWaveform(lambda) {
    this.frequency = this.oldFrequency * (1 - lambda) + this.newFrequency * lambda;
    const tenseness = this.oldTenseness * (1 - lambda) + this.newTenseness * lambda;
    this.Rd = 3 * (1 - tenseness);
    this.waveformLength = 1.0 / this.frequency;
    let Rd = this.Rd;
    if (Rd < 0.5) Rd = 0.5;
    if (Rd > 2.7) Rd = 2.7;
    const Ra = -0.01 + 0.048 * Rd;
    const Rk = 0.224 + 0.118 * Rd;
    const Rg = (Rk / 4) * (0.5 + 1.2 * Rk) / (0.11 * Rd - Ra * (0.5 + 1.2 * Rk));
    const Ta = Ra;
    const Tp = 1 / (2 * Rg);
    const Te = Tp + Tp * Rk;
    const epsilon = 1 / Ta;
    const shift = Math.exp(-epsilon * (1 - Te));
    const Delta = 1 - shift;
    const RHSIntegral = ((1 / epsilon) * (shift - 1) + (1 - Te) * shift) / Delta;
    const totalLowerIntegral = -(Te - Tp) / 2 + RHSIntegral;
    const totalUpperIntegral = -totalLowerIntegral;
    const omega = Math.PI / Tp;
    const s = Math.sin(omega * Te);
    const y = -Math.PI * s * totalUpperIntegral / (Tp * 2);
    const z = Math.log(y);
    const alpha = z / (Tp / 2 - Te);
    const E0 = -1 / (s * Math.exp(alpha * Te));
    this.alpha = alpha;
    this.E0 = E0;
    this.epsilon = epsilon;
    this.shift = shift;
    this.Delta = Delta;
    this.Te = Te;
    this.omega = omega;
  },

  normalizedLFWaveform(t) {
    let output;
    if (t > this.Te)
      output = (-Math.exp(-this.epsilon * (t - this.Te)) + this.shift) / this.Delta;
    else
      output = this.E0 * Math.exp(this.alpha * t) * Math.sin(this.omega * t);
    return output * this.intensity * this.loudness;
  }
};

// === Tract (Vocal Tract Waveguide) ===

const Tract = {
  n: 44,
  bladeStart: 10,
  tipStart: 32,
  lipStart: 39,
  glottalReflection: 0.75,
  lipReflection: -0.85,
  lastObstruction: -1,
  fade: 1.0,
  movementSpeed: 15,
  transients: [],
  lipOutput: 0,
  noseOutput: 0,
  velumTarget: 0.01,

  init(sampleRate, blockLength) {
    this.sampleRate = sampleRate;
    this.blockTime = blockLength / sampleRate;
    this.bladeStart = Math.floor(10 * this.n / 44);
    this.tipStart = Math.floor(32 * this.n / 44);
    this.lipStart = Math.floor(39 * this.n / 44);
    this.diameter = new Float64Array(this.n);
    this.restDiameter = new Float64Array(this.n);
    this.targetDiameter = new Float64Array(this.n);
    this.newDiameter = new Float64Array(this.n);
    for (let i = 0; i < this.n; i++) {
      let diameter = 0;
      if (i < 7 * this.n / 44 - 0.5) diameter = 0.6;
      else if (i < 12 * this.n / 44) diameter = 1.1;
      else diameter = 1.5;
      this.diameter[i] = this.restDiameter[i] = this.targetDiameter[i] = this.newDiameter[i] = diameter;
    }
    this.R = new Float64Array(this.n);
    this.L = new Float64Array(this.n);
    this.reflection = new Float64Array(this.n + 1);
    this.newReflection = new Float64Array(this.n + 1);
    this.junctionOutputR = new Float64Array(this.n + 1);
    this.junctionOutputL = new Float64Array(this.n + 1);
    this.A = new Float64Array(this.n);
    this.maxAmplitude = new Float64Array(this.n);

    this.noseLength = Math.floor(28 * this.n / 44);
    this.noseStart = this.n - this.noseLength + 1;
    this.noseR = new Float64Array(this.noseLength);
    this.noseL = new Float64Array(this.noseLength);
    this.noseJunctionOutputR = new Float64Array(this.noseLength + 1);
    this.noseJunctionOutputL = new Float64Array(this.noseLength + 1);
    this.noseReflection = new Float64Array(this.noseLength + 1);
    this.noseDiameter = new Float64Array(this.noseLength);
    this.noseA = new Float64Array(this.noseLength);
    this.noseMaxAmplitude = new Float64Array(this.noseLength);
    for (let i = 0; i < this.noseLength; i++) {
      let diameter;
      const d = 2 * (i / this.noseLength);
      if (d < 1) diameter = 0.4 + 1.6 * d;
      else diameter = 0.5 + 1.5 * (2 - d);
      diameter = Math.min(diameter, 1.9);
      this.noseDiameter[i] = diameter;
    }
    this.newReflectionLeft = 0;
    this.newReflectionRight = 0;
    this.newReflectionNose = 0;
    this.reflectionLeft = 0;
    this.reflectionRight = 0;
    this.reflectionNose = 0;
    this.calculateReflections();
    this.calculateNoseReflections();
    this.noseDiameter[0] = this.velumTarget;
    this.constrictions = [];
  },

  reshapeTract(deltaTime) {
    const amount = deltaTime * this.movementSpeed;
    let newLastObstruction = -1;
    for (let i = 0; i < this.n; i++) {
      const diameter = this.diameter[i];
      const targetDiameter = this.targetDiameter[i];
      if (diameter <= 0) newLastObstruction = i;
      let slowReturn;
      if (i < this.noseStart) slowReturn = 0.6;
      else if (i >= this.tipStart) slowReturn = 1.0;
      else slowReturn = 0.6 + 0.4 * (i - this.noseStart) / (this.tipStart - this.noseStart);
      this.diameter[i] = moveTowards(diameter, targetDiameter, slowReturn * amount, 2 * amount);
    }
    if (this.lastObstruction > -1 && newLastObstruction === -1 && this.noseA[0] < 0.05) {
      this.addTransient(this.lastObstruction);
    }
    this.lastObstruction = newLastObstruction;
    this.noseDiameter[0] = moveTowards(this.noseDiameter[0], this.velumTarget, amount * 0.25, amount * 0.1);
    this.noseA[0] = this.noseDiameter[0] * this.noseDiameter[0];
  },

  calculateReflections() {
    for (let i = 0; i < this.n; i++) {
      this.A[i] = this.diameter[i] * this.diameter[i];
    }
    for (let i = 1; i < this.n; i++) {
      this.reflection[i] = this.newReflection[i];
      if (this.A[i] === 0) this.newReflection[i] = 0.999;
      else this.newReflection[i] = (this.A[i - 1] - this.A[i]) / (this.A[i - 1] + this.A[i]);
    }
    this.reflectionLeft = this.newReflectionLeft;
    this.reflectionRight = this.newReflectionRight;
    this.reflectionNose = this.newReflectionNose;
    const sum = this.A[this.noseStart] + this.A[this.noseStart + 1] + this.noseA[0];
    this.newReflectionLeft = (2 * this.A[this.noseStart] - sum) / sum;
    this.newReflectionRight = (2 * this.A[this.noseStart + 1] - sum) / sum;
    this.newReflectionNose = (2 * this.noseA[0] - sum) / sum;
  },

  calculateNoseReflections() {
    for (let i = 0; i < this.noseLength; i++) {
      this.noseA[i] = this.noseDiameter[i] * this.noseDiameter[i];
    }
    for (let i = 1; i < this.noseLength; i++) {
      this.noseReflection[i] = (this.noseA[i - 1] - this.noseA[i]) / (this.noseA[i - 1] + this.noseA[i]);
    }
  },

  runStep(glottalOutput, turbulenceNoise, lambda) {
    const updateAmplitudes = (Math.random() < 0.1);
    this.processTransients();
    this.addTurbulenceNoise(turbulenceNoise);
    this.junctionOutputR[0] = this.L[0] * this.glottalReflection + glottalOutput;
    this.junctionOutputL[this.n] = this.R[this.n - 1] * this.lipReflection;
    for (let i = 1; i < this.n; i++) {
      const r = this.reflection[i] * (1 - lambda) + this.newReflection[i] * lambda;
      const w = r * (this.R[i - 1] + this.L[i]);
      this.junctionOutputR[i] = this.R[i - 1] - w;
      this.junctionOutputL[i] = this.L[i] + w;
    }
    const i = this.noseStart;
    let r = this.newReflectionLeft * (1 - lambda) + this.reflectionLeft * lambda;
    this.junctionOutputL[i] = r * this.R[i - 1] + (1 + r) * (this.noseL[0] + this.L[i]);
    r = this.newReflectionRight * (1 - lambda) + this.reflectionRight * lambda;
    this.junctionOutputR[i] = r * this.L[i] + (1 + r) * (this.R[i - 1] + this.noseL[0]);
    r = this.newReflectionNose * (1 - lambda) + this.reflectionNose * lambda;
    this.noseJunctionOutputR[0] = r * this.noseL[0] + (1 + r) * (this.L[i] + this.R[i - 1]);
    for (let i = 0; i < this.n; i++) {
      this.R[i] = this.junctionOutputR[i] * 0.999;
      this.L[i] = this.junctionOutputL[i + 1] * 0.999;
      if (updateAmplitudes) {
        const amplitude = Math.abs(this.R[i] + this.L[i]);
        if (amplitude > this.maxAmplitude[i]) this.maxAmplitude[i] = amplitude;
        else this.maxAmplitude[i] *= 0.999;
      }
    }
    this.lipOutput = this.R[this.n - 1];
    this.noseJunctionOutputL[this.noseLength] = this.noseR[this.noseLength - 1] * this.lipReflection;
    for (let i = 1; i < this.noseLength; i++) {
      const w = this.noseReflection[i] * (this.noseR[i - 1] + this.noseL[i]);
      this.noseJunctionOutputR[i] = this.noseR[i - 1] - w;
      this.noseJunctionOutputL[i] = this.noseL[i] + w;
    }
    for (let i = 0; i < this.noseLength; i++) {
      this.noseR[i] = this.noseJunctionOutputR[i] * this.fade;
      this.noseL[i] = this.noseJunctionOutputL[i + 1] * this.fade;
      if (updateAmplitudes) {
        const amplitude = Math.abs(this.noseR[i] + this.noseL[i]);
        if (amplitude > this.noseMaxAmplitude[i]) this.noseMaxAmplitude[i] = amplitude;
        else this.noseMaxAmplitude[i] *= 0.999;
      }
    }
    this.noseOutput = this.noseR[this.noseLength - 1];
  },

  finishBlock() {
    this.reshapeTract(this.blockTime);
    this.calculateReflections();
  },

  addTransient(position) {
    this.transients.push({
      position: position,
      timeAlive: 0,
      lifeTime: 0.2,
      strength: 0.3,
      exponent: 200
    });
  },

  processTransients() {
    for (let i = 0; i < this.transients.length; i++) {
      const trans = this.transients[i];
      const amplitude = trans.strength * Math.pow(2, -trans.exponent * trans.timeAlive);
      this.R[trans.position] += amplitude / 2;
      this.L[trans.position] += amplitude / 2;
      trans.timeAlive += 1.0 / (this.sampleRate * 2);
    }
    for (let i = this.transients.length - 1; i >= 0; i--) {
      if (this.transients[i].timeAlive > this.transients[i].lifeTime) {
        this.transients.splice(i, 1);
      }
    }
  },

  addTurbulenceNoise(turbulenceNoise) {
    for (let j = 0; j < this.constrictions.length; j++) {
      const c = this.constrictions[j];
      if (c.index < 2 || c.index > this.n) continue;
      if (c.diameter <= 0) continue;
      const intensity = c.fricativeIntensity;
      if (intensity === 0) continue;
      this.addTurbulenceNoiseAtIndex(0.66 * turbulenceNoise * intensity, c.index, c.diameter);
    }
  },

  addTurbulenceNoiseAtIndex(turbulenceNoise, index, diameter) {
    const i = Math.floor(index);
    const delta = index - i;
    turbulenceNoise *= Glottis.getNoiseModulator();
    const thinness0 = clamp(8 * (0.7 - diameter), 0, 1);
    const openness = clamp(30 * (diameter - 0.3), 0, 1);
    const noise0 = turbulenceNoise * (1 - delta) * thinness0 * openness;
    const noise1 = turbulenceNoise * delta * thinness0 * openness;
    this.R[i + 1] += noise0 / 2;
    this.L[i + 1] += noise0 / 2;
    this.R[i + 2] += noise1 / 2;
    this.L[i + 2] += noise1 / 2;
  }
};

// === AudioWorklet Processor ===

class PinkTromboneProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.initialized = false;
    this.samplesProcessed = 0;
    this.blockLength = 512;
    this.visualizationCounter = 0;
    this.port.onmessage = (e) => this.handleMessage(e.data);
  }

  handleMessage(data) {
    switch (data.type) {
      case 'init':
        Glottis.init(sampleRate);
        Tract.init(sampleRate, 512);
        this.initialized = true;
        break;
      case 'params':
        if (data.frequency !== undefined) Glottis.UIFrequency = data.frequency;
        if (data.tenseness !== undefined) {
          Glottis.UITenseness = data.tenseness;
          Glottis.loudness = Math.pow(data.tenseness, 0.25);
        }
        if (data.isTouched !== undefined) Glottis.isTouched = data.isTouched;
        if (data.alwaysVoice !== undefined) Glottis.alwaysVoice = data.alwaysVoice;
        if (data.autoWobble !== undefined) Glottis.autoWobble = data.autoWobble;
        if (data.constrictions !== undefined) Tract.constrictions = data.constrictions;
        if (data.targetDiameter !== undefined) {
          for (let i = 0; i < Tract.n; i++) {
            Tract.targetDiameter[i] = data.targetDiameter[i];
          }
        }
        if (data.velumTarget !== undefined) Tract.velumTarget = data.velumTarget;
        break;
    }
  }

  process(inputs, outputs) {
    if (!this.initialized) return true;

    const input = inputs[0];
    const output = outputs[0][0];
    if (!output) return true;

    const aspirationInput = input[0] || new Float32Array(output.length);
    const fricativeInput = input[1] || new Float32Array(output.length);
    const N = output.length;

    for (let j = 0; j < N; j++) {
      const lambda1 = j / N;
      const lambda2 = (j + 0.5) / N;
      const glottalOutput = Glottis.runStep(lambda1, aspirationInput[j]);

      let vocalOutput = 0;
      Tract.runStep(glottalOutput, fricativeInput[j], lambda1);
      vocalOutput += Tract.lipOutput + Tract.noseOutput;
      Tract.runStep(glottalOutput, fricativeInput[j], lambda2);
      vocalOutput += Tract.lipOutput + Tract.noseOutput;

      output[j] = vocalOutput * 0.125;
    }

    // Only call finishBlock every 512 samples (matching original block size)
    this.samplesProcessed += N;
    if (this.samplesProcessed >= this.blockLength) {
      this.samplesProcessed -= this.blockLength;
      Glottis.finishBlock();
      Tract.finishBlock();
    }

    // Send amplitude data ~30 times/second (every ~10 process calls)
    this.visualizationCounter++;
    if (this.visualizationCounter >= 10) {
      this.visualizationCounter = 0;
      this.port.postMessage({
        type: 'amplitudes',
        maxAmplitude: Array.from(Tract.maxAmplitude),
        noseMaxAmplitude: Array.from(Tract.noseMaxAmplitude),
        diameter: Array.from(Tract.diameter),
        noseDiameter: Array.from(Tract.noseDiameter)
      });
    }

    return true;
  }
}

registerProcessor('pink-trombone-processor', PinkTromboneProcessor);
