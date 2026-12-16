import Peer from 'peerjs';

// ============================================================================
// Constants & Ship Specifications
// ============================================================================

export const HEX_RADIUS = 1.65;
export const PHASER_SHIELD_DAMAGE = 20;
export const PHASER_HULL_DAMAGE = 5;
export const TORPEDO_HULL_DAMAGE = 20;
export const TORPEDO_SHIELD_DAMAGE = 5;
export const SHIELD_FACING_MAX_HP = 25;
export const NEBULA_SHIELD_DRAIN = 25;
export const BLACK_HOLE_RING_HULL_DAMAGE = 25;

export const SHIELD_NAMES = {
  1: 'Forward Shield',
  2: 'Starboard Shield',
  3: 'Aft Shield',
  4: 'Port Shield',
};

function shipAssetUrl(file) {
  const base = './';
  return `${base.endsWith('/') ? base : `${base}/`}assets/aistudio/${file}`;
}

export const SHIP_SPECS = {
  constitution: {
    key: 'constitution',
    name: 'Constitution Class Cruiser',
    shortName: 'USS Constitution',
    faction: 'UFP',
    side: 1,
    beam: {
      type: 'Phaser (Directed Energy)',
      damage: PHASER_SHIELD_DAMAGE,
      shieldDamage: PHASER_SHIELD_DAMAGE,
      hullDamage: PHASER_HULL_DAMAGE,
      damageType: 'directed',
    },
    missile: {
      type: 'Photon Torpedo (Kinetic)',
      damage: TORPEDO_HULL_DAMAGE,
      hullDamage: TORPEDO_HULL_DAMAGE,
      shieldDamage: TORPEDO_SHIELD_DAMAGE,
      damageType: 'kinetic',
    },
    img: shipAssetUrl('FEDERATION_CLASS_ab2d2a5a.png'),
    pixelWidth: 1068,
    pixelHeight: 2430,
    worldSize: [1.068, 2.43],
  },
  d7m: {
    key: 'd7m',
    name: 'D-7M Class Cruiser',
    shortName: 'IKS D-7M',
    faction: 'KLI',
    side: 2,
    beam: {
      type: 'Disruptor (Directed Energy)',
      damage: PHASER_SHIELD_DAMAGE,
      shieldDamage: PHASER_SHIELD_DAMAGE,
      hullDamage: PHASER_HULL_DAMAGE,
      damageType: 'directed',
    },
    missile: {
      type: 'Plasma Torpedo (Kinetic)',
      damage: TORPEDO_HULL_DAMAGE,
      hullDamage: TORPEDO_HULL_DAMAGE,
      shieldDamage: TORPEDO_SHIELD_DAMAGE,
      damageType: 'kinetic',
    },
    img: shipAssetUrl('KLINGON_D7_f1b2371e.png'),
    pixelWidth: 1337,
    pixelHeight: 1870,
    worldSize: [1.337, 1.87],
  },
};

export const SHIP_MARKERS = {
  constitution: [
    { id: 'sensors', label: 'Bridge & Sensors', category: 'sensor', x: 0.5, y: 0.21 },
    { id: 'impulse', label: 'Impulse Engine', category: 'engine', x: 0.5, y: 0.48, plasmaEmitter: true },
    { id: 'warp_port', label: 'Port Warp Engine', category: 'engine', x: 0.14, y: 0.68, plasmaEmitter: true },
    { id: 'warp_stbd', label: 'Starboard Warp Engine', category: 'engine', x: 0.86, y: 0.68, plasmaEmitter: true },
    { id: 'shield_fwd', label: 'Forward Shield (25 HP)', category: 'shield', x: 0.5, y: 0.05 },
    { id: 'shield_stbd', label: 'Starboard Shield (25 HP)', category: 'shield', x: 0.86, y: 0.3 },
    { id: 'shield_aft', label: 'Aft Shield (25 HP)', category: 'shield', x: 0.5, y: 0.78 },
    { id: 'shield_port', label: 'Port Shield (25 HP)', category: 'shield', x: 0.14, y: 0.3 },
    { id: 'weapon_1', label: 'Bank 1 Phaser L1', category: 'weapon', x: 0.34, y: 0.2 },
    { id: 'weapon_2', label: 'Bank 1 Phaser L2', category: 'weapon', x: 0.31, y: 0.26 },
    { id: 'weapon_3', label: 'Bank 2 Phaser F1', category: 'weapon', x: 0.44, y: 0.11 },
    { id: 'weapon_4', label: 'Bank 2 Phaser F2', category: 'weapon', x: 0.56, y: 0.11 },
    { id: 'weapon_5', label: 'Bank 3 Phaser R1', category: 'weapon', x: 0.66, y: 0.2 },
    { id: 'weapon_6', label: 'Bank 3 Phaser R2', category: 'weapon', x: 0.69, y: 0.26 },
    { id: 'weapon_7', label: 'Photon Torpedo Fwd', category: 'weapon', x: 0.5, y: 0.41 },
    { id: 'weapon_8', label: 'Photon Torpedo Aft', category: 'weapon', x: 0.5, y: 0.58 },
  ],
  d7m: [
    { id: 'sensors', label: 'Command Bulb & Sensors', category: 'sensor', x: 0.5, y: 0.09 },
    { id: 'impulse', label: 'Impulse Engine', category: 'engine', x: 0.5, y: 0.63, plasmaEmitter: true },
    { id: 'warp_port', label: 'Port Warp Engine', category: 'engine', x: 0.05, y: 0.82, plasmaEmitter: true },
    { id: 'warp_stbd', label: 'Starboard Warp Engine', category: 'engine', x: 0.95, y: 0.82, plasmaEmitter: true },
    { id: 'shield_fwd', label: 'Forward Shield (25 HP)', category: 'shield', x: 0.5, y: 0.03 },
    { id: 'shield_stbd', label: 'Starboard Shield (25 HP)', category: 'shield', x: 0.86, y: 0.55 },
    { id: 'shield_aft', label: 'Aft Shield (25 HP)', category: 'shield', x: 0.5, y: 0.84 },
    { id: 'shield_port', label: 'Port Shield (25 HP)', category: 'shield', x: 0.14, y: 0.55 },
    { id: 'weapon_1', label: 'Bank 1 Disruptor L1', category: 'weapon', x: 0.24, y: 0.62 },
    { id: 'weapon_2', label: 'Bank 1 Disruptor L2', category: 'weapon', x: 0.16, y: 0.67 },
    { id: 'weapon_3', label: 'Bank 2 Disruptor R1', category: 'weapon', x: 0.76, y: 0.62 },
    { id: 'weapon_4', label: 'Bank 2 Disruptor R2', category: 'weapon', x: 0.84, y: 0.67 },
    { id: 'weapon_5', label: 'Plasma Torpedo Fwd', category: 'weapon', x: 0.5, y: 0.15 },
    { id: 'weapon_6', label: 'Plasma Torpedo Aft', category: 'weapon', x: 0.5, y: 0.74 },
  ],
};

// ============================================================================
// Hex Math & Firing Arcs
// ============================================================================

export const DIRS = [
  [0, -1],
  [1, -1],
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
];

export function mod(a, n) {
  return ((a % n) + n) % n;
}

export function stepHex(q, r, dir) {
  const d = mod(dir, 6);
  return [q + DIRS[d][0], r + DIRS[d][1]];
}

export function hexDist(a, b) {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function toPix2D(q, r) {
  const x = HEX_RADIUS * 1.5 * q;
  const y = HEX_RADIUS * Math.sqrt(3) * (r + q / 2);
  return [x, y];
}

export function toWorldXY(q, r) {
  const [x, y] = toPix2D(q, r);
  return [x, -y];
}

export function offsetFromAxial(q, r) {
  const col = q;
  const row = r + ((q - (q & 1)) >> 1);
  return [col, row];
}

export function axialFromOffset(col, row) {
  const q = col;
  const r = row - ((col - (col & 1)) >> 1);
  return [q, r];
}

export function inBoard(q, r, cols, rows) {
  const [col, row] = offsetFromAxial(q, r);
  return col >= 0 && col < cols && row >= 0 && row < rows;
}

export function worldXYToHex(wx, wy) {
  const x = wx;
  const y = -wy;
  const q = ((2 / 3) * x) / HEX_RADIUS;
  const r = ((-1 / 3) * x + (Math.sqrt(3) / 3) * y) / HEX_RADIUS;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(-q - r);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs + q + r);
  if (dq > dr && dq > ds) {
    rq = -rr - rs;
  } else if (dr > ds) {
    rr = -rq - rs;
  }
  return [rq, rr];
}

export function relAngle(from, heading, to) {
  const [ax, ay] = toPix2D(from.q, from.r);
  const [bx, by] = toPix2D(to.q, to.r);
  const th = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  const headingDeg = -90 + heading * 60;
  const rel = th - headingDeg;
  return ((rel + 540) % 360) - 180;
}

export function inTorpedoArc(shooter, target) {
  const rel = Math.abs(relAngle(shooter, shooter.h, target));
  const eps = 1e-6;
  return rel <= 45 + eps || rel >= 135 - eps;
}

export function shieldSides(target, attacker) {
  const rel = relAngle(target, target.h, attacker);
  const absRel = Math.abs(rel);
  const eps = 1e-6;
  if (Math.abs(absRel - 45) < eps) {
    return rel >= 0 ? [1, 2] : [1, 4];
  }
  if (Math.abs(absRel - 135) < eps) {
    return rel >= 0 ? [3, 2] : [3, 4];
  }
  if (absRel < 45) return [1];
  if (absRel > 135) return [3];
  return rel > 0 ? [2] : [4];
}

