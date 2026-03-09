/**
 * ═══════════════════════════════════════════════════════════════
 *  SPACE BLOCKS — game.js  (PIXEL ART EDITION v3)
 *
 *  Fixes in this version:
 *   ✅ Fesliyan Studios 8-bit BGM (menu + gameplay tracks)
 *   ✅ Kenney CC0 button click sound via Howler.js
 *   ✅ Falling blocks background on menu screen
 *   ✅ Rotate on desktop NO LONGER pops/jumps — stable in-place
 *   ✅ Explosion particles fully smooth — rAF loop, no skip/flash
 *
 *  Audio credits:
 *   BGM: Fesliyan Studios (fesliyanstudios.com) — free for indie games
 *   SFX: Kenney.nl CC0 — kenney.nl/assets/ui-audio
 * ═══════════════════════════════════════════════════════════════
 */

'use strict';

/* ═══════════════════════════════════════════════════════════════
   1. CONSTANTS & CONFIG
═══════════════════════════════════════════════════════════════ */

const GRID_SIZE        = 8;
const TRAY_COUNT       = 3;
const SCORE_PER_BLOCK  = 5;
const SCORE_PER_LINE   = 100;
const COMBO_MULT       = [1, 1, 1.5, 2, 3, 5];

const PIXEL_COLORS = [
  { base: '#00e8f8', light: '#aaffff', dark: '#007a90', shadow: '#003040' },
  { base: '#ff00dd', light: '#ff99ff', dark: '#880077', shadow: '#350030' },
  { base: '#8844ff', light: '#ccaaff', dark: '#441188', shadow: '#1a0044' },
  { base: '#00ff55', light: '#aaffcc', dark: '#007722', shadow: '#003311' },
  { base: '#ff7700', light: '#ffcc88', dark: '#883300', shadow: '#331100' },
  { base: '#ffdd00', light: '#ffff99', dark: '#887700', shadow: '#333300' },
  { base: '#ff2244', light: '#ffaaaa', dark: '#880011', shadow: '#330011' },
  { base: '#00ffcc', light: '#aaffee', dark: '#007755', shadow: '#003322' },
];

/* ═══════════════════════════════════════════════════════════════
   2. SHAPE DEFINITIONS
═══════════════════════════════════════════════════════════════ */

const SHAPES = [
  { name:'dot',  cells:[[0,0]] },
  { name:'h2',   cells:[[0,0],[0,1]] },
  { name:'v2',   cells:[[0,0],[1,0]] },
  { name:'L3h',  cells:[[0,0],[0,1],[0,2]] },
  { name:'L3v',  cells:[[0,0],[1,0],[2,0]] },
  { name:'L3a',  cells:[[0,0],[0,1],[1,0]] },
  { name:'L3b',  cells:[[0,0],[1,0],[1,1]] },
  { name:'L3c',  cells:[[0,0],[0,1],[1,1]] },
  { name:'L3d',  cells:[[1,0],[1,1],[0,1]] },
  { name:'I4h',  cells:[[0,0],[0,1],[0,2],[0,3]] },
  { name:'I4v',  cells:[[0,0],[1,0],[2,0],[3,0]] },
  { name:'O4',   cells:[[0,0],[0,1],[1,0],[1,1]] },
  { name:'T4',   cells:[[0,1],[1,0],[1,1],[1,2]] },
  { name:'L4a',  cells:[[0,0],[1,0],[2,0],[2,1]] },
  { name:'L4b',  cells:[[0,0],[0,1],[1,0],[2,0]] },
  { name:'J4a',  cells:[[0,1],[1,1],[2,0],[2,1]] },
  { name:'J4b',  cells:[[0,0],[1,0],[1,1],[1,2]] },
  { name:'S4',   cells:[[0,1],[0,2],[1,0],[1,1]] },
  { name:'Z4',   cells:[[0,0],[0,1],[1,1],[1,2]] },
  { name:'I5h',  cells:[[0,0],[0,1],[0,2],[0,3],[0,4]] },
  { name:'I5v',  cells:[[0,0],[1,0],[2,0],[3,0],[4,0]] },
  { name:'P5',   cells:[[0,0],[0,1],[1,0],[1,1],[2,0]] },
  { name:'L5',   cells:[[0,0],[1,0],[2,0],[3,0],[3,1]] },
  { name:'U5',   cells:[[0,0],[0,2],[1,0],[1,1],[1,2]] },
  { name:'3x2',  cells:[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]] },
];

function rotateCells(cells) {
  const r = cells.map(([row,col]) => [col, -row]);
  const minR = Math.min(...r.map(([x])=>x));
  const minC = Math.min(...r.map(([,y])=>y));
  return r.map(([x,y]) => [x-minR, y-minC]);
}

function cellBounds(cells) {
  const rows = cells.map(([r])=>r);
  const cols = cells.map(([,c])=>c);
  return {
    h: Math.max(...rows)+1,
    w: Math.max(...cols)+1,
  };
}

/* ═══════════════════════════════════════════════════════════════
   3. AUDIO MANAGER
   BGM: Fesliyan Studios (fesliyanstudios.com)
   SFX: Kenney CC0 (kenney.nl) via Howler.js + Web Audio fallback
═══════════════════════════════════════════════════════════════ */

