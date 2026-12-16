import { createTacticalBoard } from './board.js';
import {
  PHASER_HULL_DAMAGE,
  PHASER_SHIELD_DAMAGE,
  PeerSession,
  SHIELD_FACING_MAX_HP,
  SHIELD_NAMES,
  SHIP_MARKERS,
  SHIP_SPECS,
  TORPEDO_HULL_DAMAGE,
  TORPEDO_SHIELD_DAMAGE,
  canShipTranslateHex,
  createGame,
  currentPlannerSide,
  executeTurnStep3,
  generateAIPlannedOrder,
  getSingleShotOptions,
  getWeaponByKind,
  hasAnyRepairableDamage,
  hexDist,
  hitChanceForRange,
  isBlackHoleRing,
  isNebulaHex,
  isShipActive,
  legalMovesForShip,
  repairAmountForReactor,
  sanitizeStateForSide,
  shotInfo,
  submitShipOrder,
  validatePlannedOrder,
} from './engine.js';

// ============================================================================
// WebAudio + MP3 Tactical Sound Engine
// ============================================================================

function audioUrl(file) {
  const base = './';
  return `${base.endsWith('/') ? base : `${base}/`}assets/aistudio/${file}`;
}

const AUDIO_PATHS = {
  data_log: audioUrl('DATA_LOG_READOUT_b488fa9a.mp3'),
  federation_phaser: audioUrl('FEDERATION_PHASER_7c2b2c5d.mp3'),
  federation_select: audioUrl('SELECT_bb0aeb06.mp3'),
  federation_torpedo: audioUrl('FEDERATION_TORPEDO_1312dbf6.mp3'),
  klingon_damage_alert: audioUrl('KLINGON_DAMAGE_ALERT_756b9e6d.mp3'),
  klingon_phaser: audioUrl('KLINGON_PHASER_3e489309.mp3'),
  klingon_select: audioUrl('SELECT_bb0aeb06.mp3'),
  klingon_torpedo: audioUrl('KLINGON_TORPEDO_259babb5.mp3'),
  large_explosion: audioUrl('LARGE_EXPLOSION_5f779d5b.mp3'),
  small_explosion: audioUrl('SMALL_EXPLOSION_7eb63bb0.mp3'),
  space_loop: audioUrl('SPACE_BACKGROUND_1ece147e.mp3'),
};

const SFX_KEYS = Object.keys(AUDIO_PATHS).filter((k) => k !== 'space_loop');
const VOLUME_STORAGE_KEY = 'stcs_volume_v1';

function loadInitialVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return 0.75;
}

class TacticalSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.contextUnlocked = false;
    this.buffers = new Map();
    this.bufferPromises = new Map();
    this.ambientAudio = null;
    this.ambientWanted = false;
    this.activeHtmlSfx = new Set();
    this.gestureWired = false;
    this.preloadStarted = false;
    this._muted = false;
    this._volume = loadInitialVolume();
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._muted ? 0 : this._volume;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  wireGestureUnlock() {
    if (this.gestureWired || typeof window === 'undefined') return;
    this.gestureWired = true;
    const onGesture = () => this.unlock();
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('mousedown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    window.addEventListener('click', onGesture, { capture: true, passive: true });
  }

  unlock() {
    const ctx = this.ensureContext();
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!this.contextUnlocked) {
        try {
          const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
          const src = ctx.createBufferSource();
          src.buffer = silent;
          src.connect(ctx.destination);
          src.start(0);
          this.contextUnlocked = true;
        } catch {
          // Retry on next gesture
        }
      }
    }
    if (!this.preloadStarted) this.preloadSfx();
    if (this.ambientWanted && !this._muted && this._volume > 0) {
      if (!this.ambientAudio || this.ambientAudio.paused) this.startAmbientLoop();
    }
  }

  preloadSfx() {
    if (this.preloadStarted || typeof window === 'undefined') return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.preloadStarted = true;
    for (const key of SFX_KEYS) void this.loadBuffer(key);
  }

  loadBuffer(key) {
    if (key === 'space_loop') return Promise.resolve(null);
    const cached = this.buffers.get(key);
    if (cached) return Promise.resolve(cached);
    const existing = this.bufferPromises.get(key);
    if (existing) return existing;
    const ctx = this.ensureContext();
    if (!ctx || typeof fetch === 'undefined') return Promise.resolve(null);

    const promise = fetch(AUDIO_PATHS[key])
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        this.buffers.set(key, decoded);
        this.bufferPromises.delete(key);
        return decoded;
      })
      .catch(() => {
        this.bufferPromises.delete(key);
        return null;
      });
    this.bufferPromises.set(key, promise);
    return promise;
  }

  get muted() {
    return this._muted;
  }

  set muted(val) {
    this._muted = !!val;
    this.syncVolumes();
    if (this._muted) this.pauseAmbientLoop();
    else {
      this.unlock();
      if (this.ambientWanted) this.startAmbientLoop();
    }
  }

  get volume() {
    return this._volume;
  }

  set volume(val) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(val) ? val : 0.75));
    this._volume = clamped;
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore
    }
    this.syncVolumes();
    if (!this._muted && clamped > 0) {
      this.unlock();
      if (this.ambientWanted && (!this.ambientAudio || this.ambientAudio.paused)) {
        this.startAmbientLoop();
      }
    }
  }

  syncVolumes() {
    const eff = this._muted ? 0 : this._volume;
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.setValueAtTime(eff, this.ctx.currentTime);
      } catch {
        this.masterGain.gain.value = eff;
      }
    }
    if (this.ambientAudio) {
      this.ambientAudio.volume = Math.max(0, Math.min(1, eff * 0.38));
    }
    this.activeHtmlSfx.forEach((el) => {
      const baseVol = Number(el.dataset.baseVol || '0.85');
      el.volume = Math.max(0, Math.min(1, eff * baseVol));
    });
  }

  init() {
    this.wireGestureUnlock();
    this.ensureContext();
    this.preloadSfx();
    if (this.ambientWanted && !this._muted && this._volume > 0) {
      this.startAmbientLoop();
    }
  }

  playBufferNow(buf, baseVolume) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running') return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, Math.min(1, baseVolume));
      src.connect(gain);
      gain.connect(master);
      src.start(0);
      return true;
    } catch {
      return false;
    }
  }

  playHtmlFallback(key, baseVolume) {
    if (typeof Audio === 'undefined' || this._muted || this._volume <= 0) return;
    try {
      const el = new Audio(AUDIO_PATHS[key]);
      el.dataset.baseVol = String(baseVolume);
      el.volume = Math.max(0, Math.min(1, baseVolume * this._volume));
      this.activeHtmlSfx.add(el);
      const cleanup = () => {
        this.activeHtmlSfx.delete(el);
        el.removeEventListener('ended', cleanup);
        el.removeEventListener('error', cleanup);
      };
      el.addEventListener('ended', cleanup);
      el.addEventListener('error', cleanup);
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          cleanup();
          this.playSynthFallback(key, baseVolume);
        });
      }
    } catch {
      this.playSynthFallback(key, baseVolume);
    }
  }

  playSynthFallback(key, baseVolume) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== 'running' || this._muted || this._volume <= 0) return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.connect(master);
      const osc = ctx.createOscillator();
      if (key === 'federation_phaser' || key === 'klingon_phaser') {
        osc.type = key === 'klingon_phaser' ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(key === 'klingon_phaser' ? 520 : 880, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.24);
        g.gain.setValueAtTime(0.25 * baseVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + 0.27);
      } else if (key === 'federation_torpedo' || key === 'klingon_torpedo') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.3);
        g.gain.setValueAtTime(0.32 * baseVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + 0.33);
      } else if (key === 'small_explosion' || key === 'large_explosion') {
        osc.type = 'sawtooth';
        const dur = key === 'large_explosion' ? 0.5 : 0.24;
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(36, now + dur);
        g.gain.setValueAtTime(0.35 * baseVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(key === 'klingon_select' ? 480 : 660, now);
        g.gain.setValueAtTime(0.18 * baseVolume, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + 0.1);
      }
    } catch {
      // Ignore
    }
  }

  playKey(key, baseVolume = 0.85) {
    if (this._muted || this._volume <= 0 || typeof window === 'undefined') return;
    this.init();
    const ctx = this.ctx;
    const cached = this.buffers.get(key);
    if (ctx && cached && ctx.state === 'running' && this.playBufferNow(cached, baseVolume)) return;
    if (ctx) {
      const startTime = performance.now();
      const resumePromise = ctx.state === 'suspended' ? ctx.resume().catch(() => {}) : Promise.resolve();
      void resumePromise
        .then(() => this.loadBuffer(key))
        .then((buf) => {
          if (this._muted || this._volume <= 0 || performance.now() - startTime > 2000) return;
          if (buf && this.playBufferNow(buf, baseVolume)) return;
          this.playHtmlFallback(key, baseVolume);
        });
      return;
    }
    this.playHtmlFallback(key, baseVolume);
  }

  setAmbientLoop(enabled) {
    this.ambientWanted = enabled;
    if (enabled) {
      this.init();
      this.startAmbientLoop();
    } else {
      this.stopAmbientLoop();
    }
  }

  startAmbientLoop() {
    if (!this.ambientWanted || this._muted || this._volume <= 0 || typeof Audio === 'undefined') return;
    if (!this.ambientAudio) {
      const el = new Audio(AUDIO_PATHS.space_loop);
      el.loop = true;
      el.preload = 'auto';
      this.ambientAudio = el;
    }
    this.ambientAudio.volume = Math.max(0, Math.min(1, this._volume * 0.38));
    if (this.ambientAudio.paused) {
      const p = this.ambientAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  pauseAmbientLoop() {
    if (this.ambientAudio && !this.ambientAudio.paused) this.ambientAudio.pause();
  }

  stopAmbientLoop() {
    if (this.ambientAudio) {
      this.ambientAudio.pause();
      try {
        this.ambientAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
  }

  playSelect(sideOrFaction) {
    this.playKey(sideOrFaction === 2 || sideOrFaction === 'KLI' ? 'klingon_select' : 'federation_select', 0.72);
  }

  play(name) {
    if (this._muted || this._volume <= 0) return;
    switch (name) {
      case 'select_ufp':
      case 'move_ufp':
      case 'ui_click':
        this.playSelect(1);
        break;
      case 'select_kli':
      case 'move_kli':
        this.playSelect(2);
        break;
      case 'phaser':
      case 'phaser_ufp':
        this.playKey('federation_phaser', 0.85);
        break;
      case 'disruptor':
      case 'phaser_kli':
        this.playKey('klingon_phaser', 0.85);
        break;
      case 'torpedo':
      case 'torpedo_ufp':
        this.playKey('federation_torpedo', 0.9);
        break;
      case 'torpedo_kli':
        this.playKey('klingon_torpedo', 0.9);
        break;
      case 'small_explosion':
        this.playKey('small_explosion', 0.85);
        break;
      case 'klingon_damage_alert':
        this.playKey('klingon_damage_alert', 0.88);
        break;
      case 'large_explosion':
        this.playKey('large_explosion', 1.0);
        break;
      case 'data_log':
        this.playKey('data_log', 0.68);
        break;
    }
  }
}

const soundEngine = new TacticalSoundEngine();

// ============================================================================
// HTML Escaping & Helpers
// ============================================================================

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SHIELD_MARKER_TO_INDEX = {
  shield_fwd: 1,
  shield_stbd: 2,
  shield_aft: 3,
  shield_port: 4,
};

function getMarkerStatus(ship, marker) {
  if (marker.id === 'warp_port') return ship.engines.warpPort;
  if (marker.id === 'warp_stbd') return ship.engines.warpStbd;
  if (marker.id === 'impulse') return ship.engines.impulse;
  if (marker.id === 'sensors') return ship.sensorStatus;
  if (marker.id in SHIELD_MARKER_TO_INDEX) return ship.sgStatus[SHIELD_MARKER_TO_INDEX[marker.id]] || 'ok';
  if (marker.id.startsWith('weapon_')) {
    const isTorp = marker.label.toLowerCase().includes('torpedo');
    const w = getWeaponByKind(ship, isTorp ? 'missile' : 'beam');
    return w?.status || 'ok';
  }
  return 'ok';
}

function arcPath(centerDeg, r = 104) {
  const a0 = ((centerDeg - 40) * Math.PI) / 180;
  const a1 = ((centerDeg + 40) * Math.PI) / 180;
  const x0 = 119 + Math.cos(a0) * r;
  const y0 = 119 + Math.sin(a0) * r;
  const x1 = 119 + Math.cos(a1) * r;
  const y1 = 119 + Math.sin(a1) * r;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

function getDamagedRepairItems(ship) {
  const spec = SHIP_SPECS[ship.key];
  const beamWpn = getWeaponByKind(ship, 'beam');
  const missileWpn = getWeaponByKind(ship, 'missile');
  const list = [];
  if (ship.hull < 100) list.push({ label: 'Hull Integrity', hpText: `${ship.hull}/100 HP`, sel: { kind: 'hull' } });
  if (ship.reactor < 100) list.push({ label: 'Warp Core', hpText: `${ship.reactor}/100 HP`, sel: { kind: 'reactor' } });
  if (ship.partHp.sensors > 0 && ship.partHp.sensors < 100) {
    list.push({
      label: ship.sensorOut > 0 ? 'Sensors (OFFLINE <50)' : 'Targeting Sensors',
      hpText: `${ship.partHp.sensors} HP`,
      sel: { kind: 'sensors' },
    });
  }
  if (ship.partHp.impulse > 0 && ship.partHp.impulse < 100) {
    list.push({ label: 'Impulse Engine', hpText: `${ship.partHp.impulse} HP`, sel: { kind: 'impulse' } });
  }
  if (ship.partHp.warpPort > 0 && ship.partHp.warpPort < 100) {
    list.push({ label: 'Port Warp Engine', hpText: `${ship.partHp.warpPort} HP`, sel: { kind: 'warp_port' } });
  }
  if (ship.partHp.warpStbd > 0 && ship.partHp.warpStbd < 100) {
    list.push({ label: 'Starboard Warp Engine', hpText: `${ship.partHp.warpStbd} HP`, sel: { kind: 'warp_stbd' } });
  }
  if (beamWpn && beamWpn.hp > 0 && beamWpn.hp < 100) {
    list.push({ label: spec.beam.type.split('(')[0].trim(), hpText: `${beamWpn.hp} HP`, sel: { kind: 'weapon', index: beamWpn.index } });
  }
  if (missileWpn && missileWpn.hp > 0 && missileWpn.hp < 100) {
    list.push({ label: spec.missile.type.split('(')[0].trim(), hpText: `${missileWpn.hp} HP`, sel: { kind: 'weapon', index: missileWpn.index } });
  }
  for (let i = 1; i <= 4; i++) {
    const hp = ship.partHp.shields[i];
    if (hp < SHIELD_FACING_MAX_HP) {
      list.push({ label: SHIELD_NAMES[i], hpText: `${hp}/${SHIELD_FACING_MAX_HP} HP`, sel: { kind: 'shield', index: i } });
    }
  }
  return list;
}

// ============================================================================
// Application State & Controller
// ============================================================================

const initialJoinCode =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('room')?.trim() ?? '' : '';

const peer = new PeerSession();
const initialGame = createGame({ fleetSize: 1, mode: 'ai', playerSide: 1, playerName: 'Captain' });

const state = {
  screen: 'splash', // 'splash' | 'game'
  splashTab: initialJoinCode ? 'pvp' : 'ai', // 'ai' | 'pvp'
  pvpSubTab: initialJoinCode ? 'join' : 'host', // 'host' | 'join'
  aiFleetSize: 1,
  aiSide: 1,
  hostFleetSize: 1,
  hostSide: 1,
  joinCode: initialJoinCode,

  fleetSize: 1,
  matchMode: 'ai', // 'ai' | 'local' | 'pvp_host' | 'pvp_guest'
  playerSide: 1,

  game: initialGame,
  authGame: initialGame,
  guestGame: initialGame,
  inFlightOrderIds: new Set(),

  selectedShipId: 'fed-1',
  planningMode: 'move',
  planningMoveId: 'H',
  planningWeaponKind: 'beam',
  planningTargetId: '',
  selectedRepair: null,
  draftResetKey: '',
  orderError: '',

  isAnimating: false,
  muted: false,
  volume: soundEngine.volume,

  roomId: '',
  peerConnected: false,
  peerStatus: '',
  syncStatus: '',
  copiedCode: false,
  copiedLink: false,
  copiedTopInvite: false,
  hostLobby: null,
  guestLobby: null,

  toastMsg: '',
  toastTimer: 0,
  aiTimer: 0,
  lastLogLen: 0,
};

// Persistent DOM Shell + WebGL Board Mount
const appRoot = document.getElementById('app');
appRoot.innerHTML = `
  <div id="splash-root" class="splash-screen"></div>
  <div id="game-shell" class="game-shell hidden">
    <header id="topbar-root" class="topbar"></header>
    <main class="game-main">
      <aside id="left-panel" class="panel-left"></aside>
      <div class="board-viewport">
        <div id="board-mount" class="board-stage"></div>
      </div>
      <aside id="right-panel" class="panel-right">
        <div id="right-header" class="panel-header"></div>
        <div id="right-orders" class="panel-scroll"></div>
        <div class="combat-log-dock">
          <div class="combat-log-header">Combat Log</div>
          <div id="combat-log-scroll" class="combat-log-scroll"></div>
        </div>
      </aside>
    </main>
  </div>
  <div id="toast-root" class="toast-banner hidden"></div>
`;

const splashRoot = document.getElementById('splash-root');
const gameShell = document.getElementById('game-shell');
const topbarRoot = document.getElementById('topbar-root');
const leftPanel = document.getElementById('left-panel');
const boardMount = document.getElementById('board-mount');
const rightHeader = document.getElementById('right-header');
const rightOrders = document.getElementById('right-orders');
const combatLogScroll = document.getElementById('combat-log-scroll');
const toastRoot = document.getElementById('toast-root');

function showToast(msg) {
  state.toastMsg = msg;
  clearTimeout(state.toastTimer);
  if (!msg) {
    toastRoot.classList.add('hidden');
    return;
  }
  toastRoot.textContent = msg;
  toastRoot.classList.remove('hidden');
  state.toastTimer = window.setTimeout(() => {
    if (state.toastMsg === msg) {
      state.toastMsg = '';
      toastRoot.classList.add('hidden');
    }
  }, 3400);
}

// Initialize native WebGL Tactical Board once inside persistent #board-mount
const board = createTacticalBoard(boardMount, {
  onSelectPlanningMove: (moveId) => handleSelectPlanningMove(moveId),
  onHexClick: (q, r) => handleHexClick(q, r),
  onAnimationStateChange: (playing) => {
    state.isAnimating = playing;
    renderGame();
  },
  onSound: (name) => soundEngine.play(name),
  onUserInteract: () => soundEngine.unlock(),
});

// ============================================================================
// Planning & Lockout Helpers
// ============================================================================

function computePlanningContext() {
  const g = state.game;
  const plannerSide = currentPlannerSide(g);
  const controlledSide = state.matchMode === 'local' ? null : state.playerSide;
  const activePlannerSide = plannerSide ?? state.playerSide;
  const expectedViewerTeam = controlledSide === null ? activePlannerSide : controlledSide;

  const visibleOwnShips = g.ships.filter(
    (s) => isShipActive(s) && (controlledSide === null ? s.side === activePlannerSide : s.side === controlledSide)
  );
  const currentPlanningShip =
    visibleOwnShips.find((s) => s.id === state.selectedShipId && !s.submitted) ||
    visibleOwnShips.find((s) => !s.submitted) ||
    visibleOwnShips.find((s) => s.id === state.selectedShipId) ||
    visibleOwnShips[0] ||
    null;

  if (currentPlanningShip) {
    if (currentPlanningShip.id !== state.selectedShipId && !currentPlanningShip.submitted) {
      state.selectedShipId = currentPlanningShip.id;
    }
    const nextKey = `${g.turn}-${g.phase}-${g.plannerStep}-${currentPlanningShip.id}-${currentPlanningShip.submitted}`;
    if (nextKey !== state.draftResetKey) {
      state.draftResetKey = nextKey;
      state.planningMode = 'move';
      state.planningMoveId = 'H';
      state.planningWeaponKind = 'beam';
      state.planningTargetId = '';
      state.selectedRepair = null;
      state.orderError = '';
    }
  }

  const isWaitingForOpponent =
    !state.isAnimating &&
    g.phase === 'plan' &&
    plannerSide !== null &&
    plannerSide !== expectedViewerTeam;

  const canPlanNow =
    !state.isAnimating &&
    g.phase === 'plan' &&
    !isWaitingForOpponent &&
    !!currentPlanningShip &&
    !currentPlanningShip.isAI &&
    !currentPlanningShip.submitted &&
    plannerSide !== null &&
    currentPlanningShip.side === plannerSide &&
    (state.matchMode === 'local' || plannerSide === state.playerSide);

  const planningShipLegals =
    canPlanNow && currentPlanningShip ? legalMovesForShip(g, currentPlanningShip.id) : [];

  return {
    plannerSide,
    controlledSide,
    activePlannerSide,
    expectedViewerTeam,
    visibleOwnShips,
    currentPlanningShip,
    isWaitingForOpponent,
    canPlanNow,
    planningShipLegals,
  };
}

function scheduleAITurnIfNeeded() {
  clearTimeout(state.aiTimer);
  if (state.screen !== 'game' || state.matchMode !== 'ai' || state.isAnimating || state.game.phase !== 'plan') return;
  const g = state.authGame;
  const activeSide = currentPlannerSide(g);
  const aiSide = state.playerSide === 1 ? 2 : 1;
  if (activeSide !== aiSide) return;

  const hasPendingAI = g.ships.some((s) => s.side === aiSide && s.isAI && !s.submitted && isShipActive(s));
  if (!hasPendingAI) return;

  state.aiTimer = window.setTimeout(() => {
    const latest = state.authGame;
    if (state.screen !== 'game' || state.matchMode !== 'ai' || latest.phase !== 'plan' || currentPlannerSide(latest) !== aiSide) {
      return;
    }
    const cloned = structuredClone(latest);
    const pendingAI = cloned.ships.filter((s) => s.side === aiSide && s.isAI && !s.submitted && isShipActive(s));
    if (pendingAI.length === 0) return;

    const maskedSnapshot = sanitizeStateForSide(cloned, aiSide);
    for (const aiShip of pendingAI) {
      const aiOrder = generateAIPlannedOrder(maskedSnapshot, aiShip.id);
      submitShipOrder(cloned, aiShip.id, aiOrder);
    }
    syncHostStateToUIAndGuest(cloned, state.playerSide, false, 'ai');
  }, 340);
}

function syncHostStateToUIAndGuest(nextAuth, hostSide, sendToGuest = false, modeOverride) {
  state.authGame = nextAuth;
  const events = nextAuth.evq.slice();
  nextAuth.evq = [];

  if (sendToGuest && peer.isConnected()) {
    const guestSide = hostSide === 1 ? 2 : 1;
    peer.sendToGuest({
      t: 'state',
      state: sanitizeStateForSide(nextAuth, guestSide),
      events,
    });
  }

  const mode = modeOverride ?? state.matchMode;
  state.game = mode === 'local' ? structuredClone(nextAuth) : sanitizeStateForSide(nextAuth, hostSide);
  if (events.length > 0) board.pushEvents(events);
  render();
}

// ============================================================================
// Match Actions & Event Handlers
// ============================================================================

function enterBattleAudio(side) {
  soundEngine.init();
  soundEngine.unlock();
  soundEngine.playSelect(side);
  soundEngine.setAmbientLoop(true);
}

function resetDraftControls() {
  clearTimeout(state.aiTimer);
  state.inFlightOrderIds.clear();
  state.draftResetKey = '';
  state.planningMode = 'move';
  state.planningMoveId = 'H';
  state.planningWeaponKind = 'beam';
  state.planningTargetId = '';
  state.selectedRepair = null;
  state.orderError = '';
  state.isAnimating = false;
}

function launchAI(fleetSize, side) {
  peer.destroy();
  resetDraftControls();
  state.hostLobby = null;
  state.guestLobby = null;
  state.roomId = '';
  state.peerConnected = false;
  state.peerStatus = '';
  state.syncStatus = '';
  state.matchMode = 'ai';
  state.fleetSize = fleetSize;
  state.playerSide = side;

  const fresh = createGame({
    fleetSize,
    mode: 'ai',
    playerSide: side,
    firstPlannerSide: 1,
    playerName: 'Captain',
  });
  const startupEvents = fresh.evq.splice(0);
  state.authGame = fresh;
  state.game = sanitizeStateForSide(fresh, side);
  state.selectedShipId = side === 1 ? 'fed-1' : 'kli-1';
  state.screen = 'game';
  state.lastLogLen = 0;
  render();
  board.requestFit();
  if (startupEvents.length) board.pushEvents(startupEvents);
  enterBattleAudio(side);
}

function launchLocal(fleetSize) {
  peer.destroy();
  resetDraftControls();
  state.hostLobby = null;
  state.guestLobby = null;
  state.roomId = '';
  state.peerConnected = false;
  state.peerStatus = '';
  state.syncStatus = '';
  state.matchMode = 'local';
  state.fleetSize = fleetSize;
  state.playerSide = 1;

  const fresh = createGame({
    fleetSize,
    mode: 'local',
    playerSide: 1,
    firstPlannerSide: 1,
    playerName: 'Player 1',
    opponentName: 'Player 2',
  });
  const startupEvents = fresh.evq.splice(0);
  state.authGame = fresh;
  state.game = structuredClone(fresh);
  state.selectedShipId = 'fed-1';
  state.screen = 'game';
  state.lastLogLen = 0;
  render();
  board.requestFit();
  if (startupEvents.length) board.pushEvents(startupEvents);
  enterBattleAudio(1);
}

function startHosting(fleetSize, hostSide) {
  const guestSide = hostSide === 1 ? 2 : 1;
  state.matchMode = 'pvp_host';
  state.fleetSize = fleetSize;
  state.playerSide = hostSide;
  state.roomId = '';
  state.peerConnected = false;
  state.peerStatus = 'Opening room...';
  state.syncStatus = '';
  state.hostLobby = { active: true, fleetSize, hostSide, guestSide };
  soundEngine.init();
  soundEngine.playSelect(hostSide);
  render();

  peer.startHost({
    onOpen: (id) => {
      state.roomId = id;
      state.peerStatus = 'Waiting for challenger...';
      render();
    },
    onGuestConnected: () => {
      state.peerConnected = true;
      state.peerStatus = 'Challenger connected';
      if (state.hostLobby) {
        peer.sendToGuest({
          t: 'lobby',
          fleetSize: state.hostLobby.fleetSize,
          hostSide: state.hostLobby.hostSide,
          guestSide: state.hostLobby.guestSide,
          hostName: 'Host',
          guestName: 'Challenger',
        });
      }
      render();
    },
    onMessage: (msg) => {
      const curHostSide = state.hostLobby?.hostSide ?? state.playerSide;
      const curGuestSide = curHostSide === 1 ? 2 : 1;

      if (msg.t === 'hello') {
        showToast(`${msg.name || 'Challenger'} connected.`);
        if (state.screen === 'game') {
          peer.sendToGuest({
            t: 'start',
            state: sanitizeStateForSide(state.authGame, curGuestSide),
            yourSide: curGuestSide,
          });
        } else if (state.hostLobby) {
          peer.sendToGuest({
            t: 'lobby',
            fleetSize: state.hostLobby.fleetSize,
            hostSide: state.hostLobby.hostSide,
            guestSide: state.hostLobby.guestSide,
            hostName: 'Host',
            guestName: 'Challenger',
          });
        }
        return;
      }

      if (msg.t === 'verify_ok') {
        state.syncStatus = `Math Synced Â· #${msg.digestHash.slice(0, 4)}`;
        render();
        return;
      }

      if (msg.t === 'resync_req') {
        state.syncStatus = 'Auto-Resynced';
        peer.sendToGuest({
          t: 'resync_snapshot',
          state: sanitizeStateForSide(state.authGame, curGuestSide),
          reason: `Turn ${msg.turn} calculation mismatch auto-resynced`,
        });
        showToast(`Turn ${msg.turn} math mismatch detected â€” authoritative resync sent.`);
        render();
        return;
      }

      if (msg.t === 'submit_order') {
        const cur = structuredClone(state.authGame);
        const preTurn = cur.turn;
        const ship = cur.ships.find((s) => s.id === msg.shipId);
        if (!ship || ship.side !== curGuestSide) {
          peer.sendToGuest({ t: 'err', msg: 'Unauthorized ship command' });
          return;
        }
        const res = submitShipOrder(cur, msg.shipId, msg.order);
        if (res.err) {
          peer.sendToGuest({ t: 'err', msg: res.err });
          return;
        }
        if (res.executedStep3 && res.revealedOrders && res.execSeed !== undefined) {
          state.authGame = cur;
          const events = cur.evq.slice();
          cur.evq = [];
          state.game = sanitizeStateForSide(cur, curHostSide);
          state.syncStatus = 'Verifying...';
          peer.sendToGuest({
            t: 'step3_commit',
            turn: preTurn,
            orders: res.revealedOrders,
            seed: res.execSeed,
            digestHash: cur.lastDigest,
          });
          render();
          if (events.length) board.pushEvents(events);
        } else {
          syncHostStateToUIAndGuest(cur, curHostSide, true, 'pvp_host');
        }
      }
    },
    onClose: () => {
      state.peerConnected = false;
      state.peerStatus = 'Challenger disconnected';
      state.syncStatus = '';
      showToast('Opponent disconnected from PeerJS session.');
      render();
    },
    onError: (err) => {
      state.peerStatus = 'PeerJS error';
      showToast(`PeerJS: ${err}`);
      render();
    },
  });
}

function updateHostLobby(fleetSize, hostSide) {
  const guestSide = hostSide === 1 ? 2 : 1;
  state.fleetSize = fleetSize;
  state.playerSide = hostSide;
  state.hostLobby = { active: true, fleetSize, hostSide, guestSide };
  soundEngine.playSelect(hostSide);
  if (peer.isConnected()) {
    peer.sendToGuest({
      t: 'lobby',
      fleetSize,
      hostSide,
      guestSide,
      hostName: 'Host',
      guestName: 'Challenger',
    });
  }
  render();
}

function launchHostedPvP() {
  const lobby = state.hostLobby;
  if (!lobby) return;
  resetDraftControls();
  const fresh = createGame({
    fleetSize: lobby.fleetSize,
    mode: 'pvp_host',
    playerSide: lobby.hostSide,
    firstPlannerSide: lobby.hostSide,
    playerName: 'Host',
    opponentName: 'Challenger',
  });
  const startupEvents = fresh.evq.splice(0);
  state.authGame = fresh;
  state.syncStatus = 'Math Synced';
  state.game = sanitizeStateForSide(fresh, lobby.hostSide);
  state.selectedShipId = lobby.hostSide === 1 ? 'fed-1' : 'kli-1';
  state.screen = 'game';
  state.lastLogLen = 0;
  render();
  board.requestFit();
  if (startupEvents.length) board.pushEvents(startupEvents);
  enterBattleAudio(lobby.hostSide);

  if (peer.isConnected()) {
    peer.sendToGuest({
      t: 'start',
      state: sanitizeStateForSide(fresh, lobby.guestSide),
      yourSide: lobby.guestSide,
    });
  }
}

function joinRoom(targetRoomId) {
  state.matchMode = 'pvp_guest';
  state.peerConnected = false;
  state.peerStatus = 'Connecting...';
  state.syncStatus = '';
  soundEngine.init();
  render();

  peer.connectToHost(targetRoomId, 'Challenger', {
    onConnected: () => {
      state.peerConnected = true;
      state.peerStatus = 'Connected to Host';
      render();
    },
    onMessage: (msg) => {
      if (msg.t === 'lobby') {
        state.fleetSize = msg.fleetSize;
        state.playerSide = msg.guestSide;
        state.guestLobby = {
          connected: true,
          fleetSize: msg.fleetSize,
          hostSide: msg.hostSide,
          yourSide: msg.guestSide,
        };
        soundEngine.playSelect(msg.guestSide);
        render();
      } else if (msg.t === 'start') {
        resetDraftControls();
        state.guestGame = msg.state;
        state.playerSide = msg.yourSide;
        state.fleetSize = msg.state.fleetSize;
        state.game = msg.state;
        state.selectedShipId = msg.yourSide === 1 ? 'fed-1' : 'kli-1';
        state.syncStatus = 'Math Synced';
        state.screen = 'game';
        state.lastLogLen = 0;
        render();
        board.requestFit();
        enterBattleAudio(msg.yourSide);
        showToast(`Match started â€” You command ${msg.yourSide === 1 ? 'Federation' : 'Klingon'}`);
      } else if (msg.t === 'state') {
        state.guestGame = msg.state;
        if (msg.state.phase === 'plan') {
          for (const s of msg.state.ships) {
            if (s.submitted) state.inFlightOrderIds.delete(s.id);
          }
        } else {
          state.inFlightOrderIds.clear();
        }
        const pendingIds = state.inFlightOrderIds;
        const uiState =
          msg.state.phase === 'plan' && pendingIds.size > 0
            ? {
                ...msg.state,
                ships: msg.state.ships.map((s) => (pendingIds.has(s.id) ? { ...s, submitted: true } : s)),
              }
            : msg.state;
        state.game = uiState;
        render();
        if (msg.events?.length) board.pushEvents(msg.events);
      } else if (msg.t === 'step3_commit') {
        const curGuestSide = state.playerSide;
        const localNext = structuredClone(state.guestGame);
        if (localNext.turn !== msg.turn) {
          state.inFlightOrderIds.clear();
          state.syncStatus = 'Resyncing...';
          peer.sendToHost({
            t: 'resync_req',
            turn: msg.turn,
            expected: msg.digestHash,
            actual: `turn_${localNext.turn}`,
          });
          render();
          return;
        }

        executeTurnStep3(localNext, msg.orders, msg.seed);
        const localEvents = localNext.evq.splice(0);
        if (localNext.lastDigest !== msg.digestHash) {
          state.inFlightOrderIds.clear();
          state.syncStatus = 'Resyncing...';
          showToast('State mismatch detected â€” requesting authoritative resync...');
          peer.sendToHost({
            t: 'resync_req',
            turn: msg.turn,
            expected: msg.digestHash,
            actual: localNext.lastDigest,
          });
          render();
          return;
        }

        state.inFlightOrderIds.clear();
        const view = sanitizeStateForSide(localNext, curGuestSide);
        state.guestGame = view;
        state.game = view;
        state.syncStatus = `Math Synced Â· #${localNext.lastDigest.slice(0, 4)}`;
        peer.sendToHost({
          t: 'verify_ok',
          turn: msg.turn,
          digestHash: localNext.lastDigest,
        });
        render();
        if (localEvents.length) board.pushEvents(localEvents);
      } else if (msg.t === 'resync_snapshot') {
        state.inFlightOrderIds.clear();
        state.guestGame = msg.state;
        state.game = msg.state;
        state.syncStatus = 'Resynced';
        showToast(msg.reason || 'Board resynchronized with Host.');
        render();
      } else if (msg.t === 'err') {
        state.inFlightOrderIds.clear();
        state.game = sanitizeStateForSide(state.guestGame, state.playerSide);
        showToast(msg.msg);
        render();
      }
    },
    onClose: () => {
      state.peerConnected = false;
      state.guestLobby = null;
      state.peerStatus = 'Host disconnected';
      state.syncStatus = '';
      showToast('Disconnected from host.');
      render();
    },
    onError: (err) => {
      state.peerStatus = 'Connection failed';
      showToast(`PeerJS: ${err}`);
      render();
    },
  });
}

function leaveToSetup() {
  clearTimeout(state.aiTimer);
  peer.destroy();
  state.hostLobby = null;
  state.guestLobby = null;
  state.roomId = '';
  state.peerConnected = false;
  state.peerStatus = '';
  state.syncStatus = '';
  soundEngine.setAmbientLoop(false);
  state.screen = 'splash';
  render();
}

function submitOrder(shipId, order) {
  soundEngine.init();
  soundEngine.unlock();

  if (state.matchMode === 'pvp_guest') {
    const refState = state.guestGame;
    const ship = refState.ships.find((s) => s.id === shipId);
    const expectedSide = currentPlannerSide(refState);
    if (refState.phase !== 'plan' || !ship || ship.side !== state.playerSide || expectedSide !== state.playerSide) {
      showToast('Locked â€” wait for Host to finish Step 1 orders');
      return;
    }
    if (ship.submitted || state.inFlightOrderIds.has(shipId)) {
      showToast('Orders already locked in for this ship');
      return;
    }
    const check = validatePlannedOrder(refState, ship, order);
    if (check.err) {
      state.orderError = check.err;
      showToast(check.err);
      render();
      return;
    }
    soundEngine.playSelect(state.playerSide);
    state.inFlightOrderIds.add(shipId);
    state.game = {
      ...state.game,
      ships: state.game.ships.map((s) => (s.id === shipId ? { ...s, submitted: true } : s)),
    };
    peer.sendToHost({ t: 'submit_order', shipId, order });
    render();
    return;
  }

  const next = structuredClone(state.authGame);
  const preTurn = next.turn;
  const res = submitShipOrder(next, shipId, order);
  if (res.err) {
    state.orderError = res.err;
    showToast(res.err);
    render();
    return;
  }

  if (state.matchMode === 'pvp_host') {
    if (res.executedStep3 && res.revealedOrders && res.execSeed !== undefined) {
      state.authGame = next;
      const events = next.evq.slice();
      next.evq = [];
      state.game = sanitizeStateForSide(next, state.playerSide);
      state.syncStatus = 'Verifying...';
      peer.sendToGuest({
        t: 'step3_commit',
        turn: preTurn,
        orders: res.revealedOrders,
        seed: res.execSeed,
        digestHash: next.lastDigest,
      });
      render();
      if (events.length) board.pushEvents(events);
    } else {
      syncHostStateToUIAndGuest(next, state.playerSide, true, 'pvp_host');
    }
    return;
  }

  if (state.matchMode === 'local') {
    const nextSide = currentPlannerSide(next);
    if (nextSide) {
      state.playerSide = nextSide;
      const nextShip =
        next.ships.find((s) => s.side === nextSide && isShipActive(s) && !s.submitted) ||
        next.ships.find((s) => s.side === nextSide && isShipActive(s));
      if (nextShip) state.selectedShipId = nextShip.id;
    }
  }

  syncHostStateToUIAndGuest(next, state.playerSide, false);
}

function handleSelectPlanningMove(moveId) {
  const ctx = computePlanningContext();
  if (!ctx.canPlanNow || !ctx.currentPlanningShip) return;
  state.planningMode = 'move';
  state.planningMoveId = moveId;
  state.orderError = '';
  soundEngine.unlock();
  soundEngine.playSelect(ctx.currentPlanningShip.faction);
  renderGame();
}

function handleHexClick(q, r) {
  if (state.isAnimating) return;
  const ctx = computePlanningContext();

  if (ctx.canPlanNow && state.planningMode === 'move' && ctx.currentPlanningShip) {
    const match =
      ctx.planningShipLegals.find((m) => m.q === q && m.r === r && m.id.startsWith('MOVE_')) ||
      ctx.planningShipLegals.find((m) => m.q === q && m.r === r && m.id === 'H');
    if (match) {
      state.planningMoveId = match.id;
      state.orderError = '';
      soundEngine.playSelect(ctx.currentPlanningShip.faction);
      renderGame();
      return;
    }
  }

  const shipOnHex = state.game.ships.find((s) => s.q === q && s.r === r && !s.dead);
  if (shipOnHex) {
    if (state.matchMode === 'local' ? shipOnHex.side === ctx.plannerSide : shipOnHex.side === state.playerSide) {
      state.selectedShipId = shipOnHex.id;
      soundEngine.playSelect(shipOnHex.faction);
      renderGame();
    } else if (
      ctx.canPlanNow &&
      ctx.currentPlanningShip &&
      shipOnHex.side !== ctx.currentPlanningShip.side &&
      isShipActive(shipOnHex)
    ) {
      if (!isNebulaHex(state.game.hazards, ctx.currentPlanningShip.q, ctx.currentPlanningShip.r) && ctx.currentPlanningShip.sensorOut === 0) {
        state.planningMode = 'shoot';
      }
      state.planningTargetId = shipOnHex.id;
      state.orderError = '';
      soundEngine.playSelect(state.playerSide);
      renderGame();
    }
  }
}

// ============================================================================
// UI Renderers (Splash, TopBar, Left Ship Systems, Right Command Orders)
// ============================================================================

function syncFactionCssVar() {
  const activeSide =
    state.screen === 'splash'
      ? state.splashTab === 'ai'
        ? state.aiSide
        : state.pvpSubTab === 'host'
          ? state.hostSide
          : state.guestLobby?.yourSide ?? state.playerSide
      : state.playerSide;
  document.documentElement.setAttribute('data-faction', activeSide === 2 ? 'kli' : 'ufp');
}

function renderFleetOptionsHtml(selectedSize, dataAttr, disabled = false) {
  const opts = [
    { fs: 1, title: '1 vs 1', sub: '10Ã—10 Sector (1v1)' },
    { fs: 2, title: '2 vs 2', sub: '10Ã—10 Sector (2v2)' },
    { fs: 3, title: '3 vs 3', sub: '10Ã—10 Sector (3v3)' },
  ];
  return `<div class="fleet-grid">${opts
    .map(
      (o) => `
    <button type="button" class="fleet-btn ${selectedSize === o.fs ? 'selected' : ''}" ${disabled ? 'disabled' : ''} data-action="${dataAttr}" data-size="${o.fs}">
      <div class="fleet-btn-title">${o.title}</div>
      <div class="fleet-btn-sub">${o.sub}</div>
    </button>`
    )
    .join('')}</div>`;
}

function renderFactionCardsHtml(selectedSide, dataAttr, lockedSide = null) {
  const opts = [
    {
      side: 1,
      code: 'ufp',
      spec: SHIP_SPECS.constitution,
      teamLabel: 'Team 1 Â· Federation',
      sub: '360Â° Phasers (20 Shd / 5 Hull) Â· Photon Torpedoes 45Â° Fwd/Aft (20 Hull / 5 Shd) Â· 4Ã—25 HP Shields Â· 100 HP Hull & Warp Core',
    },
    {
      side: 2,
      code: 'kli',
      spec: SHIP_SPECS.d7m,
      teamLabel: 'Team 2 Â· Klingon',
      sub: '360Â° Disruptors (20 Shd / 5 Hull) Â· Plasma Torpedoes 45Â° Fwd/Aft (20 Hull / 5 Shd) Â· 4Ã—25 HP Shields Â· 100 HP Hull & Warp Core',
    },
  ];
  return `<div class="faction-grid">${opts
    .map((o) => {
      const isSelected = selectedSide === o.side;
      const isLockedOut = lockedSide !== null && lockedSide !== o.side;
      return `
      <button type="button" class="faction-card ${isSelected ? 'selected' : ''} ${isLockedOut ? 'locked-out' : ''}" data-card-faction="${o.code}" ${isLockedOut ? 'disabled' : ''} data-action="${dataAttr}" data-side="${o.side}">
        <div class="faction-thumb"><img src="${esc(o.spec.img)}" alt="${esc(o.spec.name)}" /></div>
        <div class="faction-info">
          <div class="faction-team-tag">${o.teamLabel}</div>
          <div class="faction-name">${esc(o.spec.name)}</div>
          <div class="faction-specs">${o.sub}</div>
          ${isLockedOut ? '<div class="section-label">Selected by Host</div>' : ''}
        </div>
      </button>`;
    })
    .join('')}</div>`;
}

function renderSplash() {
  splashRoot.innerHTML = `
    <div class="splash-backdrop"></div>
    <div class="splash-card">
      <div class="splash-header">
        <h1>Starship Tactical Combat Simulator</h1>
        <p>Step 1 &amp; Step 2 Sequential Blind Orders Â· Step 3 Simultaneous Combat Â· Zero Passive Healing.</p>
      </div>

      <div class="splash-tabs">
        <button type="button" class="splash-tab ${state.splashTab === 'ai' ? 'active' : ''}" data-action="splash-tab" data-tab="ai">
          <div class="splash-tab-title">Player vs. Computer</div>
          <div class="splash-tab-sub">Single-player tactical engagement against AI</div>
        </button>
        <button type="button" class="splash-tab ${state.splashTab === 'pvp' ? 'active' : ''}" data-action="splash-tab" data-tab="pvp">
          <div class="splash-tab-title">Player vs. Player</div>
          <div class="splash-tab-sub">Online PeerJS multiplayer with dual-client verification</div>
        </button>
      </div>

      <div class="splash-body">
        ${
          state.splashTab === 'ai'
            ? `
          <div class="section-block">
            <div class="section-label">1. Select Fleet Scale</div>
            ${renderFleetOptionsHtml(state.aiFleetSize, 'ai-fleet')}
          </div>
          <div class="section-block">
            <div class="section-label">2. Choose Your Faction</div>
            ${renderFactionCardsHtml(state.aiSide, 'ai-side')}
          </div>
          <button type="button" class="btn-accent launch-btn" data-action="launch-ai">Launch Battle</button>
        `
            : `
          <div class="pvp-bar">
            <div class="subtab-group">
              <button type="button" class="subtab-btn ${state.pvpSubTab === 'host' ? 'active' : ''}" data-action="pvp-subtab" data-subtab="host">Host Game</button>
              <button type="button" class="subtab-btn ${state.pvpSubTab === 'join' ? 'active' : ''}" data-action="pvp-subtab" data-subtab="join">Join Game</button>
            </div>
            <button type="button" class="link-btn" data-action="launch-local">Play Local Pass &amp; Play Instead</button>
          </div>

          ${
            state.pvpSubTab === 'host'
              ? `
            <div class="inset-box">
              ${
                !state.hostLobby?.active
                  ? `
                <div class="room-row">
                  <div style="font-size:12px;">Open a PeerJS room so your opponent can join via Room Code or Invite Link.</div>
                  <button type="button" class="btn-accent" style="padding:8px 16px;font-size:12px;" data-action="open-room">Open PeerJS Room</button>
                </div>`
                  : `
                <div class="room-row">
                  <div style="display:flex;flex-direction:column;gap:6px;">
                    <div class="muted-text" style="font-size:11px;">Share Room Code or Invite URL</div>
                    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                      <span class="room-code-pill">${esc(state.roomId || 'Generating Room ID...')}</span>
                      <button type="button" class="btn-secondary" style="padding:6px 12px;font-size:12px;" ${!state.roomId ? 'disabled' : ''} data-action="copy-code">${state.copiedCode ? 'Copied' : 'Copy Code'}</button>
                      <button type="button" class="btn-accent" style="padding:6px 12px;font-size:12px;" ${!state.roomId ? 'disabled' : ''} data-action="copy-invite">${state.copiedLink ? 'Invite Copied!' : 'Copy Invite Link'}</button>
                    </div>
                  </div>
                  <div style="text-align:right;">
                    <div class="muted-text" style="font-size:11px;">Connection Status</div>
                    <div class="accent-text" style="font-size:12px;font-weight:600;">${esc(state.peerStatus || 'Waiting for challenger...')}</div>
                  </div>
                </div>`
              }
            </div>

            <div class="section-block">
              <div class="section-label">Fleet Size</div>
              ${renderFleetOptionsHtml(state.hostFleetSize, 'host-fleet')}
            </div>

            <div class="section-block">
              <div class="section-label-row">
                <span class="section-label">Pick Host Faction</span>
                <span>Joining player commands: <b class="accent-text">${state.hostSide === 1 ? 'Team 2 Â· Klingon' : 'Team 1 Â· Federation'}</b></span>
              </div>
              ${renderFactionCardsHtml(state.hostSide, 'host-side')}
            </div>

            <button type="button" class="btn-accent launch-btn" ${!state.hostLobby?.active || !state.peerConnected ? 'disabled' : ''} data-action="launch-pvp">
              ${state.peerConnected ? 'Launch Multiplayer Match' : 'Waiting for Opponent to Connect'}
            </button>
          `
              : `
            <div class="inset-box" style="display:flex;flex-direction:column;gap:12px;">
              <div class="section-label">Enter Host Room Code</div>
              <div class="join-row">
                <input id="join-code-input" class="text-input" type="text" value="${esc(state.joinCode)}" placeholder="Paste PeerJS Room ID here" />
                <button type="button" id="join-connect-btn" class="btn-accent" style="padding:8px 20px;font-size:12px;" ${!state.joinCode.trim() ? 'disabled' : ''} data-action="join-room">Connect</button>
              </div>
              ${state.peerStatus ? `<div class="accent-text" style="font-size:12px;">Status: ${esc(state.peerStatus)}</div>` : ''}
            </div>

            ${
              state.guestLobby
                ? `
              <div class="inset-box" style="display:flex;flex-direction:column;gap:14px;border-color:var(--border-strong);">
                <div class="section-label-row">
                  <span>Host Match Format: <b class="font-mono-tabular accent-text">${state.guestLobby.fleetSize}v${state.guestLobby.fleetSize}</b></span>
                  <span class="accent-text">Host chose ${state.guestLobby.hostSide === 1 ? 'Federation' : 'Klingon'}</span>
                </div>
                ${renderFactionCardsHtml(state.guestLobby.yourSide, 'noop', state.guestLobby.yourSide)}
                <div style="border-radius:4px;border:1px solid var(--border-soft);background:var(--bg-surface);padding:10px 12px;text-align:center;font-size:12px;">
                  Connected as <b class="accent-text">${state.guestLobby.yourSide === 1 ? 'Federation' : 'Klingon'}</b> Commander. Waiting for host to launch...
                </div>
              </div>`
                : ''
            }
          `
          }
        `
        }
      </div>
    </div>
  `;
}

function renderTopBar(ctx) {
  const g = state.game;
  const activeFactionLabel = ctx.plannerSide === 1 ? 'Federation' : 'Klingon';
  const phaseLabel = state.isAnimating
    ? `Turn ${g.turn} Â· Step 3: Combat Execution`
    : g.phase === 'over'
      ? 'Battle Concluded'
      : `Turn ${g.turn} Â· Step ${g.plannerStep}: ${activeFactionLabel} Orders`;

  const modeLabel =
    state.matchMode === 'ai'
      ? 'vs Computer'
      : state.matchMode === 'local'
        ? 'Local PvP'
        : state.matchMode === 'pvp_host'
          ? 'PeerJS Host'
          : 'PeerJS Client';

  topbarRoot.innerHTML = `
    <div class="topbar-zone">
      <span class="topbar-brand">Starship Tactical Combat</span>
      <span class="accent-text" aria-hidden="true">Â·</span>
      <span class="font-mono-tabular accent-text" style="font-weight:600;">${esc(phaseLabel)}</span>
    </div>

    <div class="topbar-zone topbar-zone-mid">
      <button type="button" class="btn-secondary topbar-btn" data-action="leave-setup">New / Setup</button>
      <span class="font-mono-tabular">
        ${state.fleetSize}v${state.fleetSize} Â· ${modeLabel} Â·
        <span class="accent-text" style="font-weight:600;">${state.playerSide === 1 ? 'Federation' : 'Klingon'}</span>
      </span>
      ${
        state.matchMode === 'local'
          ? `<button type="button" class="topbar-btn-accent" data-action="flip-view">Flip Board View</button>`
          : ''
      }
      ${
        state.matchMode === 'pvp_host' || state.matchMode === 'pvp_guest'
          ? `
        <div class="topbar-pvp-group">
          ${
            state.matchMode === 'pvp_host' && state.roomId
              ? `
            <span class="font-mono-tabular accent-text">ID: ${esc(state.roomId)}</span>
            <button type="button" class="btn-secondary" style="padding:2px 8px;font-size:11px;" data-action="copy-top-invite">${state.copiedTopInvite ? 'Link Copied' : 'Copy Invite'}</button>`
              : ''
          }
          <span class="${state.peerConnected ? 'accent-text' : ''}">${esc(state.peerStatus)}</span>
          ${state.syncStatus ? `<span class="font-mono-tabular muted-text" style="font-size:11px;">Â· ${esc(state.syncStatus)}</span>` : ''}
          <button type="button" class="btn-secondary" style="padding:2px 8px;font-size:11px;" data-action="leave-setup">Leave</button>
        </div>`
          : ''
      }
    </div>

    <div class="topbar-zone">
      <button type="button" class="btn-secondary topbar-btn" data-action="fit-board">Fit Board</button>
      <div class="audio-pill">
        <button type="button" class="audio-toggle" data-action="toggle-mute">${state.muted ? 'Audio Off' : 'Audio On'}</button>
        <input id="volume-slider" class="volume-slider" type="range" aria-label="Master Volume" min="0" max="1" step="0.05" value="${state.muted ? 0 : state.volume}" />
        <span class="font-mono-tabular" style="width:28px;text-align:right;font-size:11px;">${state.muted ? '0%' : `${Math.round(state.volume * 100)}%`}</span>
      </div>
    </div>
  `;
}

function renderLeftPanel() {
  const g = state.game;
  const visibleShips = g.ships.filter((s) => s.side === state.playerSide);
  const ship = visibleShips.find((s) => s.id === state.selectedShipId) || visibleShips[0];
  if (!ship) return;

  const spec = SHIP_SPECS[ship.key];
  const markers = SHIP_MARKERS[ship.key] || [];
  const isFed = ship.faction === 'UFP';
  const accentHex = state.playerSide === 2 ? '#DC2626' : '#4169E1';
  const accentHexLight = state.playerSide === 2 ? '#FF7878' : '#7DA8FF';
  const bothWarpDown = ship.partHp.warpPort <= 0 && ship.partHp.warpStbd <= 0;
  const repairGain = repairAmountForReactor(ship.reactor, bothWarpDown);
  const repairEffPct = Math.round((repairGain / 50) * 100);
  const shieldAngles = { 1: -90, 2: 0, 3: 90, 4: 180 };

  const alerts = [];
  if (ship.hull < 100) alerts.push({ name: 'Hull Integrity', hp: ship.hull, maxHp: 100, st: ship.hull <= 0 ? 'destroyed' : 'damaged', leak: false });
  if (ship.reactor < 100) alerts.push({ name: 'Warp Core', hp: ship.reactor, maxHp: 100, st: ship.reactor <= 0 ? 'destroyed' : 'damaged', leak: false });
  if (ship.engines.warpPort !== 'ok') alerts.push({ name: 'Port Warp Engine', hp: ship.partHp.warpPort, maxHp: 100, st: ship.engines.warpPort, leak: true });
  if (ship.engines.warpStbd !== 'ok') alerts.push({ name: 'Starboard Warp Engine', hp: ship.partHp.warpStbd, maxHp: 100, st: ship.engines.warpStbd, leak: true });
  if (ship.engines.impulse !== 'ok') alerts.push({ name: 'Impulse Engine', hp: ship.partHp.impulse, maxHp: 100, st: ship.engines.impulse, leak: true });
  if (ship.sensorStatus !== 'ok') {
    alerts.push({ name: ship.sensorOut > 0 ? 'Sensors (OFFLINE)' : 'Targeting Sensors', hp: ship.partHp.sensors, maxHp: 100, st: ship.sensorStatus, leak: false });
  }
  for (let side = 1; side <= 4; side++) {
    const st = ship.sgStatus[side];
    if (st !== 'ok') alerts.push({ name: SHIELD_NAMES[side], hp: ship.partHp.shields[side], maxHp: SHIELD_FACING_MAX_HP, st, leak: false });
  }
  for (const w of ship.weapons) {
    if (w.status !== 'ok') {
      const wLabel = w.kind === 'beam' ? spec.beam.type.split('(')[0].trim() : spec.missile.type.split('(')[0].trim();
      alerts.push({ name: wLabel, hp: w.hp, maxHp: 100, st: w.status, leak: false });
    }
  }

  leftPanel.innerHTML = `
    <div class="panel-header">
      <div class="panel-header-row">
        <span class="panel-title">Ship Systems</span>
        <span class="accent-text" style="font-weight:600;">${isFed ? 'Federation' : 'Klingon'}</span>
      </div>
      <div class="ship-grid ${visibleShips.length === 1 ? 'single' : ''}">
        ${visibleShips
          .map(
            (s) => `
          <button type="button" class="ship-tab ${s.id === ship.id ? 'active' : ''}" data-action="select-ship" data-ship-id="${esc(s.id)}" title="${esc(s.name)}">
            <div class="truncate" style="font-weight:600;">${esc(s.name.split('(')[0].trim())}</div>
            <div class="font-mono-tabular accent-text" style="font-size:11px;">${s.dead ? 'Destroyed' : `Hull ${s.hull} Â· Shd ${s.shields}`}</div>
          </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="panel-scroll">
      <div class="gauges-block">
        <div>
          <div class="gauge-row">
            <span class="muted-text">Shields (4Ã—25 HP)</span>
            <span class="font-mono-tabular accent-text" style="font-weight:700;">${ship.shields}/100</span>
          </div>
          <div class="gauge-track"><div class="gauge-fill" style="width:${Math.max(0, Math.min(100, ship.shields))}%"></div></div>
          <div class="shield-facings-grid">
            ${[
              [1, 'Fwd'],
              [2, 'Stbd'],
              [3, 'Aft'],
              [4, 'Port'],
            ]
              .map(([idx, lbl]) => {
                const hp = ship.partHp.shields[idx] ?? 0;
                const valCls = hp <= 0 ? 'danger-text' : hp < SHIELD_FACING_MAX_HP ? 'accent-text' : '';
                return `<div class="shield-facing-cell"><div class="muted-text">${lbl}</div><div class="${valCls}">${hp}/${SHIELD_FACING_MAX_HP}</div></div>`;
              })
              .join('')}
          </div>
        </div>

        <div>
          <div class="gauge-row">
            <span class="muted-text">Hull Integrity</span>
            <span class="font-mono-tabular" style="font-weight:700;">${ship.hull}/100</span>
          </div>
          <div class="gauge-track"><div class="gauge-fill ${ship.hull > 50 ? 'hull-ok' : ship.hull > 25 ? 'soft' : 'hull-crit'}" style="width:${Math.max(0, Math.min(100, ship.hull))}%"></div></div>
        </div>

        <div>
          <div class="gauge-row">
            <span class="muted-text">Warp Core (${repairEffPct}% Repair${ship.reactor < 40 ? ' Â· Thrusters Only' : ''})</span>
            <span class="font-mono-tabular accent-text" style="font-weight:700;">${ship.reactor}/100</span>
          </div>
          <div class="gauge-track"><div class="gauge-fill soft" style="width:${Math.max(0, Math.min(100, ship.reactor))}%"></div></div>
        </div>
      </div>

      <div class="schematic-box">
        <svg viewBox="0 0 238 238" class="schematic-svg" aria-hidden="true">
          ${[1, 2, 3, 4]
            .map((side) => {
              const st = ship.sgStatus[side];
              const facingHp = ship.partHp.shields[side] ?? 0;
              const isDead = ship.dead || st === 'destroyed' || facingHp <= 0;
              const stroke = isDead ? 'rgba(255,255,255,0.14)' : st === 'repairing' ? accentHexLight : accentHex;
              const sw = isDead ? 1.5 : st === 'repairing' ? 3 : 3.5;
              const cls = !isDead && (st === 'damaged' || st === 'repairing') ? 'animate-shield-flicker' : '';
              return `<path d="${arcPath(shieldAngles[side])}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" class="${cls}" />`;
            })
            .join('')}
        </svg>

        <div class="schematic-ship-wrap ${ship.key}">
          <img src="${esc(spec.img)}" alt="${esc(spec.name)}" class="schematic-ship-img ${ship.dead ? 'dead' : ''}" />
          ${markers
            .map((marker) => {
              const st = getMarkerStatus(ship, marker);
              if (st === 'ok') return '';
              const showPlasma = marker.plasmaEmitter && (st === 'damaged' || st === 'repairing') && !ship.dead;
              const icon =
                st === 'destroyed'
                  ? `<svg viewBox="0 0 24 24"><path d="M5 5 L19 19 M19 5 L5 19" stroke="#ffffff" stroke-width="5.2" stroke-linecap="round" /><path d="M5 5 L19 19 M19 5 L5 19" stroke="#05070e" stroke-width="3.2" stroke-linecap="round" /></svg>`
                  : st === 'repairing'
                    ? `<svg viewBox="0 0 24 24"><path d="M5 5 L19 19 M19 5 L5 19" stroke="${accentHexLight}" stroke-width="3.5" stroke-linecap="round" /></svg>`
                    : `<svg viewBox="0 0 24 24"><path d="M5 5 L19 19 M19 5 L5 19" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round" /></svg>`;
              return `
              <div class="schematic-marker" style="left:${marker.x * 100}%;top:${marker.y * 100}%;" title="${esc(marker.label)}: ${st.toUpperCase()}">
                ${showPlasma ? '<span class="plasma-ping"></span>' : ''}
                ${icon}
              </div>`;
            })
            .join('')}
        </div>

        <div class="schematic-footer">
          <span>Bow Up</span>
          <span>All Parts: 100 HP</span>
        </div>
      </div>

      <div class="section-block">
        <div class="section-label">Ship Systems Status</div>
        ${
          ship.dead
            ? `<div class="inset-box" style="padding:8px 12px;font-size:12px;border-color:var(--border-soft);">Vessel Destroyed â€” All Systems Offline</div>`
            : alerts.length === 0
              ? `<div class="inset-box" style="padding:8px 12px;font-size:12px;">All ship systems at full HP</div>`
              : `<div class="alerts-list">${alerts
                  .map((a) => {
                    const hpStr = a.maxHp === 100 ? `${a.hp} HP` : `${a.hp}/${a.maxHp} HP`;
                    const rightLabel =
                      a.st === 'destroyed' ? (a.maxHp === 100 ? '0 HP Â· DEAD' : `0/${a.maxHp} HP Â· DOWN`) : `${hpStr} Â· ${a.st === 'repairing' ? 'REP' : 'DMG'}`;
                    return `
                    <div class="alert-row">
                      <span>${esc(a.name)}${a.leak && (a.st === 'damaged' || a.st === 'repairing') ? '<span class="accent-text" style="margin-left:6px;font-size:11px;">Â· Plasma Leak</span>' : ''}</span>
                      <span class="font-mono-tabular ${a.st === 'destroyed' ? 'muted-text' : 'accent-text'}" style="font-size:11px;font-weight:600;${a.st === 'destroyed' ? 'text-decoration:line-through;opacity:0.6;' : ''}">${rightLabel}</span>
                    </div>`;
                  })
                  .join('')}</div>`
        }
      </div>
    </div>
  `;
}

function renderRightPanel(ctx) {
  const g = state.game;
  const activeShip = ctx.currentPlanningShip || g.ships[0];

  rightHeader.innerHTML = `
    <div class="panel-header-row">
      <span class="panel-title">Command Orders</span>
      <span class="font-mono-tabular accent-text" style="font-weight:600;">
        ${state.isAnimating ? `Turn ${g.turn} Â· Step 3` : g.phase === 'plan' ? `Turn ${g.turn} Â· Step ${g.plannerStep}` : `Turn ${g.turn}`}
      </span>
    </div>
    ${
      ctx.visibleOwnShips.length > 1
        ? `<div class="switcher-row">${ctx.visibleOwnShips
            .map(
              (s) => `
          <button type="button" class="switcher-chip ${s.id === activeShip.id ? 'active' : ''}" data-action="select-ship" data-ship-id="${esc(s.id)}">
            ${esc(s.name.split('(')[0].trim())}${s.submitted ? ' Â· Ready' : ''}
          </button>`
            )
            .join('')}</div>`
        : ''
    }
  `;

  if (!state.isAnimating && g.phase === 'over' && g.over) {
    rightOrders.innerHTML = `
      <div class="victory-card">
        <div class="font-display accent-text" style="font-size:16px;font-weight:700;">${esc(g.over.reason)}</div>
        ${
          state.matchMode === 'pvp_guest'
            ? `
          <div class="muted-text" style="font-size:12px;">Waiting for the Host to start a rematch...</div>
          <button type="button" class="btn-secondary" style="width:100%;padding:8px 16px;font-size:12px;" data-action="leave-setup">Leave Room</button>`
            : `<button type="button" class="btn-accent" style="width:100%;padding:8px 16px;font-size:12px;" data-action="play-again">${state.matchMode === 'pvp_host' ? 'Launch Rematch' : 'Play Again'}</button>`
        }
      </div>
    `;
  } else if (state.isAnimating) {
    rightOrders.innerHTML = `
      <div class="waiting-card">
        <div class="accent-text" style="font-weight:600;">Step 3 Â· Combat Execution</div>
        <p>Executing maneuvers, weapon fire &amp; space hazards simultaneously on the tactical map...</p>
      </div>
    `;
  } else if (g.phase === 'plan') {
    const activePlannerSide = ctx.activePlannerSide;
    const expectedViewerTeam = ctx.expectedViewerTeam;
    const ownActiveShips = g.ships.filter((s) => isShipActive(s) && s.side === expectedViewerTeam);
    const ownLockedCount = ownActiveShips.filter((s) => s.submitted).length;
    const plannerShips = g.ships.filter((s) => isShipActive(s) && s.side === activePlannerSide);
    const plannerLockedCount = plannerShips.filter((s) => s.submitted).length;
    const waitingFactionLabel = activePlannerSide === 1 ? 'Federation' : 'Klingon';
    const waitingCommanderLabel =
      state.matchMode === 'pvp_guest'
        ? `Host (${waitingFactionLabel})`
        : state.matchMode === 'pvp_host'
          ? `Challenger (${waitingFactionLabel})`
          : `${waitingFactionLabel} Commander`;

    // STRICT LOCKOUT: When waiting for opponent OR active ship is locked, hide ALL Move/Weapons/Repair/Lock In buttons completely!
    if (ctx.isWaitingForOpponent || !ctx.canPlanNow) {
      rightOrders.innerHTML = ctx.isWaitingForOpponent
        ? `
        <div class="waiting-card">
          <div class="accent-text" style="font-weight:700;">Step ${g.plannerStep} Â· Waiting for ${esc(waitingCommanderLabel)} to select commands</div>
          <div class="font-mono-tabular" style="font-size:11px;">${waitingFactionLabel} Fleet: ${plannerLockedCount}/${plannerShips.length} Ready</div>
          <p>Both the tactical map and command controls are locked until ${esc(waitingCommanderLabel)} finishes issuing orders.</p>
        </div>`
        : `
        <div class="waiting-card">
          <div class="accent-text" style="font-weight:700;">${ownLockedCount >= ownActiveShips.length ? 'All Fleet Orders Locked' : `${esc(activeShip.name.split('(')[0].trim())} Orders Locked`}</div>
          <div class="font-mono-tabular" style="font-size:11px;">Your Fleet: ${ownLockedCount}/${ownActiveShips.length} Ready</div>
          <p>${ownLockedCount < ownActiveShips.length ? 'Select another unsubmitted ship above to issue its command order.' : 'Advancing to next command step...'}</p>
        </div>`;
    } else {
      const spec = SHIP_SPECS[activeShip.key];
      const beamWpn = getWeaponByKind(activeShip, 'beam');
      const missileWpn = getWeaponByKind(activeShip, 'missile');
      const beamAlive = !!beamWpn && beamWpn.hp > 0 && beamWpn.status !== 'destroyed';
      const missileAlive = !!missileWpn && missileWpn.hp > 0 && missileWpn.status !== 'destroyed';
      const hasIntactWeapon = beamAlive || missileAlive;

      const bothWarpDown = activeShip.partHp.warpPort <= 0 && activeShip.partHp.warpStbd <= 0;
      const repairGain = repairAmountForReactor(activeShip.reactor, bothWarpDown);
      const canTranslate = canShipTranslateHex(activeShip);
      const shipInNebula = isNebulaHex(g.hazards, activeShip.q, activeShip.r);
      const shipInGravityWell = isBlackHoleRing(g.hazards, activeShip.q, activeShip.r);
      const legals = ctx.planningShipLegals;
      const chosenMoveObj = legals.find((m) => m.id === state.planningMoveId) || legals.find((m) => m.id === 'H') || legals[0];

      const damagedItems = getDamagedRepairItems(activeShip);
      const effectiveWeaponKind =
        state.planningWeaponKind === 'beam' && !beamAlive && missileAlive
          ? 'missile'
          : state.planningWeaponKind === 'missile' && !missileAlive && beamAlive
            ? 'beam'
            : state.planningWeaponKind;

      const curRepairSel = state.selectedRepair ?? damagedItems[0]?.sel ?? null;
      const draftOrder =
        state.planningMode === 'move'
          ? { mode: 'move', moveId: chosenMoveObj?.id ?? 'H' }
          : state.planningMode === 'shoot'
            ? { mode: 'shoot', weaponKind: effectiveWeaponKind, targetId: state.planningTargetId }
            : { mode: 'repair', repair: curRepairSel };
      const validation = validatePlannedOrder(g, activeShip, draftOrder);

      const enemies = g.ships.filter((t) => t.side !== activeShip.side && isShipActive(t));
      const opponentSide = expectedViewerTeam === 1 ? 2 : 1;
      const opponentActive = g.ships.filter((s) => isShipActive(s) && s.side === opponentSide);
      const opponentLocked = opponentActive.filter((s) => s.submitted).length;

      rightOrders.innerHTML = `
        <div class="telemetry-strip">
          <div>
            <div class="telemetry-label">Shields</div>
            <div class="telemetry-val accent-text">${activeShip.shields}/100</div>
          </div>
          <div>
            <div class="telemetry-label">Hull</div>
            <div class="telemetry-val">${activeShip.hull}/100</div>
          </div>
          <div>
            <div class="telemetry-label">Warp Core</div>
            <div class="telemetry-val accent-text">${activeShip.reactor}/100</div>
          </div>
        </div>

        ${
          shipInNebula || shipInGravityWell || activeShip.sensorOut > 0
            ? `
          <div class="status-callout">
            ${shipInNebula ? `<div><b class="accent-text">Inside Space Nebula:</b> Stealth cover active (blocks all shots) Â· -25% Shields/turn.</div>` : ''}
            ${shipInGravityWell ? `<div><b class="danger-text">Black Hole Gravity Well:</b> Suffers 25% Direct Hull damage per turn!</div>` : ''}
            ${activeShip.sensorOut > 0 ? `<div><b class="danger-text">Targeting Sensors Offline:</b> Repair Sensors to 50+ HP to unlock weapons.</div>` : ''}
          </div>`
            : ''
        }

        <div class="section-block">
          <div class="section-label-row">
            <span class="section-label">Step ${g.plannerStep} Â· Select Order for ${esc(activeShip.name.split('(')[0].trim())}</span>
            <span class="font-mono-tabular muted-text" style="font-size:10px;">Opponent ${opponentLocked}/${opponentActive.length} Ready</span>
          </div>

          <div class="action-grid">
            <button type="button" class="action-btn ${state.planningMode === 'move' ? 'active' : ''}" data-action="plan-mode" data-mode="move">
              <div style="font-weight:600;">Move</div>
              <div class="accent-text" style="font-size:10px;">${canTranslate ? 'Select on Map' : 'Rotate / Hold'}</div>
            </button>
            <button type="button" class="action-btn ${state.planningMode === 'shoot' ? 'active' : ''}" ${!hasIntactWeapon || activeShip.sensorOut > 0 || shipInNebula ? 'disabled' : ''} data-action="plan-mode" data-mode="shoot">
              <div style="font-weight:600;">Weapons</div>
              <div class="accent-text" style="font-size:10px;">${shipInNebula ? 'In Nebula' : activeShip.sensorOut > 0 ? 'Sensors Out' : '360Â° / 45Â°'}</div>
            </button>
            <button type="button" class="action-btn ${state.planningMode === 'repair' ? 'active' : ''}" ${!hasAnyRepairableDamage(activeShip) ? 'disabled' : ''} data-action="plan-mode" data-mode="repair">
              <div style="font-weight:600;">Repair</div>
              <div class="accent-text" style="font-size:10px;">+${repairGain} HP</div>
            </button>
          </div>
        </div>

        ${
          state.planningMode === 'shoot'
            ? `
          <div class="section-block">
            <div class="inset-box" style="padding:10px;display:flex;flex-direction:column;gap:6px;">
              <div class="section-label" style="font-size:11px;">1. Choose Weapon System</div>
              <div class="weapon-grid">
                <button type="button" class="weapon-btn ${effectiveWeaponKind === 'beam' ? 'active' : ''}" ${!beamAlive ? 'disabled' : ''} data-action="plan-weapon" data-weapon="beam">
                  <div style="font-weight:600;">${esc(spec.beam.type.split('(')[0].trim())}</div>
                  <div class="font-mono-tabular accent-text" style="font-size:10px;">360Â° Â· ${PHASER_SHIELD_DAMAGE} Shd / ${PHASER_HULL_DAMAGE} Hull Â· ${beamWpn?.hp ?? 0} HP</div>
                </button>
                <button type="button" class="weapon-btn ${effectiveWeaponKind === 'missile' ? 'active' : ''}" ${!missileAlive ? 'disabled' : ''} data-action="plan-weapon" data-weapon="missile">
                  <div style="font-weight:600;">${esc(spec.missile.type.split('(')[0].trim())}</div>
                  <div class="font-mono-tabular accent-text" style="font-size:10px;">45Â° F/A Â· ${TORPEDO_HULL_DAMAGE} Hull / ${TORPEDO_SHIELD_DAMAGE} Shd Â· ${missileWpn?.hp ?? 0} HP</div>
                </button>
              </div>
            </div>

            <div class="section-label" style="font-size:11px;margin-top:4px;">2. Select Target Ship (100% at 1 Hex, -20%/Hex)</div>
            ${enemies
              .map((t) => {
                const info = shotInfo(g, activeShip.id, effectiveWeaponKind, t.id);
                const canFire = !info.err && info.hitChancePct > 0;
                const isLocked = state.planningTargetId === t.id && canFire;
                const rng = hexDist(activeShip, t);
                const distChance = hitChanceForRange(rng);
                const opts = getSingleShotOptions(g, activeShip.id, t.id);
                return `
                <button type="button" class="target-btn ${isLocked ? 'active' : ''}" ${!canFire ? 'disabled' : ''} data-action="plan-target" data-target-id="${esc(t.id)}">
                  <div class="panel-header-row">
                    <span style="font-weight:600;">${esc(t.name)}</span>
                    <span class="font-mono-tabular accent-text" style="font-size:11px;">Shd ${t.shields}/100 Â· Hull ${t.hull}/100</span>
                  </div>
                  <div class="font-mono-tabular ${canFire ? 'muted-text' : 'danger-text'}" style="margin-top:4px;font-size:11px;">
                    ${canFire && opts.length > 0 ? `Clear LOS Â· Range ${rng} Â· ${distChance}% Hit Chance` : esc(info.err || `Range ${rng} Â· 0%`)}
                  </div>
                </button>`;
              })
              .join('')}
          </div>`
            : ''
        }

        ${
          state.planningMode === 'repair'
            ? `
          <div class="inset-box" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
            <div class="panel-header-row">
              <span class="section-label">Select Hull % or 1 Subsystem</span>
              <span class="font-mono-tabular accent-text" style="font-weight:700;">+${repairGain}</span>
            </div>
            ${
              damagedItems.length === 0
                ? `<div class="muted-text" style="font-size:12px;">Hull &amp; all ship parts at 100%.</div>`
                : `<div class="repair-list">${damagedItems
                    .map((item) => {
                      const selected = curRepairSel?.kind === item.sel.kind && curRepairSel?.index === item.sel.index;
                      return `
                      <label class="repair-item ${selected ? 'selected' : ''}" data-action="plan-repair" data-kind="${esc(item.sel.kind)}" data-index="${item.sel.index ?? ''}">
                        <span>${esc(item.label)}</span>
                        <span class="font-mono-tabular accent-text" style="display:flex;align-items:center;gap:8px;font-size:11px;">
                          <span>${esc(item.hpText)}</span>
                          <input type="radio" name="repair-choice" ${selected ? 'checked' : ''} />
                        </span>
                      </label>`;
                    })
                    .join('')}</div>`
            }
          </div>`
            : ''
        }

        ${state.orderError ? `<div class="error-box">${esc(state.orderError)}</div>` : ''}

        <button type="button" class="btn-accent confirm-btn truncate" ${validation.err ? 'disabled' : ''} data-action="confirm-order">
          ${
            state.planningMode === 'move'
              ? `Lock In Move Order Â· ${esc(chosenMoveObj?.label.split('(')[0].trim() ?? 'Hold Station')}`
              : state.planningMode === 'shoot'
                ? 'Lock In Weapons Fire Order'
                : 'Lock In Repair Order'
          }
        </button>
      `;
    }
  } else {
    rightOrders.innerHTML = '';
  }

  // Update Combat Log without disrupting user text selection unless new entries arrived
  if (g.log.length !== state.lastLogLen || combatLogScroll.childElementCount === 0) {
    state.lastLogLen = g.log.length;
    combatLogScroll.innerHTML = g.log
      .map((entry) => {
        const cls =
          entry.includes('DESTROYED') || entry.includes('hits') || entry.includes('Hull -')
            ? 'hit'
            : entry.includes('Repair:') || entry.includes('repaired') || entry.includes('restored') || entry.startsWith('---') || entry.startsWith('===')
              ? 'phase'
              : '';
        return `<div class="log-entry ${cls}">${esc(entry)}</div>`;
      })
      .join('');
    const activeSel = window.getSelection()?.toString();
    if (!activeSel) {
      combatLogScroll.scrollTop = combatLogScroll.scrollHeight;
    }
  }
}

function renderGame() {
  const ctx = computePlanningContext();
  renderTopBar(ctx);
  renderLeftPanel();
  renderRightPanel(ctx);

  board.update({
    game: state.game,
    selectedShipId: state.selectedShipId,
    planningShipId: ctx.canPlanNow ? (ctx.currentPlanningShip?.id ?? null) : null,
    planningMode: state.planningMode,
    planningMoveId: state.planningMoveId,
    planningWeaponKind: state.planningWeaponKind,
    planningLegals: ctx.planningShipLegals,
    planningTargetId: ctx.canPlanNow ? (state.planningTargetId || null) : null,
    viewerSide: state.playerSide,
    controlledSide: ctx.controlledSide,
    matchMode: state.matchMode,
  });

  scheduleAITurnIfNeeded();
}

function render() {
  syncFactionCssVar();
  if (state.screen === 'splash') {
    splashRoot.classList.remove('hidden');
    gameShell.classList.add('hidden');
    renderSplash();
  } else {
    splashRoot.classList.add('hidden');
    gameShell.classList.remove('hidden');
    renderGame();
  }
}

// ============================================================================
// Delegated Event Wiring (Clean, Leak-Free)
// ============================================================================

appRoot.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target || target.disabled) return;
  const action = target.dataset.action;

  soundEngine.unlock();

  if (action === 'splash-tab') {
    const tab = target.dataset.tab;
    soundEngine.playSelect(tab === 'pvp' ? 2 : 1);
    if (tab === 'ai' && (state.hostLobby?.active || state.guestLobby || state.peerStatus)) {
      leaveToSetup();
    }
    state.splashTab = tab;
    render();
  } else if (action === 'ai-fleet') {
    state.aiFleetSize = Number(target.dataset.size);
    soundEngine.playSelect(state.aiSide);
    render();
  } else if (action === 'ai-side') {
    state.aiSide = Number(target.dataset.side);
    soundEngine.playSelect(state.aiSide);
    render();
  } else if (action === 'launch-ai') {
    launchAI(state.aiFleetSize, state.aiSide);
  } else if (action === 'pvp-subtab') {
    const sub = target.dataset.subtab;
    if ((sub === 'host' && (state.guestLobby || state.peerStatus)) || (sub === 'join' && (state.hostLobby?.active || state.peerStatus))) {
      leaveToSetup();
    }
    state.pvpSubTab = sub;
    render();
  } else if (action === 'launch-local') {
    launchLocal(state.hostFleetSize);
  } else if (action === 'open-room') {
    startHosting(state.hostFleetSize, state.hostSide);
  } else if (action === 'host-fleet') {
    const fs = Number(target.dataset.size);
    state.hostFleetSize = fs;
    soundEngine.playSelect(state.hostSide);
    if (state.hostLobby?.active) updateHostLobby(fs, state.hostSide);
    else render();
  } else if (action === 'host-side') {
    const side = Number(target.dataset.side);
    state.hostSide = side;
    soundEngine.playSelect(side);
    if (state.hostLobby?.active) updateHostLobby(state.hostFleetSize, side);
    else render();
  } else if (action === 'copy-code') {
    if (!state.roomId) return;
    navigator.clipboard?.writeText(state.roomId);
    state.copiedCode = true;
    render();
    setTimeout(() => { state.copiedCode = false; render(); }, 1600);
  } else if (action === 'copy-invite') {
    if (!state.roomId) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(state.roomId)}`;
    navigator.clipboard?.writeText(url);
    state.copiedLink = true;
    render();
    setTimeout(() => { state.copiedLink = false; render(); }, 1800);
  } else if (action === 'copy-top-invite') {
    if (!state.roomId) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(state.roomId)}`;
    navigator.clipboard?.writeText(url);
    state.copiedTopInvite = true;
    render();
    setTimeout(() => { state.copiedTopInvite = false; render(); }, 1600);
  } else if (action === 'launch-pvp') {
    launchHostedPvP();
  } else if (action === 'join-room') {
    joinRoom(state.joinCode);
  } else if (action === 'leave-setup') {
    leaveToSetup();
  } else if (action === 'flip-view') {
    const nextSide = state.playerSide === 1 ? 2 : 1;
    state.playerSide = nextSide;
    state.selectedShipId = nextSide === 1 ? 'fed-1' : 'kli-1';
    soundEngine.playSelect(nextSide);
    renderGame();
  } else if (action === 'fit-board') {
    board.requestFit();
  } else if (action === 'toggle-mute') {
    soundEngine.init();
    soundEngine.muted = !soundEngine.muted;
    state.muted = soundEngine.muted;
    renderGame();
  } else if (action === 'select-ship') {
    const shipId = target.dataset.shipId;
    state.selectedShipId = shipId;
    const sh = state.game.ships.find((s) => s.id === shipId);
    if (sh) soundEngine.playSelect(sh.faction);
    renderGame();
  } else if (action === 'plan-mode') {
    const ctx = computePlanningContext();
    if (!ctx.canPlanNow || !ctx.currentPlanningShip) return;
    state.planningMode = target.dataset.mode;
    state.orderError = '';
    soundEngine.playSelect(ctx.currentPlanningShip.faction);
    if (state.planningMode === 'repair' && !state.selectedRepair) {
      const damaged = getDamagedRepairItems(ctx.currentPlanningShip);
      if (damaged[0]) state.selectedRepair = damaged[0].sel;
    }
    renderGame();
  } else if (action === 'plan-weapon') {
    const ctx = computePlanningContext();
    if (!ctx.canPlanNow || !ctx.currentPlanningShip) return;
    state.planningWeaponKind = target.dataset.weapon;
    state.orderError = '';
    soundEngine.playSelect(ctx.currentPlanningShip.faction);
    renderGame();
  } else if (action === 'plan-target') {
    const ctx = computePlanningContext();
    if (!ctx.canPlanNow || !ctx.currentPlanningShip) return;
    state.planningTargetId = target.dataset.targetId;
    state.orderError = '';
    soundEngine.playSelect(ctx.currentPlanningShip.faction);
    renderGame();
  } else if (action === 'plan-repair') {
    const ctx = computePlanningContext();
    if (!ctx.canPlanNow || !ctx.currentPlanningShip) return;
    const kind = target.dataset.kind;
    const idxRaw = target.dataset.index;
    state.selectedRepair = idxRaw !== '' ? { kind, index: Number(idxRaw) } : { kind };
    state.orderError = '';
    soundEngine.playSelect(ctx.currentPlanningShip.faction);
    renderGame();
  } else if (action === 'confirm-order') {
    const ctx = computePlanningContext();
    if (!ctx.canPlanNow || !ctx.currentPlanningShip) return;
    const ship = ctx.currentPlanningShip;
    const legals = ctx.planningShipLegals;
    const chosenMove = legals.find((m) => m.id === state.planningMoveId) || legals.find((m) => m.id === 'H') || legals[0];
    const beamWpn = getWeaponByKind(ship, 'beam');
    const missileWpn = getWeaponByKind(ship, 'missile');
    const beamAlive = !!beamWpn && beamWpn.hp > 0 && beamWpn.status !== 'destroyed';
    const missileAlive = !!missileWpn && missileWpn.hp > 0 && missileWpn.status !== 'destroyed';
    const effWpn =
      state.planningWeaponKind === 'beam' && !beamAlive && missileAlive
        ? 'missile'
        : state.planningWeaponKind === 'missile' && !missileAlive && beamAlive
          ? 'beam'
          : state.planningWeaponKind;
    const damaged = getDamagedRepairItems(ship);
    const rep = state.selectedRepair ?? damaged[0]?.sel ?? null;
    const order =
      state.planningMode === 'move'
        ? { mode: 'move', moveId: chosenMove?.id ?? 'H' }
        : state.planningMode === 'shoot'
          ? { mode: 'shoot', weaponKind: effWpn, targetId: state.planningTargetId }
          : { mode: 'repair', repair: rep };
    submitOrder(ship.id, order);
  } else if (action === 'play-again') {
    soundEngine.playSelect(state.playerSide === 1 ? 'UFP' : 'KLI');
    if (state.matchMode === 'pvp_host') launchHostedPvP();
    else if (state.matchMode === 'local') launchLocal(state.fleetSize);
    else launchAI(state.fleetSize, state.playerSide);
  }
});

appRoot.addEventListener('input', (e) => {
  if (e.target.id === 'join-code-input') {
    state.joinCode = e.target.value;
    const btn = document.getElementById('join-connect-btn');
    if (btn) btn.disabled = !state.joinCode.trim();
  } else if (e.target.id === 'volume-slider') {
    const nextVol = Number(e.target.value);
    soundEngine.init();
    soundEngine.volume = nextVol;
    state.volume = nextVol;
    if (nextVol > 0 && soundEngine.muted) {
      soundEngine.muted = false;
      state.muted = false;
    }
    const label = e.target.parentElement?.querySelector('span');
    if (label) label.textContent = state.muted ? '0%' : `${Math.round(state.volume * 100)}%`;
    const toggle = e.target.parentElement?.querySelector('.audio-toggle');
    if (toggle) toggle.textContent = state.muted ? 'Audio Off' : 'Audio On';
  }
});

soundEngine.init();
render();