export function headingToRotZ(h) {
  return (-h * Math.PI) / 3;
}

// ============================================================================
// Space Hazards & Line-of-Sight Clipping
// ============================================================================

export function hexKey(q, r) {
  return `${q},${r}`;
}

function shuffle(items) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function hexCircle7(cq, cr) {
  const list = [{ q: cq, r: cr, seed: Math.random() }];
  for (let dir = 0; dir < 6; dir++) {
    const [nq, nr] = stepHex(cq, cr, dir);
    list.push({ q: nq, r: nr, seed: Math.random() });
  }
  return list;
}

function isAreaReachable(cols, rows, blocked, start, goal) {
  const sk = hexKey(start.q, start.r);
  const gk = hexKey(goal.q, goal.r);
  if (blocked.has(sk) || blocked.has(gk)) return false;
  const visited = new Set([sk]);
  const queue = [start];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.q === goal.q && cur.r === goal.r) return true;
    for (let dir = 0; dir < 6; dir++) {
      const [nq, nr] = stepHex(cur.q, cur.r, dir);
      if (!inBoard(nq, nr, cols, rows)) continue;
      const k = hexKey(nq, nr);
      if (blocked.has(k) || visited.has(k)) continue;
      visited.add(k);
      queue.push({ q: nq, r: nr });
    }
  }
  return false;
}

function isInteriorHex(q, r, cols, rows) {
  if (!inBoard(q, r, cols, rows)) return false;
  const [col, row] = offsetFromAxial(q, r);
  return col >= 1 && col <= cols - 2 && row >= 1 && row <= rows - 2;
}

function getQuadrant(q, r, cols, rows) {
  const [col, row] = offsetFromAxial(q, r);
  const halfCol = Math.floor(cols / 2);
  const halfRow = Math.floor(rows / 2);
  const vert = row < halfRow ? 'U' : 'L';
  const horiz = col < halfCol ? 'L' : 'R';
  return `${vert}${horiz}`;
}

function areObjectsSeparated(a, b) {
  for (const ha of a) {
    for (const hb of b) {
      if (hexDist(ha, hb) < 2) return false;
    }
  }
  return true;
}

export function generateRandomHazards(cols, rows, fedSpawns, kliSpawns) {
  const spawnKeys = new Set();
  const fedCoords = fedSpawns.map((s) => {
    const [q, r] = axialFromOffset(s.col, s.row);
    spawnKeys.add(hexKey(q, r));
    return { q, r };
  });
  const kliCoords = kliSpawns.map((s) => {
    const [q, r] = axialFromOffset(s.col, s.row);
    spawnKeys.add(hexKey(q, r));
    return { q, r };
  });

  const BELT_LENGTH = 3;
  const DIAG_DIRS = [1, 2];
  const clustersByQ = { UL: [], UR: [], LL: [], LR: [] };
  const beltsByQ = { UL: [], UR: [], LL: [], LR: [] };

  for (let row = 1; row <= rows - 2; row++) {
    for (let col = 1; col <= cols - 2; col++) {
      const [q, r] = axialFromOffset(col, row);
      const qId = getQuadrant(q, r, cols, rows);

      const circle = hexCircle7(q, r);
      const validCluster = circle.every(
        (h) =>
          isInteriorHex(h.q, h.r, cols, rows) &&
          getQuadrant(h.q, h.r, cols, rows) === qId &&
          !spawnKeys.has(hexKey(h.q, h.r))
      );
      if (validCluster) {
        clustersByQ[qId].push(circle);
      }

      for (const dir of DIAG_DIRS) {
        const line = [];
        let curQ = q;
        let curR = r;
        let validBelt = true;
        for (let step = 0; step < BELT_LENGTH; step++) {
          const k = hexKey(curQ, curR);
          if (
            !isInteriorHex(curQ, curR, cols, rows) ||
            getQuadrant(curQ, curR, cols, rows) !== qId ||
            spawnKeys.has(k)
          ) {
            validBelt = false;
            break;
          }
          line.push({ q: curQ, r: curR, seed: Math.random() });
          const [nq, nr] = stepHex(curQ, curR, dir);
          curQ = nq;
          curR = nr;
        }
        if (validBelt && line.length === BELT_LENGTH) {
          beltsByQ[qId].push(line);
        }
      }
    }
  }

  const diagConfigs = shuffle([
    { ast: ['UL', 'LR'], special: ['UR', 'LL'] },
    { ast: ['UR', 'LL'], special: ['UL', 'LR'] },
  ]);

  for (const cfg of diagConfigs) {
    const specialOrders = shuffle([
      cfg.special,
      [cfg.special[1], cfg.special[0]],
    ]);

    for (const [nebQ, bhQ] of specialOrders) {
      const [ast1Q, ast2Q] = cfg.ast;
      for (const nebCircle of shuffle(clustersByQ[nebQ])) {
        for (const bhCircle of shuffle(clustersByQ[bhQ])) {
          if (!areObjectsSeparated(nebCircle, bhCircle)) continue;

          for (const ast1Line of shuffle(beltsByQ[ast1Q])) {
            if (!areObjectsSeparated(ast1Line, nebCircle) || !areObjectsSeparated(ast1Line, bhCircle)) {
              continue;
            }
            for (const ast2Line of shuffle(beltsByQ[ast2Q])) {
              if (
                !areObjectsSeparated(ast2Line, nebCircle) ||
                !areObjectsSeparated(ast2Line, bhCircle) ||
                !areObjectsSeparated(ast2Line, ast1Line)
              ) {
                continue;
              }

              const blocked = new Set([hexKey(bhCircle[0].q, bhCircle[0].r)]);
              ast1Line.forEach((h) => blocked.add(hexKey(h.q, h.r)));
              ast2Line.forEach((h) => blocked.add(hexKey(h.q, h.r)));

              const allReachable = fedCoords.every((fc) =>
                kliCoords.every((kc) => isAreaReachable(cols, rows, blocked, fc, kc))
              );
              if (!allReachable) continue;

              return {
                nebula: { center: nebCircle[0], hexes: nebCircle },
                asteroids: [
                  { id: 'ast-1', hexes: ast1Line },
                  { id: 'ast-2', hexes: ast2Line },
                ],
                blackHole: { center: bhCircle[0], ring: bhCircle.slice(1) },
              };
            }
          }
        }
      }
    }
  }

  const fallbackNeb = clustersByQ.UR[0] ?? hexCircle7(...axialFromOffset(7, 3));
  const fallbackBh = clustersByQ.LL[0] ?? hexCircle7(...axialFromOffset(2, 6));
  const fallbackAst1 = beltsByQ.UL[0] ?? [];
  const fallbackAst2 = beltsByQ.LR[0] ?? [];
  return {
    nebula: { center: fallbackNeb[0], hexes: fallbackNeb },
    asteroids: [
      ...(fallbackAst1.length ? [{ id: 'ast-1', hexes: fallbackAst1 }] : []),
      ...(fallbackAst2.length ? [{ id: 'ast-2', hexes: fallbackAst2 }] : []),
    ],
    blackHole: { center: fallbackBh[0], ring: fallbackBh.slice(1) },
  };
}

export function isAsteroidHex(hazards, q, r) {
  if (!hazards) return false;
  return hazards.asteroids.some((f) => f.hexes.some((h) => h.q === q && h.r === r));
}

export function isNebulaHex(hazards, q, r) {
  if (!hazards) return false;
  return hazards.nebula.hexes.some((h) => h.q === q && h.r === r);
}

export function isBlackHoleCenter(hazards, q, r) {
  if (!hazards) return false;
  return hazards.blackHole.center.q === q && hazards.blackHole.center.r === r;
}

export function isBlackHoleRing(hazards, q, r) {
  if (!hazards) return false;
  return hazards.blackHole.ring.some((h) => h.q === q && h.r === r);
}

export function getHazardAtHex(hazards, q, r) {
  if (isBlackHoleCenter(hazards, q, r)) return 'black_hole_core';
  if (isBlackHoleRing(hazards, q, r)) return 'black_hole_ring';
  if (isAsteroidHex(hazards, q, r)) return 'asteroid';
  if (isNebulaHex(hazards, q, r)) return 'nebula';
  return null;
}

const SQRT3_HALF = Math.sqrt(3) * 0.5;
const HEX_NORMALS = [
  [0, 1],
  [SQRT3_HALF, 0.5],
  [SQRT3_HALF, -0.5],
  [0, -1],
  [-SQRT3_HALF, -0.5],
  [-SQRT3_HALF, 0.5],
];

export function segmentIntersectsFlatHex(ax, ay, bx, by, hx, hy, radius = HEX_RADIUS) {
  const inradius = radius * SQRT3_HALF;
  const dx = bx - ax;
  const dy = by - ay;
  const rx = ax - hx;
  const ry = ay - hy;

  let tEnter = 0;
  let tExit = 1;

  for (let i = 0; i < 6; i++) {
    const nx = HEX_NORMALS[i][0];
    const ny = HEX_NORMALS[i][1];
    const num = inradius - (nx * rx + ny * ry);
    const den = nx * dx + ny * dy;

    if (Math.abs(den) < 1e-9) {
      if (num < -1e-6) return false;
    } else {
      const t = num / den;
      if (den > 0) {
        if (t < tExit) tExit = t;
      } else if (t > tEnter) {
        tEnter = t;
      }
      if (tEnter > tExit + 1e-5) return false;
    }
  }

  return tExit - tEnter > 1e-4;
}

