"use strict";

/* ═══════════════════════════════════════════════════════════════
   1. CONSTANTS & CONFIG
═══════════════════════════════════════════════════════════════ */

const GRID_SIZE = 8;
const TRAY_COUNT = 3;
const SCORE_PER_BLOCK = 5;
const SCORE_PER_LINE = 100;
const COMBO_MULT = [1, 1, 2, 3, 5];

const REDUCED_MOTION =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const PIXEL_COLORS = [
  { base: "#00e8f8", light: "#aaffff", dark: "#007a90", shadow: "#003040" },
  { base: "#ff00dd", light: "#ff99ff", dark: "#880077", shadow: "#350030" },
  { base: "#8844ff", light: "#ccaaff", dark: "#441188", shadow: "#1a0044" },
  { base: "#00ff55", light: "#aaffcc", dark: "#007722", shadow: "#003311" },
  { base: "#ff7700", light: "#ffcc88", dark: "#883300", shadow: "#331100" },
  { base: "#ffdd00", light: "#ffff99", dark: "#887700", shadow: "#333300" },
  { base: "#ff2244", light: "#ffaaaa", dark: "#880011", shadow: "#330011" },
  { base: "#00ffcc", light: "#aaffee", dark: "#007755", shadow: "#003322" },
];

/* ═══════════════════════════════════════════════════════════════
   2. SHAPE DEFINITIONS
═══════════════════════════════════════════════════════════════ */

const SHAPES = [
  { name: "dot", cells: [[0, 0]] },
  {
    name: "h2",
    cells: [
      [0, 0],
      [0, 1],
    ],
  },
  {
    name: "v2",
    cells: [
      [0, 0],
      [1, 0],
    ],
  },
  {
    name: "L3h",
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
    ],
  },
  {
    name: "L3v",
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
    ],
  },
  {
    name: "L3a",
    cells: [
      [0, 0],
      [0, 1],
      [1, 0],
    ],
  },
  {
    name: "L3b",
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
    ],
  },
  {
    name: "L3c",
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
    ],
  },
  {
    name: "L3d",
    cells: [
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    name: "I4h",
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ],
  },
  {
    name: "I4v",
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
  },
  {
    name: "O4",
    cells: [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
  },
  {
    name: "T4",
    cells: [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
  {
    name: "L4a",
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
    ],
  },
  {
    name: "L4b",
    cells: [
      [0, 0],
      [0, 1],
      [1, 0],
      [2, 0],
    ],
  },
  {
    name: "J4a",
    cells: [
      [0, 1],
      [1, 1],
      [2, 0],
      [2, 1],
    ],
  },
  {
    name: "J4b",
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
  {
    name: "S4",
    cells: [
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
    ],
  },
  {
    name: "Z4",
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ],
  },
  {
    name: "I5h",
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ],
  },
  {
    name: "I5v",
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ],
  },
  {
    name: "P5",
    cells: [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
      [2, 0],
    ],
  },
  {
    name: "L5",
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [3, 1],
    ],
  },
  {
    name: "U5",
    cells: [
      [0, 0],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
  {
    name: "3x2",
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  },
];

function rotateCells(cells) {
  const r = cells.map(([row, col]) => [col, -row]);
  const minR = Math.min(...r.map(([x]) => x));
  const minC = Math.min(...r.map(([, y]) => y));
  return r.map(([x, y]) => [x - minR, y - minC]);
}

function cellBounds(cells) {
  const rows = cells.map(([r]) => r);
  const cols = cells.map(([, c]) => c);
  return {
    h: Math.max(...rows) + 1,
    w: Math.max(...cols) + 1,
  };
}

/* ═══════════════════════════════════════════════════════════════
   3. AUDIO MANAGER
═══════════════════════════════════════════════════════════════ */

const GameAudio = (() => {
  let muted = false;
  let actx = null;

  /* ── Web Audio context ── */
  function getCtx() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    return actx;
  }

  /* ── Synth helpers ── */
  function synth(type, freq, dur, vol = 0.15, attack = 0.003) {
    if (muted) return;
    try {
      const ac = getCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(0, ac.currentTime);
      gain.gain.linearRampToValueAtTime(vol, ac.currentTime + attack);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + dur + 0.05);
    } catch (e) {}
  }

  function bleep(freq, dur = 0.06, vol = 0.1) {
    synth("square", freq, dur, vol, 0.001);
  }

  function noiseSweep(f0, f1, dur, vol = 0.12) {
    if (muted) return;
    try {
      const ac = getCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f0, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(f1, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + dur + 0.05);
    } catch (e) {}
  }

  /* ── Howler SFX ── */
  let sfxLoaded = false;
  let clickHowl = null;
  let errorHowl = null;

  function initHowlSfx() {
    if (sfxLoaded || typeof Howl === "undefined") return;
    sfxLoaded = true;

    clickHowl = new Howl({
      src: [
        "https://cdn.jsdelivr.net/gh/Calinou/kenney-interface-sounds@master/addons/kenney_interface_sounds/click_002.wav",
        "https://cdn.jsdelivr.net/gh/Calinou/kenney-interface-sounds@master/addons/kenney_interface_sounds/switch_002.wav",
      ],
      volume: 0.6,
      html5: false,
      onloaderror: () => {
        clickHowl = null;
      },
    });

    errorHowl = new Howl({
      src: [
        "https://cdn.jsdelivr.net/gh/Calinou/kenney-interface-sounds@master/addons/kenney_interface_sounds/error_001.wav",
      ],
      volume: 0.5,
      html5: false,
    });
  }

  function playClick() {
    if (muted) return;
    if (clickHowl) {
      try {
        clickHowl.play();
      } catch (e) {}
    }
    bleep(440, 0.04, 0.08);
    bleep(660, 0.03, 0.05);
  }

  /* ── Fesliyan Studios BGM via Howler ── */
  const bgmInstances = {};
  let currentBgm = null;

  const BGM_TRACKS = {
    menu: [
      "2020-03-22_-_8_Bit_Surf_-_FesliyanStudios.com_-_David_Renda.mp3",
      "https://www.fesliyanstudios.com/musicfiles/2014-11-09_-_8_Bit_Menu_-_www.FesliyanStudios.com%20Private%20Use/2014-11-09_-_8_Bit_Menu_-_www.FesliyanStudios.com%20Private%20Use.mp3",
    ],
    game: [
      "2020-03-22_-_8_Bit_Surf_-_FesliyanStudios.com_-_David_Renda.mp3",
      "https://www.fesliyanstudios.com/musicfiles/2021-08-16_-_8_Bit_Adventure_-_www.FesliyanStudios.com/2021-08-16_-_8_Bit_Adventure_-_www.FesliyanStudios.com.mp3",
    ],
  };

  function startBGM(trackKey) {
    if (typeof Howl === "undefined" || muted || bgmMuted) return;

    // Stop currently playing track if it's different
    if (currentBgm && currentBgm !== bgmInstances[trackKey]) {
      currentBgm.pause();
    }

    // Lazy load the track only once to save resources
    if (!bgmInstances[trackKey]) {
      bgmInstances[trackKey] = new Howl({
        src: BGM_TRACKS[trackKey] || BGM_TRACKS.game,
        loop: true,
        volume: 0,
        html5: false, // FIX: Disabled HTML5 mode to permanently prevent pool exhaustion
        preload: true,
      });
    }

    currentBgm = bgmInstances[trackKey];

    // Play and fade in
    if (!currentBgm.playing()) {
      currentBgm.play();
      currentBgm.fade(0, 0.28, 1000);
    }
  }

  function stopBGM() {
    if (currentBgm) {
      currentBgm.fade(currentBgm.volume(), 0, 600);
      const trackToStop = currentBgm;
      setTimeout(() => {
        if (trackToStop) trackToStop.pause();
      }, 600);
    }
  }

  /* ── Ambient drone fallback ── */
  let drones = [];
  function startDrone() {
    if (muted || drones.length) return;
    try {
      const ac = getCtx();
      [55, 110, 165].forEach((f) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        const filt = ac.createBiquadFilter();
        filt.type = "lowpass";
        filt.frequency.value = 600;
        osc.type = "sine";
        osc.frequency.value = f;
        osc.connect(filt);
        filt.connect(gain);
        gain.connect(ac.destination);
        gain.gain.setValueAtTime(0, ac.currentTime);
        gain.gain.linearRampToValueAtTime(0.018, ac.currentTime + 3);
        osc.start();
        drones.push({ osc, gain });
      });
    } catch (e) {}
  }
  function stopDrone() {
    try {
      const ac = getCtx();
      drones.forEach(({ osc, gain }) => {
        gain.gain.linearRampToValueAtTime(0, ac.currentTime + 1);
        osc.stop(ac.currentTime + 1.1);
      });
    } catch (e) {}
    drones = [];
  }

  return {
    get muted() {
      return muted;
    },

    init() {
      initHowlSfx();
      const sliders = document.querySelectorAll(".nes-slider");
      if (sliders.length > 0) {
        this.setVolume(parseFloat(sliders[0].value));
      }
    },

    /* ── UI sounds ── */
    btnClick() {
      playClick();
    },
    place() {
      playClick();
      bleep(500, 0.04, 0.06);
    },
    error() {
      if (!muted && errorHowl)
        try {
          errorHowl.play();
        } catch (e) {}
    },
    rotate() {
      if (!muted) bleep(800, 0.05, 0.09);
    },
    drag() {
      if (!muted) bleep(300, 0.03, 0.05);
    },

    clear(lines = 1) {
      if (muted) return;
      const base = 330 + lines * 110;
      bleep(base, 0.07, 0.13);
      setTimeout(() => bleep(base * 1.25, 0.07, 0.11), 55);
      setTimeout(() => bleep(base * 1.5, 0.09, 0.13), 110);
      if (lines >= 2)
        setTimeout(() => {
          [base * 2, base * 2.5, base * 3].forEach((f, i) =>
            setTimeout(() => bleep(f, 0.08, 0.09), i * 40),
          );
        }, 190);
      noiseSweep(700, 80, 0.3, 0.09);
    },
    combo(n) {
      if (muted) return;
      const root = 440;
      [1, 1.25, 1.75, 2, 2.5].slice(0, Math.min(n + 1, 6)).forEach((m, i) => {
        setTimeout(() => bleep(root * m, 0.07, 0.1), i * 45);
      });
    },
    gameOver() {
      if (muted) return;
      noiseSweep(500, 60, 0.5, 0.18);
      setTimeout(() => noiseSweep(350, 40, 0.6, 0.14), 300);
      setTimeout(() => bleep(80, 0.5, 0.16), 700);
    },
    levelUp() {
      if (muted) return;
      [523, 659, 784, 1047, 1319].forEach((f, i) =>
        setTimeout(() => bleep(f, 0.09, 0.12), i * 70),
      );
    },
    tick() {
      if (!muted) bleep(1100, 0.03, 0.05);
    },
    powerUp() {
      if (muted) return;
      bleep(880, 0.08, 0.12);
      setTimeout(() => bleep(1100, 0.08, 0.12), 80);
      setTimeout(() => bleep(1320, 0.12, 0.14), 160);
      setTimeout(() => noiseSweep(400, 1200, 0.15, 0.08), 100);
    },

    /* ── BGM control ──
     * FIX: Removed undefined `bgmHowl` references. The BGM system uses
     * `currentBgm` (set inside startBGM()) as the active track handle.
     * The drone fallback only starts when no Howler BGM is available.
     */
    startMenuBGM() {
      if (!bgmMuted) {
        startBGM("menu");
        if (!currentBgm) startDrone();
      }
    },
    startGameBGM() {
      if (!bgmMuted) {
        startBGM("game");
        if (!currentBgm) startDrone();
      }
    },
    stopBGM() {
      stopBGM();
      stopDrone();
    },

    pauseBGM() {
      if (currentBgm && currentBgm.playing()) currentBgm.pause();
      stopDrone();
    },
    resumeBGM() {
      if (muted || bgmMuted) return;
      if (currentBgm) {
        if (!currentBgm.playing()) currentBgm.play();
      } else {
        startDrone();
      }
    },

    toggleMute() {
      muted = !muted;
      updateSettingsModalButtons();
    },

    setMuted(v) {
      muted = !!v;
      updateSettingsModalButtons();
    },

    setVolume(v) {
      if (typeof Howler !== "undefined") {
        Howler.volume(v);
      }
    },
  };
})();

