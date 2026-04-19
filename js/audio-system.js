// audio-system.js
// Main thread audio setup: AudioContext, noise filters, WorkletNode

export class AudioSystem {
  constructor() {
    this.started = false;
    this.audioContext = null;
    this.workletNode = null;
  }

  async init() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    // AudioContext starts suspended on mobile; resumed on first user gesture
    await this.audioContext.audioWorklet.addModule('js/audio-worklet-processor.js');
  }

  async startSound() {
    if (this.started) return;
    this.started = true;

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const ctx = this.audioContext;
    const sr = ctx.sampleRate;

    // Create worklet node: 2 input channels (aspiration, fricative), 1 output
    this.workletNode = new AudioWorkletNode(ctx, 'pink-trombone-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 2,
      outputChannelCount: [1]
    });

    // White noise source
    const bufferSize = 2 * sr;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, sr);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      noiseData[i] = Math.random();
    }
    this.noiseSource = ctx.createBufferSource();
    this.noiseSource.buffer = noiseBuffer;
    this.noiseSource.loop = true;

    // Aspiration filter: bandpass 500Hz
    this.aspirationFilter = ctx.createBiquadFilter();
    this.aspirationFilter.type = 'bandpass';
    this.aspirationFilter.frequency.value = 500;
    this.aspirationFilter.Q.value = 0.5;

    // Fricative filter: bandpass 1000Hz
    this.fricativeFilter = ctx.createBiquadFilter();
    this.fricativeFilter.type = 'bandpass';
    this.fricativeFilter.frequency.value = 1000;
    this.fricativeFilter.Q.value = 0.5;

    // Create a merger to combine aspiration and fricative into 2 channels
    this.channelMerger = ctx.createChannelMerger(2);

    this.noiseSource.connect(this.aspirationFilter);
    this.noiseSource.connect(this.fricativeFilter);
    this.aspirationFilter.connect(this.channelMerger, 0, 0);
    this.fricativeFilter.connect(this.channelMerger, 0, 1);
    this.channelMerger.connect(this.workletNode);
    this.workletNode.connect(ctx.destination);

    this.noiseSource.start(0);

    // Initialize the worklet
    this.workletNode.port.postMessage({ type: 'init' });
  }

  sendParams(params) {
    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: 'params', ...params });
    }
  }

  onAmplitudes(callback) {
    if (this.workletNode) {
      this.workletNode.port.onmessage = (e) => {
        if (e.data.type === 'amplitudes') {
          callback(e.data);
        }
      };
    }
  }

  get sampleRate() {
    return this.audioContext ? this.audioContext.sampleRate : 44100;
  }
}