export function getShotBlockReason(hazards, from, to) {
  if (!hazards) return null;

  if (isNebulaHex(hazards, from.q, from.r) || isNebulaHex(hazards, to.q, to.r)) {
    return 'nebula';
  }

  const [ax, ay] = toWorldXY(from.q, from.r);
  const [bx, by] = toWorldXY(to.q, to.r);

  for (const field of hazards.asteroids) {
    for (const h of field.hexes) {
      if ((h.q === from.q && h.r === from.r) || (h.q === to.q && h.r === to.r)) continue;
      const [hx, hy] = toWorldXY(h.q, h.r);
      if (segmentIntersectsFlatHex(ax, ay, bx, by, hx, hy, HEX_RADIUS)) {
        return 'asteroid';
      }
    }
  }

  const bhHexes = [hazards.blackHole.center, ...hazards.blackHole.ring];
  for (const h of bhHexes) {
    if ((h.q === from.q && h.r === from.r) || (h.q === to.q && h.r === to.r)) continue;
    const [hx, hy] = toWorldXY(h.q, h.r);
    if (segmentIntersectsFlatHex(ax, ay, bx, by, hx, hy, HEX_RADIUS)) {
      return 'black_hole';
    }
  }

  for (const h of hazards.nebula.hexes) {
    if ((h.q === from.q && h.r === from.r) || (h.q === to.q && h.r === to.r)) continue;
    const [hx, hy] = toWorldXY(h.q, h.r);
    if (segmentIntersectsFlatHex(ax, ay, bx, by, hx, hy, HEX_RADIUS)) {
      return 'nebula';
    }
  }

  return null;
}

// ============================================================================
// Deterministic Match Engine (Step 1 -> Step 2 -> Step 3, Zero Passive Healing)
// ============================================================================

export function createSeededRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const nextU32 = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  return {
    nextU32,
    nextFloat: () => nextU32() / 4294967296,
    nextInt: (min, max) => min + (nextU32() % (max - min + 1)),
  };
}