function toggleAudio() {
  GameAudio.toggleMute();
  updateSettingsModalButtons();
}
function toggleSFX() {
  GameAudio.toggleMute();
  updateSettingsModalButtons();
  saveSettings();
}
function toggleBGM() {
  bgmMuted = !bgmMuted;
  if (bgmMuted) {
    GameAudio.stopBGM();
  } else {
    if (State.running) GameAudio.startGameBGM();
    else GameAudio.startMenuBGM();
  }
  updateSettingsModalButtons();
  saveSettings();
}
function toggleCRT() {
  crtEnabled = !crtEnabled;
  document.body.classList.toggle("crt-off", !crtEnabled);
  updateSettingsModalButtons();
  saveSettings();
}

function saveSettings() {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        sfxMuted: GameAudio.muted,
        bgmMuted: bgmMuted,
        crt: crtEnabled,
        volume: currentVolume,
      }),
    );
  } catch (e) {}
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (typeof s.sfxMuted === "boolean") GameAudio.setMuted(s.sfxMuted);
    if (typeof s.bgmMuted === "boolean") bgmMuted = s.bgmMuted;
    if (typeof s.crt === "boolean") {
      crtEnabled = s.crt;
      document.body.classList.toggle("crt-off", !crtEnabled);
    }
    if (typeof s.volume === "number") {
      currentVolume = s.volume;
      GameAudio.setVolume(s.volume);
      document.querySelectorAll(".nes-slider").forEach((el) => {
        if (el.type === "range") el.value = s.volume;
      });
    }
  } catch (e) {}
}
function updateVolume(v) {
  currentVolume = parseFloat(v);
  GameAudio.setVolume(currentVolume);
  document.querySelectorAll(".nes-slider").forEach((el) => {
    if (el.type === "range" && el.value !== v) el.value = v;
  });
  saveSettings();
}
function openSettingsModal() {
  updateSettingsModalButtons();
  lastFocusedBeforeModal = document.activeElement;
  document.getElementById("settings-modal-overlay").classList.remove("hidden");
  document.getElementById("settings-modal").classList.remove("hidden");
  document.querySelector(".settings-header .nes-btn")?.focus();
}
function closeSettingsModal() {
  document.getElementById("settings-modal-overlay").classList.add("hidden");
  document.getElementById("settings-modal").classList.add("hidden");
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
    lastFocusedBeforeModal.focus();
  }
  lastFocusedBeforeModal = null;
}
function updateSettingsModalButtons() {
  const sfxBtn = document.querySelector(".sfx-toggle");
  const bgmBtn = document.querySelector(".bgm-toggle");
  if (sfxBtn) {
    sfxBtn.textContent = GameAudio.muted ? "SFX:OFF" : "SFX:ON";
    sfxBtn.classList.toggle("is-success", !GameAudio.muted);
    sfxBtn.classList.toggle("is-error", GameAudio.muted);
  }
  if (bgmBtn) {
    bgmBtn.textContent = bgmMuted ? "BGM:OFF" : "BGM:ON";
    bgmBtn.classList.toggle("is-success", !bgmMuted);
    bgmBtn.classList.toggle("is-error", bgmMuted);
  }
  const crtBtn = document.querySelector(".crt-toggle");
  if (crtBtn) {
    crtBtn.textContent = crtEnabled ? "CRT:ON" : "CRT:OFF";
    crtBtn.classList.toggle("is-success", crtEnabled);
    crtBtn.classList.toggle("is-error", !crtEnabled);
  }
}

/* ═══════════════════════════════════════════════════════════════
   5. SPACE FIELD — unified background renderer
   One canvas, one RAF loop. Modes:
     "menu"  — drifting stars + falling blocks + meteors
     "game"  — drifting stars + meteors
     "off"   — cleared, loop stopped
   Honors prefers-reduced-motion with a static single draw.
═══════════════════════════════════════════════════════════════ */

const MENU_SHAPES_SIMPLE = [
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [0, 3],
  ],
  [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1],
  ],
];

const SpaceField = (() => {
  let cv = null;
  let ctx = null;
  let rafId = null;
  let mode = "off";
  let lastT = 0;
  let nextMeteorAt = 0;
  let stars = [];
  let blocks = [];
  let meteors = [];

  function ensure() {
    if (cv) return;
    cv = document.getElementById("space-field");
    if (!cv) {
      cv = document.createElement("canvas");
      cv.id = "space-field";
      document.body.insertBefore(cv, document.body.firstChild);
    }
    ctx = cv.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    resize();
    window.addEventListener("resize", resize);
    seedStars();
  }

  function resize() {
    if (!cv) return;
    cv.width = window.innerWidth;
    cv.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;
    if (REDUCED_MOTION && mode !== "off") drawStatic();
  }

  function seedStars() {
    stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: 0.02 + Math.random() * 0.08,
      size: Math.random() < 0.2 ? 2 : 1,
      phase: Math.random() * Math.PI * 2,
      tint: Math.random(),
    }));
  }

  function addBlock(randomY) {
    const cellSz = 16 + Math.floor(Math.random() * 14);
    const shape =
      MENU_SHAPES_SIMPLE[Math.floor(Math.random() * MENU_SHAPES_SIMPLE.length)];
    const colIdx = Math.floor(Math.random() * PIXEL_COLORS.length);
    const x = Math.random() * Math.max(1, window.innerWidth - cellSz * 4);
    const y = randomY
      ? -cellSz * 5 - Math.random() * window.innerHeight
      : -cellSz * 5 - Math.random() * 100;
    blocks.push({
      shape,
      colIdx,
      cellSz,
      x,
      y,
      vy: 0.4 + Math.random() * 0.9,
      rotation: Math.floor(Math.random() * 4),
    });
  }

  function seedBlocks() {
    blocks = [];
    const count = Math.floor(window.innerWidth / 50);
    for (let i = 0; i < count; i++) addBlock(true);
  }

  function spawnMeteor(now) {
    const fromLeft = Math.random() < 0.5;
    const sp = 6 + Math.random() * 6;
    meteors.push({
      x: fromLeft ? -40 : cv.width + 40,
      y: Math.random() * cv.height * 0.55,
      vx: fromLeft ? sp : -sp,
      vy: 1.6 + Math.random() * 2.2,
      life: 1,
      decay: 0.01 + Math.random() * 0.01,
      trail: 55 + Math.random() * 55,
      color: Math.random() < 0.3 ? "#00f8ff" : "#ffffff",
    });
    nextMeteorAt =
      now +
      (mode === "menu" ? 5000 + Math.random() * 6000 : 3500 + Math.random() * 5000);
  }

  function drawStars(now) {
    for (const s of stars) {
      const tw = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(now / 600 + s.phase));
      ctx.globalAlpha = tw;
      ctx.fillStyle =
        s.tint < 0.72 ? "#ffffff" : s.tint < 0.88 ? "#88bbff" : "#ffdd00";
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawMeteors(dt) {
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx * (dt / 16.7);
      m.y += m.vy * (dt / 16.7);
      m.life -= m.decay * (dt / 16.7);
      if (m.life <= 0 || m.x < -140 || m.x > cv.width + 140) {
        meteors.splice(i, 1);
        continue;
      }
      const len = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / len) * m.trail;
      const ty = m.y - (m.vy / len) * m.trail;
      ctx.globalAlpha = Math.max(0, m.life) * 0.85;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.round(m.x), Math.round(m.y));
      ctx.lineTo(Math.round(tx), Math.round(ty));
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, m.life);
      ctx.fillStyle = m.color;
      ctx.fillRect(Math.round(m.x) - 1, Math.round(m.y) - 1, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  function drawBlocks(dt) {
    const H = cv.height;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      b.y += b.vy * (dt / 16.7);
      if (b.y > H + 200) {
        blocks[i] = null;
        continue;
      }
      let cells = b.shape;
      for (let r = 0; r < b.rotation; r++) cells = rotateCells(cells);
      cells.forEach(([row, col]) => {
        drawPixelBlock(
          ctx,
          b.x + col * b.cellSz,
          b.y + row * b.cellSz,
          b.cellSz,
          b.colIdx,
          0.85,
        );
      });
    }
    blocks = blocks.filter(Boolean);
    while (blocks.length < Math.floor(window.innerWidth / 80)) addBlock(false);
  }

  function drawStatic() {
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawStars(0);
    if (mode === "menu") {
      for (const b of blocks) {
        let cells = b.shape;
        for (let r = 0; r < b.rotation; r++) cells = rotateCells(cells);
        cells.forEach(([row, col]) => {
          drawPixelBlock(
            ctx,
            b.x + col * b.cellSz,
            b.y + row * b.cellSz,
            b.cellSz,
            b.colIdx,
            0.85,
          );
        });
      }
    }
  }

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(50, now - lastT || 16);
    lastT = now;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const s of stars) {
      s.x -= s.vx * (dt / 16.7);
      if (s.x < -2) s.x = cv.width + 1;
    }
    drawStars(now);
    if (now >= nextMeteorAt) spawnMeteor(now);
    drawMeteors(dt);
    if (mode === "menu") drawBlocks(dt);
  }

  function startLoop() {
    if (rafId === null) {
      lastT = performance.now();
      nextMeteorAt = lastT + 2000;
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    init() {
      ensure();
    },
    resize() {
      if (cv) resize();
    },
    setMode(m) {
      if (m === mode) return;
      ensure();
      mode = m;
      if (m === "off") {
        stopLoop();
        ctx.clearRect(0, 0, cv.width, cv.height);
        blocks = [];
        meteors = [];
        return;
      }
      if (m === "menu") seedBlocks();
      if (REDUCED_MOTION) {
        stopLoop();
        drawStatic();
      } else {
        startLoop();
      }
    },
  };
})();