const Audio = (() => {
  let muted = false;
  let actx  = null;

  /* ── Web Audio context ── */
  function getCtx() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }

  /* ── Synth helpers ── */
  function synth(type, freq, dur, vol=0.15, attack=0.003) {
    if (muted) return;
    try {
      const ac   = getCtx();
      const osc  = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain); gain.connect(ac.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(0, ac.currentTime);
      gain.gain.linearRampToValueAtTime(vol, ac.currentTime + attack);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + dur + 0.05);
    } catch(e) {}
  }

  function bleep(freq, dur=0.06, vol=0.10) {
    synth('square', freq, dur, vol, 0.001);
  }

  function noiseSweep(f0, f1, dur, vol=0.12) {
    if (muted) return;
    try {
      const ac   = getCtx();
      const osc  = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain); gain.connect(ac.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(f1, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + dur + 0.05);
    } catch(e) {}
  }

  /* ── Howler SFX ──────────────────────────────────────────────
     Button click: Kenney Interface Sounds (CC0)
     Raw GitHub mirror of the same CC0 pack, individual files.
     We try multiple sources for resilience.
  ─────────────────────────────────────────────────────────────*/
  let sfxLoaded = false;
  let clickHowl = null;
  let errorHowl = null;

  function initHowlSfx() {
    if (sfxLoaded || typeof Howl === 'undefined') return;
    sfxLoaded = true;

    // Kenney Interface Sounds — click_001 (CC0)
    // Primary: direct OGA preview file; fallback: synth only
    clickHowl = new Howl({
      src: [
        // Kenney click sound from OGA preview CDN (CC0)
        'https://opengameart.org/sites/default/files/audio_preview/click_001.ogg.ogg',
        // Fallback: another Kenney UI click from OGA
        'https://opengameart.org/sites/default/files/audio_preview/switch_002.ogg.ogg',
      ],
      volume: 0.6,
      html5: false,
      onloaderror: () => { clickHowl = null; },
    });

    // Error sound for invalid placement
    errorHowl = new Howl({
      src: ['Error or failed.mp3'],
      volume: 0.5,
      html5: false,
    });
  }

  function playClick() {
    if (muted) return;
    if (clickHowl) { try { clickHowl.play(); } catch(e) {} }
    // Always layer a crisp bleep on top for instant pixel feedback
    bleep(440, 0.04, 0.08);
    bleep(660, 0.03, 0.05);
  }

  /* ── Fesliyan Studios BGM via Howler ─────────────────────────
     Free for indie games (credit required if not donating).
     Direct MP3 URLs resolved from their download-link redirect.
     Menu  : "8 Bit Menu" — id 287
     Game  : "8 Bit Adventure" — id 2282
     Alt   : "Retro Platforming" — id 454
  ─────────────────────────────────────────────────────────────*/
  let bgmHowl    = null;
  let bgmPlaying = false;

  // Fesliyan's direct mp3 paths (resolved from their download-link redirects)
  const BGM_TRACKS = {
    menu: [
      '2020-03-22_-_8_Bit_Surf_-_FesliyanStudios.com_-_David_Renda.mp3',
      'https://www.fesliyanstudios.com/musicfiles/2014-11-09_-_8_Bit_Menu_-_www.FesliyanStudios.com%20Private%20Use/2014-11-09_-_8_Bit_Menu_-_www.FesliyanStudios.com%20Private%20Use.mp3',
      'https://www.fesliyanstudios.com/download-link.php?src=i&id=287',
    ],
    game: [
      '2020-03-22_-_8_Bit_Surf_-_FesliyanStudios.com_-_David_Renda.mp3',
      'https://www.fesliyanstudios.com/musicfiles/2021-08-16_-_8_Bit_Adventure_-_www.FesliyanStudios.com/2021-08-16_-_8_Bit_Adventure_-_www.FesliyanStudios.com.mp3',
      'https://www.fesliyanstudios.com/download-link.php?src=i&id=2282',
    ],
    gameFallback: [
      'https://www.fesliyanstudios.com/download-link.php?src=i&id=454',
    ],
  };

  function startBGM(trackKey) {
    if (typeof Howl === 'undefined') return;
    stopBGM();
    if (muted) return;

    const srcs = BGM_TRACKS[trackKey] || BGM_TRACKS.game;

    bgmHowl = new Howl({
      src: srcs,
      loop: true,
      volume: 0,
      html5: true,          // stream — avoids full decode before play
      autoplay: false,
      onloaderror: () => {
        // Try fallback game track
        if (trackKey === 'game' && bgmHowl) {
          bgmHowl.unload();
          bgmHowl = new Howl({
            src: BGM_TRACKS.gameFallback,
            loop: true, volume: 0, html5: true, autoplay: true,
            onplay: () => bgmHowl.fade(0, 0.28, 1500),
          });
        }
      },
    });
    bgmHowl.play();
    bgmHowl.once('play', () => {
      bgmHowl.fade(0, 0.28, 1800);
      bgmPlaying = true;
    });
  }

  function stopBGM() {
    if (!bgmHowl) return;
    try {
      bgmHowl.fade(bgmHowl.volume(), 0, 600);
      setTimeout(() => { if (bgmHowl) { bgmHowl.stop(); bgmHowl.unload(); bgmHowl = null; } }, 700);
    } catch(e) { bgmHowl = null; }
    bgmPlaying = false;
  }

  /* ── Ambient drone fallback (when BGM doesn't load) ── */
  let drones = [];
  function startDrone() {
    if (muted || drones.length) return;
    try {
      const ac = getCtx();
      [55, 110, 165].forEach(f => {
        const osc  = ac.createOscillator();
        const gain = ac.createGain();
        const filt = ac.createBiquadFilter();
        filt.type = 'lowpass'; filt.frequency.value = 600;
        osc.type = 'sine'; osc.frequency.value = f;
        osc.connect(filt); filt.connect(gain); gain.connect(ac.destination);
        gain.gain.setValueAtTime(0, ac.currentTime);
        gain.gain.linearRampToValueAtTime(0.018, ac.currentTime + 3);
        osc.start();
        drones.push({ osc, gain });
      });
    } catch(e) {}
  }
  function stopDrone() {
    try {
      const ac = getCtx();
      drones.forEach(({ osc, gain }) => {
        gain.gain.linearRampToValueAtTime(0, ac.currentTime + 1);
        osc.stop(ac.currentTime + 1.1);
      });
    } catch(e) {}
    drones = [];
  }

  return {
    get muted() { return muted; },

    init() {
      initHowlSfx();
      const slider = document.getElementById('volume-slider');
      if (slider) {
        this.setVolume(parseFloat(slider.value));
      }
    },

    /* ── UI sounds ── */
    btnClick() { playClick(); },
    place()    { playClick(); bleep(500, 0.04, 0.06); },
    error()    { if (!muted && errorHowl) try { errorHowl.play(); } catch(e) {} },
    rotate()   { if (!muted) bleep(800, 0.05, 0.09); },
    drag()     { if (!muted) bleep(300, 0.03, 0.05); },

    clear(lines=1) {
      if (muted) return;
      const base = 330 + lines * 110;
      bleep(base,        0.07, 0.13);
      setTimeout(() => bleep(base*1.25, 0.07, 0.11), 55);
      setTimeout(() => bleep(base*1.5,  0.09, 0.13), 110);
      if (lines >= 2) setTimeout(() => {
        [base*2, base*2.5, base*3].forEach((f,i) =>
          setTimeout(() => bleep(f, 0.08, 0.09), i*40));
      }, 190);
      noiseSweep(700, 80, 0.3, 0.09);
    },
    combo(n) {
      if (muted) return;
      const root = 440;
      [1, 1.25, 1.5, 1.75, 2, 2.5].slice(0, Math.min(n+1,6)).forEach((m, i) => {
        setTimeout(() => bleep(root * m, 0.07, 0.10), i * 45);
      });
    },
    gameOver() {
      if (muted) return;
      noiseSweep(500, 60,  0.5, 0.18);
      setTimeout(() => noiseSweep(350, 40, 0.6, 0.14), 300);
      setTimeout(() => bleep(80, 0.5, 0.16), 700);
    },
    levelUp() {
      if (muted) return;
      [523,659,784,1047,1319].forEach((f,i) =>
        setTimeout(() => bleep(f, 0.09, 0.12), i * 70));
    },
    tick() { if (!muted) bleep(1100, 0.03, 0.05); },

    /* ── BGM control ── */
    startMenuBGM() {
      startBGM('menu');
      if (!bgmHowl || bgmHowl.state() === 'unloaded') startDrone();
    },
    startGameBGM() {
      startBGM('game');
      if (!bgmHowl || bgmHowl.state() === 'unloaded') startDrone();
    },
    stopBGM() {
      stopBGM();
      stopDrone();
    },

    toggleMute() {
      muted = !muted;
      document.getElementById('audio-toggle').textContent = muted ? 'SFX:OFF' : 'SFX:ON';
      const volContainer = document.getElementById('volume-container');
      if (muted) {
        volContainer.classList.add('hidden');
        stopBGM();
        stopDrone();
      } else {
        volContainer.classList.remove('hidden');
        if (State.running) this.startGameBGM();
        else this.startMenuBGM();
      }
    },

    setVolume(v) {
      if (typeof Howler !== 'undefined') {
        Howler.volume(v);
      }
    },
  };
})();

