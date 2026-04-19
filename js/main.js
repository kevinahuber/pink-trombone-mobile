// main.js
// Initialization and animation loop

import { AudioSystem } from './audio-system.js';
import { TractUI } from './tract-ui.js';
import { GlottisUI } from './glottis-ui.js';
import { UI } from './ui.js';

const canvas = document.getElementById('tractCanvas');
const ctx = canvas.getContext('2d');

// Tract configuration (matches DSP)
const tractConfig = {
  n: 44,
  bladeStart: Math.floor(10 * 44 / 44),
  tipStart: Math.floor(32 * 44 / 44),
  lipStart: Math.floor(39 * 44 / 44),
  noseStart: 44 - Math.floor(28 * 44 / 44) + 1,
  noseLength: Math.floor(28 * 44 / 44)
};

const audioSystem = new AudioSystem();
const tractUI = new TractUI(ctx, tractConfig);
const glottisUI = new GlottisUI(ctx);
const ui = new UI(canvas);

let time = 0;
let alwaysVoice = true;
let autoWobble = true;
let voiceOn = true;
let audioStarted = false;

// Button setup
const voiceBtn = document.getElementById('voiceBtn');
const wobbleBtn = document.getElementById('wobbleBtn');
const alwaysBtn = document.getElementById('alwaysBtn');

function updateButton(btn, active) {
  btn.classList.toggle('active', active);
  btn.setAttribute('aria-pressed', active);
}

voiceBtn.addEventListener('click', async () => {
  if (!audioStarted) {
    await audioSystem.init();
    await audioSystem.startSound();
    audioStarted = true;
    audioSystem.onAmplitudes((data) => {
      tractUI.updateFromWorklet(data);
    });
  }
  voiceOn = !voiceOn;
  updateButton(voiceBtn, voiceOn);
});

wobbleBtn.addEventListener('click', async () => {
  if (!audioStarted) {
    await audioSystem.init();
    await audioSystem.startSound();
    audioStarted = true;
    audioSystem.onAmplitudes((data) => {
      tractUI.updateFromWorklet(data);
    });
  }
  autoWobble = !autoWobble;
  updateButton(wobbleBtn, autoWobble);
});

alwaysBtn.addEventListener('click', async () => {
  if (!audioStarted) {
    await audioSystem.init();
    await audioSystem.startSound();
    audioStarted = true;
    audioSystem.onAmplitudes((data) => {
      tractUI.updateFromWorklet(data);
    });
  }
  alwaysVoice = !alwaysVoice;
  updateButton(alwaysBtn, alwaysVoice);
});

// Touch handling
ui.onTouchChange = () => {
  const glottisResult = glottisUI.handleTouches(ui.touches);
  const tractResult = tractUI.handleTouches(ui.touches);

  if (audioStarted) {
    audioSystem.sendParams({
      frequency: glottisResult.frequency,
      tenseness: glottisResult.tenseness,
      isTouched: voiceOn && (glottisResult.isTouched || alwaysVoice),
      alwaysVoice: alwaysVoice && voiceOn,
      autoWobble: autoWobble,
      targetDiameter: Array.from(tractResult.targetDiameter),
      velumTarget: tractResult.velumTarget,
      constrictions: tractResult.constrictions
    });
  }
};

// Canvas resizing
function resizeCanvas() {
  const wrapper = document.getElementById('canvas-wrapper');
  const wrapperW = wrapper.clientWidth;
  const wrapperH = wrapper.clientHeight;
  const scale = Math.min(wrapperW / 600, wrapperH / 600);
  canvas.style.width = (600 * scale) + 'px';
  canvas.style.height = (600 * scale) + 'px';
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Animation loop
function redraw() {
  time = Date.now() / 1000;
  ui.updateTouches(time);

  ctx.clearRect(0, 0, 600, 600);
  tractUI.draw(time);
  glottisUI.drawKeyboard();
  glottisUI.drawPitchControl();

  requestAnimationFrame(redraw);
}

requestAnimationFrame(redraw);