/* ── Call-site-compatible facades ─────────────────────────── */
function initMenuCanvas() {
  SpaceField.init();
  SpaceField.setMode("menu");
}
function resizeMenuCanvas() {
  SpaceField.resize();
}
function showMenuCanvas() {
  SpaceField.setMode("menu");
}
function hideMenuCanvas() {
  SpaceField.setMode("off");
}

/* ═══════════════════════════════════════════════════════════════
   6. SMOOTH PIXEL EXPLOSION
═══════════════════════════════════════════════════════════════ */

const FXParticles = (() => {
  const particles = [];
  let rafRunning = false;
  let fxCanvas = null;
  let fxCtx_ = null;

  function getCanvas() {
    if (!fxCanvas) {
      fxCanvas = document.getElementById("fxCanvas");
      if (fxCanvas) {
        fxCtx_ = fxCanvas.getContext("2d");
        fxCtx_.imageSmoothingEnabled = false;
      }
    }
    return fxCtx_;
  }

  function loop() {
    const c = getCanvas();
    if (!c) {
      rafRunning = false;
      return;
    }

    c.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    let alive = false;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.95;
      p.vy = p.vy * 0.95 + 0.12;
      p.life -= p.decay;

      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      alive = true;

      const alpha = Math.min(1, p.life * 1.4);
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      c.restore();
    }

    if (alive) {
      requestAnimationFrame(loop);
    } else {
      rafRunning = false;
      c.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
  }

  return {
    spawn(cx, cy, colorBase, count = 22) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.9;
        const speed = 1.8 + Math.random() * 4.5;
        const size = Math.max(2, Math.floor(2 + Math.random() * 5));
        particles.push({
          x: cx - size / 2,
          y: cy - size / 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.7 + Math.random() * 0.5,
          decay: 0.012 + Math.random() * 0.018,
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
    7. SHOOTING STARS
 ═══════════════════════════════════════════════════════════════ */

/* ShootingStars facade — now backed by SpaceField */
const ShootingStars = {
  start() {
    SpaceField.setMode("game");
  },
  stop() {
    SpaceField.setMode("off");
  },
};

/* ═══════════════════════════════════════════════════════════════
    7. ADVENTURE LEVELS
═══════════════════════════════════════════════════════════════ */

const ADVENTURE_LEVELS = [
  {
    level: 1,
    title: "ASTEROID BELT",
    objective: "CLEAR 5 LINES",
    type: "lines",
    target: 5,
    shapeSizeMax: 4,
    bonusStars: [3, 5],
  },
  {
    level: 2,
    title: "LUNAR DRIFT",
    objective: "CLEAR 8 LINES",
    type: "lines",
    target: 8,
    shapeSizeMax: 5,
    bonusStars: [5, 8],
  },
  {
    level: 3,
    title: "NEBULA CORE",
    objective: "SCORE 1500",
    type: "score",
    target: 1500,
    shapeSizeMax: 5,
    bonusStars: [900, 1500],
  },
  {
    level: 4,
    title: "PULSAR RING",
    objective: "CLEAR 12 LINES",
    type: "lines",
    target: 12,
    shapeSizeMax: 5,
    bonusStars: [8, 12],
  },
  {
    level: 5,
    title: "GALACTIC CORE",
    objective: "SCORE 3000",
    type: "score",
    target: 3000,
    shapeSizeMax: 9,
    bonusStars: [2000, 3000],
  },
  {
    level: 6,
    title: "SUPERNOVA",
    objective: "CLEAR 20 LINES",
    type: "lines",
    target: 20,
    shapeSizeMax: 9,
    bonusStars: [13, 20],
  },
  {
    level: 7,
    title: "EVENT HORIZON",
    objective: "SCORE 6000",
    type: "score",
    target: 6000,
    shapeSizeMax: 9,
    bonusStars: [4000, 6000],
  },
  {
    level: 8,
    title: "THE VOID",
    objective: "CLEAR 30 LINES",
    type: "lines",
    target: 30,
    shapeSizeMax: 9,
    bonusStars: [20, 30],
  },
];

/* ═══════════════════════════════════════════════════════════════
   8. GAME STATE
═══════════════════════════════════════════════════════════════ */

const State = {
  mode: "classic",
  running: false,
  paused: false,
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
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    moved: false,
    gridR: -1,
    gridC: -1,
    valid: false,
    lastGridR: -1,
    lastGridC: -1,
  },
  cellSize: 44,
  currentInfiniteColor: 0,
};

function initGrid() {
  State.grid = Array.from({ length: GRID_SIZE }, () =>
    Array(GRID_SIZE).fill(null),
  );
}

/* ═══════════════════════════════════════════════════════════════
   9. CANVAS & LAYOUT
═══════════════════════════════════════════════════════════════ */

const cvs = document.getElementById("gameCanvas");
const fxCvs = document.getElementById("fxCanvas");
const ghCvs = document.getElementById("ghostCanvas");
const ctx = cvs.getContext("2d");
const fxCtx = fxCvs.getContext("2d");
const ghCtx = ghCvs.getContext("2d");

[ctx, fxCtx, ghCtx].forEach((c) => {
  c.imageSmoothingEnabled = false;
});

function resizeCanvases() {
  const gameArea = document.getElementById("game-area");
  if (!gameArea) return;

  const isMobile = window.innerWidth < 500 || navigator.maxTouchPoints > 0;
  const mobileScale = isMobile ? 0.85 : 1;

  const areaW = gameArea.clientWidth || window.innerWidth;
  const areaH = gameArea.clientHeight || Math.floor(window.innerHeight * 0.62);
  const cellSize = Math.floor(
    Math.max(
      28,
      Math.min(Math.floor(Math.min(areaW, areaH) / GRID_SIZE) - 2, 58),
    ) * mobileScale,
  );
  const gridPx = cellSize * GRID_SIZE;

  State.cellSize = cellSize;

  const wrap = document.getElementById("canvas-wrap");
  [cvs, fxCvs, ghCvs].forEach((c) => {
    c.width = gridPx;
    c.height = gridPx;
    c.style.width = gridPx + "px";
    c.style.height = gridPx + "px";
    c.getContext("2d").imageSmoothingEnabled = false;
  });
  wrap.style.width = gridPx + "px";
  wrap.style.height = gridPx + "px";

  const slotSize = Math.floor(
    Math.max(78, Math.min(cellSize * 4, 105)) * mobileScale,
  );
  for (let i = 0; i < TRAY_COUNT; i++) {
    const sc = document.getElementById(`slot-canvas-${i}`);
    if (sc) {
      sc.width = slotSize;
      sc.height = slotSize;
      sc.style.width = slotSize + "px";
      sc.style.height = slotSize + "px";
      sc.getContext("2d").imageSmoothingEnabled = false;
    }
  }
}

window.addEventListener("resize", () => {
  resizeMenuCanvas();
  resizeCanvases();
  if (State.running) {
    renderGrid();
    renderTray();
  }
});

/* ═══════════════════════════════════════════════════════════════
   10. PIXEL-ART BLOCK RENDERING
═══════════════════════════════════════════════════════════════ */

function drawPixelBlock(c, x, y, size, colorIdx, alpha = 1) {
  const col = PIXEL_COLORS[colorIdx % PIXEL_COLORS.length];
  const px = Math.round(x);
  const py = Math.round(y);
  const s = Math.round(size);
  const gap = 2;
  const bev = Math.max(3, Math.round(s * 0.16));

  c.save();
  c.globalAlpha = alpha;

  c.fillStyle = "rgba(0,0,0,0.35)";
  c.fillRect(px + 3, py + 3, s, s);

  c.fillStyle = col.shadow;
  c.fillRect(px, py, s, s);

  c.fillStyle = col.base;
  c.fillRect(px + gap, py + gap, s - gap * 2, s - gap * 2);

  c.fillStyle = "rgba(255,255,255,0.25)";
  c.fillRect(px + gap, py + gap, s - gap * 2, bev);
  c.fillRect(px + gap, py + gap, bev, s - gap * 2);

  c.fillStyle = col.light;
  c.fillRect(px + gap + 2, py + gap + 2, bev, bev);

  c.fillStyle = col.dark;
  const innerSize = s - gap * 2 - bev * 2;
  c.fillRect(px + gap + bev, py + gap + bev, innerSize, innerSize);

  c.fillStyle = col.base;
  c.fillRect(
    px + gap + bev + 2,
    py + gap + bev + 2,
    innerSize - 4,
    innerSize - 4,
  );

  c.fillStyle = "rgba(255,255,255,0.12)";
  c.fillRect(
    px + gap + bev + 4,
    py + gap + bev + 4,
    innerSize / 3,
    innerSize / 3,
  );

  c.restore();
}

function drawGhostBlock(c, x, y, size, colorIdx, valid = true) {
  const col = PIXEL_COLORS[colorIdx % PIXEL_COLORS.length];
  const px = Math.round(x);
  const py = Math.round(y);
  const s = Math.round(size);

  c.save();
  c.globalAlpha = valid ? 0.55 : 0.2;
  c.strokeStyle = valid ? col.base : "#ff2244";
  c.lineWidth = 2;
  c.setLineDash([3, 3]);
  c.strokeRect(px + 2, py + 2, s - 4, s - 4);
  c.setLineDash([]);

  c.globalAlpha = valid ? 0.14 : 0.06;
  c.fillStyle = col.base;
  c.fillRect(px + 3, py + 3, s - 6, s - 6);

  c.restore();
}

function renderGrid() {
  const cs = State.cellSize;
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = "#030612";
  ctx.fillRect(0, 0, cvs.width, cvs.height);

  ctx.fillStyle = "#0c1228";
  for (let r = 0; r <= GRID_SIZE; r++) ctx.fillRect(0, r * cs, cvs.width, 1);
  for (let c = 0; c <= GRID_SIZE; c++) ctx.fillRect(c * cs, 0, 1, cvs.height);

  ctx.fillStyle = "#0e1a30";
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!State.grid[r][c]) {
        const cx = Math.round(c * cs + cs / 2 - 1);
        const cy = Math.round(r * cs + cs / 2 - 1);
        ctx.fillRect(cx, cy, 2, 2);
      }
    }
  }

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const ci = State.grid[r][c];
      if (ci !== null) drawPixelBlock(ctx, c * cs, r * cs, cs, ci);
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
    const gr = d.gridR + dr,
      gc = d.gridC + dc;
    if (gr >= 0 && gr < GRID_SIZE && gc >= 0 && gc < GRID_SIZE) {
      drawGhostBlock(ghCtx, gc * cs, gr * cs, cs, shape.colorIdx, d.valid);
    }
  });
}