function toggleAudio() { Audio.toggleMute(); }
function updateVolume(v) { Audio.setVolume(parseFloat(v)); }

/* ═══════════════════════════════════════════════════════════════
   4. BACKGROUND PARTICLES (tsParticles — star field)
═══════════════════════════════════════════════════════════════ */

let bgParticlesLoaded = false;
async function initBgParticles() {
  if (bgParticlesLoaded || typeof tsParticles === 'undefined') return;
  bgParticlesLoaded = true;
  try {
    await tsParticles.load({
      id: 'tsparticles',
      options: {
        background: { color: { value: 'transparent' } },
        fullScreen:  { enable: true, zIndex: 0 },
        particles: {
          number: { value: 80, density: { enable: true, area: 900 } },
          color:  { value: ['#ffffff','#88bbff','#aaddff','#8844ff'] },
          shape:  { type: 'circle' },
          opacity: {
            value: { min: 0.04, max: 0.55 },
            animation: { enable: true, speed: 0.4, sync: false },
          },
          size: {
            value: { min: 0.5, max: 1.5 },
          },
          move: {
            enable: true, speed: { min: 0.03, max: 0.12 },
            direction: 'none', random: true,
            outModes: { default: 'bounce' },
          },
        },
        detectRetina: false,
      },
    });
  } catch(e) {}
}

/* ═══════════════════════════════════════════════════════════════
   5. MENU FALLING BLOCKS BACKGROUND
   Draws decorative falling pixel-art blocks behind the menu.
═══════════════════════════════════════════════════════════════ */

let menuCanvas = null;
let menuCtx    = null;
let menuRafId  = null;

const MENU_SHAPES_SIMPLE = [
  [[0,0],[0,1],[1,0],[1,1]],        // 2x2 square
  [[0,0],[0,1],[0,2]],              // horiz 3
  [[0,0],[1,0],[2,0]],              // vert 3
  [[0,0],[0,1],[0,2],[0,3]],        // I-4
  [[0,1],[1,0],[1,1],[1,2]],        // T
  [[0,0],[1,0],[1,1]],              // L
  [[0,0],[0,1],[1,1]],              // S mini
];

let menuBlocks = [];

function initMenuCanvas() {
  menuCanvas = document.createElement('canvas');
  menuCanvas.style.cssText = `
    position:fixed; inset:0; z-index:1; pointer-events:none;
    image-rendering:pixelated; opacity:0.18;
  `;
  document.body.appendChild(menuCanvas);
  menuCtx = menuCanvas.getContext('2d');
  menuCtx.imageSmoothingEnabled = false;
  resizeMenuCanvas();
  spawnMenuBlocks();
  menuRafId = requestAnimationFrame(tickMenuBlocks);
}

function resizeMenuCanvas() {
  if (!menuCanvas) return;
  menuCanvas.width  = window.innerWidth;
  menuCanvas.height = window.innerHeight;
}

function spawnMenuBlocks() {
  menuBlocks = [];
  const count = Math.floor(window.innerWidth / 80);
  for (let i = 0; i < count; i++) addMenuBlock(true);
}

function addMenuBlock(randomY = false) {
  const cellSz = 14 + Math.floor(Math.random() * 10);
  const shape  = MENU_SHAPES_SIMPLE[Math.floor(Math.random() * MENU_SHAPES_SIMPLE.length)];
  const colIdx = Math.floor(Math.random() * PIXEL_COLORS.length);
  const x = Math.random() * (window.innerWidth - cellSz * 4);
  const y = randomY
    ? -cellSz * 5 - Math.random() * window.innerHeight
    : -cellSz * 5 - Math.random() * 100;

  menuBlocks.push({
    shape, colIdx, cellSz, x,
    y,
    vy: 0.3 + Math.random() * 0.7,
    rotation: Math.floor(Math.random() * 4),
  });
}

function tickMenuBlocks() {
  if (!menuCtx) { menuRafId = requestAnimationFrame(tickMenuBlocks); return; }
  menuCtx.clearRect(0, 0, menuCanvas.width, menuCanvas.height);

  const H = window.innerHeight;
  menuBlocks.forEach((b, i) => {
    b.y += b.vy;
    if (b.y > H + 200) {
      menuBlocks[i] = null;
    } else {
      let cells = b.shape;
      for (let r = 0; r < b.rotation; r++) cells = rotateCells(cells);
      cells.forEach(([row, col]) => {
        drawPixelBlock(
          menuCtx,
          b.x + col * b.cellSz,
          b.y + row * b.cellSz,
          b.cellSz,
          b.colIdx,
          0.85
        );
      });
    }
  });
  // Remove nulls, add replacements
  menuBlocks = menuBlocks.filter(Boolean);
  while (menuBlocks.length < Math.floor(window.innerWidth / 80)) addMenuBlock(false);

  menuRafId = requestAnimationFrame(tickMenuBlocks);
}