export function computeMatchDigest(G) {
  const canonical = {
    cols: G.cols,
    rows: G.rows,
    turn: G.turn,
    phase: G.phase,
    plannerStep: G.plannerStep,
    over: G.over,
    ships: G.ships.map((s) => ({
      id: s.id,
      q: s.q,
      r: s.r,
      h: s.h,
      hull: s.hull,
      shields: s.shields,
      reactor: s.reactor,
      sensorOut: s.sensorOut,
      dead: s.dead,
      gone: s.gone,
      partHp: {
        warpPort: s.partHp.warpPort,
        warpStbd: s.partHp.warpStbd,
        impulse: s.partHp.impulse,
        sensors: s.partHp.sensors,
        shields: s.partHp.shields.slice(1, 5),
      },
      weapons: s.weapons.map((w) => [w.kind, w.hp, w.status]),
    })),
  };
  const json = JSON.stringify(canonical);
  let hash = 0x811c9dc5;
  for (let i = 0; i < json.length; i++) {
    hash ^= json.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function isShipActive(s) {
  return !s.gone && !s.dead && s.hull > 0 && s.reactor > 0;
}

export function repairAmountForReactor(reactor, bothWarpDown = false) {
  const base = reactor >= 75 ? 50 : reactor >= 40 ? 30 : 15;
  return bothWarpDown ? Math.max(10, Math.round(base * 0.5)) : base;
}

export function canShipTranslateHex(s) {
  return s.reactor >= 40 && s.partHp.impulse > 0;
}

export function hitChanceForRange(range) {
  if (range < 1) return 0;
  return Math.max(0, 100 - (range - 1) * 20);
}

function statusFromHp(hp, current, maxHp = 100) {
  if (hp <= 0) return 'destroyed';
  if (current === 'repairing') return 'repairing';
  if (hp < maxHp) return 'damaged';
  return 'ok';
}

export function syncDerivedStatuses(s) {
  s.engines.warpPort = statusFromHp(s.partHp.warpPort, s.engines.warpPort);
  s.engines.warpStbd = statusFromHp(s.partHp.warpStbd, s.engines.warpStbd);
  s.engines.impulse = statusFromHp(s.partHp.impulse, s.engines.impulse);
  s.sensorStatus = statusFromHp(s.partHp.sensors, s.sensorStatus);
  s.sensorOut = s.partHp.sensors < 50 ? 1 : 0;
  let totalShields = 0;
  for (let i = 1; i <= 4; i++) {
    const clamped = Math.max(0, Math.min(SHIELD_FACING_MAX_HP, s.partHp.shields[i] ?? 0));
    s.partHp.shields[i] = clamped;
    s.sgStatus[i] = statusFromHp(clamped, s.sgStatus[i] || 'ok', SHIELD_FACING_MAX_HP);
    totalShields += clamped;
  }
  s.shields = totalShields;
  s.weapons.forEach((w) => {
    w.status = statusFromHp(w.hp, w.status);
  });
}

function getSpawnPositions(fleetSize, cols, rows) {
  const fedRow = rows - 2;
  const kliRow = 1;
  const fed = [];
  const kli = [];

  for (let i = 0; i < fleetSize; i++) {
    const frac = (i + 1) / (fleetSize + 1);
    const fedCol = Math.floor(frac * (cols - 1));
    const kliCol = cols - 1 - fedCol;
    fed.push({ col: fedCol, row: fedRow, h: 0 });
    kli.push({ col: kliCol, row: kliRow, h: 3 });
  }
  return { fed, kli };
}

function makeShip(id, seat, name, key, col, row, h, isAI) {
  const spec = SHIP_SPECS[key];
  const [q, r] = axialFromOffset(col, row);

  return {
    id,
    seat,
    name,
    key,
    faction: spec.faction,
    side: spec.side,
    isAI,
    q,
    r,
    h,
    hull: 100,
    shields: 100,
    reactor: 100,
    partHp: {
      warpPort: 100,
      warpStbd: 100,
      impulse: 100,
      sensors: 100,
      shields: [0, SHIELD_FACING_MAX_HP, SHIELD_FACING_MAX_HP, SHIELD_FACING_MAX_HP, SHIELD_FACING_MAX_HP],
    },
    sgStatus: ['ok', 'ok', 'ok', 'ok', 'ok'],
    engines: { warpPort: 'ok', warpStbd: 'ok', impulse: 'ok' },
    sensorStatus: 'ok',
    sensorOut: 0,
    weapons: [
      { index: 0, kind: 'beam', hp: 100, status: 'ok' },
      { index: 1, kind: 'missile', hp: 100, status: 'ok' },
    ],
    plannedOrder: null,
    hitThisRound: false,
    gone: false,
    dead: false,
    disabled: false,
    submitted: false,
  };
}

export function createGame(opts) {
  const cols = 10;
  const rows = 10;
  const spawns = getSpawnPositions(opts.fleetSize, cols, rows);
  const ships = [];

  const fedIsAI = opts.mode === 'ai' && opts.playerSide !== 1;
  const kliIsAI = opts.mode === 'ai' && opts.playerSide !== 2;

  const fedNames = ['USS Enterprise', 'USS Constellation', 'USS Lexington'];
  const kliNames = ['IKS Kang', 'IKS Amar', 'IKS Korinar'];

  for (let i = 0; i < opts.fleetSize; i++) {
    const fSp = spawns.fed[i];
    const fedLabel =
      opts.fleetSize === 1 && opts.playerSide === 1 && opts.playerName
        ? `${opts.playerName} (${fedNames[0]})`
        : fedNames[i];
    ships.push(makeShip(`fed-${i + 1}`, 0, fedLabel, 'constitution', fSp.col, fSp.row, fSp.h, fedIsAI));
  }

  for (let i = 0; i < opts.fleetSize; i++) {
    const kSp = spawns.kli[i];
    const kliLabel =
      opts.fleetSize === 1 && opts.playerSide === 2 && opts.playerName
        ? `${opts.playerName} (${kliNames[0]})`
        : opts.fleetSize === 1 && opts.mode !== 'ai' && opts.opponentName
          ? `${opts.opponentName} (${kliNames[0]})`
          : kliNames[i];
    ships.push(makeShip(`kli-${i + 1}`, 1, kliLabel, 'd7m', kSp.col, kSp.row, kSp.h, kliIsAI));
  }

  const firstPlannerSide = opts.firstPlannerSide ?? 1;
  const secondPlannerSide = firstPlannerSide === 1 ? 2 : 1;
  const hazards = generateRandomHazards(cols, rows, spawns.fed, spawns.kli);
  const initialSeed = (opts.seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0 || 0x9e3779b9;
  const p1Faction = firstPlannerSide === 1 ? 'Federation' : 'Klingon';

  const G = {
    cols,
    rows,
    fleetSize: opts.fleetSize,
    mode: opts.mode,
    turn: 1,
    phase: 'plan',
    plannerStep: 1,
    localTurnSide: firstPlannerSide,
    firstPlannerSide,
    secondPlannerSide,
    turnSeed: initialSeed,
    lastDigest: '',
    ships,
    hazards,
    log: [
      `Engagement initialized: ${opts.fleetSize}v${opts.fleetSize} sector (${hazards.asteroids.length} Asteroid Belts, 1 Nebula, 1 Black Hole).`,
      'Turn Order: Step 1 (Player 1 Orders) -> Step 2 (Player 2 Orders) -> Step 3 (Execute Both Fleets Together).',
      `--- Turn 1 â€” Step 1: ${p1Faction} Command Orders ---`,
      'Weapons: Phasers 360Â° (20 Shd / 5 Hull) Â· Torpedoes 45Â° Fwd/Aft (20 Hull / 5 Shd). No passive healing â€” all damage requires a Repair turn command.',
    ],
    evq: [
      { kind: 'sound', name: 'data_log' },
      { kind: 'phase_banner', text: `Turn 1 Â· Step 1: ${p1Faction} Orders` },
    ],
    over: null,
  };
  G.lastDigest = computeMatchDigest(G);
  return G;
}

export function getShip(G, shipId) {
  return G.ships.find((s) => s.id === shipId);
}

export function currentPlannerSide(G) {
  if (G.phase !== 'plan') return null;
  return G.plannerStep === 2 ? G.secondPlannerSide : G.firstPlannerSide;
}

export function isRepairTargetDamaged(s, rep) {
  if (!rep) return false;
  if (rep.kind === 'hull') return s.hull > 0 && s.hull < 100;
  if (rep.kind === 'reactor') return s.reactor > 0 && s.reactor < 100;
  if (rep.kind === 'warp_port') return s.partHp.warpPort > 0 && s.partHp.warpPort < 100;
  if (rep.kind === 'warp_stbd') return s.partHp.warpStbd > 0 && s.partHp.warpStbd < 100;
  if (rep.kind === 'impulse') return s.partHp.impulse > 0 && s.partHp.impulse < 100;
  if (rep.kind === 'sensors') return s.partHp.sensors > 0 && s.partHp.sensors < 100;
  if (rep.kind === 'shield' && rep.index && rep.index >= 1 && rep.index <= 4) {
    return s.partHp.shields[rep.index] < SHIELD_FACING_MAX_HP;
  }
  if (rep.kind === 'weapon' && rep.index !== undefined) {
    const w = s.weapons[rep.index];
    return !!w && w.hp > 0 && w.hp < 100;
  }
  return false;
}

export function hasAnyRepairableDamage(s) {
  if (!isShipActive(s)) return false;
  if (s.hull < 100 || s.reactor < 100) return true;
  if (s.partHp.warpPort > 0 && s.partHp.warpPort < 100) return true;
  if (s.partHp.warpStbd > 0 && s.partHp.warpStbd < 100) return true;
  if (s.partHp.impulse > 0 && s.partHp.impulse < 100) return true;
  if (s.partHp.sensors > 0 && s.partHp.sensors < 100) return true;
  for (let i = 1; i <= 4; i++) {
    if (s.partHp.shields[i] < SHIELD_FACING_MAX_HP) return true;
  }
  return s.weapons.some((w) => w.hp > 0 && w.hp < 100);
}

const DIR_LABELS = [
  'Move North',
  'Move North-East',
  'Move South-East',
  'Move South',
  'Move South-West',
  'Move North-West',
];
const DIR_SHORT = ['N', 'NE', 'SE', 'S', 'SW', 'NW'];

export function legalMovesForState(q, r, h, cols, rows, canTranslate, hazards) {
  const candidates = [];

  if (canTranslate) {
    for (let dir = 0; dir < 6; dir++) {
      const [nq, nr] = stepHex(q, r, dir);
      if (!inBoard(nq, nr, cols, rows)) continue;
      if (hazards && isAsteroidHex(hazards, nq, nr)) continue;

      let label = DIR_LABELS[dir];
      let shortLabel = DIR_SHORT[dir];
      if (hazards && isBlackHoleCenter(hazards, nq, nr)) {
        label = `${DIR_LABELS[dir]} (Black Hole Core â€” LETHAL)`;
        shortLabel = `${DIR_SHORT[dir]}!`;
      } else if (hazards && isBlackHoleRing(hazards, nq, nr)) {
        label = `${DIR_LABELS[dir]} (Black Hole Ring -25% Hull)`;
      } else if (hazards && isNebulaHex(hazards, nq, nr)) {
        label = `${DIR_LABELS[dir]} (Nebula Cover / -25% Shd)`;
      }

      candidates.push({ id: `MOVE_${dir}`, label, shortLabel, q: nq, r: nr, h: dir });
    }
  }

  candidates.push({ id: 'ROT_L', label: 'Rotate Port in Place', shortLabel: 'ROT-L', q, r, h: mod(h - 1, 6) });
  candidates.push({ id: 'ROT_R', label: 'Rotate Starboard in Place', shortLabel: 'ROT-R', q, r, h: mod(h + 1, 6) });
  candidates.push({ id: 'H', label: 'Hold Station', shortLabel: 'HOLD', q, r, h });
  return candidates;
}

export function legalMovesForShip(G, shipId) {
  const s = getShip(G, shipId);
  if (!s) return [];
  return legalMovesForState(s.q, s.r, s.h, G.cols, G.rows, canShipTranslateHex(s), G.hazards);
}

export function getWeaponByKind(s, kind) {
  return s.weapons.find((w) => w.kind === kind);
}

export function shotInfo(G, shipId, weaponKind, targetId) {
  const s = getShip(G, shipId);
  const t = getShip(G, targetId);
  if (!s || !t) return { range: 0, hitChancePct: 0, err: 'Invalid ship' };
  const w = getWeaponByKind(s, weaponKind);
  if (!w || w.hp <= 0 || w.status === 'destroyed') {
    return { range: 0, hitChancePct: 0, err: 'Weapon system destroyed' };
  }
  if (!isShipActive(s) || !isShipActive(t)) {
    return { range: 0, hitChancePct: 0, err: 'Target destroyed' };
  }
  if (s.side === t.side) return { range: 0, hitChancePct: 0, err: 'Friendly target' };
  if (s.sensorOut > 0 || s.partHp.sensors < 50) {
    return { range: 0, hitChancePct: 0, err: 'Sensors offline (repair to 50+ HP)' };
  }

  const range = hexDist(s, t);
  if (range < 1) return { range: 0, hitChancePct: 0, err: 'Same hex' };
  if (weaponKind === 'missile' && !inTorpedoArc(s, t)) {
    return { range, hitChancePct: 0, err: 'Outside 45Â° Fwd/Aft Torpedo firing cone' };
  }

  const blockReason = getShotBlockReason(G.hazards, s, t);
  if (blockReason === 'nebula') {
    const msg = isNebulaHex(G.hazards, s.q, s.r)
      ? 'Inside Space Nebula â€” cannot fire'
      : isNebulaHex(G.hazards, t.q, t.r)
        ? 'Target concealed inside Space Nebula'
        : 'Shot blocked by Space Nebula';
    return { range, hitChancePct: 0, err: msg };
  }
  if (blockReason === 'asteroid') return { range, hitChancePct: 0, err: 'Blocked by Asteroid Belt' };
  if (blockReason === 'black_hole') return { range, hitChancePct: 0, err: 'Blocked by Black Hole' };

  const hitChancePct = hitChanceForRange(range);
  if (hitChancePct <= 0) {
    return { range, hitChancePct: 0, err: `Range ${range} hexes (0% â€” max range is 5)` };
  }
  return { range, hitChancePct };
}

export function getSingleShotOptions(G, shipId, targetId) {
  const s = getShip(G, shipId);
  const t = getShip(G, targetId);
  if (!s || !t || !isShipActive(t) || s.side === t.side) return [];

  const spec = SHIP_SPECS[s.key];
  const options = [];

  const beamInf = shotInfo(G, shipId, 'beam', targetId);
  if (!beamInf.err && beamInf.hitChancePct > 0) {
    options.push({
      weaponKind: 'beam',
      energyLabel: 'Directed Energy',
      label: spec.beam.type,
      range: beamInf.range,
      hitChancePct: beamInf.hitChancePct,
      damage: PHASER_SHIELD_DAMAGE,
      shieldDamage: PHASER_SHIELD_DAMAGE,
      hullDamage: PHASER_HULL_DAMAGE,
    });
  }

  const missileInf = shotInfo(G, shipId, 'missile', targetId);
  if (!missileInf.err && missileInf.hitChancePct > 0) {
    options.push({
      weaponKind: 'missile',
      energyLabel: 'Kinetic',
      label: spec.missile.type,
      range: missileInf.range,
      hitChancePct: missileInf.hitChancePct,
      damage: TORPEDO_HULL_DAMAGE,
      shieldDamage: TORPEDO_SHIELD_DAMAGE,
      hullDamage: TORPEDO_HULL_DAMAGE,
    });
  }

  return options;
}

export function validatePlannedOrder(G, s, order) {
  if (!isShipActive(s)) return { err: 'Ship is destroyed' };

  if (order.mode === 'move') {
    const moveId = order.moveId;
    if (!moveId) return { err: 'Pre-select a maneuver hex, Rotate, or Hold' };
    const legals = legalMovesForShip(G, s.id);
    if (!legals.some((m) => m.id === moveId)) return { err: 'Selected maneuver is not legal' };
    return {};
  }

  if (order.mode === 'shoot') {
    if (isNebulaHex(G.hazards, s.q, s.r)) {
      return { err: 'Inside Space Nebula â€” move out before firing weapons' };
    }
    if (s.sensorOut > 0 || s.partHp.sensors < 50) {
      return { err: 'Targeting sensors offline â€” repair Sensors to 50+ HP' };
    }
    if (!order.weaponKind || !order.targetId) {
      return { err: 'Select weapon (Phaser/Torpedo) and target ship' };
    }
    const info = shotInfo(G, s.id, order.weaponKind, order.targetId);
    if (info.err) return { err: info.err };
    return {};
  }

  if (!order.repair) return { err: 'Select Hull % or 1 damaged subsystem to repair' };
  if (!isRepairTargetDamaged(s, order.repair)) {
    return { err: 'Selected target is already at 100% or destroyed' };
  }
  return {};
}

function addLog(G, line) {
  G.log.push(line);
  if (G.log.length > 260) G.log.shift();
}

export function submitShipOrder(G, shipId, order) {
  if (G.phase !== 'plan') return { err: 'Match is already concluded' };

  const s = getShip(G, shipId);
  if (!s) return { err: 'Ship not found' };

  const expectedSide = currentPlannerSide(G);
  if (!expectedSide || s.side !== expectedSide) {
    return { err: `Locked â€” wait for Step ${G.plannerStep} commander to finish orders` };
  }
  if (s.submitted) return { err: 'Orders already locked in for this ship' };

  if (!isShipActive(s)) {
    s.submitted = true;
    return checkAndAdvancePlanner(G);
  }

  const check = validatePlannedOrder(G, s, order);
  if (check.err) return { err: check.err };

  s.plannedOrder = structuredClone(order);
  s.submitted = true;
  G.evq.push({ kind: 'sound', name: s.faction === 'UFP' ? 'select_ufp' : 'select_kli' });
  addLog(G, `${s.name} command order locked.`);

  return checkAndAdvancePlanner(G);
}

function checkAndAdvancePlanner(G) {
  if (G.phase !== 'plan') return { ok: true };

  const curSide = currentPlannerSide(G) ?? G.firstPlannerSide;
  const curSideShips = G.ships.filter((s) => s.side === curSide && isShipActive(s));
  const curSideLocked = curSideShips.every((s) => s.submitted);
  if (!curSideLocked) {
    G.lastDigest = computeMatchDigest(G);
    return { ok: true, executedStep3: false };
  }

  if (G.plannerStep === 1) {
    G.plannerStep = 2;
    G.localTurnSide = G.secondPlannerSide;
    const nextFaction = G.secondPlannerSide === 1 ? 'Federation' : 'Klingon';
    addLog(G, `--- Turn ${G.turn} â€” Step 2: ${nextFaction} Command Orders ---`);
    G.evq.push({ kind: 'sound', name: 'data_log' });
    G.evq.push({ kind: 'phase_banner', text: `Turn ${G.turn} Â· Step 2: ${nextFaction} Orders` });
    G.lastDigest = computeMatchDigest(G);
    return { ok: true, executedStep3: false };
  }

  const revealedOrders = [];
  for (const sh of G.ships) {
    if (isShipActive(sh) && sh.plannedOrder) {
      revealedOrders.push({ shipId: sh.id, order: structuredClone(sh.plannedOrder) });
    }
  }
  const execSeed = G.turnSeed >>> 0;
  executeTurnStep3(G, revealedOrders, execSeed);
  return { ok: true, executedStep3: true, revealedOrders, execSeed };
}

const LOC_TABLE = {
  1: 'sg',
  2: 'missile',
  3: 'beam',
  4: 'eng',
  5: 'eng',
  6: 'eng',
  7: 'ss',
  8: 'ss',
  9: 'ss',
  10: 'sensors',
};

function applySingleRepair(G, s, rep) {
  const bothWarpDown = s.partHp.warpPort <= 0 && s.partHp.warpStbd <= 0;
  const gain = repairAmountForReactor(s.reactor, bothWarpDown);

  if (rep.kind === 'hull') {
    const prev = s.hull;
    s.hull = Math.min(100, s.hull + gain);
    addLog(G, `Repair: ${s.name} Hull restored +${s.hull - prev}% (${s.hull}%).`);
    G.evq.push({ kind: 'repair_done', shipId: s.id, label: `Hull ${s.hull}%` });
  } else if (rep.kind === 'reactor') {
    s.reactor = Math.min(100, s.reactor + gain);
    addLog(G, `Repair: ${s.name} Warp Core restored to ${s.reactor}%.`);
    G.evq.push({ kind: 'repair_done', shipId: s.id, label: `Warp Core ${s.reactor}%` });
  } else if (rep.kind === 'shield' && rep.index >= 1 && rep.index <= 4) {
    if (s.partHp.shields[rep.index] < SHIELD_FACING_MAX_HP) {
      s.partHp.shields[rep.index] = Math.min(SHIELD_FACING_MAX_HP, s.partHp.shields[rep.index] + gain);
      s.sgStatus[rep.index] = s.partHp.shields[rep.index] >= SHIELD_FACING_MAX_HP ? 'ok' : 'damaged';
      addLog(G, `Repair: ${s.name} ${SHIELD_NAMES[rep.index]} repaired (${s.partHp.shields[rep.index]}/${SHIELD_FACING_MAX_HP} HP).`);
      G.evq.push({ kind: 'repair_done', shipId: s.id, label: SHIELD_NAMES[rep.index] });
    }
  } else if (rep.kind === 'weapon' && rep.index !== undefined && s.weapons[rep.index]) {
    const w = s.weapons[rep.index];
    if (w.hp > 0) {
      w.hp = Math.min(100, w.hp + gain);
      w.status = w.hp >= 100 ? 'ok' : 'damaged';
      const spec = SHIP_SPECS[s.key];
      const wName = w.kind === 'beam' ? spec.beam.type.split('(')[0].trim() : spec.missile.type.split('(')[0].trim();
      addLog(G, `Repair: ${s.name} ${wName} repaired (${w.hp} HP).`);
      G.evq.push({ kind: 'repair_done', shipId: s.id, label: `${wName} ${w.hp} HP` });
    }
  } else if (rep.kind === 'warp_port' && s.partHp.warpPort > 0) {
    s.partHp.warpPort = Math.min(100, s.partHp.warpPort + gain);
    s.engines.warpPort = s.partHp.warpPort >= 100 ? 'ok' : 'damaged';
    addLog(G, `Repair: ${s.name} Port Warp Engine repaired (${s.partHp.warpPort} HP).`);
    G.evq.push({ kind: 'repair_done', shipId: s.id, label: 'Port Warp' });
  } else if (rep.kind === 'warp_stbd' && s.partHp.warpStbd > 0) {
    s.partHp.warpStbd = Math.min(100, s.partHp.warpStbd + gain);
    s.engines.warpStbd = s.partHp.warpStbd >= 100 ? 'ok' : 'damaged';
    addLog(G, `Repair: ${s.name} Starboard Warp Engine repaired (${s.partHp.warpStbd} HP).`);
    G.evq.push({ kind: 'repair_done', shipId: s.id, label: 'Stbd Warp' });
  } else if (rep.kind === 'impulse' && s.partHp.impulse > 0) {
    s.partHp.impulse = Math.min(100, s.partHp.impulse + gain);
    s.engines.impulse = s.partHp.impulse >= 100 ? 'ok' : 'damaged';
    addLog(G, `Repair: ${s.name} Impulse Engine repaired (${s.partHp.impulse} HP).`);
    G.evq.push({ kind: 'repair_done', shipId: s.id, label: 'Impulse' });
  } else if (rep.kind === 'sensors' && s.partHp.sensors > 0) {
    s.partHp.sensors = Math.min(100, s.partHp.sensors + gain);
    s.sensorStatus = s.partHp.sensors >= 100 ? 'ok' : 'damaged';
    s.sensorOut = s.partHp.sensors < 50 ? 1 : 0;
    addLog(G, `Repair: ${s.name} Sensors repaired (${s.partHp.sensors} HP${s.sensorOut === 0 ? ' â€” online' : ' â€” need 50 HP'}).`);
    G.evq.push({ kind: 'repair_done', shipId: s.id, label: `Sensors ${s.partHp.sensors} HP` });
  }

  syncDerivedStatuses(s);
}

function executeSimultaneousMoves(G, orderByShip) {
  const intents = [];
  for (const s of G.ships) {
    if (!isShipActive(s)) continue;
    const ord = orderByShip.get(s.id);
    if (!ord || ord.mode !== 'move' || !ord.moveId) {
      intents.push({ ship: s, fromQ: s.q, fromR: s.r, fromH: s.h, toQ: s.q, toR: s.r, toH: s.h, translating: false, bounced: false });
      continue;
    }

    const legals = legalMovesForShip(G, s.id);
    const chosen = legals.find((m) => m.id === ord.moveId) || legals.find((m) => m.id === 'H');
    const translating = chosen.q !== s.q || chosen.r !== s.r;
    intents.push({ ship: s, fromQ: s.q, fromR: s.r, fromH: s.h, toQ: chosen.q, toR: chosen.r, toH: chosen.h, translating, bounced: false });
  }

  let changed = true;
  while (changed) {
    changed = false;
    const destCounts = new Map();
    for (const it of intents) {
      const k = hexKey(it.toQ, it.toR);
      const list = destCounts.get(k);
      if (list) list.push(it);
      else destCounts.set(k, [it]);
    }
    for (const [, list] of destCounts) {
      if (list.length > 1) {
        for (const it of list) {
          if (it.translating && (it.toQ !== it.fromQ || it.toR !== it.fromR)) {
            it.toQ = it.fromQ;
            it.toR = it.fromR;
            it.translating = false;
            it.bounced = true;
            changed = true;
          }
        }
      }
    }

    for (let i = 0; i < intents.length; i++) {
      for (let j = i + 1; j < intents.length; j++) {
        const a = intents[i];
        const b = intents[j];
        if (a.translating && b.translating && a.toQ === b.fromQ && a.toR === b.fromR && b.toQ === a.fromQ && b.toR === a.fromR) {
          a.toQ = a.fromQ;
          a.toR = a.fromR;
          a.translating = false;
          a.bounced = true;
          b.toQ = b.fromQ;
          b.toR = b.fromR;
          b.translating = false;
          b.bounced = true;
          changed = true;
        }
      }
    }
  }

  for (const it of intents) {
    const s = it.ship;
    const movedPosOrFacing = it.toQ !== it.fromQ || it.toR !== it.fromR || it.toH !== it.fromH || it.bounced;
    s.q = it.toQ;
    s.r = it.toR;
    s.h = it.toH;

    if (movedPosOrFacing) {
      G.evq.push({
        kind: 'move_step',
        shipId: s.id,
        fromQ: it.fromQ,
        fromR: it.fromR,
        fromH: it.fromH,
        toQ: s.q,
        toR: s.r,
        toH: s.h,
        bounced: it.bounced,
      });
      G.evq.push({ kind: 'sound', name: s.faction === 'UFP' ? 'move_ufp' : 'move_kli' });
      if (it.bounced) addLog(G, `${s.name} collision course deflected â€” held starting hex.`);
      else if (it.toQ !== it.fromQ || it.toR !== it.fromR) addLog(G, `${s.name} maneuvered to new coordinates.`);
      else addLog(G, `${s.name} adjusted heading in place.`);
    }

    if (isBlackHoleCenter(G.hazards, s.q, s.r)) {
      destroyShip(G, s, `*** ${s.name} entered the Black Hole event horizon and was DESTROYED! ***`);
    }
  }
}

function applySubsystemDamage(G, t, shooter, dmg, locRoll, side) {
  const loc = LOC_TABLE[locRoll];
  t.hull = Math.max(0, t.hull - dmg);

  if (loc === 'sg') {
    t.partHp.shields[side] = Math.max(0, t.partHp.shields[side] - dmg);
    addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}%), ${SHIELD_NAMES[side]} at ${t.partHp.shields[side]}/${SHIELD_FACING_MAX_HP} HP.`);
  } else if (loc === 'beam' || loc === 'missile') {
    const targetWpn = getWeaponByKind(t, loc);
    if (targetWpn && targetWpn.hp > 0) {
      targetWpn.hp = Math.max(0, targetWpn.hp - dmg);
      const spec = SHIP_SPECS[t.key];
      const wLabel = targetWpn.kind === 'beam' ? spec.beam.type.split('(')[0].trim() : spec.missile.type.split('(')[0].trim();
      addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}%), ${wLabel} at ${targetWpn.hp} HP.`);
    } else {
      addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}% left).`);
    }
  } else if (loc === 'eng') {
    const reactorDrop = Math.max(2, Math.round(dmg * 0.4));
    t.reactor = Math.max(0, t.reactor - reactorDrop);
    if (locRoll === 4) {
      t.partHp.impulse = Math.max(0, t.partHp.impulse - dmg);
      addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}%), Impulse at ${t.partHp.impulse} HP, Warp Core ${t.reactor}%.`);
    } else if (locRoll === 5) {
      t.partHp.warpPort = Math.max(0, t.partHp.warpPort - dmg);
      addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}%), Port Warp at ${t.partHp.warpPort} HP, Warp Core ${t.reactor}%.`);
    } else {
      t.partHp.warpStbd = Math.max(0, t.partHp.warpStbd - dmg);
      addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}%), Stbd Warp at ${t.partHp.warpStbd} HP, Warp Core ${t.reactor}%.`);
    }
  } else if (loc === 'sensors') {
    t.partHp.sensors = Math.max(0, t.partHp.sensors - dmg);
    addLog(G, `  ${t.name}: Hull -${dmg}% (${t.hull}%), Sensors at ${t.partHp.sensors} HP${t.partHp.sensors < 50 ? ' (OFFLINE!)' : ''}.`);
  } else {
    const reactorDrop = Math.max(1, Math.round(dmg * 0.3));
    t.reactor = Math.max(0, t.reactor - reactorDrop);
    addLog(G, `  ${t.name}: Direct Hull strike -${dmg}% (${t.hull}% left), Warp Core ${t.reactor}% (from ${shooter.name}).`);
  }

  syncDerivedStatuses(t);

  if (t.hull <= 0 && !t.dead) return `*** ${t.name} has been DESTROYED! ***`;
  if (t.reactor <= 0 && !t.dead) return `*** ${t.name} suffered a Warp Core breach â€” DESTROYED! ***`;
  return null;
}