let rainbowPhase = 0;

function checkPreviewLines() {
  const d = State.drag;
  if (!d.active || d.slotIdx < 0 || !d.valid) return { rows: [], cols: [] };
  const shape = State.tray[d.slotIdx];
  if (!shape) return { rows: [], cols: [] };

  const tempGrid = State.grid.map((row) => [...row]);
  shape.cells.forEach(([dr, dc]) => {
    const gr = d.gridR + dr;
    const gc = d.gridC + dc;
    if (gr >= 0 && gr < GRID_SIZE && gc >= 0 && gc < GRID_SIZE) {
      tempGrid[gr][gc] = 0;
    }
  });

  const rows = [];
  const cols = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (tempGrid[r].every((c) => c !== null)) rows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    if (tempGrid.every((row) => row[c] !== null)) cols.push(c);
  }
  return { rows, cols };
}

function renderPreviewHighlight() {
  const d = State.drag;
  if (!d.active || d.slotIdx < 0 || !d.valid) return;
  const { rows, cols } = checkPreviewLines();
  if (rows.length === 0 && cols.length === 0) return;

  const cs = State.cellSize;
  rainbowPhase = (rainbowPhase + 3) % 360;

  rows.forEach((r) => {
    const hue = (rainbowPhase + r * 30) % 360;
    const color = `hsla(${hue}, 100%, 60%, 0.35)`;
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(0, r * cs + 2, cvs.width, cs - 4);
    ctx.restore();
  });

  cols.forEach((c) => {
    const hue = (rainbowPhase + c * 30 + 60) % 360;
    const color = `hsla(${hue}, 100%, 60%, 0.35)`;
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(c * cs + 2, 0, cs - 4, cvs.height);
    ctx.restore();
  });
}

function renderShapeInSlot(idx) {
  const sc = document.getElementById(`slot-canvas-${idx}`);
  if (!sc) return;
  const sCtx = sc.getContext("2d");
  sCtx.imageSmoothingEnabled = false;
  sCtx.clearRect(0, 0, sc.width, sc.height);

  const shape = State.tray[idx];
  if (!shape || State.usedSlots[idx]) return;

  const bounds = cellBounds(shape.cells);
  const cs = Math.floor(
    Math.min(sc.width / bounds.w, sc.height / bounds.h) - 1,
  );
  const offX = Math.floor((sc.width - bounds.w * cs) / 2);
  const offY = Math.floor((sc.height - bounds.h * cs) / 2);

  shape.cells.forEach(([r, c]) => {
    drawPixelBlock(sCtx, offX + c * cs, offY + r * cs, cs, shape.colorIdx);
  });
}

function renderTray() {
  for (let i = 0; i < TRAY_COUNT; i++) renderShapeInSlot(i);
}