function showMenuCanvas()  { if (menuCanvas) menuCanvas.style.display = 'block';  }
function hideMenuCanvas()  { if (menuCanvas) menuCanvas.style.display = 'none';   }

/* ═══════════════════════════════════════════════════════════════
   6. SMOOTH PIXEL EXPLOSION
   Uses a single shared particle array + a dedicated rAF loop.
   The loop only stops when ALL particles are dead.
   No premature canvas.clearRect — each frame clears precisely
   what it drew, so fast clears don't kill in-flight particles.
═══════════════════════════════════════════════════════════════ */

const FXParticles = (() => {
  const particles = [];
  let rafRunning  = false;
  let fxCanvas    = null;
  let fxCtx_      = null;

  function getCanvas() {
    if (!fxCanvas) {
      fxCanvas = document.getElementById('fxCanvas');
      if (fxCanvas) {
        fxCtx_ = fxCanvas.getContext('2d');
        fxCtx_.imageSmoothingEnabled = false;
      }
    }
    return fxCtx_;
  }

  function loop() {
    const c = getCanvas();
    if (!c) { rafRunning = false; return; }

    c.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    let alive = false;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x  += p.vx;
      p.y  += p.vy;
      p.vx *= 0.95;
      p.vy  = p.vy * 0.95 + 0.12; // gravity
      p.life -= p.decay;

      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      alive = true;

      const alpha = Math.min(1, p.life * 1.4);   // fade out smoothly
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle   = p.color;
      // pixel-square, snapped to integer coords
      c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      c.restore();
    }

    if (alive) {
      requestAnimationFrame(loop);
    } else {
      rafRunning = false;
      // Final clear
      c.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
  }

  return {
    spawn(cx, cy, colorBase, count = 22) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i / count) + (Math.random() - 0.5) * 0.9;
        const speed = 1.8 + Math.random() * 4.5;
        const size  = Math.max(2, Math.floor(2 + Math.random() * 5));
        particles.push({
          x:     cx - size / 2,
          y:     cy - size / 2,
          vx:    Math.cos(angle) * speed,
          vy:    Math.sin(angle) * speed,
          life:  0.7 + Math.random() * 0.5,   // 0.7–1.2
          decay: 0.012 + Math.random() * 0.018, // slow enough to be visible
          size,
          color: colorBase,
        });
      }
      if (!rafRunning) {
        rafRunning = true;
        requestAnimationFrame(loop);
      }
    },
  };
})();

/* ═══════════════════════════════════════════════════════════════
   7. ADVENTURE LEVELS
═══════════════════════════════════════════════════════════════ */

const ADVENTURE_LEVELS = [
  { level:1, title:'ASTEROID BELT', objective:'CLEAR 5 LINES',  type:'lines', target:5,    shapeSizeMax:4, bonusStars:[3,5] },
  { level:2, title:'LUNAR DRIFT',   objective:'CLEAR 8 LINES',  type:'lines', target:8,    shapeSizeMax:5, bonusStars:[5,8] },
  { level:3, title:'NEBULA CORE',   objective:'SCORE 1500',     type:'score', target:1500, shapeSizeMax:5, bonusStars:[900,1500] },
  { level:4, title:'PULSAR RING',   objective:'CLEAR 12 LINES', type:'lines', target:12,   shapeSizeMax:5, bonusStars:[8,12] },
  { level:5, title:'GALACTIC CORE', objective:'SCORE 3000',     type:'score', target:3000, shapeSizeMax:9, bonusStars:[2000,3000] },
  { level:6, title:'SUPERNOVA',     objective:'CLEAR 20 LINES', type:'lines', target:20,   shapeSizeMax:9, bonusStars:[13,20] },
  { level:7, title:'EVENT HORIZON', objective:'SCORE 6000',     type:'score', target:6000, shapeSizeMax:9, bonusStars:[4000,6000] },
  { level:8, title:'THE VOID',      objective:'CLEAR 30 LINES', type:'lines', target:30,   shapeSizeMax:9, bonusStars:[20,30] },
];

/* ═══════════════════════════════════════════════════════════════
   8. GAME STATE
═══════════════════════════════════════════════════════════════ */

const State = {
  mode: 'classic',
  running: false,
  grid: [],
  tray: [],
  usedSlots: [false, false, false],
  score: 0,
  highScore: 0,
  combo: 0,
  totalLinesCleared: 0,
  advLevel: 0,
  advProgress: 0,
  drag: {
    active: false,
    slotIdx: -1,
    x: 0, y: 0,
    gridR: -1, gridC: -1,
    valid: false,
  },
  cellSize: 44,
};

