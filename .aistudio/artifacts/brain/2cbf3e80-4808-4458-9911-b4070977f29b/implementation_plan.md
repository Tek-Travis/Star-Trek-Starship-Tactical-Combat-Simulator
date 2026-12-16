# Vanilla HTML, CSS & Native WebGL Architecture + Complete Lockout Plan

This plan consolidates the application into minimal **Vanilla HTML, CSS, and JavaScript modules**—removing React, TypeScript, **and Three.js** completely—while implementing a custom **native WebGL** rendering pipeline for all cinematic graphics effects (volumetric Nebula and Black Hole shaders, tumbling asteroid rocks, helical Phaser/Disruptor beams, Photon/Plasma torpedoes, shield impact flares, shockwaves, and pooled sparks). It also enforces strict **Step 1 -> Step 2 -> Step 3** lockout on both the Main Map Area and Command Orders, with zero passive healing between turns.

## User Review & Critical Decisions

> [!IMPORTANT]
> Per your latest instructions, **Three.js is removed completely** alongside React and TypeScript. All tactical map visuals and cinematic combat effects will run on **raw native WebGL (GLSL shaders + custom 2D/3D buffers)** inside a lean HTML/CSS/JS codebase.

- **Pure HTML + CSS + Vanilla JS + Native WebGL**: Replaces Three.js, React, and TypeScript with a minimal set of clean web files (HTML document shell, CSS stylesheet, Game Engine & PeerJS JS module, Native WebGL Cinematic Renderer JS module, and UI/Audio Controller JS module), removing all unused libraries and leftover clutter.
- **Preserved Assets**: Keeps both ship PNG sprites (Constitution & D-7M) and all 10 MP3 audio files intact.
- **Main Map Area Lockout**: During Step 1 (while Player 1 chooses orders) and Step 2 (while Player 2 chooses orders), the waiting player's Main Map Area clears all movement tiles, directional arrows, rotation/hold markers, torpedo firing arcs, target reticles, and move tooltips synchronously—displaying an unmistakable top HUD waiting banner (`"Step N · Waiting for [Commander] to select commands..."`).
- **Command Orders Lockout**: Hides all pre-move buttons (`Move`, `Weapons`, `Repair`, `Lock In`) while locked out, displaying only the waiting lock card and Combat Log.
- **Zero Passive Healing**: Shields, Hull, Warp Core, Engines, Sensors, and Weapons never regenerate automatically; all repairs happen exclusively via explicit `Repair` turn commands.

## 1. Overview & Core Concept

- **What It Delivers**: A dependency-light Starfleet hex tactical combat simulator built solely with standard HTML, CSS, modular JavaScript, native WebGL shaders, and PeerJS multiplayer across 1v1, 2v2, and 3v3 battles (vs. AI, Local Pass & Play, and Online PvP).
- **Why Native WebGL Without Three.js**: Eliminates the entire Three.js runtime bundle and object-graph overhead while preserving every cinematic shader effect, additive glow, textured ship sprite, and smooth 60–120 FPS animation loop with direct GPU buffer control.

## 2. User Experience & Visual Design

### Cinematic Native WebGL Effects
- **Deep Space & Hex Grid**: GPU point-starfield (`1,400` parallax-tinted stars) and batched flat-top hex grid lines rendered in crisp orthographic WebGL coordinates.
- **Space Hazards (Custom GLSL Shaders)**:
  - *Space Nebula*: Continuous 7-hex volumetric fractional Brownian motion (FBM) gas shader + drifting teal motes.
  - *Black Hole*: Pitch-black event horizon, bright photon ring, crimson/amber/violet swirling accretion shader, pulsing hazard outlines, and spiraling infall particles.
  - *Asteroid Belts*: Shaded, tumbling procedural asteroid polyhedra with ambient debris dust.
- **Ships & Combat FX**:
  - True-aspect textured quads loaded from the Federation & Klingon PNGs, forward heading chevron, 4-facing directional shield arcs, additive quadrant hit flares, subsystem damage markers + plasma-leak sparks, helical Phaser/Disruptor beams, spinning star-flare Photon/Plasma torpedoes, expanding shockwave rings, multi-pass additive bloom glow, and zero-allocation pooled particle sparks.