function flashLines(rows, cols) {
  return new Promise((resolve) => {
    const cs = State.cellSize;
    let frame = 0;
    const frames = 10;
    function tick() {
      ctx.save();
      ctx.fillStyle =
        frame % 2 === 0 ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.12)";
      rows.forEach((r) =>
        ctx.fillRect(0, Math.round(r * cs), cvs.width, Math.round(cs)),
      );
      cols.forEach((c) =>
        ctx.fillRect(Math.round(c * cs), 0, Math.round(cs), cvs.height),
      );
      ctx.restore();
      frame++;
      if (frame < frames) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}

/* ═══════════════════════════════════════════════════════════════
    11. POPUP WORDS & VOICE OVER
 ═══════════════════════════════════════════════════════════════ */

let bgmMuted = false;
let crtEnabled = true;
let currentVolume = 0.5;
let lastFocusedBeforeModal = null;
const SETTINGS_KEY = "spaceblocks_settings";

function showPopupWord(word, color = "cyan", x, y) {
  const el = document.createElement("div");
  el.className = `popup-word color-${color}`;
  el.textContent = word;
  if (x !== undefined && y !== undefined) {
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.transform = "translate(-50%, -50%)";
  }
  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

/* ═══════════════════════════════════════════════════════════════
    12. SHAPE LOGIC
 ═══════════════════════════════════════════════════════════════ */

function generateShape(maxCells = 5) {
  const pool = SHAPES.filter((s) => s.cells.length <= maxCells);
  const def = pool[Math.floor(Math.random() * pool.length)];
  const colorIdx =
    State.mode === "classic"
      ? State.currentInfiniteColor
      : Math.floor(Math.random() * PIXEL_COLORS.length);
  return {
    cells: def.cells.map((c) => [...c]),
    colorIdx: colorIdx,
    rotation: 0,
  };
}

function rotateShape(shape) {
  shape.cells = rotateCells(shape.cells);
  shape.rotation = (shape.rotation + 1) % 4;
}

function fillTray() {
  const level =
    State.mode === "adventure" ? ADVENTURE_LEVELS[State.advLevel] : null;
  const maxCells = level ? level.shapeSizeMax : 5;
  for (let i = 0; i < TRAY_COUNT; i++) {
    State.tray[i] = generateShape(maxCells);
    State.usedSlots[i] = false;
  }
  renderTray();
  updateSlotClasses();
}

/* ═══════════════════════════════════════════════════════════════
   12. GRID LOGIC
═══════════════════════════════════════════════════════════════ */

function canPlace(cells, r0, c0) {
  return cells.every(([dr, dc]) => {
    const gr = r0 + dr,
      gc = c0 + dc;
    return (
      gr >= 0 &&
      gr < GRID_SIZE &&
      gc >= 0 &&
      gc < GRID_SIZE &&
      State.grid[gr][gc] === null
    );
  });
}

function placeShape(slotIdx, r0, c0) {
  const shape = State.tray[slotIdx];
  if (!shape || !canPlace(shape.cells, r0, c0)) return false;
  shape.cells.forEach(([dr, dc]) => {
    State.grid[r0 + dr][c0 + dc] = shape.colorIdx;
  });
  State.usedSlots[slotIdx] = true;
  GameAudio.place();
  renderGrid();
  updateSlotClasses();
  if (State.usedSlots.every((u) => u)) fillTray();
  setTimeout(() => checkAndClearLines(), 60);
  return true;
}

async function checkAndClearLines() {
  const fullRows = [],
    fullCols = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    if (State.grid[r].every((v) => v !== null)) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    if (State.grid.every((row) => row[c] !== null)) fullCols.push(c);
  }

  const totalLines = fullRows.length + fullCols.length;
  if (totalLines === 0) {
    State.combo = 0;
    checkGameOver();
    return;
  }

  State.combo++;
  State.totalLinesCleared += totalLines;

  const mult = COMBO_MULT[Math.min(totalLines, COMBO_MULT.length - 1)];
  const base = totalLines * SCORE_PER_LINE;
  const comboBonus =
    State.combo > 1 ? Math.floor(base * 0.5 * (State.combo - 1)) : 0;
  const earned = Math.floor(base * mult) + comboBonus;
  State.score += earned;

  await flashLines(fullRows, fullCols);

  const cs = State.cellSize;
  const rect = cvs.getBoundingClientRect();
  const gridWidth = GRID_SIZE * cs;
  const gridHeight = GRID_SIZE * cs;
  const gridOffsetX = (cvs.width - gridWidth) / 2;
  const gridOffsetY = (cvs.height - gridHeight) / 2;

  let popupX, popupY;
  if (fullRows.length > 0) {
    const avgRow = fullRows.reduce((a, b) => a + b, 0) / fullRows.length;
    popupX = rect.left + gridOffsetX + (GRID_SIZE * cs) / 2;
    popupY = rect.top + gridOffsetY + (avgRow * cs);
  } else if (fullCols.length > 0) {
    const avgCol = fullCols.reduce((a, b) => a + b, 0) / fullCols.length;
    popupX = rect.left + gridOffsetX + (avgCol * cs);
    popupY = rect.top + gridOffsetY + (GRID_SIZE * cs) / 2;
  }

  fullRows.forEach((r) => {
    for (let c = 0; c < GRID_SIZE; c++) {
      const ci = State.grid[r][c];
      if (ci !== null) {
        FXParticles.spawn(
          Math.round(c * cs + cs / 2),
          Math.round(r * cs + cs / 2),
          PIXEL_COLORS[ci % PIXEL_COLORS.length].base,
          18,
        );
      }
    }
    State.grid[r].fill(null);
  });
  fullCols.forEach((col) => {
    for (let r = 0; r < GRID_SIZE; r++) {
      if (fullRows.includes(r)) continue;
      const ci = State.grid[r][col];
      if (ci !== null) {
        FXParticles.spawn(
          Math.round(col * cs + cs / 2),
          Math.round(r * cs + cs / 2),
          PIXEL_COLORS[ci % PIXEL_COLORS.length].base,
          18,
        );
      }
      State.grid[r][col] = null;
    }
  });

  GameAudio.clear(totalLines);

  let mainWord, mainColor;
  if (totalLines >= 4) {
    mainWord = "ULTRA!";
    mainColor = "magenta";
  } else if (totalLines >= 3) {
    mainWord = "TRIPLE!";
    mainColor = "gold";
  } else if (totalLines >= 2) {
    mainWord = "DOUBLE!";
    mainColor = "lime";
  } else {
    mainWord = "CLEAR!";
    mainColor = "cyan";
  }

  if (State.combo >= 2) {
    mainWord = `COMBO x${State.combo}!`;
    mainColor = State.combo >= 4 ? "magenta" : State.combo >= 3 ? "gold" : "lime";
  }

  showPopupWord(mainWord, mainColor, popupX, popupY);

  if (totalLines >= 2 || State.combo >= 2) {
    showComboFlash(totalLines, State.combo, earned);
    GameAudio.combo(totalLines);
  }

  applyPowerUp(State.combo);

  renderGrid();
  updateScoreDisplay();
  updateHighScore();
  animateScoreTick();

  if (State.mode === "adventure") updateAdventureProgress(totalLines);

  if (State.mode === "classic") {
    const isGridEmpty = State.grid.every((row) =>
      row.every((cell) => cell === null),
    );
    if (isGridEmpty) {
      State.currentInfiniteColor = Math.floor(
        Math.random() * PIXEL_COLORS.length,
      );
      for (let i = 0; i < TRAY_COUNT; i++) {
        if (State.tray[i]) State.tray[i].colorIdx = State.currentInfiniteColor;
      }
      renderTray();
    }
  }

  checkGameOver();
}

function showComboFlash(lines, combo, pts) {
  const el = document.getElementById("combo-flash");
  el.className = "";
  void el.offsetWidth;
  let msg =
    lines >= 4
      ? `ULTRA! +${pts}`
      : lines >= 3
        ? `TRIPLE! +${pts}`
        : lines >= 2
          ? `DOUBLE! +${pts}`
          : combo >= 3
            ? `COMBO x${combo}! +${pts}`
            : `+${pts}`;
  el.textContent = msg;
  const glowLevel = Math.min(lines, 4);
  el.classList.add(`combo-${glowLevel}`);
  el.classList.remove("hidden");

  const wrap = document.getElementById("canvas-wrap");
  wrap.classList.add(`combo-glow-${glowLevel}`);

  setTimeout(() => {
    el.classList.add("hidden");
    wrap.classList.remove(`combo-glow-${glowLevel}`);
  }, 850);
}

function animateScoreTick() {
  const el = document.getElementById("score-display");
  el.classList.remove("score-bump");
  void el.offsetWidth;
  el.classList.add("score-bump");
  GameAudio.tick();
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
  const blocked = State.tray.some(
    (s, i) => !State.usedSlots[i] && !shapeFitsAnywhere(s),
  );
  if (blocked) triggerGameOver();
}

/* ═══════════════════════════════════════════════════════════════
   POWER-UPS SYSTEM
 ═══════════════════════════════════════════════════════════════ */

const PowerUps = {
  shuffle() {
    const available = State.tray
      .map((s, i) => (!State.usedSlots[i] ? i : -1))
      .filter((i) => i >= 0);
    if (available.length < 2) return;

    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = State.tray[available[i]];
      State.tray[available[i]] = State.tray[available[j]];
      State.tray[available[j]] = temp;
    }
    renderTray();
  },

  clearRow() {
    const availableRows = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (State.grid[r].some((c) => c !== null)) availableRows.push(r);
    }
    if (availableRows.length === 0) return;
    const row = availableRows[Math.floor(Math.random() * availableRows.length)];
    for (let c = 0; c < GRID_SIZE; c++) {
      if (State.grid[row][c] !== null) {
        FXParticles.spawn(
          c * State.cellSize + State.cellSize / 2,
          row * State.cellSize + State.cellSize / 2,
          PIXEL_COLORS[State.grid[row][c] % PIXEL_COLORS.length].base,
          12,
        );
      }
      State.grid[row][c] = null;
    }
    renderGrid();
  },

  clearColumn() {
    const availableCols = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      if (State.grid.some((r) => r[c] !== null)) availableCols.push(c);
    }
    if (availableCols.length === 0) return;
    const col = availableCols[Math.floor(Math.random() * availableCols.length)];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (State.grid[r][col] !== null) {
        FXParticles.spawn(
          col * State.cellSize + State.cellSize / 2,
          r * State.cellSize + State.cellSize / 2,
          PIXEL_COLORS[State.grid[r][col] % PIXEL_COLORS.length].base,
          12,
        );
      }
      State.grid[r][col] = null;
    }
    renderGrid();
  },

  bomb(gridR, gridC) {
    const centerR = Math.max(0, Math.min(GRID_SIZE - 1, gridR));
    const centerC = Math.max(0, Math.min(GRID_SIZE - 1, gridC));
    const bombCells = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const r = centerR + dr;
        const c = centerC + dc;
        if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
          bombCells.push([r, c]);
        }
      }
    }
    bombCells.forEach(([r, c]) => {
      if (State.grid[r][c] !== null) {
        FXParticles.spawn(
          c * State.cellSize + State.cellSize / 2,
          r * State.cellSize + State.cellSize / 2,
          PIXEL_COLORS[State.grid[r][c] % PIXEL_COLORS.length].base,
          15,
        );
      }
      State.grid[r][c] = null;
    });
    renderGrid();
  },
};

function applyPowerUp(combo) {
  const lastPlace =
    State.drag.lastGridR >= 0
      ? State.drag.lastGridR
      : Math.floor(GRID_SIZE / 2);
  const lastPlaceCol =
    State.drag.lastGridC >= 0
      ? State.drag.lastGridC
      : Math.floor(GRID_SIZE / 2);

  if (combo >= 5) {
    PowerUps.bomb(lastPlace, lastPlaceCol);
    showPowerUpFlash("BOMB!");
    GameAudio.powerUp();
    showPopupWord("BOMB!", "magenta");
  } else if (combo >= 4) {
    PowerUps.clearColumn();
    showPowerUpFlash("COLUMN CLEAR!");
    GameAudio.powerUp();
    showPopupWord("COLUMN CLEAR!", "gold");
  } else if (combo >= 3) {
    PowerUps.clearRow();
    showPowerUpFlash("ROW CLEAR!");
    GameAudio.powerUp();
    showPopupWord("ROW CLEAR!", "gold");
  } else if (combo >= 2) {
    PowerUps.shuffle();
    showPowerUpFlash("SHUFFLE!");
    GameAudio.powerUp();
    showPopupWord("SHUFFLE!", "lime");
  }
}

function showPowerUpFlash(msg) {
  const el = document.getElementById("combo-flash");
  el.className = "";
  void el.offsetWidth;
  el.textContent = msg;
  el.classList.add("combo-4", "powerup-flash");
  el.classList.remove("hidden");

  const wrap = document.getElementById("canvas-wrap");
  wrap.classList.add("powerup-glow");

  setTimeout(() => {
    el.classList.add("hidden");
    el.classList.remove("powerup-flash");
    wrap.classList.remove("powerup-glow");
  }, 1000);
}

/* ═══════════════════════════════════════════════════════════════
   13. DRAG & DROP
═══════════════════════════════════════════════════════════════ */

const dragGhost = document.getElementById("drag-ghost");
const dgCtx = dragGhost.getContext("2d");
dgCtx.imageSmoothingEnabled = false;

function updateDragGhost(shape) {
  if (!shape) return;
  const cs = State.cellSize;
  const bounds = cellBounds(shape.cells);
  const pad = 4;
  const w = Math.round(bounds.w * cs + pad * 2);
  const h = Math.round(bounds.h * cs + pad * 2);

  dragGhost.width = w;
  dragGhost.height = h;
  dragGhost.style.width = w + "px";
  dragGhost.style.height = h + "px";
  dgCtx.imageSmoothingEnabled = false;
  dgCtx.clearRect(0, 0, w, h);

  shape.cells.forEach(([r, c]) => {
    drawPixelBlock(dgCtx, pad + c * cs, pad + r * cs, cs, shape.colorIdx, 0.88);
  });
}

function moveDragGhost(px, py) {
  dragGhost.style.left = px + "px";
  dragGhost.style.top = py + "px";
  dragGhost.style.display = "block";
}
function hideDragGhost() {
  dragGhost.style.display = "none";
}

function setupMouseDrag() {
  const slots = document.getElementById("shape-slots");

  slots.addEventListener("mousedown", (e) => {
    const slotEl = e.target.closest(".shape-slot");
    if (!slotEl) return;
    const idx = parseInt(slotEl.id.replace("slot-", ""), 10);
    if (isNaN(idx) || State.usedSlots[idx]) return;
    e.preventDefault();
    startDrag(idx, e.clientX, e.clientY);
  });

  document.addEventListener("mousemove", (e) => {
    if (!State.drag.active) return;
    moveDrag(e.clientX, e.clientY);
  });

  document.addEventListener("mouseup", (e) => {
    if (!State.drag.active) return;
    endDrag(e.clientX, e.clientY);
  });

  slots.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const slotEl = e.target.closest(".shape-slot");
    if (!slotEl) return;
    const idx = parseInt(slotEl.id.replace("slot-", ""), 10);
    if (!isNaN(idx)) rotateSlot(idx);
  });
}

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

    hm.on("panstart", (e) => {
      if (State.usedSlots[idx]) return;
      startDrag(idx, e.center.x, e.center.y);
    });
    hm.on("panmove", (e) => {
      if (!State.drag.active || State.drag.slotIdx !== idx) return;
      moveDrag(e.center.x, e.center.y);
    });
    hm.on("panend pancancel", (e) => {
      if (!State.drag.active || State.drag.slotIdx !== idx) return;
      endDrag(e.center.x, e.center.y);
    });
    hm.on("tap", () => {
      if (State.usedSlots[idx]) return;
      rotateSlot(idx);
    });
  }
}