function initGrid() {
  State.grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

/* ═══════════════════════════════════════════════════════════════
   9. CANVAS & LAYOUT
═══════════════════════════════════════════════════════════════ */

const cvs   = document.getElementById('gameCanvas');
const fxCvs = document.getElementById('fxCanvas');
const ghCvs = document.getElementById('ghostCanvas');
const ctx   = cvs.getContext('2d');
const fxCtx = fxCvs.getContext('2d');
const ghCtx = ghCvs.getContext('2d');

[ctx, fxCtx, ghCtx].forEach(c => { c.imageSmoothingEnabled = false; });

function resizeCanvases() {
  const gameArea = document.getElementById('game-area');
  if (!gameArea) return;

  const areaW = gameArea.clientWidth  || window.innerWidth;
  const areaH = gameArea.clientHeight || Math.floor(window.innerHeight * 0.62);
  const cellSize = Math.max(28, Math.min(
    Math.floor(Math.min(areaW, areaH) / GRID_SIZE) - 2,
    58
  ));
  const gridPx = cellSize * GRID_SIZE;

  State.cellSize = cellSize;

  const wrap = document.getElementById('canvas-wrap');
  [cvs, fxCvs, ghCvs].forEach(c => {
    c.width  = gridPx;
    c.height = gridPx;
    c.style.width  = gridPx + 'px';
    c.style.height = gridPx + 'px';
    c.getContext('2d').imageSmoothingEnabled = false;
  });
  wrap.style.width  = gridPx + 'px';
  wrap.style.height = gridPx + 'px';

  const slotSize = Math.max(78, Math.min(cellSize * 4, 105));
  for (let i = 0; i < TRAY_COUNT; i++) {
    const sc = document.getElementById(`slot-canvas-${i}`);
    if (sc) {
      sc.width  = slotSize;
      sc.height = slotSize;
      sc.style.width  = slotSize + 'px';
      sc.style.height = slotSize + 'px';
      sc.getContext('2d').imageSmoothingEnabled = false;
    }
  }
}

window.addEventListener('resize', () => {
  resizeMenuCanvas();
  resizeCanvases();
  if (State.running) { renderGrid(); renderTray(); }
});

/* ═══════════════════════════════════════════════════════════════
   10. PIXEL-ART BLOCK RENDERING
═══════════════════════════════════════════════════════════════ */

function drawPixelBlock(c, x, y, size, colorIdx, alpha=1) {
  const col = PIXEL_COLORS[colorIdx % PIXEL_COLORS.length];
  const px  = Math.round(x);
  const py  = Math.round(y);
  const s   = Math.round(size);
  const gap = 1;
  const bev = Math.max(2, Math.round(s * 0.12));

  c.save();
  c.globalAlpha = alpha;

  // Body
  c.fillStyle = col.base;
  c.fillRect(px+gap, py+gap, s-gap*2, s-gap*2);

  // Top-left bevel (light)
  c.fillStyle = col.light;
  c.fillRect(px+gap, py+gap, s-gap*2, bev);
  c.fillRect(px+gap, py+gap, bev, s-gap*2);

  // Dark face
  c.fillStyle = col.dark;
  c.fillRect(px+gap+bev, py+gap+bev, s-gap*2-bev*2, s-gap*2-bev*2);

  // Re-paint base colour over dark for main face
  c.fillStyle = col.base;
  c.fillRect(px+gap+bev, py+gap+bev, s-gap*2-bev*2, s-gap*2-bev*2);

  // Bottom-right shadow
  c.fillStyle = col.shadow;
  c.fillRect(px+gap,          py+s-gap-bev,   s-gap*2, bev);
  c.fillRect(px+s-gap-bev,    py+gap,          bev, s-gap*2);

  c.restore();
}

function drawGhostBlock(c, x, y, size, colorIdx, valid=true) {
  const col = PIXEL_COLORS[colorIdx % PIXEL_COLORS.length];
  const px  = Math.round(x);
  const py  = Math.round(y);
  const s   = Math.round(size);

  c.save();
  c.globalAlpha = valid ? 0.55 : 0.2;
  c.strokeStyle = valid ? col.base : '#ff2244';
  c.lineWidth   = 2;
  c.setLineDash([3, 3]);
  c.strokeRect(px+2, py+2, s-4, s-4);
  c.setLineDash([]);

  c.globalAlpha = valid ? 0.14 : 0.06;
  c.fillStyle = col.base;
  c.fillRect(px+3, py+3, s-6, s-6);

  c.restore();
}

function renderGrid() {
  const cs = State.cellSize;
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  ctx.imageSmoothingEnabled = false;

  // Background
  ctx.fillStyle = '#030612';
  ctx.fillRect(0, 0, cvs.width, cvs.height);

  // Grid lines
  ctx.fillStyle = '#0c1228';
  for (let r = 0; r <= GRID_SIZE; r++) ctx.fillRect(0, r*cs, cvs.width, 1);
  for (let c = 0; c <= GRID_SIZE; c++) ctx.fillRect(c*cs, 0, 1, cvs.height);

  // Empty cell dots
  ctx.fillStyle = '#0e1a30';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!State.grid[r][c]) {
        const cx = Math.round(c*cs + cs/2 - 1);
        const cy = Math.round(r*cs + cs/2 - 1);
        ctx.fillRect(cx, cy, 2, 2);
      }
    }
  }

  // Filled cells
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const ci = State.grid[r][c];
      if (ci !== null) drawPixelBlock(ctx, c*cs, r*cs, cs, ci);
    }
  }
}

function renderGhost() {
  const cs = State.cellSize;
  ghCtx.clearRect(0, 0, ghCvs.width, ghCvs.height);
  ghCtx.imageSmoothingEnabled = false;

  const d = State.drag;
  if (!d.active || d.slotIdx < 0) return;
  const shape = State.tray[d.slotIdx];
  if (!shape) return;

  shape.cells.forEach(([dr, dc]) => {
    const gr = d.gridR + dr, gc = d.gridC + dc;
    if (gr >= 0 && gr < GRID_SIZE && gc >= 0 && gc < GRID_SIZE) {
      drawGhostBlock(ghCtx, gc*cs, gr*cs, cs, shape.colorIdx, d.valid);
    }
  });
}

function renderShapeInSlot(idx) {
  const sc = document.getElementById(`slot-canvas-${idx}`);
  if (!sc) return;
  const sCtx = sc.getContext('2d');
  sCtx.imageSmoothingEnabled = false;
  sCtx.clearRect(0, 0, sc.width, sc.height);

  const shape = State.tray[idx];
  if (!shape || State.usedSlots[idx]) return;

  const bounds = cellBounds(shape.cells);
  const cs     = Math.floor(Math.min(sc.width / bounds.w, sc.height / bounds.h) - 1);
  const offX   = Math.floor((sc.width  - bounds.w * cs) / 2);
  const offY   = Math.floor((sc.height - bounds.h * cs) / 2);

  shape.cells.forEach(([r, c]) => {
    drawPixelBlock(sCtx, offX + c*cs, offY + r*cs, cs, shape.colorIdx);
  });
}

function renderTray() {
  for (let i = 0; i < TRAY_COUNT; i++) renderShapeInSlot(i);
}