### Strict Step 1 -> Step 2 -> Step 3 Lockout Flow
1. **Step 1 (Player 1 Orders)**: Player 1 plots moves, weapons, or repairs on their Main Map Area and Command Orders. Player 2 is completely locked out—zero move hexes or arrows on the map, pointer move clicks blocked, `"Waiting for [Player 1] to select commands..."` shown on top of the map and in Command Orders.
2. **Step 2 (Player 2 Orders)**: After Player 1 locks all active ships, Step 2 unlocks Player 2's map and commands while locking Player 1 identically.
3. **Step 3 (Simultaneous Combat)**: Explicit `Repair` orders resolve first, followed by simultaneous moves/collisions, 360° Phasers / 45° Fwd/Aft Torpedoes, and Black Hole / Nebula hazards. Turn `N+1` returns to Step 1 with zero passive healing.

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Custom Native WebGL Engine Instead of Three.js**
  - *Chosen Approach*: Write a focused WebGL2/WebGL1 shader & geometry batch renderer directly using typed arrays (`Float32Array`), compiled GLSL programs, orthographic view-projection math, and additive blending glow.
  - *Why*: Removes Three.js completely as requested while retaining high-impact shaders (Nebula FBM, Black Hole accretion disk, helical beams, glowing torpedoes) and achieving ultra-fast load times and steady 60–120 FPS frame pacing.
  - *Alternatives Considered*: Falling back to plain 2D Canvas, which loses the custom GLSL volumetric Nebula/Black Hole shaders and glowing beam/torpedo effects.

- **Decision 2: Synchronous Overlay Clear & Pointer Lock on the Map**
  - *Chosen Approach*: Recompute/clear board overlays immediately when turn/step/planning state changes and block pointer hit-testing whenever `planningShipId` is null or the viewer is not the active step commander.
  - *Why*: Guarantees the waiting player can never see movement arrows or trigger move pre-selections even for a single animation frame.

- **Decision 3: Lean HTML/CSS/JS File Structure**
  - *Chosen Approach*: Consolidate into 5 core web files (HTML shell, CSS stylesheet, Game Engine + AI + PeerJS module, Native WebGL Board module, and DOM/Audio Controller module) plus minimal Vite bundling for port 3000 & PeerJS.
  - *Why*: Cuts ~20 TypeScript/React files and bloated npm packages down to a clean, self-contained HTML/CSS/JS project.

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

```
┌────────────────────────────────────────────────────────────────────┐
│                        HTML Document Shell                         │
│        Splash/Lobby Container + Three-Column Tactical Layout       │
└───────────────────────────────┬────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────────┐  ┌─────────────────┐  ┌────────────────────────┐
│   CSS Stylesheet  │  │  Game Engine JS │  │   UI Controller JS     │
│ • Faction themes  │  │ • Hex math &    │  │ • Splash, TopBar,      │
│ • Layout & HUD    │  │   exact LOS     │  │   Ship Systems SVG &   │
│ • Shield flicker  │  │ • Step 1/2/3    │  │   Combat Log DOM       │
│   & reduced motion│  │   state machine │  │ • Hides command btns   │
└───────────────────┘  │ • 0% passive    │  │   behind waiting card  │
                       │   healing check │  │ • MP3 Web Audio engine │
                       │ • AI & PeerJS   │  └───────────┬────────────┘
                       └────────┬────────┘              │
                                │                       │
                                ▼                       ▼
                       ┌─────────────────────────────────────────────┐
                       │         Native WebGL Tactical Board JS      │
                       │ • Raw WebGL programs & GLSL shaders         │
                       │   (Nebula, Black Hole, Beams, Torpedoes)    │
                       │ • 3D asteroids, shield arcs & spark pool    │
                       │ • Synchronous overlay clear when locked out │
                       │ • Pointer guard + on-map waiting HUD banner │
                       └─────────────────────────────────────────────┘
```

### Interactive Component & State Mapping
- **Game Engine Module**: Handles hex geometry, hazard generation & line-of-sight blocking, `submitShipOrder` (rejecting any side !== `currentPlannerSide(G)`), `executeTurnStep3` (explicit `Repair` -> simultaneous moves -> Phasers -> Torpedoes -> Hazards, zero passive healing), deterministic `computeMatchDigest`, blind AI planning, and PeerJS Host/Client messaging.
- **Native WebGL Board Module**: Compiles custom GLSL shaders on raw `WebGL2RenderingContext`/`WebGLRenderingContext`, uploads batched star/grid/ship/hazard/particle buffers, drives 60–120 FPS damped ship & camera motion, clears all movement hexes/arrows/cones/reticles synchronously when locked out, gates pointer interaction, and renders the top HUD waiting notice.
- **UI & Audio Controller Module**: Manages Splash/Lobby, TopBar, left Ship Systems schematic & gauges, right Command Orders (completely hiding pre-move controls behind the waiting card when locked out), Combat Log, and MP3 sound triggers.