function startDrag(slotIdx, px, py) {
  if (State.paused) return;
  State.drag.active = true;
  State.drag.slotIdx = slotIdx;
  State.drag.x = px;
  State.drag.y = py;
  State.drag.startX = px;
  State.drag.startY = py;
  State.drag.moved = false;

  document.getElementById(`slot-${slotIdx}`)?.classList.add("dragging");
  updateDragGhost(State.tray[slotIdx]);

  moveDrag(px, py);
  GameAudio.drag();
}

function moveDrag(px, py) {
  State.drag.x = px;
  State.drag.y = py;

  if (!State.drag.moved) {
    const dist = Math.hypot(px - State.drag.startX, py - State.drag.startY);
    if (dist > 5) {
      State.drag.moved = true;
    }
  }

  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  const touchOffsetY = isTouch ? State.cellSize * 3.0 : 0;

  const visualX = px;
  const visualY = py - touchOffsetY;

  moveDragGhost(visualX, visualY);

  const shape = State.tray[State.drag.slotIdx];
  if (!shape) return;

  const bounds = cellBounds(shape.cells);
  const rect = cvs.getBoundingClientRect();
  const cs = State.cellSize;

  const canvasX = visualX - rect.left;
  const canvasY = visualY - rect.top;

  const shapeLeft = canvasX - (bounds.w * cs) / 2;
  const shapeTop = canvasY - (bounds.h * cs) / 2;

  const r0 = Math.round(shapeTop / cs);
  const c0 = Math.round(shapeLeft / cs);

  State.drag.gridR = r0;
  State.drag.gridC = c0;
  if (State.drag.valid) {
    State.drag.lastGridR = r0;
    State.drag.lastGridC = c0;
  }
  State.drag.valid = canPlace(shape.cells, r0, c0);
  renderGhost();
}

function endDrag(px, py) {
  const d = State.drag;
  if (!d.active) return;
  hideDragGhost();
  ghCtx.clearRect(0, 0, ghCvs.width, ghCvs.height);
  document.getElementById(`slot-${d.slotIdx}`)?.classList.remove("dragging");

  if (d.valid) {
    placeShape(d.slotIdx, d.gridR, d.gridC);
  } else {
    if (d.moved) {
      GameAudio.error();
    }
  }

  d.active = false;
  d.slotIdx = -1;
  d.gridR = -1;
  d.gridC = -1;
  d.valid = false;
  d.moved = false;
  renderGrid();
}

function rotateSlot(slotIdx) {
  if (State.paused) return;
  if (State.usedSlots[slotIdx]) return;
  const shape = State.tray[slotIdx];
  if (!shape) return;

  rotateShape(shape);
  renderShapeInSlot(slotIdx);
  GameAudio.rotate();

  if (State.drag.active && State.drag.slotIdx === slotIdx) {
    updateDragGhost(shape);
    moveDrag(State.drag.x, State.drag.y);
  }
}

/* ═══════════════════════════════════════════════════════════════
   14. SCORE & ADVENTURE PROGRESS
═══════════════════════════════════════════════════════════════ */

function formatScore(n) {
  return n.toString().padStart(6, "0");
}

function renderOdometer(el, str) {
  if (!el) return;
  const prev = el.dataset.value || "";
  if (prev === str) return;
  el.dataset.value = str;
  el.textContent = "";
  for (let i = 0; i < str.length; i++) {
    const span = document.createElement("span");
    span.className = "odigit";
    span.textContent = str[i];
    if (prev[i] !== str[i]) span.classList.add("roll");
    el.appendChild(span);
  }
}

function updateScoreDisplay() {
  renderOdometer(
    document.getElementById("score-display"),
    formatScore(State.score),
  );
  renderOdometer(
    document.getElementById("best-display"),
    formatScore(State.highScore),
  );
}

function updateHighScore() {
  if (State.score > State.highScore) {
    State.highScore = State.score;
    localStorage.setItem("spaceblocks_hs", State.highScore);
    renderOdometer(
      document.getElementById("best-display"),
      formatScore(State.highScore),
    );
    document.getElementById("menu-highscore").textContent = formatScore(
      State.highScore,
    );
  }
}

function loadHighScore() {
  State.highScore = parseInt(localStorage.getItem("spaceblocks_hs") || "0", 10);
  document.getElementById("menu-highscore").textContent = formatScore(
    State.highScore,
  );
  const classicStat = document.getElementById("btn-stat-classic");
  if (classicStat) classicStat.textContent = `BEST ${formatScore(State.highScore)}`;
  document.getElementById("best-display").textContent = formatScore(
    State.highScore,
  );
}

function updateAdventureStat() {
  let cleared = 0;
  try {
    cleared =
      parseInt(localStorage.getItem("spaceblocks_adv") || "0", 10) || 0;
  } catch (e) {}
  const el = document.getElementById("btn-stat-adventure");
  if (!el) return;
  el.textContent =
    cleared >= ADVENTURE_LEVELS.length
      ? "ALL CLEAR!"
      : `STAGE ${cleared + 1}/${ADVENTURE_LEVELS.length}`;
}

function recordStageCleared() {
  try {
    const prev =
      parseInt(localStorage.getItem("spaceblocks_adv") || "0", 10) || 0;
    if (State.advLevel + 1 > prev) {
      localStorage.setItem("spaceblocks_adv", State.advLevel + 1);
    }
  } catch (e) {}
  updateAdventureStat();
}

function updateAdventureProgress(linesCleared) {
  const lvl = ADVENTURE_LEVELS[State.advLevel];
  if (!lvl) return;

  if (lvl.type === "lines") State.advProgress += linesCleared;
  else State.advProgress = State.score;

  const pct = Math.min(100, (State.advProgress / lvl.target) * 100);
  const progressBar = document.getElementById("objective-progress-bar");
  if (progressBar) {
    progressBar.value = pct;
  }
  document.getElementById("objective-count").textContent =
    `${Math.min(State.advProgress, lvl.target)}/${lvl.target}`;

  if (State.advProgress >= lvl.target) setTimeout(triggerLevelComplete, 350);
}

/* ═══════════════════════════════════════════════════════════════
   15. GAME FLOW
═══════════════════════════════════════════════════════════════ */

function clearPause() {
  State.paused = false;
  document.getElementById("pause-overlay")?.classList.add("hidden");
}

function togglePause() {
  if (!State.running) return;
  State.paused = !State.paused;
  document
    .getElementById("pause-overlay")
    .classList.toggle("hidden", !State.paused);
  if (State.paused) {
    ShootingStars.stop();
    GameAudio.pauseBGM();
  } else {
    ShootingStars.start();
    GameAudio.resumeBGM();
  }
}

function countUpScore(el, target, duration = 600) {
  const start = performance.now();
  function frame(now) {
    const t = Math.min(1, (now - start) / duration);
    const stepped = Math.floor(t * 16) / 16;
    el.textContent = formatScore(Math.round(target * (t >= 1 ? 1 : stepped)));
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function startGame(mode) {
  clearPause();
  State.mode = mode;
  State.score = 0;
  State.combo = 0;
  State.totalLinesCleared = 0;
  State.advLevel = 0;
  State.advProgress = 0;
  if (mode === "classic") {
    State.currentInfiniteColor = Math.floor(
      Math.random() * PIXEL_COLORS.length,
    );
  }

  initGrid();
  fillTray();
  State.running = true;

  const modeLabel = document.getElementById("mode-label");
  modeLabel.textContent = mode === "adventure" ? "ADVENTURE" : "CLASSIC";
  modeLabel.classList.toggle("adv", mode === "adventure");
  document
    .getElementById("level-label")
    .classList.toggle("hidden", mode !== "adventure");
  document.getElementById("level-num").textContent = "1";
  document
    .getElementById("objective-bar")
    .classList.toggle("hidden", mode !== "adventure");

  if (mode === "adventure") loadAdventureLevel();

  hideMenuCanvas();
  showScreen("screen-game");
  resizeCanvases();
  renderGrid();
  renderTray();
  updateScoreDisplay();

  GameAudio.stopBGM();
  GameAudio.startGameBGM();
  ShootingStars.start();
}

function loadAdventureLevel() {
  const lvl = ADVENTURE_LEVELS[State.advLevel];
  if (!lvl) return;
  State.advProgress = 0;
  document.getElementById("level-num").textContent = lvl.level;
  document.getElementById("objective-text").textContent = lvl.objective;
  document.getElementById("objective-count").textContent = `0/${lvl.target}`;
  document.getElementById("objective-progress-bar").value = 0;
}

function restartGame() {
  clearPause();
  State.score = 0;
  State.combo = 0;
  State.totalLinesCleared = 0;
  State.advLevel = 0;
  State.advProgress = 0;
  initGrid();
  fillTray();
  State.running = true;

  hideMenuCanvas();
  showScreen("screen-game");
  renderGrid();
  renderTray();
  updateScoreDisplay();
  if (State.mode === "adventure") loadAdventureLevel();

  GameAudio.stopBGM();
  GameAudio.startGameBGM();
  ShootingStars.start();
}

function triggerGameOver() {
  if (!State.running) return;
  clearPause();
  State.running = false;
  ShootingStars.stop();
  GameAudio.stopBGM();
  GameAudio.gameOver();

  const cs = State.cellSize;
  let blocksExploded = false;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const ci = State.grid[r][c];
      if (ci !== null) {
        blocksExploded = true;
        FXParticles.spawn(
          Math.round(c * cs + cs / 2),
          Math.round(r * cs + cs / 2),
          PIXEL_COLORS[ci % PIXEL_COLORS.length].base,
          20,
        );
        State.grid[r][c] = null;
      }
    }
  }

  if (blocksExploded) {
    renderGrid();
  }

  const goFlash = document.getElementById("game-over-flash");
  if (goFlash) {
    goFlash.classList.remove("hidden");
    goFlash.style.animation = "none";
    void goFlash.offsetWidth;
    goFlash.style.animation = "px-go-pop 2.2s ease-out forwards";
  }

  setTimeout(() => {
    if (goFlash) goFlash.classList.add("hidden");

    const isNewBest = State.score > 0 && State.score > State.highScore;
    updateHighScore();
    const goNewBest = document.getElementById("go-newbest");
    goNewBest.classList.add("hidden");
    if (isNewBest) {
      setTimeout(() => goNewBest.classList.remove("hidden"), 700);
    }

    countUpScore(document.getElementById("go-score"), State.score, 600);
    document.getElementById("go-best").textContent = formatScore(
      State.highScore,
    );

    if (State.mode === "adventure") {
      const lvl = ADVENTURE_LEVELS[State.advLevel];
      document.getElementById("go-stars").classList.remove("hidden");
      const [s2, s3] = lvl ? lvl.bonusStars : [0, 0];
      document
        .getElementById("go-star-1")
        .classList.toggle("earned", State.advProgress >= 0);
      document
        .getElementById("go-star-2")
        .classList.toggle("earned", State.advProgress >= s2);
      document
        .getElementById("go-star-3")
        .classList.toggle("earned", State.advProgress >= s3);
    } else {
      document.getElementById("go-stars").classList.add("hidden");
    }

    showScreen("screen-gameover");
  }, 2000);
}