function resolvePreselectedWeapons(G, orderByShip, rng) {
  const shots = [];
  for (const s of G.ships) {
    if (!isShipActive(s)) continue;
    const ord = orderByShip.get(s.id);
    if (ord?.mode === 'shoot' && ord.weaponKind && ord.targetId) {
      shots.push({ ship: s, weaponKind: ord.weaponKind, targetId: ord.targetId });
    }
  }
  if (shots.length === 0) return;

  shots.sort((a, b) => (a.weaponKind === 'beam' ? 0 : 1) - (b.weaponKind === 'beam' ? 0 : 1));

  for (const sh of shots) {
    const s = sh.ship;
    const t = getShip(G, sh.targetId);
    if (!isShipActive(s) || !t || !isShipActive(t)) continue;

    const spec = SHIP_SPECS[s.key];
    const isBeam = sh.weaponKind === 'beam';
    const wLabel = isBeam ? spec.beam.type : spec.missile.type;

    if (s.sensorOut > 0 || s.partHp.sensors < 50) {
      addLog(G, `${s.name} weapons aborted â€” targeting sensors offline.`);
      continue;
    }
    const wpn = getWeaponByKind(s, sh.weaponKind);
    if (!wpn || wpn.hp <= 0) {
      addLog(G, `${s.name} ${wLabel} offline â€” cannot fire.`);
      continue;
    }
    if (!isBeam && !inTorpedoArc(s, t)) {
      addLog(G, `${s.name} ${wLabel} lost lock â€” ${t.name} moved outside 45Â° Fwd/Aft firing cone.`);
      continue;
    }

    const blockReason = getShotBlockReason(G.hazards, s, t);
    if (blockReason === 'nebula') {
      addLog(G, `${s.name} ${wLabel} at ${t.name} â€” BLOCKED by Space Nebula.`);
      continue;
    }
    if (blockReason === 'asteroid') {
      addLog(G, `${s.name} ${wLabel} at ${t.name} â€” BLOCKED by Asteroid Belt.`);
      continue;
    }
    if (blockReason === 'black_hole') {
      addLog(G, `${s.name} ${wLabel} at ${t.name} â€” BLOCKED by Black Hole.`);
      continue;
    }

    const range = hexDist(s, t);
    const hitChancePct = hitChanceForRange(range);
    const hit = hitChancePct > 0 && rng.nextFloat() * 100 < hitChancePct;

    const sndName =
      sh.weaponKind === 'missile'
        ? s.faction === 'UFP' ? 'torpedo_ufp' : 'torpedo_kli'
        : s.faction === 'UFP' ? 'phaser_ufp' : 'phaser_kli';
    G.evq.push({ kind: 'sound', name: sndName });

    if (!hit) {
      addLog(G, `${s.name} fires ${wLabel} at ${t.name} (Range ${range}, ${hitChancePct}%) â€” MISS.`);
      G.evq.push({
        kind: 'shot',
        fromId: s.id,
        toId: t.id,
        fromFaction: s.faction,
        weaponKind: sh.weaponKind,
        hit: false,
        shieldSide: 1,
        shieldAbsorbed: 0,
        hullPenetrated: 0,
      });
      continue;
    }

    const sides = shieldSides(t, s);
    let side = sides[0];
    if (sides.length > 1 && t.partHp.shields[sides[1]] > t.partHp.shields[sides[0]]) {
      side = sides[1];
    }

    const facingHp = t.partHp.shields[side] ?? 0;
    let shieldDrain = 0;
    let pen = 0;

    if (isBeam) {
      if (facingHp > 0) {
        shieldDrain = Math.min(PHASER_SHIELD_DAMAGE, facingHp);
        t.partHp.shields[side] = facingHp - shieldDrain;
        pen =
          shieldDrain < PHASER_SHIELD_DAMAGE
            ? Math.max(1, Math.round(PHASER_HULL_DAMAGE * ((PHASER_SHIELD_DAMAGE - shieldDrain) / PHASER_SHIELD_DAMAGE)))
            : 0;
      } else {
        pen = PHASER_HULL_DAMAGE;
      }
    } else if (facingHp > 0) {
      shieldDrain = Math.min(TORPEDO_SHIELD_DAMAGE, facingHp);
      t.partHp.shields[side] = facingHp - shieldDrain;
      pen =
        shieldDrain < TORPEDO_SHIELD_DAMAGE
          ? Math.max(1, Math.round(TORPEDO_HULL_DAMAGE * ((TORPEDO_SHIELD_DAMAGE - shieldDrain) / TORPEDO_SHIELD_DAMAGE)))
          : 0;
    } else {
      pen = TORPEDO_HULL_DAMAGE;
    }

    t.hitThisRound = true;
    syncDerivedStatuses(t);

    const facingName = SHIELD_NAMES[side];
    addLog(
      G,
      `${s.name} hits ${t.name} ${facingName} with ${wLabel} (Range ${range}, ${hitChancePct}%) â€” ${
        shieldDrain > 0
          ? `${facingName} -${shieldDrain} (${t.partHp.shields[side]}/${SHIELD_FACING_MAX_HP} HP)`
          : `${facingName} down`
      }${pen > 0 ? `, ${pen} HP to Hull!` : ', absorbed by Shields.'}`
    );

    let locRoll = 0;
    let fatalCause = null;
    if (pen > 0) {
      locRoll = rng.nextInt(1, 10);
      fatalCause = applySubsystemDamage(G, t, s, pen, locRoll, side);
    }

    G.evq.push({
      kind: 'shot',
      fromId: s.id,
      toId: t.id,
      fromFaction: s.faction,
      weaponKind: sh.weaponKind,
      hit: true,
      shieldSide: side,
      shieldAbsorbed: shieldDrain,
      hullPenetrated: pen,
      damageLocation: pen > 0 && locRoll ? LOC_TABLE[locRoll] : undefined,
    });
    G.evq.push({ kind: 'sound', name: 'small_explosion', delayMs: 220 });
    if (pen > 0 && t.faction === 'KLI') {
      G.evq.push({ kind: 'sound', name: 'klingon_damage_alert', delayMs: 280 });
    }

    if (fatalCause) {
      destroyShip(G, t, fatalCause);
    }
  }
}

