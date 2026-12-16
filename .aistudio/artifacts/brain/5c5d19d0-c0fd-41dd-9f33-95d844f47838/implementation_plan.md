# Clean Undamaged Ships, Single-Field 7-Hex Hazard Animations & Four-Quadrant 10×10 Arena

Fix the start-of-game plasma leak appearance by removing undamaged thruster glow sprites, verify all ship damage and repair states are intact, unify both the 7-hex Space Nebula and 7-hex Black Hole so each fills all 7 of its hexes with a single continuous seamless animation while preserving hex tile lines, and enforce the imaginary four-quadrant rules on the `10 × 10` arena.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Review all confirmed decisions below before approving execution.

- **Audit Finding & Confirmed Decision 1 — Clean Undamaged Ships**: All underlying ship damage and repair state machines are completely intact (`100%` starting HP / `'ok'` status). Removing the always-on thruster glow sprites guarantees ships start clean with zero false plasma leaks, while real plasma leak sparks and `X` markers trigger strictly on `'damaged'` or `'repairing'` subsystems. Transient spark pools and shield impact flashes flush cleanly on new match start.
- **Confirmed Decision 2 — Unified Single-Field Animation Across 7 Hexes (Keeping Hex Lines)**:
  - **Space Nebula (7 hexes)**: Render all 7 hexes as **one merged 7-hex mesh driven by a single continuous GLSL FBM volumetric shader** + shared orbiting ionized motes so the cloud flows seamlessly across all 7 tiles without repeating per-tile seams, while drawing crisp hex tile outline lines over every tile.
  - **Black Hole (7 hexes: 1 lethal center + 6 surrounding `25%` hull-damage hexes)**: Render all 7 hexes as **one merged 7-hex mesh driven by a single continuous GLSL gravitational-vortex shader** + inward-spiraling infall sparks sweeping uniformly across all 7 tiles toward the central pitch-black Event Horizon, while keeping crisp hex tile outline lines across all 7 hexes (crimson on the lethal center hex, amber-orange on the 6 surrounding hull-damage hexes).
- **Confirmed Decision 3 — Imaginary Four-Quadrant Layout on `10 × 10`**: Without drawing any quadrant lines or dividers on the board, divide the `10 × 10` grid into four imaginary `5 × 5` quadrants (`UL, UR, LL, LR`) and always place all four hazards strictly inside separate quadrants:
  - **2 Asteroid Belts (3 diagonal hexes each)** in **diagonally opposite quadrants** (`UL + LR` or `UR + LL`).
  - **1 Space Nebula (7 hexes)** and **1 Black Hole (1 core + 6 ring hexes)** in the remaining diagonally opposite quadrants.
  - Every tile stays strictly inside its assigned quadrant, $\ge 1$ hex clear of the map perimeter (`1..8`), $\ge 1$ hex clear from every other hazard object (`hexDist >= 2`), and off all ship spawns.

---

## 1. Overview & Core Concept

- **What It Does**: Eliminates misleading start-of-match engine glows while keeping battle damage plasma leaks intact, replaces segmented per-tile hazard shaders with unified single-field 7-hex animations for both the Nebula and Black Hole (preserving crisp hex outlines), and organizes random Space Hazards on the `10 × 10` arena into balanced imaginary quadrants.
- **Target Audience / Persona**: Starfleet and Klingon commanders playing solo vs. AI, local pass-and-play, or PeerJS multiplayer across 1v1, 2v2, and 3v3 engagements.
- **Key Value**: Healthy and damaged ships are unmistakably distinct, the 7-hex Nebula and 7-hex Black Hole read as grand cohesive cosmic phenomena rather than 7 tiled copies, and every `10 × 10` match gets balanced diagonally opposite terrain.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Clean Match Start**: Ships spawn at `100%` HP across all systems with clean silhouettes, intact shield arcs, and zero sparks or engine glows. Any leftover combat sparks or shield flash timers from a prior match clear immediately on reset.
2. **Authentic Damage & Plasma Leaks**: Hull penetrations damaging Port Warp, Starboard Warp, or Impulse engines display calibrated red (`damaged`) or yellow (`repairing`) `X` markers plus animated plasma spark leaks until repaired to `100%` HP.
3. **Unified Hazard Fields with Crisp Hex Grid Lines**:
   - **Space Nebula (7 hexes)**: One seamless teal-and-violet swirling plasma cloud filling the exact 7-hex cluster boundary, framed by crisp teal hex outline lines on all 7 tiles. Hides ships from targeting, blocks outward fire, and drains `20%` Shields per turn.
   - **Black Hole (1 lethal center hex + 6 ring hexes)**: One continuous crimson-amber-violet gravitational accretion vortex swirling across all 7 hexes toward the central Event Horizon core, framed by crisp hex outline lines (crimson on the lethal instant-kill center tile, amber-orange on the 6 surrounding `-25%` Direct Hull damage tiles).
   - **Asteroid Belts (2 belts × 3 diagonal hexes)**: Opposite diagonal belts of lit tumbling 3D silicate rocks with drifting dust specks and crisp hex outline lines, blocking movement and weapon lines of fire.