function triggerLevelComplete() {
  if (!State.running) return;
  clearPause();
  State.running = false;
  GameAudio.stopBGM();
  GameAudio.levelUp();

  const lvl = ADVENTURE_LEVELS[State.advLevel];
  const [s2, s3] = lvl.bonusStars;
  document.getElementById("lu-stage-title").textContent = lvl.title;
  recordStageCleared();
  const nextLvl = ADVENTURE_LEVELS[State.advLevel + 1];
  document.getElementById("lu-next-obj").textContent = nextLvl
    ? `NEXT: ${nextLvl.title} — ${nextLvl.objective}`
    : "ALL STAGES CLEAR!";
  document.getElementById("lu-score").textContent = formatScore(State.score);
  document.getElementById("lu-star-1").classList.add("active");
  document
    .getElementById("lu-star-2")
    .classList.toggle("active", State.advProgress >= s2);
  document
    .getElementById("lu-star-3")
    .classList.toggle("active", State.advProgress >= s3);
  showScreen("screen-levelup");
}

function nextLevel() {
  clearPause();
  State.advLevel = Math.min(State.advLevel + 1, ADVENTURE_LEVELS.length - 1);
  State.advProgress = 0;
  State.running = true;

  loadAdventureLevel();
  fillTray();
  showScreen("screen-game");
  renderGrid();

  GameAudio.stopBGM();
  GameAudio.startGameBGM();
}

function showMenu() {
  clearPause();
  State.running = false;
  ShootingStars.stop();
  GameAudio.stopBGM();
  showScreen("screen-menu");
  showMenuCanvas();
  loadHighScore();
  GameAudio.startMenuBGM();
}

/* ═══════════════════════════════════════════════════════════════
   16. UI HELPERS & BUTTON CLICK WIRING
═══════════════════════════════════════════════════════════════ */

let wipeBusy = false;

function showScreen(id) {
  const apply = () => {
    document
      .querySelectorAll(".screen")
      .forEach((s) => s.classList.remove("active"));
    document.getElementById(id)?.classList.add("active");
  };

  const wipe = document.getElementById("pixel-wipe");
  const reduce =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!wipe || reduce || wipeBusy) {
    apply();
    return;
  }

  // Pixel-wipe: columns cover the screen, swap, then retract from the top
  wipeBusy = true;
  wipe.classList.add("cover");
  setTimeout(() => {
    apply();
    wipe.classList.add("retract");
    setTimeout(() => {
      wipe.classList.remove("cover", "retract");
      wipeBusy = false;
    }, 500);
  }, 400);
}

function updateSlotClasses() {
  for (let i = 0; i < TRAY_COUNT; i++) {
    const el = document.getElementById(`slot-${i}`);
    if (!el) continue;
    el.classList.toggle("used", State.usedSlots[i]);
    if (State.usedSlots[i]) {
      const sc = document.getElementById(`slot-canvas-${i}`);
      // Let the shatter animation play before clearing the canvas; the
      // guard keeps a fast tray refill from wiping its freshly drawn shape.
      setTimeout(() => {
        if (State.usedSlots[i]) {
          sc?.getContext("2d").clearRect(0, 0, sc.width, sc.height);
        }
      }, 230);
    }
  }
}

function wireButtonSounds() {
  document.querySelectorAll(".nes-btn").forEach((btn) => {
    btn.addEventListener("pointerdown", () => GameAudio.btnClick());
  });
}

/* ═══════════════════════════════════════════════════════════════
   17. INIT
═══════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════
   17. INIT
 ═══════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════
   INTRO ANIMATION — CRT boot → star burst → pixel-dissolve logo →
   typewriter tagline. Tap/keypress to skip. Honors reduced motion.
═══════════════════════════════════════════════════════════════ */