function destroyShip(G, t, causeLog) {
  if (t.dead) return;
  t.dead = true;
  t.hull = 0;
  t.shields = 0;
  t.reactor = 0;
  t.partHp.warpPort = 0;
  t.partHp.warpStbd = 0;
  t.partHp.impulse = 0;
  t.partHp.sensors = 0;
  for (let i = 1; i <= 4; i++) t.partHp.shields[i] = 0;
  t.weapons.forEach((w) => {
    w.hp = 0;
    w.status = 'destroyed';
  });
  syncDerivedStatuses(t);
  addLog(G, causeLog);
  G.evq.push({ kind: 'ship_destroyed', shipId: t.id, name: t.name });
  G.evq.push({ kind: 'sound', name: 'large_explosion' });
}

function drainNebulaShields(s, amount) {
  let remaining = amount;
  let drained = 0;
  while (remaining > 0) {
    let drainedThisPass = false;
    for (let i = 1; i <= 4 && remaining > 0; i++) {
      if (s.partHp.shields[i] > 0) {
        s.partHp.shields[i] -= 1;
        remaining -= 1;
        drained += 1;
        drainedThisPass = true;
      }
    }
    if (!drainedThisPass) break;
  }
  syncDerivedStatuses(s);
  return drained;
}

function applyEndOfRoundHazards(G) {
  G.ships.forEach((s) => {
    if (!isShipActive(s)) return;

    if (isBlackHoleCenter(G.hazards, s.q, s.r)) {
      destroyShip(G, s, `*** ${s.name} was consumed by the Black Hole event horizon! ***`);
      return;
    }

    if (isBlackHoleRing(G.hazards, s.q, s.r)) {
      s.hull = Math.max(0, s.hull - BLACK_HOLE_RING_HULL_DAMAGE);
      addLog(G, `Hazard: ${s.name} takes ${BLACK_HOLE_RING_HULL_DAMAGE}% Direct Hull damage near the Black Hole (${s.hull}% Hull left).`);
      G.evq.push({ kind: 'sound', name: 'small_explosion' });
      if (s.faction === 'KLI') {
        G.evq.push({ kind: 'sound', name: 'klingon_damage_alert', delayMs: 120 });
      }
      if (s.hull <= 0) {
        destroyShip(G, s, `*** ${s.name} hull crushed by Black Hole tidal shear â€” DESTROYED! ***`);
        return;
      }
    }

    if (isNebulaHex(G.hazards, s.q, s.r)) {
      s.hitThisRound = true;
      const drained = drainNebulaShields(s, NEBULA_SHIELD_DRAIN);
      if (drained > 0) {
        addLog(G, `Hazard: ${s.name} inside Space Nebula â€” Shields -${drained} (${s.shields}/100 HP left).`);
      } else {
        addLog(G, `Hazard: ${s.name} concealed in Space Nebula (Shields 0/100 HP).`);
      }
    }
  });
}