/* Flash rows/cols then clear — pixel blink */
function flashLines(rows, cols) {
  return new Promise(resolve => {
    const cs     = State.cellSize;
    let frame    = 0;
    const frames = 10;
    function tick() {
      ctx.save();
      ctx.fillStyle = frame % 2 === 0 ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.12)';
      rows.forEach(r => ctx.fillRect(0, Math.round(r*cs), cvs.width, Math.round(cs)));
      cols.forEach(c => ctx.fillRect(Math.round(c*cs), 0, Math.round(cs), cvs.height));
      ctx.restore();
      frame++;
      if (frame < frames) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}

/* ═══════════════════════════════════════════════════════════════
   11. SHAPE LOGIC
═══════════════════════════════════════════════════════════════ */

function generateShape(maxCells=5) {
  const pool = SHAPES.filter(s => s.cells.length <= maxCells);
  const def  = pool[Math.floor(Math.random() * pool.length)];
  return {
    cells:    def.cells.map(c => [...c]),
    colorIdx: Math.floor(Math.random() * PIXEL_COLORS.length),
    rotation: 0,
  };
}

function rotateShape(shape) {
  shape.cells    = rotateCells(shape.cells);
  shape.rotation = (shape.rotation + 1) % 4;
}

function fillTray() {
  const level    = State.mode === 'adventure' ? ADVENTURE_LEVELS[State.advLevel] : null;
  const maxCells = level ? level.shapeSizeMax : 5;
  for (let i = 0; i < TRAY_COUNT; i++) {
    State.tray[i]      = generateShape(maxCells);
    State.usedSlots[i] = false;
  }
  renderTray();
  updateSlotClasses();
}

/* ═══════════════════════════════════════════════════════════════
   12. GRID LOGIC
═══════════════════════════════════════════════════════════════ */

function canPlace(cells, r0, c0) {
  return cells.every(([dr,dc]) => {
    const gr = r0+dr, gc = c0+dc;
    return gr>=0 && gr<GRID_SIZE && gc>=0 && gc<GRID_SIZE && State.grid[gr][gc]===null;
  });
}

function placeShape(slotIdx, r0, c0) {
  const shape = State.tray[slotIdx];
  if (!shape || !canPlace(shape.cells, r0, c0)) return false;

  shape.cells.forEach(([dr,dc]) => { State.grid[r0+dr][c0+dc] = shape.colorIdx; });
  State.usedSlots[slotIdx] = true;
  State.score += shape.cells.length * SCORE_PER_BLOCK;

  Audio.place();
  renderGrid();
  updateScoreDisplay();
  updateSlotClasses();

  if (State.usedSlots.every(u=>u)) fillTray();

  setTimeout(() => checkAndClearLines(), 60);
  return true;
}

async function checkAndClearLines() {
  const fullRows = [], fullCols = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    if (State.grid[r].every(v => v !== null)) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    if (State.grid.every(row => row[c] !== null)) fullCols.push(c);
  }

  const totalLines = fullRows.length + fullCols.length;
  if (totalLines === 0) { State.combo = 0; checkGameOver(); return; }

  State.combo++;
  State.totalLinesCleared += totalLines;

  const mult       = COMBO_MULT[Math.min(totalLines, COMBO_MULT.length-1)];
  const base       = totalLines * SCORE_PER_LINE;
  const comboBonus = State.combo > 1 ? Math.floor(base * 0.5 * (State.combo-1)) : 0;
  const earned     = Math.floor(base * mult) + comboBonus;
  State.score     += earned;

  // Flash animation first
  await flashLines(fullRows, fullCols);

  // Spawn smooth pixel explosions
  const cs = State.cellSize;
  fullRows.forEach(r => {
    for (let c = 0; c < GRID_SIZE; c++) {
      const ci = State.grid[r][c];
      if (ci !== null) {
        FXParticles.spawn(
          Math.round(c*cs + cs/2),
          Math.round(r*cs + cs/2),
          PIXEL_COLORS[ci % PIXEL_COLORS.length].base,
          18
        );
      }
    }
    State.grid[r].fill(null);
  });
  fullCols.forEach(col => {
    for (let r = 0; r < GRID_SIZE; r++) {
      if (fullRows.includes(r)) continue;
      const ci = State.grid[r][col];
      if (ci !== null) {
        FXParticles.spawn(
          Math.round(col*cs + cs/2),
          Math.round(r*cs + cs/2),
          PIXEL_COLORS[ci % PIXEL_COLORS.length].base,
          18
        );
      }
      State.grid[r][col] = null;
    }
  });

  Audio.clear(totalLines);
  if (totalLines >= 2 || State.combo >= 2) {
    showComboFlash(totalLines, State.combo, earned);
    Audio.combo(totalLines);
  }

  renderGrid();
  updateScoreDisplay();
  updateHighScore();
  animateScoreTick();

  if (State.mode === 'adventure') updateAdventureProgress(totalLines);

  checkGameOver();
}

function showComboFlash(lines, combo, pts) {
  const el = document.getElementById('combo-flash');
  el.className = '';
  void el.offsetWidth;
  let msg = lines >= 4 ? `ULTRA! +${pts}`
          : lines >= 3 ? `TRIPLE! +${pts}`
          : lines >= 2 ? `DOUBLE! +${pts}`
          : combo >= 3 ? `COMBO x${combo}! +${pts}`
          :              `+${pts}`;
  el.textContent = msg;
  el.classList.add(`combo-${Math.min(lines, 4)}`);
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 850);
}

function animateScoreTick() {
  const el = document.getElementById('score-display');
  el.classList.remove('score-bump');
  void el.offsetWidth;
  el.classList.add('score-bump');
  Audio.tick();
}

function shapeFitsAnywhere(shape) {
  let cur = shape.cells;
  for (let rot = 0; rot < 4; rot++) {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (canPlace(cur, r, c)) return true;
      }
    }
    cur = rotateCells(cur);
  }
  return false;
}

function checkGameOver() {
  if (!State.running) return;
  const blocked = State.tray.some((s, i) => !State.usedSlots[i] && !shapeFitsAnywhere(s));
  if (blocked) triggerGameOver();
}

/* ═══════════════════════════════════════════════════════════════
   13. DRAG & DROP
   FIX: Rotate on desktop no longer causes "pop".
   - We do NOT move/resize the slot element itself.
   - rotateSlot() only redraws the canvas in-place.
   - updateDragGhost() rebuilds the ghost after rotation.
═══════════════════════════════════════════════════════════════ */

const dragGhost = document.getElementById('drag-ghost');
const dgCtx     = dragGhost.getContext('2d');
dgCtx.imageSmoothingEnabled = false;

function pageToGrid(px, py) {
  const rect = cvs.getBoundingClientRect();
  const cs   = State.cellSize;
  // Use round instead of floor for better snapping to nearest cell
  return [
    Math.round((py - rect.top - cs/2)  / cs),
    Math.round((px - rect.left - cs/2) / cs),
  ];
}