const Intro = (() => {
  const TAGLINE = "> DRIFT. PLACE. CLEAR. <";
  const DURATION = 10000;
  const STARS_START = 800;
  const STARS_STAGGER = 1600;
  const DISSOLVE_START = 2200;
  const DISSOLVE_DUR = 3000;
  const REVEAL_SPAN = 2100;
  const DIM_LAG = 500;
  const SHINE_START = DISSOLVE_START + DISSOLVE_DUR;
  const SHINE_DUR = 450;
  const TYPE_START = 5500;
  const TYPE_DUR = 1800;
  const METEORS_AT = [1600, 4200, 8200];
  const PROGRESS_BLOCKS = 20;
  // Minimum time the pre-intro loader stays on screen (even on a warm cache)
  const MIN_LOADER = 600;

  let rafId = null;
  let startT = 0;
  let dissolveT0 = null;
  let done = false;
  let lastTyped = -1;
  let lastOn = -1;
  let cells = null;
  let stars = [];
  let introMeteors = [];
  let meteorIdx = 0;
  let logoImg = null;
  let logoCv = null;
  let logoCtx = null;
  let starsCv = null;
  let starsCtx = null;
  let lastFrameT = 0;
  let loadGen = 0;
  let loaderT0 = 0;

  function prefersReduced() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function buildCells(w, h) {
    const cell = Math.max(8, Math.round(Math.min(w, h) / 22));
    const cols = Math.max(1, Math.ceil(w / cell));
    const rows = Math.max(1, Math.ceil(h / cell));
    const total = cols * rows;
    const order = Array.from({ length: total }, (_, i) => i);
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return { cell, cols, rows, total, order, w, h };
  }

  function setupLogo() {
    if (cells && logoCtx) return true;
    logoImg = document.getElementById("splash-logo");
    logoCv = document.getElementById("intro-logo-canvas");
    if (!logoImg || !logoCv) return false;
    const rect = logoImg.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return false;
    logoCv.width = Math.round(rect.width);
    logoCv.height = Math.round(rect.height);
    logoCtx = logoCv.getContext("2d");
    logoCtx.imageSmoothingEnabled = false;
    cells = buildCells(logoCv.width, logoCv.height);
    logoCv.style.visibility = "visible";
    logoImg.style.visibility = "hidden";
    return true;
  }

  function setupStars() {
    starsCv = document.getElementById("intro-stars-canvas");
    if (!starsCv) return;
    starsCv.width = window.innerWidth;
    starsCv.height = window.innerHeight;
    starsCtx = starsCv.getContext("2d");
    const N = 70;
    stars = Array.from({ length: N }, (_, i) => {
      const fx = Math.random() * window.innerWidth;
      const fy = Math.random() * window.innerHeight;
      return {
        fx,
        fy,
        x: fx,
        y: fy,
        born: STARS_START + (i / N) * STARS_STAGGER + Math.random() * 250,
        warpDur: 1000 + Math.random() * 600,
        moving: false,
        vx: 0.03 + Math.random() * 0.09,
        size: Math.random() < 0.2 ? 2 : 1,
        phase: Math.random() * Math.PI * 2,
        tint: Math.random(),
      };
    });
    introMeteors = [];
    meteorIdx = 0;
  }

  function spawnMeteor() {
    const fromLeft = Math.random() < 0.5;
    const sp = 7 + Math.random() * 6;
    introMeteors.push({
      x: fromLeft ? -40 : starsCv.width + 40,
      y: Math.random() * starsCv.height * 0.5,
      vx: fromLeft ? sp : -sp,
      vy: 1.8 + Math.random() * 2.4,
      life: 1,
      decay: 0.012 + Math.random() * 0.01,
      trail: 70 + Math.random() * 60,
      color: Math.random() < 0.35 ? "#00f8ff" : "#ffffff",
    });
  }

  function starColor(s) {
    return s.tint < 0.72 ? "#ffffff" : s.tint < 0.88 ? "#88bbff" : "#ffdd00";
  }

  function drawStars(elapsed, dt) {
    if (!starsCtx) return;
    const cx = starsCv.width / 2;
    const cy = starsCv.height / 2;
    for (const s of stars) {
      const age = elapsed - s.born;
      if (age < 0) continue;
      if (age < s.warpDur) {
        // Hyperspace warp-in: streak from center, decelerate into place
        const p = age / s.warpDur;
        const e = 1 - Math.pow(1 - p, 3);
        const e2 = Math.max(0, e - 0.35);
        const x = cx + (s.fx - cx) * e;
        const y = cy + (s.fy - cy) * e;
        const x2 = cx + (s.fx - cx) * e2;
        const y2 = cy + (s.fy - cy) * e2;
        starsCtx.globalAlpha = Math.min(1, p * 2.5) * 0.9;
        starsCtx.strokeStyle = starColor(s);
        starsCtx.lineWidth = s.size;
        starsCtx.beginPath();
        starsCtx.moveTo(x2, y2);
        starsCtx.lineTo(x, y);
        starsCtx.stroke();
      } else {
        if (!s.moving) {
          s.x = s.fx;
          s.y = s.fy;
          s.moving = true;
        }
        s.x -= s.vx * (dt / 16.7);
        if (s.x < -2) s.x = starsCv.width + 1;
        const tw = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(elapsed / 600 + s.phase));
        starsCtx.globalAlpha = tw;
        starsCtx.fillStyle = starColor(s);
        starsCtx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      }
    }
    starsCtx.globalAlpha = 1;
  }

  function drawIntroMeteors(elapsed, dt) {
    while (meteorIdx < METEORS_AT.length && elapsed >= METEORS_AT[meteorIdx]) {
      spawnMeteor();
      meteorIdx++;
    }
    if (!starsCtx) return;
    for (let i = introMeteors.length - 1; i >= 0; i--) {
      const m = introMeteors[i];
      m.x += m.vx * (dt / 16.7);
      m.y += m.vy * (dt / 16.7);
      m.life -= m.decay * (dt / 16.7);
      if (m.life <= 0 || m.x < -160 || m.x > starsCv.width + 160) {
        introMeteors.splice(i, 1);
        continue;
      }
      const len = Math.hypot(m.vx, m.vy) || 1;
      starsCtx.globalAlpha = Math.max(0, m.life) * 0.85;
      starsCtx.strokeStyle = m.color;
      starsCtx.lineWidth = 2;
      starsCtx.beginPath();
      starsCtx.moveTo(Math.round(m.x), Math.round(m.y));
      starsCtx.lineTo(
        Math.round(m.x - (m.vx / len) * m.trail),
        Math.round(m.y - (m.vy / len) * m.trail),
      );
      starsCtx.stroke();
      starsCtx.globalAlpha = Math.max(0, m.life);
      starsCtx.fillStyle = m.color;
      starsCtx.fillRect(Math.round(m.x) - 1, Math.round(m.y) - 1, 3, 3);
    }
    starsCtx.globalAlpha = 1;
  }

  function drawDissolve(elapsed) {
    if (!logoCtx || !cells || !logoImg || !logoImg.complete) return;
    if (dissolveT0 === null) {
      if (elapsed < DISSOLVE_START) return;
      dissolveT0 = elapsed;
    }
    const { cell, cols, order, total, w, h } = cells;
    const sx = logoImg.naturalWidth / w;
    const sy = logoImg.naturalHeight / h;
    const since = elapsed - dissolveT0;
    logoCtx.clearRect(0, 0, w, h);

    // Two-stage materialize: dim apparition, then flash to full brightness
    for (let k = 0; k < total; k++) {
      const idx = order[k];
      const cx = (idx % cols) * cell;
      const cy = Math.floor(idx / cols) * cell;
      const revealAt = (k / total) * REVEAL_SPAN;
      if (since < revealAt) continue;
      const fullAt = revealAt + DIM_LAG;
      logoCtx.globalAlpha = since < fullAt ? 0.35 : 1;
      logoCtx.drawImage(
        logoImg,
        cx * sx,
        cy * sy,
        cell * sx,
        cell * sy,
        cx,
        cy,
        cell,
        cell,
      );
      logoCtx.globalAlpha = 1;
      if (since >= fullAt && since - fullAt < 70) {
        logoCtx.fillStyle = "rgba(255,255,255,0.85)";
        logoCtx.fillRect(cx, cy, cell, cell);
      }
    }

    // Cyan scan beam sweeping down ahead of the reveal
    const prog = Math.min(1, since / REVEAL_SPAN);
    if (prog > 0 && prog < 1) {
      const beamY = prog * h;
      const grad = logoCtx.createLinearGradient(0, beamY - 26, 0, beamY + 4);
      grad.addColorStop(0, "rgba(0,248,255,0)");
      grad.addColorStop(1, "rgba(0,248,255,0.45)");
      logoCtx.fillStyle = grad;
      logoCtx.fillRect(0, beamY - 26, w, 30);
      logoCtx.fillStyle = "rgba(255,255,255,0.9)";
      logoCtx.fillRect(0, beamY - 2, w, 2);
    }

    // Shine sweep once the logo is fully materialized
    const shineT = elapsed - SHINE_START;
    if (shineT >= 0 && shineT <= SHINE_DUR) {
      const p = shineT / SHINE_DUR;
      const bandW = 90;
      const x = -bandW + p * (w + bandW * 2);
      const g = logoCtx.createLinearGradient(x, 0, x + bandW, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.75)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      logoCtx.fillStyle = g;
      logoCtx.fillRect(x, 0, bandW, h);
    }
  }

  function typeTagline(elapsed) {
    const tag = document.getElementById("splash-tagline");
    if (!tag) return;
    const n = Math.max(
      0,
      Math.min(
        TAGLINE.length,
        Math.floor(((elapsed - TYPE_START) / TYPE_DUR) * TAGLINE.length),
      ),
    );
    if (n === lastTyped) return;
    lastTyped = n;
    if (n >= TAGLINE.length) {
      tag.textContent = TAGLINE;
      tag.classList.remove("typing");
    } else {
      tag.classList.add("typing");
      tag.textContent = TAGLINE.slice(0, n) + "_";
    }
  }

  function updateProgress(elapsed) {
    const bar = document.getElementById("intro-progress");
    if (!bar) return;
    const on = Math.min(
      PROGRESS_BLOCKS,
      Math.floor((elapsed / DURATION) * PROGRESS_BLOCKS),
    );
    if (on === lastOn) return;
    lastOn = on;
    for (let i = 0; i < bar.children.length; i++) {
      bar.children[i].classList.toggle("on", i < on);
    }
  }

  function finish() {
    if (done) return;
    done = true;
    loadGen += 1; // cancel a pending loader → intro handoff
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;

    const tag = document.getElementById("splash-tagline");
    if (tag) {
      tag.textContent = TAGLINE;
      tag.classList.remove("typing");
    }
    if (logoImg) logoImg.style.visibility = "visible";
    if (logoCv) logoCv.style.visibility = "hidden";

    const splash = document.getElementById("splash-screen");
    splash.classList.add("splash-hidden");
    // Start the menu entrance choreography as the splash lifts
    document.getElementById("screen-menu")?.classList.add("entered");
    window.removeEventListener("pointerdown", finish, true);
    window.removeEventListener("keydown", finish, true);
    setTimeout(() => {
      splash.style.display = "none";
      if (starsCtx) starsCtx.clearRect(0, 0, starsCv.width, starsCv.height);
    }, 550);
  }

  function frame(now) {
    if (done) return;
    const elapsed = now - startT;
    const dt = Math.min(50, Math.max(0, elapsed - lastFrameT));
    lastFrameT = elapsed;

    drawStars(elapsed, dt);
    drawIntroMeteors(elapsed, dt);
    drawDissolve(elapsed);
    typeTagline(elapsed);
    updateProgress(elapsed);

    if (elapsed >= DURATION) {
      finish();
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  // Called once the loader phase is over (logo image loaded + min hold):
  // hides the loader, reveals the splash content and starts the 10 s timeline.
  function beginTimeline(splash) {
    splash.classList.add("splash-intro");

    const logoReady = setupLogo();
    setupStars();

    startT = performance.now();
    lastFrameT = 0;
    rafId = requestAnimationFrame(frame);

    // Logo may not be laid out yet — retry on following frames
    if (!logoReady) {
      const retry = () => {
        if (done) return;
        if (!setupLogo()) requestAnimationFrame(retry);
      };
      requestAnimationFrame(retry);
    }
  }

  return {
    start() {
      const splash = document.getElementById("splash-screen");
      if (!splash) return;

      if (prefersReduced()) {
        // Static path: everything visible, brief hold, then fade out
        splash.classList.add("splash-intro");
        setTimeout(finish, 900);
        return;
      }

      done = false;
      dissolveT0 = null;
      lastTyped = -1;
      lastOn = -1;
      loadGen += 1;
      loaderT0 = performance.now();

      const tag = document.getElementById("splash-tagline");
      if (tag) {
        tag.textContent = "";
        tag.classList.add("typing");
      }

      // Skip works even while the loader is still showing
      window.addEventListener("pointerdown", finish, true);
      window.addEventListener("keydown", finish, true);

      // Loader phase: the splash shows LOADING… until the logo image has
      // actually loaded — only then does the intro timeline begin.
      const gen = loadGen;
      const img = document.getElementById("splash-logo");
      const proceed = () => {
        const remaining = MIN_LOADER - (performance.now() - loaderT0);
        const go = () => {
          if (done || gen !== loadGen) return;
          beginTimeline(splash);
        };
        if (remaining > 0) setTimeout(go, remaining);
        else go();
      };
      if (!img || img.complete) proceed();
      else {
        img.addEventListener("load", proceed, { once: true });
        img.addEventListener("error", proceed, { once: true });
      }
    },
    finish,
  };
})();

function showSplash() {
  const splash = document.getElementById("splash-screen");
  splash.classList.remove("splash-hidden");
  showMenuCanvas();
  Intro.start();
}

function init() {
  showSplash();

  loadSettings();
  loadHighScore();
  updateAdventureStat();
  initMenuCanvas();
  showMenuCanvas();
  setupMouseDrag();
  setupTouchDrag();
  resizeCanvases();
  showScreen("screen-menu");

  if (typeof Howler !== "undefined") {
    Howler.autoUnlock = false; // Stop internal howler warnings on load
  }

  wireButtonSounds();

  // FIX: Properly handle AudioContext autoplay policy.
  // We defer ALL audio startup until the first genuine user gesture.
  let audioUnlocked = false;

  const unlockAudio = () => {
    if (audioUnlocked) return;
    audioUnlocked = true;

    // 1. Resume Howler's internal AudioContext if suspended
    if (typeof Howler !== "undefined" && Howler.ctx) {
      if (Howler.ctx.state === "suspended") {
        Howler.ctx.resume();
      }
    }

    // 2. Initialize SFX *after* the click so it doesn't trigger warnings
    GameAudio.init();

    // 3. Now it's safe to start BGM
    if (State.running) {
      GameAudio.startGameBGM();
    } else {
      GameAudio.startMenuBGM();
    }

    // Clean up event listeners so this only fires once
    const events = ["mousedown", "touchstart", "keydown"];
    events.forEach((evt) => {
      window.removeEventListener(evt, unlockAudio, true);
    });
  };

  // `capture: true` ensures this fires before game logic consumes the initial click
  const events = ["mousedown", "touchstart", "keydown"];
  events.forEach((evt) => {
    window.addEventListener(evt, unlockAudio, { once: true, capture: true });
  });

  // Settings modal keyboard support: Esc closes, Tab is trapped inside
  document.addEventListener("keydown", (e) => {
    const modal = document.getElementById("settings-modal");
    if (!modal || modal.classList.contains("hidden")) {
      if (e.key === "Escape" && State.running) {
        e.preventDefault();
        togglePause();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      closeSettingsModal();
    } else if (e.key === "Tab") {
      const focusables = modal.querySelectorAll("button, input");
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!modal.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