function finishGameOver(G, aliveSides) {
  const winner = aliveSides.size === 1 ? Array.from(aliveSides)[0] : null;
  const reason = winner
    ? winner === 1
      ? 'Federation Fleet Victorious â€” Enemy Vessels Neutralized'
      : 'Klingon Fleet Victorious â€” Enemy Vessels Neutralized'
    : 'Mutual Destruction â€” No Active Ships Remain';
  G.over = { winner, reason };
  G.phase = 'over';
  addLog(G, reason);
  G.evq.push({ kind: 'sound', name: 'data_log' });
  G.lastDigest = computeMatchDigest(G);
}

export function executeTurnStep3(G, orders, seed) {
  if (G.over) return;
  const rng = createSeededRng(seed);
  const orderByShip = new Map();
  for (const entry of orders) {
    orderByShip.set(entry.shipId, entry.order);
  }

  addLog(G, `=== Turn ${G.turn} â€” Step 3: Executing Both Fleets ===`);
  G.evq.push({ kind: 'phase_banner', text: `Turn ${G.turn} Â· Step 3: Combat Execution` });

  // 1. Explicit Repair turn commands only (zero passive healing anywhere)
  for (const s of G.ships) {
    if (!isShipActive(s)) continue;
    const ord = orderByShip.get(s.id);
    if (ord?.mode === 'repair' && ord.repair) {
      applySingleRepair(G, s, ord.repair);
    }
  }

  // 2. Simultaneous Movements
  executeSimultaneousMoves(G, orderByShip);
  let aliveSides = new Set(G.ships.filter(isShipActive).map((s) => s.side));
  if (aliveSides.size <= 1) {
    finishGameOver(G, aliveSides);
    return;
  }

  // 3. Weapons Fire (Phasers 360Â° -> Torpedoes 45Â° Fwd/Aft)
  resolvePreselectedWeapons(G, orderByShip, rng);
  aliveSides = new Set(G.ships.filter(isShipActive).map((s) => s.side));
  if (aliveSides.size <= 1) {
    finishGameOver(G, aliveSides);
    return;
  }

  // 4. End-of-Turn Space Hazards (zero automatic regeneration)
  applyEndOfRoundHazards(G);
  aliveSides = new Set(G.ships.filter(isShipActive).map((s) => s.side));
  if (aliveSides.size <= 1) {
    finishGameOver(G, aliveSides);
    return;
  }

  // 5. Reset round order flags ONLY (never restore HP or Shields automatically)
  for (const s of G.ships) {
    s.hitThisRound = false;
    syncDerivedStatuses(s);
    s.plannedOrder = null;
    s.submitted = false;
  }

  G.turn++;
  G.phase = 'plan';
  G.plannerStep = 1;
  G.localTurnSide = G.firstPlannerSide;
  G.turnSeed = rng.nextU32() || 0x9e3779b9;
  const p1Faction = G.firstPlannerSide === 1 ? 'Federation' : 'Klingon';
  addLog(G, `--- Turn ${G.turn} â€” Step 1: ${p1Faction} Command Orders ---`);
  G.evq.push({ kind: 'sound', name: 'data_log' });
  G.evq.push({ kind: 'phase_banner', text: `Turn ${G.turn} Â· Step 1: ${p1Faction} Orders` });
  G.lastDigest = computeMatchDigest(G);
}

export function sanitizeStateForSide(G, viewerSide) {
  const clone = JSON.parse(JSON.stringify(G));
  clone.evq = [];
  if (viewerSide === null) return clone;
  clone.ships.forEach((s) => {
    if (s.side !== viewerSide) {
      s.plannedOrder = null;
    }
  });
  return clone;
}

// ============================================================================
// Blind Computer AI Planner (Runs Strictly During AI Step)
// ============================================================================

function nearestEnemy(G, s) {
  const enemies = G.ships.filter((e) => e.side !== s.side && isShipActive(e));
  if (enemies.length === 0) return null;
  enemies.sort((a, b) => hexDist(s, a) - hexDist(s, b));
  return enemies[0];
}

function scoreHexPosition(G, q, r, h, enemy, ship, occupiedCoords) {
  const dist = hexDist({ q, r }, enemy);
  if (isBlackHoleCenter(G.hazards, q, r)) return -10000;

  let score = 0;
  if (occupiedCoords.has(`${q},${r}`)) score -= 32;
  if (isBlackHoleRing(G.hazards, q, r)) score -= ship.hull <= 35 ? 360 : 180;
  if (isNebulaHex(G.hazards, q, r)) score -= ship.shields < 35 ? 48 : 16;

  const hasLos = getShotBlockReason(G.hazards, { q, r }, enemy) === null;
  if (hasLos) score += 38;
  else if (!isNebulaHex(G.hazards, q, r)) score -= 28;

  const idealDist = ship.key === 'constitution' ? 2.0 : 1.5;
  score -= Math.abs(dist - idealDist) * 18;
  score += hitChanceForRange(dist) * 0.35;

  const torpedoWpn = ship.weapons.find((w) => w.kind === 'missile');
  const enemyStruckFacing = shieldSides(enemy, { q, r })[0];
  const enemyFacingHp = enemy.partHp.shields[enemyStruckFacing] ?? 0;
  if (hasLos && torpedoWpn && torpedoWpn.hp > 0 && inTorpedoArc({ q, r, h }, enemy)) {
    score += enemyFacingHp <= 5 ? 28 : 12;
  }

  const incomingSides = shieldSides({ q, r, h }, enemy);
  const facingHp = ship.partHp.shields[incomingSides[0]] ?? 0;
  if (facingHp >= 15) score += 18;
  else if (facingHp === 0) score -= 26;
  else score -= 10;

  return score;
}