function updateDragGhost(shape) {
  if (!shape) return;
  const cs     = State.cellSize;
  const bounds = cellBounds(shape.cells);
  const pad    = 4;
  const w      = Math.round(bounds.w * cs + pad * 2);
  const h      = Math.round(bounds.h * cs + pad * 2);

  dragGhost.width  = w;
  dragGhost.height = h;
  dragGhost.style.width  = w + 'px';
  dragGhost.style.height = h + 'px';
  dgCtx.imageSmoothingEnabled = false;
  dgCtx.clearRect(0, 0, w, h);

  shape.cells.forEach(([r, c]) => {
    drawPixelBlock(dgCtx, pad + c*cs, pad + r*cs, cs, shape.colorIdx, 0.88);
  });
}

function moveDragGhost(px, py) {
  dragGhost.style.left    = px + 'px';
  dragGhost.style.top     = py + 'px';
  dragGhost.style.display = 'block';
}
function hideDragGhost() { dragGhost.style.display = 'none'; }

/* ── Mouse drag ── */
function setupMouseDrag() {
  const slots = document.getElementById('shape-slots');

  slots.addEventListener('mousedown', e => {
    const slotEl = e.target.closest('.shape-slot');
    if (!slotEl) return;
    const idx = parseInt(slotEl.id.replace('slot-', ''), 10);
    if (isNaN(idx) || State.usedSlots[idx]) return;
    e.preventDefault();
    startDrag(idx, e.clientX, e.clientY);
  });

  document.addEventListener('mousemove', e => {
    if (!State.drag.active) return;
    moveDrag(e.clientX, e.clientY);
  });

  document.addEventListener('mouseup', e => {
    if (!State.drag.active) return;
    endDrag(e.clientX, e.clientY);
  });

  // Right-click to rotate (desktop convenience)
  slots.addEventListener('contextmenu', e => {
    e.preventDefault();
    const slotEl = e.target.closest('.shape-slot');
    if (!slotEl) return;
    const idx = parseInt(slotEl.id.replace('slot-', ''), 10);
    if (!isNaN(idx)) rotateSlot(idx);
  });
}

/* ── Touch drag via Hammer.js ── */
function setupTouchDrag() {
  for (let i = 0; i < TRAY_COUNT; i++) {
    const slotEl = document.getElementById(`slot-${i}`);
    if (!slotEl) continue;
    const idx = i;

    const hm = new Hammer.Manager(slotEl, {
      recognizers: [
        [Hammer.Pan, { direction: Hammer.DIRECTION_ALL, threshold: 5 }],
        [Hammer.Tap],
      ],
    });

    hm.on('panstart', e => {
      if (State.usedSlots[idx]) return;
      startDrag(idx, e.center.x, e.center.y);
      Audio.drag();
    });
    hm.on('panmove', e => {
      if (!State.drag.active || State.drag.slotIdx !== idx) return;
      moveDrag(e.center.x, e.center.y);
    });
    hm.on('panend pancancel', e => {
      if (!State.drag.active || State.drag.slotIdx !== idx) return;
      endDrag(e.center.x, e.center.y);
    });
    // Tap to rotate — stable, no pop
    hm.on('tap', () => {
      if (State.usedSlots[idx]) return;
      rotateSlot(idx);
    });
  }
}

function startDrag(slotIdx, px, py) {
  State.drag.active  = true;
  State.drag.slotIdx = slotIdx;
  State.drag.x = px;
  State.drag.y = py;

  document.getElementById(`slot-${slotIdx}`)?.classList.add('dragging');
  updateDragGhost(State.tray[slotIdx]);
  moveDragGhost(px, py);
  Audio.drag();
}

function moveDrag(px, py) {
  State.drag.x = px;
  State.drag.y = py;
  moveDragGhost(px, py);

  const shape  = State.tray[State.drag.slotIdx];
  if (!shape) return;

  const [row, col] = pageToGrid(px, py);
  const bounds     = cellBounds(shape.cells);
  
  // Center the shape on the cursor more precisely
  const r0 = row - Math.floor((bounds.h - 1) / 2);
  const c0 = col - Math.floor((bounds.w - 1) / 2);

  State.drag.gridR = r0;
  State.drag.gridC = c0;
  State.drag.valid = canPlace(shape.cells, r0, c0);
  renderGhost();
}

function endDrag(px, py) {
  const d = State.drag;
  if (!d.active) return;
  hideDragGhost();
  ghCtx.clearRect(0, 0, ghCvs.width, ghCvs.height);
  document.getElementById(`slot-${d.slotIdx}`)?.classList.remove('dragging');

  if (d.valid && d.gridR >= 0 && d.gridC >= 0) {
    placeShape(d.slotIdx, d.gridR, d.gridC);
  } else {
    // If drop was invalid, play error sound
    Audio.error();
  }
  
  d.active = false;
  d.slotIdx = -1;
  d.gridR = -1;
  d.gridC = -1;
  d.valid = false;
}

/**
 * rotateSlot — STABLE ROTATION
 * Only redraws the slot canvas; does NOT move the DOM element.
 * On desktop, this means no layout jump or "pop".
 */
function rotateSlot(slotIdx) {
  if (State.usedSlots[slotIdx]) return;
  const shape = State.tray[slotIdx];
  if (!shape) return;

  rotateShape(shape);              // mutate cells in-place
  renderShapeInSlot(slotIdx);      // redraw slot canvas only — no DOM size change

  Audio.rotate();

  // If currently dragging this shape, refresh the floating ghost too
  if (State.drag.active && State.drag.slotIdx === slotIdx) {
    updateDragGhost(shape);
    // Re-evaluate ghost placement with new shape bounds
    moveDrag(State.drag.x, State.drag.y);
  }
}

/* ═══════════════════════════════════════════════════════════════
   14. SCORE & ADVENTURE PROGRESS
═══════════════════════════════════════════════════════════════ */

function formatScore(n) {
  return n.toString().padStart(6, '0');
}

function updateScoreDisplay() {
  document.getElementById('score-display').textContent = formatScore(State.score);
  document.getElementById('best-display').textContent  = formatScore(State.highScore);
}

function updateHighScore() {
  if (State.score > State.highScore) {
    State.highScore = State.score;
    localStorage.setItem('spaceblocks_hs', State.highScore);
    document.getElementById('best-display').textContent      = formatScore(State.highScore);
    document.getElementById('menu-highscore').textContent    = formatScore(State.highScore);
  }
}

function loadHighScore() {
  State.highScore = parseInt(localStorage.getItem('spaceblocks_hs') || '0', 10);
  document.getElementById('menu-highscore').textContent = formatScore(State.highScore);
  document.getElementById('best-display').textContent   = formatScore(State.highScore);
}