### Visual Identity & Theme
- **Aesthetic Direction**: Cinematic deep-space WebGL viewport (`#02040B`) with Dark Grey HUD chrome, white typography, and Royal Blue (Federation) / Royal Red (Klingon) faction highlights.
- **Zero-Seam 7-Hex Geometry**: Because both the 7-hex Nebula and 7-hex Black Hole merge their 7 exact hex polygons into single unified WebGL meshes sampled in continuous local coordinates `(vWorldPos - uCenter)`, colors and turbulence sweep uninterrupted across hex boundaries while staying strictly inside the 7-hex silhouette, with sharp hex grid outlines overlaid for exact tile targeting.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Merged 7-Hex Polygon Meshes for Continuous Hazard Shaders**
  - *Chosen Approach*: Build a reusable 7-hex merged triangle geometry helper centered on `(center.q, center.r)` so a single custom `ShaderMaterial` fills all 7 tiles cleanly edge-to-edge without spilling outside or repeating per tile, with crisp `Line` hex borders layered right above.
  - *Why*: Achieves true single-animation continuity across all 7 hexes of both the Nebula and the Black Hole while keeping exact hex tile boundaries visible for tactical movement and targeting.
  - *Alternatives Considered*: Per-tile independent shaders (creates visible 7-way pattern repetition) or a single round sprite/plane (bleeds corners unevenly outside the 7-hex footprint).

- **Decision 2 — Remove Healthy Thruster Sprites & Flush Sparks on Reset**
  - *Chosen Approach*: Remove `engineGlows` from ship visuals and clear `sparkPool` + `shieldHitFlashRef` whenever a fresh match starts (`turn === 1` and hazards rebuild).
  - *Why*: Eliminates false plasma leaks on undamaged vessels while preserving all genuine damaged-engine particle leaks and repair markers.

- **Decision 3 — Pre-Validated 4-Quadrant Tuple Generator**
  - *Chosen Approach*: Enumerate valid 7-hex cluster candidates and 3-hex diagonal belt candidates inside each of the four `5 × 5` quadrants (checking strict quadrant containment, `1..8` interior bounds, and spawn exclusion), pair diagonally opposite Asteroid quadrants with diagonally opposite Nebula/Black Hole quadrants satisfying `hexDist >= 2` and BFS spawn reachability, and pick randomly.
  - *Why*: Guarantees compliant, deadlock-free quadrant placement on every `10 × 10` match (even with 3v3 fleets).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram
```
┌──────────────────────────────────────────────────────────────────────┐
│ Match Initialization & Ship Damage Integrity (10 × 10 Grid)          │
│  ├─ Fresh Ship State: 100% Hull/Shields/Reactor, all systems 'ok'    │
│  └─ Imaginary 4-Quadrant Allocator (no lines drawn)                  │
│       ├─ Diagonal Pair 1 → 2 × 3-Hex Diagonal Asteroid Belts         │
│       └─ Diagonal Pair 2 → 1 × 7-Hex Nebula + 1 × 7-Hex Black Hole   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────────┐   ┌──────────────────────────────┐
│ Combat Rules & Hazard Validation  │   │ Three.js WebGL Ship & FX     │
│  ├─ Asteroids: impassable + blocks│   │  ├─ Clean healthy hull mesh   │
│  ├─ Nebula (7hx): stealth + -20%S │   │  ├─ Plasma leaks & X markers │
│  ├─ Black Hole: center kills,     │   │  │  only when damaged/repair │
│  │  6 ring tiles deal -25% Hull   │   │  ├─ Single 7-hex merged FBM  │
│  └─ Strict quadrant, edge (>=1),  │   │  │  Nebula shader + hex lines │
│     & inter-object (>=1) spacing  │   │  └─ Single 7-hex merged BH   │
└───────────────────────────────────┘   │     vortex shader + hex lines│
                                        └──────────────────────────────┘
```

### Data Model & State
- **Ship Damage State**: Preserves `hull`, `shields`, `reactor`, `partHp`, `engines`, `sgStatus`, `sensorStatus`, and `weapons[].status` (`100` / `'ok'` at start, mutating only via combat hits, hazards, and repairs).
- **Hazard State**: `GameState.hazards` keeps `nebula` (`7` hexes), `asteroids` (`2` belts of `3` hexes each), and `blackHole` (`1` center + `6` ring hexes), automatically serialized for PeerJS multiplayer sync.

### Interactive Component & State Mapping
- **Damage Spark Flow**: On each frame tick, only `markerEntries` whose subsystem status is `'damaged'` or `'repairing'` emit plasma sparks from calibrated `plasmaEmitter` coordinates; reset flushes transient sparks and flashes.
- **Merged Hazard Shader Flow**: On hazard build, a 7-hex merged polygon geometry is generated for both the Nebula and the Black Hole, rendered with continuous world-centered GLSL shaders (`uTime`, `uCenter`, `uOuterRadius`), plus 7 crisp hex outline meshes per hazard and continuous orbiting particles.