function chooseBestMoveId(G, ship) {
  const enemy = nearestEnemy(G, ship);
  const occupied = new Set(G.ships.filter((o) => o.id !== ship.id && isShipActive(o)).map((o) => `${o.q},${o.r}`));
  const legals = legalMovesForState(ship.q, ship.r, ship.h, G.cols, G.rows, canShipTranslateHex(ship), G.hazards);

  if (!enemy) {
    const safeHold = legals.find((m) => m.id === 'H' && !isBlackHoleCenter(G.hazards, m.q, m.r));
    return (safeHold || legals[0]).id;
  }

  let best = legals[0];
  let bestScore = -Infinity;
  for (const m of legals) {
    let s = scoreHexPosition(G, m.q, m.r, m.h, enemy, ship, occupied);
    if (hexDist({ q: ship.q, r: ship.r }, enemy) > 3 && m.id === 'H' && !isBlackHoleRing(G.hazards, m.q, m.r)) {
      s -= 16;
    }
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return best.id;
}

function findBestRepair(G, ship) {
  if (ship.partHp.sensors > 0 && ship.partHp.sensors < 50) return { kind: 'sensors' };
  if (ship.reactor < 60) return { kind: 'reactor' };
  if (ship.hull < 55) return { kind: 'hull' };
  if (ship.partHp.impulse > 0 && ship.partHp.impulse < 60) return { kind: 'impulse' };

  const enemy = nearestEnemy(G, ship);
  if (enemy) {
    const facing = shieldSides(ship, enemy)[0];
    if (ship.partHp.shields[facing] < 15) return { kind: 'shield', index: facing };
  }

  const brokenWeapon = ship.weapons.find((w) => w.hp > 0 && w.hp < 75);
  if (brokenWeapon) return { kind: 'weapon', index: brokenWeapon.index };
  if (ship.hull < 85) return { kind: 'hull' };
  if (ship.partHp.sensors > 0 && ship.partHp.sensors < 100) return { kind: 'sensors' };
  if (ship.partHp.impulse > 0 && ship.partHp.impulse < 100) return { kind: 'impulse' };
  for (let i = 1; i <= 4; i++) {
    if (ship.partHp.shields[i] < SHIELD_FACING_MAX_HP) return { kind: 'shield', index: i };
  }
  if (ship.partHp.warpPort > 0 && ship.partHp.warpPort < 100) return { kind: 'warp_port' };
  if (ship.partHp.warpStbd > 0 && ship.partHp.warpStbd < 100) return { kind: 'warp_stbd' };
  if (ship.reactor < 100) return { kind: 'reactor' };
  return null;
}

function findBestShot(G, ship) {
  if (isNebulaHex(G.hazards, ship.q, ship.r) || ship.sensorOut > 0 || ship.partHp.sensors < 50) return null;

  const enemies = G.ships.filter((e) => e.side !== ship.side && isShipActive(e));
  let best = null;

  for (const enemy of enemies) {
    const opts = getSingleShotOptions(G, ship.id, enemy.id);
    const struckSides = shieldSides(enemy, ship);
    const facingHp = Math.max(...struckSides.map((idx) => enemy.partHp.shields[idx] ?? 0));

    for (const opt of opts) {
      const weight =
        opt.weaponKind === 'beam'
          ? facingHp >= 10 ? 2.6 : facingHp === 0 && enemy.hull <= PHASER_HULL_DAMAGE ? 2.9 : 1.15
          : facingHp === 0 ? 3.6 : facingHp <= 5 ? 2.8 : 1.1;
      const finishBonus = facingHp === 0 && enemy.hull <= opt.hullDamage ? 45 : 0;
      const score = opt.hitChancePct * weight + finishBonus - enemy.hull * 0.15;
      if (!best || score > best.score) {
        best = { weaponKind: opt.weaponKind, targetId: enemy.id, score, hitChancePct: opt.hitChancePct };
      }
    }
  }

  if (!best || best.hitChancePct < 40) {
    if (best && best.hitChancePct === 20) {
      const target = G.ships.find((e) => e.id === best.targetId);
      if (target) {
        const struckSides = shieldSides(target, ship);
        const facingHp = Math.max(...struckSides.map((idx) => target.partHp.shields[idx] ?? 0));
        if (facingHp === 0 && target.hull <= TORPEDO_HULL_DAMAGE) {
          return { weaponKind: best.weaponKind, targetId: best.targetId, score: best.score };
        }
      }
    }
    return null;
  }

  return { weaponKind: best.weaponKind, targetId: best.targetId, score: best.score };
}

export function generateAIPlannedOrder(rawState, shipId) {
  const targetShip = rawState.ships.find((s) => s.id === shipId);
  const G = sanitizeStateForSide(rawState, targetShip?.side ?? null);
  const ship = G.ships.find((s) => s.id === shipId);
  if (!ship || !isShipActive(ship)) return { mode: 'move', moveId: 'H' };

  if (isBlackHoleRing(G.hazards, ship.q, ship.r) && canShipTranslateHex(ship)) {
    return { mode: 'move', moveId: chooseBestMoveId(G, ship) };
  }
  if (isNebulaHex(G.hazards, ship.q, ship.r) && canShipTranslateHex(ship)) {
    return { mode: 'move', moveId: chooseBestMoveId(G, ship) };
  }

  const urgentRepair = findBestRepair(G, ship);
  if (
    urgentRepair &&
    (urgentRepair.kind === 'sensors' ||
      urgentRepair.kind === 'reactor' ||
      (urgentRepair.kind === 'hull' && ship.hull <= 55) ||
      (urgentRepair.kind === 'impulse' && ship.partHp.impulse < 50))
  ) {
    return { mode: 'repair', repair: urgentRepair };
  }

  const bestShot = findBestShot(G, ship);
  if (bestShot) {
    return { mode: 'shoot', weaponKind: bestShot.weaponKind, targetId: bestShot.targetId };
  }

  if (urgentRepair && (ship.hull <= 75 || urgentRepair.kind === 'weapon')) {
    return { mode: 'repair', repair: urgentRepair };
  }

  return { mode: 'move', moveId: chooseBestMoveId(G, ship) };
}

// ============================================================================
// PeerJS P2P Multiplayer Session Manager
// ============================================================================

const PEER_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export class PeerSession {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.sessionSeq = 0;
  }

  startHost(callbacks) {
    this.destroy();
    const seq = ++this.sessionSeq;
    const peer = new Peer({ config: { iceServers: PEER_ICE_SERVERS } });
    this.peer = peer;

    peer.on('open', (id) => {
      if (this.sessionSeq !== seq) return;
      callbacks.onOpen(id);
    });

    peer.on('disconnected', () => {
      if (this.sessionSeq !== seq || peer.destroyed) return;
      try { peer.reconnect(); } catch { /* ignore */ }
    });

    peer.on('error', (err) => {
      if (this.sessionSeq !== seq) return;
      callbacks.onError(err.message || err.type || 'PeerJS error');
    });

    peer.on('connection', (c) => {
      if (this.sessionSeq !== seq) {
        try { c.close(); } catch { /* ignore */ }
        return;
      }

      if (this.conn && this.conn.open) {
        try { c.send({ t: 'err', msg: 'Room is already occupied by another player' }); } catch { /* ignore */ }
        window.setTimeout(() => {
          try { c.close(); } catch { /* ignore */ }
        }, 120);
        return;
      }

      this.conn = c;
      c.on('open', () => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        callbacks.onGuestConnected(c);
      });
      c.on('data', (data) => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        callbacks.onMessage(data);
      });
      c.on('error', (err) => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        callbacks.onError(err.message || 'Connection error');
      });
      c.on('close', () => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        this.conn = null;
        callbacks.onClose();
      });
    });
  }

  connectToHost(roomId, guestName, callbacks) {
    this.destroy();
    const seq = ++this.sessionSeq;
    const targetRoom = roomId.trim();
    if (!targetRoom) {
      callbacks.onError('Enter a valid Room ID');
      return;
    }

    const peer = new Peer({ config: { iceServers: PEER_ICE_SERVERS } });
    this.peer = peer;

    peer.on('disconnected', () => {
      if (this.sessionSeq !== seq || peer.destroyed) return;
      try { peer.reconnect(); } catch { /* ignore */ }
    });

    peer.on('error', (err) => {
      if (this.sessionSeq !== seq) return;
      callbacks.onError(err.message || err.type || 'PeerJS error');
    });

    peer.on('open', () => {
      if (this.sessionSeq !== seq || peer.destroyed) return;
      const c = peer.connect(targetRoom, { reliable: true });
      this.conn = c;

      c.on('open', () => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        c.send({ t: 'hello', name: guestName });
        callbacks.onConnected();
      });
      c.on('data', (data) => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        callbacks.onMessage(data);
      });
      c.on('error', (err) => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        callbacks.onError(err.message || 'Connection error');
      });
      c.on('close', () => {
        if (this.sessionSeq !== seq || this.conn !== c) return;
        this.conn = null;
        callbacks.onClose();
      });
    });
  }

  sendToHost(msg) {
    if (this.conn && this.conn.open) this.conn.send(msg);
  }

  sendToGuest(msg) {
    if (this.conn && this.conn.open) this.conn.send(msg);
  }

  isConnected() {
    return !!(this.conn && this.conn.open);
  }

  destroy() {
    this.sessionSeq++;
    try { this.conn?.close(); } catch { /* ignore */ }
    try { this.peer?.destroy(); } catch { /* ignore */ }
    this.conn = null;
    this.peer = null;
  }
}