function updateAdventureProgress(linesCleared) {
  const lvl = ADVENTURE_LEVELS[State.advLevel];
  if (!lvl) return;

  if (lvl.type === 'lines') State.advProgress += linesCleared;
  else State.advProgress = State.score;

  const pct = Math.min(100, (State.advProgress / lvl.target) * 100);
  document.getElementById('objective-progress-bar').style.width = pct + '%';
  document.getElementById('objective-count').textContent =
    `${Math.min(State.advProgress, lvl.target)}/${lvl.target}`;

  if (State.advProgress >= lvl.target) setTimeout(triggerLevelComplete, 350);
}

/* ═══════════════════════════════════════════════════════════════
   15. GAME FLOW
═══════════════════════════════════════════════════════════════ */

function startGame(mode) {
  Audio.btnClick();
  State.mode    = mode;
  State.score   = 0;
  State.combo   = 0;
  State.totalLinesCleared = 0;
  State.advLevel    = 0;
  State.advProgress = 0;

  initGrid();
  fillTray();
  State.running = true;

  document.getElementById('mode-label').textContent =
    mode === 'adventure' ? 'ADVENTURE' : 'CLASSIC';
  document.getElementById('level-label').classList.toggle('hidden', mode !== 'adventure');
  document.getElementById('level-num').textContent = '1';
  document.getElementById('objective-bar').classList.toggle('hidden', mode !== 'adventure');

  if (mode === 'adventure') loadAdventureLevel();

  hideMenuCanvas();
  showScreen('screen-game');
  resizeCanvases();
  renderGrid();
  renderTray();
  updateScoreDisplay();

  Audio.stopBGM();
  Audio.startGameBGM();
}

function loadAdventureLevel() {
  const lvl = ADVENTURE_LEVELS[State.advLevel];
  if (!lvl) return;
  State.advProgress = 0;
  document.getElementById('level-num').textContent       = lvl.level;
  document.getElementById('objective-text').textContent  = lvl.objective;
  document.getElementById('objective-count').textContent = `0/${lvl.target}`;
  document.getElementById('objective-progress-bar').style.width = '0%';
}

function restartGame() {
  Audio.btnClick();
  State.score = 0; State.combo = 0;
  State.totalLinesCleared = 0;
  State.advLevel = 0; State.advProgress = 0;
  initGrid(); fillTray();
  State.running = true;

  hideMenuCanvas();
  showScreen('screen-game');
  renderGrid(); renderTray();
  updateScoreDisplay();
  if (State.mode === 'adventure') loadAdventureLevel();

  Audio.stopBGM();
  Audio.startGameBGM();
}

function triggerGameOver() {
  State.running = false;
  Audio.stopBGM();
  Audio.gameOver();
  updateHighScore();

  document.getElementById('go-score').textContent = formatScore(State.score);
  document.getElementById('go-best').textContent  = formatScore(State.highScore);

  if (State.mode === 'adventure') {
    const lvl = ADVENTURE_LEVELS[State.advLevel];
    document.getElementById('go-stars').classList.remove('hidden');
    const [s2, s3] = lvl ? lvl.bonusStars : [0,0];
    document.getElementById('go-star-1').classList.toggle('earned', State.advProgress >= 0);
    document.getElementById('go-star-2').classList.toggle('earned', State.advProgress >= s2);
    document.getElementById('go-star-3').classList.toggle('earned', State.advProgress >= s3);
  } else {
    document.getElementById('go-stars').classList.add('hidden');
  }
  showScreen('screen-gameover');
}

function triggerLevelComplete() {
  if (!State.running) return;
  State.running = false;
  Audio.stopBGM();
  Audio.levelUp();

  const lvl      = ADVENTURE_LEVELS[State.advLevel];
  const [s2, s3] = lvl.bonusStars;
  document.getElementById('lu-score').textContent = formatScore(State.score);
  document.getElementById('lu-star-1').classList.add('active');
  document.getElementById('lu-star-2').classList.toggle('active', State.advProgress >= s2);
  document.getElementById('lu-star-3').classList.toggle('active', State.advProgress >= s3);
  showScreen('screen-levelup');
}

function nextLevel() {
  Audio.btnClick();
  State.advLevel    = Math.min(State.advLevel + 1, ADVENTURE_LEVELS.length - 1);
  State.advProgress = 0;
  State.running     = true;

  loadAdventureLevel();
  fillTray();
  showScreen('screen-game');
  renderGrid();

  Audio.stopBGM();
  Audio.startGameBGM();
}

function showMenu() {
  Audio.btnClick();
  State.running = false;
  Audio.stopBGM();
  showScreen('screen-menu');
  showMenuCanvas();
  loadHighScore();
  Audio.startMenuBGM();
}

/* ═══════════════════════════════════════════════════════════════
   16. UI HELPERS & BUTTON CLICK WIRING
═══════════════════════════════════════════════════════════════ */

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id)?.classList.add('active');
}

function updateSlotClasses() {
  for (let i = 0; i < TRAY_COUNT; i++) {
    const el = document.getElementById(`slot-${i}`);
    if (!el) continue;
    el.classList.toggle('used', State.usedSlots[i]);
    if (State.usedSlots[i]) {
      const sc = document.getElementById(`slot-canvas-${i}`);
      sc?.getContext('2d').clearRect(0, 0, sc.width, sc.height);
    }
  }
}

// Wire click sound to ALL px-btn buttons generically
function wireButtonSounds() {
  document.querySelectorAll('.px-btn, .px-btn-sm').forEach(btn => {
    btn.addEventListener('pointerdown', () => Audio.btnClick());
  });
}

/* ═══════════════════════════════════════════════════════════════
   17. INIT
═══════════════════════════════════════════════════════════════ */

function init() {
  loadHighScore();
  initBgParticles();
  initMenuCanvas();
  setupMouseDrag();
  setupTouchDrag();
  resizeCanvases();
  showScreen('screen-menu');
  Audio.init();
  wireButtonSounds();

  // Start menu BGM after first user interaction (browser autoplay policy)
  const startMenuMusic = () => {
    Audio.startMenuBGM();
    document.removeEventListener('pointerdown', startMenuMusic);
    document.removeEventListener('keydown',     startMenuMusic);
  };
  document.addEventListener('pointerdown', startMenuMusic, { once: true });
  document.addEventListener('keydown',     startMenuMusic, { once: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
