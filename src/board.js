import {
  HEX_RADIUS,
  SHIP_MARKERS,
  SHIP_SPECS,
  axialFromOffset,
  currentPlannerSide,
  getHazardAtHex,
  getWeaponByKind,
  headingToRotZ,
  inBoard,
  toWorldXY,
  worldXYToHex,
} from './engine.js';

const SHIELD_MARKER_TO_INDEX = {
  shield_fwd: 1,
  shield_stbd: 2,
  shield_aft: 3,
  shield_port: 4,
};

const SHIELD_QUADRANT_CENTER_ANGLES = {
  1: Math.PI / 2,
  2: 0,
  3: -Math.PI / 2,
  4: Math.PI,
};

function detectSoftwareGl() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function damp(current, target, lambda, dt) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`WebGL shader error: ${info}`);
  }
  return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(`WebGL link error: ${gl.getProgramInfoLog(prog)}`);
  }
  return prog;
}

function createRadialGlowCanvas(innerHex, outerHex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.22, innerHex);
  grad.addColorStop(0.55, outerHex);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

function createXMarkerCanvas(color, border) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.lineCap = 'round';
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(14, 14);
    ctx.lineTo(50, 50);
    ctx.moveTo(50, 14);
    ctx.lineTo(14, 50);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(50, 50);
  ctx.moveTo(50, 14);
  ctx.lineTo(14, 50);
  ctx.stroke();
  return c;
}

function createTextureFromSource(gl, source, flipY = true) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY ? 1 : 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return tex;
}

function loadImageTexture(gl, url) {
  const placeholder = document.createElement('canvas');
  placeholder.width = 2;
  placeholder.height = 2;
  const tex = createTextureFromSource(gl, placeholder, true);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  };
  img.src = url;
  return tex;
}

// ============================================================================
// GLSL Shaders (Pure Native WebGL — Zero Three.js)
// ============================================================================

const CAM_COMMON_VS = `
  uniform vec4 uCam; // x, y, halfW, halfH
  uniform float uFlip;
  vec2 worldToClip(vec2 wp) {
    vec2 n = vec2((wp.x - uCam.x) / uCam.z, (wp.y - uCam.y) / uCam.w);
    return n * uFlip;
  }
`;

const COLOR_VS = `
  attribute vec2 aPos;
  uniform vec4 uCam;
  uniform float uFlip;
  uniform vec2 uOffset;
  uniform float uRot;
  uniform vec2 uScale;
  void main() {
    float c = cos(uRot);
    float s = sin(uRot);
    vec2 p = aPos * uScale;
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + uOffset;
    vec2 n = vec2((rp.x - uCam.x) / uCam.z, (rp.y - uCam.y) / uCam.w) * uFlip;
    gl_Position = vec4(n, 0.0, 1.0);
  }
`;

const COLOR_FS = `
  precision mediump float;
  uniform vec4 uColor;
  void main() {
    gl_FragColor = uColor;
  }
`;

const TEX_VS = `
  attribute vec2 aPos;
  attribute vec2 aUv;
  uniform vec4 uCam;
  uniform float uFlip;
  uniform vec2 uOffset;
  uniform float uRot;
  uniform vec2 uScale;
  varying vec2 vUv;
  void main() {
    vUv = aUv;
    float c = cos(uRot);
    float s = sin(uRot);
    vec2 p = aPos * uScale;
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + uOffset;
    vec2 n = vec2((rp.x - uCam.x) / uCam.z, (rp.y - uCam.y) / uCam.w) * uFlip;
    gl_Position = vec4(n, 0.0, 1.0);
  }
`;

const TEX_FS = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform float uAlpha;
  uniform vec3 uTint;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.01) discard;
    gl_FragColor = vec4(tex.rgb * uTint, tex.a * uAlpha);
  }
`;

const POINTS_VS = `
  attribute vec2 aPos;
  attribute vec4 aColor;
  attribute float aSize;
  uniform vec4 uCam;
  uniform float uFlip;
  uniform float uPointScale;
  varying vec4 vColor;
  void main() {
    vColor = aColor;
    vec2 n = vec2((aPos.x - uCam.x) / uCam.z, (aPos.y - uCam.y) / uCam.w) * uFlip;
    gl_Position = vec4(n, 0.0, 1.0);
    gl_PointSize = aSize * uPointScale;
  }
`;

const POINTS_FS = `
  precision mediump float;
  uniform sampler2D uTex;
  uniform float uUseTex;
  varying vec4 vColor;
  void main() {
    if (vColor.a <= 0.005) discard;
    if (uUseTex > 0.5) {
      vec4 t = texture2D(uTex, gl_PointCoord);
      gl_FragColor = vec4(vColor.rgb * t.rgb, vColor.a * t.a);
    } else {
      vec2 d = gl_PointCoord - 0.5;
      float r = length(d) * 2.0;
      float soft = exp(-r * r * 3.2);
      if (soft < 0.02) discard;
      gl_FragColor = vec4(vColor.rgb, vColor.a * soft);
    }
  }
`;

const ROCK_VS = `
  attribute vec3 aPos;
  attribute vec3 aNormal;
  uniform vec4 uCam;
  uniform float uFlip;
  uniform vec3 uWorldOffset;
  uniform vec3 uEuler;
  varying vec3 vNormal;
  mat3 rotXYZ(vec3 e) {
    float cx = cos(e.x), sx = sin(e.x);
    float cy = cos(e.y), sy = sin(e.y);
    float cz = cos(e.z), sz = sin(e.z);
    mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
    mat3 ry = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
    mat3 rz = mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0);
    return rz * ry * rx;
  }
  void main() {
    mat3 m = rotXYZ(uEuler);
    vec3 rp = m * aPos + uWorldOffset;
    vNormal = normalize(m * aNormal);
    vec2 n = vec2((rp.x - uCam.x) / uCam.z, (rp.y - uCam.y) / uCam.w) * uFlip;
    gl_Position = vec4(n, -rp.z * 0.02, 1.0);
  }
`;

const ROCK_FS = `
  precision mediump float;
  uniform vec3 uRockColor;
  varying vec3 vNormal;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 keyDir = normalize(vec3(0.52, 0.65, 0.82));
    vec3 rimDir = normalize(vec3(-0.68, -0.5, 0.42));
    float key = max(0.0, dot(n, keyDir));
    float rim = max(0.0, dot(n, rimDir));
    vec3 col = uRockColor * (0.28 + key * 0.92) + vec3(0.24, 0.36, 0.62) * rim * 0.48 + vec3(0.06, 0.05, 0.04);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const FX_VS = `
  attribute vec2 aPos;
  attribute vec2 aUv;
  uniform vec4 uCam;
  uniform float uFlip;
  uniform vec2 uOffset;
  uniform float uRot;
  uniform vec2 uScale;
  varying vec2 vUv;
  varying vec2 vWorldPos;
  void main() {
    vUv = aUv;
    float c = cos(uRot);
    float s = sin(uRot);
    vec2 p = aPos * uScale;
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + uOffset;
    vWorldPos = rp;
    vec2 n = vec2((rp.x - uCam.x) / uCam.z, (rp.y - uCam.y) / uCam.w) * uFlip;
    gl_Position = vec4(n, 0.0, 1.0);
  }
`;

const FX_FS = `
  precision highp float;
  uniform int uMode; // 0=nebula, 1=blackhole, 2=beam, 3=torpedo, 4=shockwave
  uniform float uTime;
  uniform vec2 uCenter;
  uniform float uHexRadius;
  uniform float uProgress;
  uniform float uFade;
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;
  varying vec2 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    if (uMode == 0) {
      vec2 rel = vWorldPos - uCenter;
      float dist = length(rel) / max(0.001, uHexRadius);
      vec2 wp = rel * 0.42;
      float q = fbm(wp + vec2(uTime * 0.14, -uTime * 0.11));
      float r = fbm(wp + vec2(q * 1.75 - uTime * 0.18, q * 1.25 + uTime * 0.13));
      float wisp = fbm(wp * 1.7 - vec2(uTime * 0.09, uTime * 0.15));
      float gas = smoothstep(0.18, 0.88, r * 0.72 + wisp * 0.28);
      float density = mix(0.62, 1.0, smoothstep(2.68, 0.55, dist));
      vec3 teal = vec3(0.09, 0.86, 0.78);
      vec3 violet = vec3(0.73, 0.39, 0.98);
      vec3 coreGlow = vec3(0.84, 0.98, 1.0);
      vec3 col = mix(teal, violet, clamp(q * 1.15, 0.0, 1.0));
      col = mix(col, coreGlow, smoothstep(0.65, 0.94, r) * 0.42);
      float pulse = 0.88 + 0.12 * sin(uTime * 1.35 + dist * 0.6);
      float alpha = density * (0.18 + gas * 0.46) * pulse;
      gl_FragColor = vec4(col * (0.95 + gas * 0.55), clamp(alpha, 0.0, 0.85));
      return;
    }

    if (uMode == 1) {
      vec2 rel = vWorldPos - uCenter;
      float r = length(rel) / max(0.001, uHexRadius);
      if (r < 0.43) {
        gl_FragColor = vec4(0.006, 0.006, 0.016, 1.0);
        return;
      }
      float ang = atan(rel.y, rel.x);
      float spin = ang + 3.4 / (r + 0.22) - uTime * 2.85;
      float streaks = noise(vec2(r * 5.8 - uTime * 2.1, spin * 2.2));
      float spiralA = sin(spin * 3.0 + streaks * 3.2) * 0.5 + 0.5;
      float spiralB = sin(spin * 5.0 - r * 4.5 + uTime * 1.4) * 0.5 + 0.5;
      float spiral = spiralA * 0.65 + spiralB * 0.35;
      float photonRing = exp(-pow((r - 0.47) / 0.065, 2.0));
      float innerAccretion = exp(-pow((r - 0.72) / 0.34, 2.0));
      float outerBlendMask = smoothstep(2.08, 0.88, r);
      float coreShadowFade = smoothstep(0.43, 0.50, r);
      vec3 crimson = vec3(0.95, 0.22, 0.20);
      vec3 amber = vec3(1.0, 0.56, 0.16);
      vec3 violet = vec3(0.68, 0.34, 0.96);
      vec3 hotWhite = vec3(1.0, 0.95, 0.86);
      vec3 swirlCol = mix(violet, crimson, smoothstep(0.5, 1.4, r) * 0.6 + spiral * 0.4);
      swirlCol = mix(swirlCol, amber, clamp(spiral * 0.75 + innerAccretion * 0.35, 0.0, 1.0));
      swirlCol = mix(swirlCol, hotWhite, photonRing * 0.92);
      float swirlDensity = outerBlendMask * (0.28 + spiral * 0.58 + innerAccretion * 0.36);
      float alpha = (swirlDensity + photonRing * 1.15) * coreShadowFade;
      float pulse = 0.9 + 0.1 * sin(uTime * 2.6);
      gl_FragColor = vec4(swirlCol * (1.12 + photonRing * 0.75) * pulse, clamp(alpha, 0.0, 0.96));
      return;
    }

    if (uMode == 2) {
      if (vUv.x > uProgress) discard;
      float edgeDist = abs(vUv.y - 0.5) * 2.0;
      float core = exp(-edgeDist * edgeDist * 18.0);
      float aura = exp(-edgeDist * edgeDist * 2.8);
      float waveA = sin(vUv.x * 36.0 - uTime * 34.0) * 0.32;
      float waveB = sin(vUv.x * 36.0 - uTime * 34.0 + 3.14159) * 0.32;
      float helixA = exp(-pow((vUv.y - 0.5 - waveA) * 7.5, 2.0));
      float helixB = exp(-pow((vUv.y - 0.5 - waveB) * 7.5, 2.0));
      float surge = 0.84 + 0.16 * sin(vUv.x * 48.0 - uTime * 38.0);
      float tipGlow = smoothstep(uProgress - 0.16, uProgress, vUv.x) * 0.85;
      float energy = core * 1.15 + (helixA + helixB) * 0.38 + aura * 0.75 + tipGlow;
      vec3 col = mix(uOuterColor, uCoreColor, clamp(core * 1.2 + tipGlow * 0.6 + (helixA + helixB) * 0.25, 0.0, 1.0));
      float alpha = clamp(energy * surge * uFade, 0.0, 1.0);
      gl_FragColor = vec4(col * (1.45 + core * 1.15), alpha);
      return;
    }

    if (uMode == 3) {
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if (r > 1.0) discard;
      float ang = atan(p.y, p.x);
      float rotA = ang + uTime * 5.2;
      float rotB = ang - uTime * 3.1;
      float spikeA = pow(abs(cos(rotA * 2.0)), 14.0);
      float spikeB = pow(abs(cos(rotB * 3.0)), 18.0);
      float spikes = (spikeA * 0.85 + spikeB * 0.55) * exp(-r * 3.4);
      float core = exp(-r * r * 22.0);
      float halo = exp(-r * r * 4.2) * (0.85 + 0.15 * sin(uTime * 18.0));
      vec3 col = mix(uOuterColor, uCoreColor, clamp(core * 1.3 + spikes * 0.55, 0.0, 1.0));
      float alpha = clamp(core * 1.25 + halo * 0.85 + spikes * 0.95, 0.0, 1.0);
      gl_FragColor = vec4(col * (1.55 + core * 1.1), alpha);
      return;
    }

    // uMode == 4: Shockwave Ring
    vec2 sp = (vUv - 0.5) * 2.0;
    float sr = length(sp);
    if (sr > 1.0) discard;
    float ring = exp(-pow((sr - 0.76) / 0.14, 2.0));
    gl_FragColor = vec4(uCoreColor * 1.4, ring * uFade);
  }
`;

// ============================================================================
// Procedural Geometry Builders (Zero Three.js)
// ============================================================================

function makeHexFillTris(radius) {
  const arr = [];
  for (let k = 0; k < 6; k++) {
    const a0 = (60 * k * Math.PI) / 180;
    const a1 = (60 * (k + 1) * Math.PI) / 180;
    arr.push(0, 0, Math.cos(a0) * radius, Math.sin(a0) * radius, Math.cos(a1) * radius, Math.sin(a1) * radius);
  }
  return new Float32Array(arr);
}

function makeHexOutlineLines(radius) {
  const arr = [];
  for (let k = 0; k < 6; k++) {
    const a0 = (60 * k * Math.PI) / 180;
    const a1 = (60 * (k + 1) * Math.PI) / 180;
    arr.push(Math.cos(a0) * radius, Math.sin(a0) * radius, Math.cos(a1) * radius, Math.sin(a1) * radius);
  }
  return new Float32Array(arr);
}

function makeMergedHexClusterVerts(hexes, radius) {
  const pos = [];
  const uv = [];
  for (const h of hexes) {
    const [cx, cy] = toWorldXY(h.q, h.r);
    for (let k = 0; k < 6; k++) {
      const a0 = (60 * k * Math.PI) / 180;
      const a1 = (60 * (k + 1) * Math.PI) / 180;
      pos.push(cx, cy, cx + Math.cos(a0) * radius, cy + Math.sin(a0) * radius, cx + Math.cos(a1) * radius, cy + Math.sin(a1) * radius);
      uv.push(0.5, 0.5, 0.5 + Math.cos(a0) * 0.5, 0.5 + Math.sin(a0) * 0.5, 0.5 + Math.cos(a1) * 0.5, 0.5 + Math.sin(a1) * 0.5);
    }
  }
  return { pos: new Float32Array(pos), uv: new Float32Array(uv), count: pos.length / 2 };
}

function makeMoveMarkerTris(kind) {
  if (kind === 'H') {
    const arr = [];
    const r = 0.28;
    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4 + Math.PI / 8;
      const a1 = ((i + 1) * Math.PI) / 4 + Math.PI / 8;
      arr.push(0, 0, Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r);
    }
    return new Float32Array(arr);
  }
  if (kind === 'ROT_L' || kind === 'ROT_R') {
    return new Float32Array([
      0, 0.3, -0.22, -0.14, 0, -0.02,
      0, 0.3, 0, -0.02, 0.22, -0.14,
    ]);
  }
  return new Float32Array([
    0, 0.38, -0.28, -0.22, 0, -0.05,
    0, 0.38, 0, -0.05, 0.28, -0.22,
  ]);
}

function makeShieldArcLines(facingId) {
  const centerAngle = SHIELD_QUADRANT_CENTER_ANGLES[facingId] ?? Math.PI / 2;
  const span = Math.PI / 2 - 0.12;
  const steps = 18;
  const r = 1.44;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a0 = centerAngle - span * 0.5 + span * (i / steps);
    const a1 = centerAngle - span * 0.5 + span * ((i + 1) / steps);
    pts.push(Math.cos(a0) * r, Math.sin(a0) * r, Math.cos(a1) * r, Math.sin(a1) * r);
  }
  return new Float32Array(pts);
}

function makeShieldFlareTris(facingId) {
  const centerAngle = SHIELD_QUADRANT_CENTER_ANGLES[facingId] ?? Math.PI / 2;
  const span = Math.PI / 2 - 0.12;
  const steps = 18;
  const rIn = 1.36;
  const rOut = 1.54;
  const tris = [];
  for (let i = 0; i < steps; i++) {
    const a0 = centerAngle - span * 0.5 + span * (i / steps);
    const a1 = centerAngle - span * 0.5 + span * ((i + 1) / steps);
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    tris.push(c0 * rIn, s0 * rIn, c0 * rOut, s0 * rOut, c1 * rOut, s1 * rOut);
    tris.push(c0 * rIn, s0 * rIn, c1 * rOut, s1 * rOut, c1 * rIn, s1 * rIn);
  }
  return new Float32Array(tris);
}

function makeConeSectorTris(radius, centerAngle, halfCone, steps = 20) {
  const arr = [];
  const aStart = centerAngle - halfCone;
  for (let i = 0; i < steps; i++) {
    const a0 = aStart + (halfCone * 2 * i) / steps;
    const a1 = aStart + (halfCone * 2 * (i + 1)) / steps;
    arr.push(0, 0, Math.cos(a0) * radius, Math.sin(a0) * radius, Math.cos(a1) * radius, Math.sin(a1) * radius);
  }
  return new Float32Array(arr);
}

function makeRockGeometry(radius, seed) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const baseVerts = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  });
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  let s = Math.floor(seed * 99991) + 17;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s & 0xffff) / 0xffff;
  };
  const jitter = baseVerts.map((v) => {
    const f = radius * (0.72 + nextRand() * 0.56);
    return [v[0] * f, v[1] * f, v[2] * f];
  });

  const pos = [];
  const norm = [];
  for (const [ia, ib, ic] of faces) {
    const a = jitter[ia], b = jitter[ib], c = jitter[ic];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.max(1e-5, Math.hypot(nx, ny, nz));
    nx /= nl; ny /= nl; nz /= nl;
    pos.push(...a, ...b, ...c);
    norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }
  return { pos: new Float32Array(pos), norm: new Float32Array(norm), count: faces.length * 3 };
}

function rgbFromHex(hex) {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

// ============================================================================
// Native WebGL Tactical Board Controller
// ============================================================================

export function createTacticalBoard(container, callbacks) {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  container.appendChild(canvas);

  const hoverBanner = document.createElement('div');
  hoverBanner.className = 'board-hud-pill hidden';
  container.appendChild(hoverBanner);

  const lockBanner = document.createElement('div');
  lockBanner.className = 'board-lock-banner hidden';
  container.appendChild(lockBanner);

  const isSoftwareGl = detectSoftwareGl();
  const gl =
    canvas.getContext('webgl2', { alpha: false, antialias: !isSoftwareGl, powerPreference: 'high-performance' }) ||
    canvas.getContext('webgl', { alpha: false, antialias: !isSoftwareGl, powerPreference: 'high-performance' });

  if (!gl) {
    lockBanner.textContent = 'WebGL is unavailable in this browser.';
    lockBanner.classList.remove('hidden');
    return {
      update() {},
      pushEvents() {},
      requestFit() {},
      destroy() {
        canvas.remove();
        hoverBanner.remove();
        lockBanner.remove();
      },
    };
  }

  // Compile native GLSL programs
  const progColor = createProgram(gl, COLOR_VS, COLOR_FS);
  const progTex = createProgram(gl, TEX_VS, TEX_FS);
  const progPoints = createProgram(gl, POINTS_VS, POINTS_FS);
  const progRock = createProgram(gl, ROCK_VS, ROCK_FS);
  const progFX = createProgram(gl, FX_VS, FX_FS);

  const locColor = {
    aPos: gl.getAttribLocation(progColor, 'aPos'),
    uCam: gl.getUniformLocation(progColor, 'uCam'),
    uFlip: gl.getUniformLocation(progColor, 'uFlip'),
    uOffset: gl.getUniformLocation(progColor, 'uOffset'),
    uRot: gl.getUniformLocation(progColor, 'uRot'),
    uScale: gl.getUniformLocation(progColor, 'uScale'),
    uColor: gl.getUniformLocation(progColor, 'uColor'),
  };

  const locTex = {
    aPos: gl.getAttribLocation(progTex, 'aPos'),
    aUv: gl.getAttribLocation(progTex, 'aUv'),
    uCam: gl.getUniformLocation(progTex, 'uCam'),
    uFlip: gl.getUniformLocation(progTex, 'uFlip'),
    uOffset: gl.getUniformLocation(progTex, 'uOffset'),
    uRot: gl.getUniformLocation(progTex, 'uRot'),
    uScale: gl.getUniformLocation(progTex, 'uScale'),
    uTex: gl.getUniformLocation(progTex, 'uTex'),
    uAlpha: gl.getUniformLocation(progTex, 'uAlpha'),
    uTint: gl.getUniformLocation(progTex, 'uTint'),
  };

  const locPoints = {
    aPos: gl.getAttribLocation(progPoints, 'aPos'),
    aColor: gl.getAttribLocation(progPoints, 'aColor'),
    aSize: gl.getAttribLocation(progPoints, 'aSize'),
    uCam: gl.getUniformLocation(progPoints, 'uCam'),
    uFlip: gl.getUniformLocation(progPoints, 'uFlip'),
    uPointScale: gl.getUniformLocation(progPoints, 'uPointScale'),
    uTex: gl.getUniformLocation(progPoints, 'uTex'),
    uUseTex: gl.getUniformLocation(progPoints, 'uUseTex'),
  };

  const locRock = {
    aPos: gl.getAttribLocation(progRock, 'aPos'),
    aNormal: gl.getAttribLocation(progRock, 'aNormal'),
    uCam: gl.getUniformLocation(progRock, 'uCam'),
    uFlip: gl.getUniformLocation(progRock, 'uFlip'),
    uWorldOffset: gl.getUniformLocation(progRock, 'uWorldOffset'),
    uEuler: gl.getUniformLocation(progRock, 'uEuler'),
    uRockColor: gl.getUniformLocation(progRock, 'uRockColor'),
  };

  const locFX = {
    aPos: gl.getAttribLocation(progFX, 'aPos'),
    aUv: gl.getAttribLocation(progFX, 'aUv'),
    uCam: gl.getUniformLocation(progFX, 'uCam'),
    uFlip: gl.getUniformLocation(progFX, 'uFlip'),
    uOffset: gl.getUniformLocation(progFX, 'uOffset'),
    uRot: gl.getUniformLocation(progFX, 'uRot'),
    uScale: gl.getUniformLocation(progFX, 'uScale'),
    uMode: gl.getUniformLocation(progFX, 'uMode'),
    uTime: gl.getUniformLocation(progFX, 'uTime'),
    uCenter: gl.getUniformLocation(progFX, 'uCenter'),
    uHexRadius: gl.getUniformLocation(progFX, 'uHexRadius'),
    uProgress: gl.getUniformLocation(progFX, 'uProgress'),
    uFade: gl.getUniformLocation(progFX, 'uFade'),
    uCoreColor: gl.getUniformLocation(progFX, 'uCoreColor'),
    uOuterColor: gl.getUniformLocation(progFX, 'uOuterColor'),
  };

  // Textures
  const fedTex = loadImageTexture(gl, SHIP_SPECS.constitution.img);
  const kliTex = loadImageTexture(gl, SHIP_SPECS.d7m.img);
  const sparkTex = createTextureFromSource(gl, createRadialGlowCanvas('#ffffff', 'rgba(255,255,255,0.2)'), false);
  const redGlowTex = createTextureFromSource(gl, createRadialGlowCanvas('#ff8c32', 'rgba(255,50,10,0.35)'), false);
  const greenGlowTex = createTextureFromSource(gl, createRadialGlowCanvas('#6ee7b7', 'rgba(0,210,90,0.35)'), false);
  const redXTex = createTextureFromSource(gl, createXMarkerCanvas('#ef4444'), true);
  const yellowXTex = createTextureFromSource(gl, createXMarkerCanvas('#facc15'), true);
  const blackXTex = createTextureFromSource(gl, createXMarkerCanvas('#090d16', '#f8fafc'), true);

  function makeBuf(data, usage = gl.STATIC_DRAW) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return b;
  }

  // Static shared geometry buffers
  const unitQuadPos = makeBuf(new Float32Array([
    -0.5, -0.5, 0.5, -0.5, 0.5, 0.5,
    -0.5, -0.5, 0.5, 0.5, -0.5, 0.5,
  ]));
  const unitQuadUv = makeBuf(new Float32Array([
    0, 0, 1, 0, 1, 1,
    0, 0, 1, 1, 0, 1,
  ]));

  const hexFillBuf = makeBuf(makeHexFillTris(HEX_RADIUS * 0.96));
  const hexOutline93Buf = makeBuf(makeHexOutlineLines(HEX_RADIUS * 0.93));
  const hexOutline94Buf = makeBuf(makeHexOutlineLines(HEX_RADIUS * 0.94));
  const hexOutline95Buf = makeBuf(makeHexOutlineLines(HEX_RADIUS * 0.95));
  const hexOutline96Buf = makeBuf(makeHexOutlineLines(HEX_RADIUS * 0.96));
  const hexOutline97Buf = makeBuf(makeHexOutlineLines(HEX_RADIUS * 0.97));

  const moveMarkerMoveBuf = makeBuf(makeMoveMarkerTris('MOVE_0'));
  const moveMarkerRotBuf = makeBuf(makeMoveMarkerTris('ROT_L'));
  const moveMarkerHoldBuf = makeBuf(makeMoveMarkerTris('H'));
  const headingArrowBuf = makeBuf(new Float32Array([0, 1.38, -0.14, 1.18, 0.14, 1.18]));

  const shieldArcBufs = [null, ...[1, 2, 3, 4].map((i) => makeBuf(makeShieldArcLines(i)))];
  const shieldFlareBufs = [null, ...[1, 2, 3, 4].map((i) => makeBuf(makeShieldFlareTris(i)))];

  const coneLen = HEX_RADIUS * 8.6;
  const coneHalf = Math.PI / 4;
  const coneFwdBuf = makeBuf(makeConeSectorTris(coneLen, Math.PI / 2, coneHalf));
  const coneAftBuf = makeBuf(makeConeSectorTris(coneLen, -Math.PI / 2, coneHalf));
  const coneFwdRayBuf = makeBuf(new Float32Array([
    Math.cos(Math.PI / 2 - coneHalf) * coneLen, Math.sin(Math.PI / 2 - coneHalf) * coneLen, 0, 0,
    0, 0, Math.cos(Math.PI / 2 + coneHalf) * coneLen, Math.sin(Math.PI / 2 + coneHalf) * coneLen,
  ]));
  const coneAftRayBuf = makeBuf(new Float32Array([
    Math.cos(-Math.PI / 2 - coneHalf) * coneLen, Math.sin(-Math.PI / 2 - coneHalf) * coneLen, 0, 0,
    0, 0, Math.cos(-Math.PI / 2 + coneHalf) * coneLen, Math.sin(-Math.PI / 2 + coneHalf) * coneLen,
  ]));

  // Deep-space starfield (1400 stars)
  const STAR_COUNT = 1400;
  const starPosArr = new Float32Array(STAR_COUNT * 2);
  const starColArr = new Float32Array(STAR_COUNT * 4);
  const starSizeArr = new Float32Array(STAR_COUNT);
  for (let i = 0; i < STAR_COUNT; i++) {
    starPosArr[i * 2] = (Math.random() - 0.5) * 420 + 45;
    starPosArr[i * 2 + 1] = (Math.random() - 0.5) * 420 - 45;
    const tint = 0.45 + Math.random() * 0.55;
    const blueBias = 0.7 + Math.random() * 0.3;
    starColArr[i * 4] = tint * 0.85;
    starColArr[i * 4 + 1] = tint * 0.92;
    starColArr[i * 4 + 2] = Math.min(1, tint * blueBias * 1.15);
    starColArr[i * 4 + 3] = 0.75 + Math.random() * 0.25;
    starSizeArr[i] = 1.6 + Math.random() * 1.8;
  }
  const starPosBuf = makeBuf(starPosArr);
  const starColBuf = makeBuf(starColArr);
  const starSizeBuf = makeBuf(starSizeArr);

  // Zero-allocation swap-remove spark pool
  const MAX_SPARKS = 1400;
  const sparkX = new Float32Array(MAX_SPARKS);
  const sparkY = new Float32Array(MAX_SPARKS);
  const sparkVx = new Float32Array(MAX_SPARKS);
  const sparkVy = new Float32Array(MAX_SPARKS);
  const sparkLife = new Float32Array(MAX_SPARKS);
  const sparkMaxLife = new Float32Array(MAX_SPARKS);
  const sparkR = new Float32Array(MAX_SPARKS);
  const sparkG = new Float32Array(MAX_SPARKS);
  const sparkB = new Float32Array(MAX_SPARKS);
  const sparkPosOut = new Float32Array(MAX_SPARKS * 2);
  const sparkColOut = new Float32Array(MAX_SPARKS * 4);
  const sparkSizeOut = new Float32Array(MAX_SPARKS);
  sparkSizeOut.fill(10);
  let sparkCount = 0;
  let sparkCursor = 0;
  const sparkPosBuf = makeBuf(sparkPosOut, gl.DYNAMIC_DRAW);
  const sparkColBuf = makeBuf(sparkColOut, gl.DYNAMIC_DRAW);
  const sparkSizeBuf = makeBuf(sparkSizeOut);

  function spawnSparks(x, y, count, r, g, b, speedMin, speedMax, lifeMin, lifeMax) {
    for (let i = 0; i < count; i++) {
      let idx;
      if (sparkCount < MAX_SPARKS) idx = sparkCount++;
      else {
        idx = sparkCursor;
        sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      }
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin);
      sparkX[idx] = x;
      sparkY[idx] = y;
      sparkVx[idx] = Math.cos(ang) * spd;
      sparkVy[idx] = Math.sin(ang) * spd;
      sparkLife[idx] = maxLife;
      sparkMaxLife[idx] = maxLife;
      sparkR[idx] = r;
      sparkG[idx] = g;
      sparkB[idx] = b;
    }
  }

  // Mutable state & dynamic buffers
  let props = {
    game: null,
    selectedShipId: null,
    planningShipId: null,
    planningMode: 'move',
    planningMoveId: 'H',
    planningWeaponKind: 'beam',
    planningLegals: [],
    planningTargetId: null,
    viewerSide: 1,
    controlledSide: null,
    matchMode: 'ai',
  };

  const camState = {
    x: 0, y: 0, halfH: 24,
    targetX: 0, targetY: 0, targetHalfH: 24,
    lastBoardKey: '',
  };

  let gridBuf = null;
  let gridVertCount = 0;
  function rebuildHexGrid(cols, rows) {
    const verts = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const [q, r] = axialFromOffset(col, row);
        const [cx, cy] = toWorldXY(q, r);
        for (let k = 0; k < 6; k++) {
          const a0 = (60 * k * Math.PI) / 180;
          const a1 = (60 * (k + 1) * Math.PI) / 180;
          verts.push(cx + Math.cos(a0) * HEX_RADIUS, cy + Math.sin(a0) * HEX_RADIUS);
          verts.push(cx + Math.cos(a1) * HEX_RADIUS, cy + Math.sin(a1) * HEX_RADIUS);
        }
      }
    }
    if (gridBuf) gl.deleteBuffer(gridBuf);
    gridVertCount = verts.length / 2;
    gridBuf = makeBuf(new Float32Array(verts));
  }

  function computeBoardBounds(cols, rows) {
    const [minX, maxY] = toWorldXY(...axialFromOffset(0, 0));
    const [maxX, minY] = toWorldXY(...axialFromOffset(cols - 1, rows - 1));
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const spanX = Math.abs(maxX - minX) + HEX_RADIUS * 2.6;
    const spanY = Math.abs(maxY - minY) + HEX_RADIUS * 2.6;
    return { cx, cy, spanX, spanY };
  }

  function fitCameraToBoard(instant = false) {
    if (!props.game) return;
    const { cols, rows } = props.game;
    const bounds = computeBoardBounds(cols, rows);
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    const aspect = w / Math.max(1, h);
    const needHalfH = Math.max(bounds.spanY * 0.52, (bounds.spanX * 0.52) / Math.max(0.4, aspect));
    camState.targetX = bounds.cx;
    camState.targetY = bounds.cy;
    camState.targetHalfH = needHalfH;
    if (instant) {
      camState.x = bounds.cx;
      camState.y = bounds.cy;
      camState.halfH = needHalfH;
    }
  }

  // Hazards buffers
  const hazardData = {
    lastSig: '',
    nebCenter: [0, 0],
    nebPosBuf: null,
    nebUvBuf: null,
    nebCount: 0,
    nebHexCenters: [],
    nebMotes: [],
    nebMotePosArr: null,
    nebMoteColArr: null,
    nebMoteSizeArr: null,
    nebMotePosBuf: null,
    nebMoteColBuf: null,
    nebMoteSizeBuf: null,
    bhCenter: [0, 0],
    bhPosBuf: null,
    bhUvBuf: null,
    bhCount: 0,
    bhRingCenters: [],
    bhInfall: [],
    bhInfallPosArr: null,
    bhInfallColArr: null,
    bhInfallSizeArr: null,
    bhInfallPosBuf: null,
    bhInfallColBuf: null,
    bhInfallSizeBuf: null,
    asteroidHexCenters: [],
    rocks: [],
    dustPosBuf: null,
    dustColBuf: null,
    dustSizeBuf: null,
    dustCount: 0,
  };

  function disposeHazardBuffers() {
    [
      hazardData.nebPosBuf, hazardData.nebUvBuf,
      hazardData.nebMotePosBuf, hazardData.nebMoteColBuf, hazardData.nebMoteSizeBuf,
      hazardData.bhPosBuf, hazardData.bhUvBuf,
      hazardData.bhInfallPosBuf, hazardData.bhInfallColBuf, hazardData.bhInfallSizeBuf,
      hazardData.dustPosBuf, hazardData.dustColBuf, hazardData.dustSizeBuf,
    ].forEach((b) => { if (b) gl.deleteBuffer(b); });
    for (const rk of hazardData.rocks) {
      gl.deleteBuffer(rk.posBuf);
      gl.deleteBuffer(rk.normBuf);
    }
    hazardData.rocks = [];
    hazardData.nebHexCenters = [];
    hazardData.nebMotes = [];
    hazardData.bhRingCenters = [];
    hazardData.bhInfall = [];
    hazardData.asteroidHexCenters = [];
    hazardData.dustCount = 0;
  }

  function rebuildHazards(hazards) {
    disposeHazardBuffers();
    if (!hazards) return;

    const [ncx, ncy] = toWorldXY(hazards.nebula.center.q, hazards.nebula.center.r);
    hazardData.nebCenter = [ncx, ncy];
    const neb = makeMergedHexClusterVerts(hazards.nebula.hexes, HEX_RADIUS * 0.992);
    hazardData.nebPosBuf = makeBuf(neb.pos);
    hazardData.nebUvBuf = makeBuf(neb.uv);
    hazardData.nebCount = neb.count;
    hazardData.nebHexCenters = hazards.nebula.hexes.map((h) => toWorldXY(h.q, h.r));

    const moteCount = 48;
    const mPos = new Float32Array(moteCount * 2);
    const mCol = new Float32Array(moteCount * 4);
    const mSz = new Float32Array(moteCount);
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * Math.PI * 2 + Math.random() * 0.25;
      const r = HEX_RADIUS * (0.35 + Math.random() * 2.1);
      mPos[i * 2] = ncx + Math.cos(a) * r;
      mPos[i * 2 + 1] = ncy + Math.sin(a) * r;
      mCol[i * 4] = 0.37; mCol[i * 4 + 1] = 0.92; mCol[i * 4 + 2] = 0.83; mCol[i * 4 + 3] = 0.72;
      mSz[i] = 7.5;
      hazardData.nebMotes.push({ cx: ncx, cy: ncy, r, a, sp: (i % 2 === 0 ? 1 : -1) * (0.16 + Math.random() * 0.14) });
    }
    hazardData.nebMotePosArr = mPos;
    hazardData.nebMotePosBuf = makeBuf(mPos, gl.DYNAMIC_DRAW);
    hazardData.nebMoteColBuf = makeBuf(mCol);
    hazardData.nebMoteSizeBuf = makeBuf(mSz);

    const rockPalette = [0x8b8178, 0x625a54, 0x9c8974, 0x73695f];
    const dustPos = [];
    const dustCol = [];
    const dustSz = [];
    hazards.asteroids.forEach((field, fIdx) => {
      field.hexes.forEach((h, hIdx) => {
        const [wx, wy] = toWorldXY(h.q, h.r);
        hazardData.asteroidHexCenters.push([wx, wy]);
        for (let k = 0; k < 5; k++) {
          const seed = (h.seed ?? 0.5) * 1.9 + fIdx * 0.43 + hIdx * 0.71 + k * 0.29;
          const radius = k === 0 ? 0.44 : 0.21 + ((k * 37) % 10) * 0.018;
          const angle = (k / 5) * Math.PI * 2 + seed * 3.1;
          const dist = k === 0 ? 0.1 : 0.5 + ((k * 19) % 10) * 0.038;
          const bx = wx + Math.cos(angle) * dist;
          const by = wy + Math.sin(angle) * dist;
          const bz = 0.24 + (k % 3) * 0.14;
          const geo = makeRockGeometry(radius, seed);
          hazardData.rocks.push({
            posBuf: makeBuf(geo.pos),
            normBuf: makeBuf(geo.norm),
            count: geo.count,
            color: rgbFromHex(rockPalette[(hIdx + k) % rockPalette.length]),
            bx, by, bz,
            rx: seed * 4, ry: seed * 2.5, rz: seed * 6,
            rxSp: (k % 2 === 0 ? 1 : -1) * (0.2 + (k % 3) * 0.09),
            rySp: (k % 3 === 0 ? -1 : 1) * (0.24 + (hIdx % 2) * 0.1),
            rzSp: (k % 2 === 0 ? -1 : 1) * (0.16 + (k % 4) * 0.06),
            bobPhase: seed * Math.PI * 2,
          });
        }
        for (let d = 0; d < 10; d++) {
          const ang = (d / 10) * Math.PI * 2 + (h.seed ?? 0.3) * 5.0;
          const rad = HEX_RADIUS * (0.25 + ((d * 17) % 10) * 0.075);
          dustPos.push(wx + Math.cos(ang) * rad, wy + Math.sin(ang) * rad);
          dustCol.push(0.84, 0.83, 0.82, 0.5);
          dustSz.push(4.5);
        }
      });
    });

    if (dustPos.length > 0) {
      hazardData.dustCount = dustPos.length / 2;
      hazardData.dustPosBuf = makeBuf(new Float32Array(dustPos));
      hazardData.dustColBuf = makeBuf(new Float32Array(dustCol));
      hazardData.dustSizeBuf = makeBuf(new Float32Array(dustSz));
    }

    const [bhx, bhy] = toWorldXY(hazards.blackHole.center.q, hazards.blackHole.center.r);
    hazardData.bhCenter = [bhx, bhy];
    const bh = makeMergedHexClusterVerts([hazards.blackHole.center, ...hazards.blackHole.ring], HEX_RADIUS * 0.992);
    hazardData.bhPosBuf = makeBuf(bh.pos);
    hazardData.bhUvBuf = makeBuf(bh.uv);
    hazardData.bhCount = bh.count;
    hazardData.bhRingCenters = hazards.blackHole.ring.map((h) => toWorldXY(h.q, h.r));

    const infCount = 48;
    const iPos = new Float32Array(infCount * 2);
    const iCol = new Float32Array(infCount * 4);
    const iSz = new Float32Array(infCount);
    for (let i = 0; i < infCount; i++) {
      const angle = (i / infCount) * Math.PI * 2 + Math.random() * 0.4;
      const radius = HEX_RADIUS * (0.48 + Math.random() * 1.45);
      iPos[i * 2] = bhx + Math.cos(angle) * radius;
      iPos[i * 2 + 1] = bhy + Math.sin(angle) * radius;
      iCol[i * 4] = 0.99; iCol[i * 4 + 1] = 0.73; iCol[i * 4 + 2] = 0.45; iCol[i * 4 + 3] = 0.88;
      iSz[i] = 7.2;
      hazardData.bhInfall.push({ angle, radius, speed: 0.48 + Math.random() * 0.62, angVel: 2.3 + Math.random() * 1.9 });
    }
    hazardData.bhInfallPosArr = iPos;
    hazardData.bhInfallPosBuf = makeBuf(iPos, gl.DYNAMIC_DRAW);
    hazardData.bhInfallColBuf = makeBuf(iCol);
    hazardData.bhInfallSizeBuf = makeBuf(iSz);
  }

  // Combat timeline & ship interpolation caches
  const eventQueue = [];
  let activeMoveAnims = [];
  let activeStep = null;
  let isPlaying = false;
  const visualPos = {};
  const visualShipState = {};
  const shieldHitFlash = {};
  const beams = [];
  const torpedoes = [];
  const shockwaves = [];

  // Planning overlay state (synchronized immediately on update & cleared strictly when locked out)
  let overlayTiles = [];
  let moveTargets = [];
  let overlayShowCones = false;
  let overlayConeShip = null;
  let overlayTargetLock = null;
  let hoveredMoveId = null;
  let hoveredHex = null;
  let lastOverlaySig = '';
  let lastHoverLabel = null;
  let lastLockBannerText = '';

  function publishHoverLabel(text) {
    if (text === lastHoverLabel) return;
    lastHoverLabel = text;
    if (text) {
      hoverBanner.textContent = text;
      hoverBanner.classList.remove('hidden');
    } else {
      hoverBanner.classList.add('hidden');
    }
  }

  function updateLockBanner() {
    const g = props.game;
    const ctrlSide = props.controlledSide;
    const activeSide = g ? currentPlannerSide(g) : null;
    let text = '';
    if (g && isPlaying) {
      text = `Turn ${g.turn} · Step 3: Executing Maneuvers & Weapons`;
    } else if (g && g.phase === 'plan' && ctrlSide !== null && activeSide !== null && activeSide !== ctrlSide) {
      const faction = activeSide === 1 ? 'Federation' : 'Klingon';
      const who =
        props.matchMode === 'pvp_guest'
          ? `Host (${faction})`
          : props.matchMode === 'pvp_host'
            ? `Challenger (${faction})`
            : `${faction} Commander`;
      text = `Step ${g.plannerStep} · Map Locked — Waiting for ${who} to select commands`;
    }
    if (text === lastLockBannerText) return;
    lastLockBannerText = text;
    if (text) {
      lockBanner.textContent = text;
      lockBanner.classList.remove('hidden');
    } else {
      lockBanner.classList.add('hidden');
    }
  }

  function isOverlayAllowed() {
    const g = props.game;
    if (!g || isPlaying || g.phase !== 'plan') return { canAct: false, canMove: false, planShip: null };
    const planShip = props.planningShipId ? g.ships.find((s) => s.id === props.planningShipId) : null;
    const activeSide = currentPlannerSide(g);
    const canAct =
      !!planShip &&
      !planShip.isAI &&
      !planShip.submitted &&
      activeSide !== null &&
      planShip.side === activeSide &&
      (props.controlledSide === null || activeSide === props.controlledSide);
    return {
      canAct,
      canMove: canAct && props.planningMode === 'move',
      planShip,
    };
  }

  function syncOverlays() {
    const g = props.game;
    if (!g) return;
    const activeSide = currentPlannerSide(g);
    const { canAct, canMove, planShip } = isOverlayAllowed();

    const legals = canMove ? (props.planningLegals || []) : [];
    let legalsKey = '';
    for (let i = 0; i < legals.length; i++) {
      const m = legals[i];
      legalsKey += `${m.id}:${m.q},${m.r},${m.h};`;
    }
    let shipsKey = '';
    for (let i = 0; i < g.ships.length; i++) {
      const s = g.ships[i];
      shipsKey += `${s.id}:${s.submitted ? 1 : 0}:${s.q},${s.r},${s.h};`;
    }
    const sig = `${g.phase}|${g.turn}|${g.plannerStep}|${activeSide ?? ''}|${props.controlledSide ?? ''}|${isPlaying ? 1 : 0}|${props.planningShipId ?? ''}|${props.planningMode}|${props.planningMoveId}|${props.planningWeaponKind}|${props.planningTargetId ?? ''}|${canAct ? 1 : 0}|${canMove ? 1 : 0}|${legalsKey}|${shipsKey}`;
    if (sig === lastOverlaySig) return;
    lastOverlaySig = sig;

    overlayTiles = [];
    moveTargets = [];
    overlayShowCones = false;
    overlayConeShip = null;
    overlayTargetLock = null;
    hoveredMoveId = null;

    if (!canAct) {
      publishHoverLabel(null);
      return;
    }

    if (props.planningMode === 'shoot' && props.planningWeaponKind === 'missile' && planShip && !planShip.dead) {
      const [sx, sy] = toWorldXY(planShip.q, planShip.r);
      overlayShowCones = true;
      overlayConeShip = { x: sx, y: sy, rot: headingToRotZ(planShip.h) };
    }

    if (props.planningMode === 'shoot' && props.planningTargetId) {
      const tShip = g.ships.find((s) => s.id === props.planningTargetId);
      if (tShip && !tShip.dead) {
        const [tx, ty] = toWorldXY(tShip.q, tShip.r);
        overlayTargetLock = [tx, ty];
      }
    }

    if (!canMove || !planShip) return;

    const filledKeys = new Set();
    for (const m of legals) {
      const k = `${m.q},${m.r}`;
      if (filledKeys.has(k)) continue;
      filledKeys.add(k);
      const [wx, wy] = toWorldXY(m.q, m.r);
      const isCurrent = m.q === planShip.q && m.r === planShip.r;
      const isChosen = m.id === props.planningMoveId && m.id.startsWith('MOVE_');
      const hz = getHazardAtHex(g.hazards, m.q, m.r);
      const tileHex = isChosen
        ? 0x22c55e
        : isCurrent
          ? 0x1e293b
          : hz === 'black_hole_core'
            ? 0xef4444
            : hz === 'black_hole_ring'
              ? 0xf97316
              : hz === 'nebula'
                ? 0xa855f7
                : 0x38bdf8;
      const outlineHex = isChosen ? 0x4ade80 : isCurrent ? 0x64748b : tileHex;
      overlayTiles.push({
        wx, wy,
        fillRgb: rgbFromHex(tileHex),
        fillAlpha: isChosen ? 0.3 : isCurrent ? 0.2 : hz === 'black_hole_core' ? 0.28 : 0.14,
        outlineRgb: rgbFromHex(outlineHex),
        outlineAlpha: isChosen ? 0.95 : isCurrent ? 0.55 : 0.65,
      });
    }

    const rot0 = headingToRotZ(planShip.h);
    const fwdX = -Math.sin(rot0);
    const fwdY = Math.cos(rot0);
    const rightX = Math.cos(rot0);
    const rightY = Math.sin(rot0);

    for (const m of legals) {
      const [hx, hy] = toWorldXY(m.q, m.r);
      let mx = hx;
      let my = hy;
      let radius = 1.15;
      if (m.id === 'ROT_L') {
        mx = hx - rightX * 1.05;
        my = hy - rightY * 1.05;
        radius = 0.56;
      } else if (m.id === 'ROT_R') {
        mx = hx + rightX * 1.05;
        my = hy + rightY * 1.05;
        radius = 0.56;
      } else if (m.id === 'H') {
        mx = hx - fwdX * 1.08;
        my = hy - fwdY * 1.08;
        radius = 0.56;
      }
      moveTargets.push({
        move: m,
        wx: mx,
        wy: my,
        radius,
        rot: headingToRotZ(m.h),
      });
    }
  }

  function snapshotVisualState(ship) {
    const beam = getWeaponByKind(ship, 'beam');
    const missile = getWeaponByKind(ship, 'missile');
    return {
      dead: ship.dead,
      hull: ship.hull,
      shields: ship.shields,
      shieldHps: ship.partHp.shields.slice(0, 5),
      sgStatus: ship.sgStatus.slice(0, 5),
      warpPort: ship.engines.warpPort,
      warpStbd: ship.engines.warpStbd,
      impulse: ship.engines.impulse,
      sensorStatus: ship.sensorStatus,
      beamStatus: beam?.status ?? 'ok',
      missileStatus: missile?.status ?? 'ok',
    };
  }

  function applyImpactVisuals(targetShipId, shieldSide, shieldAbsorbed, hullPen) {
    const vs = visualShipState[targetShipId];
    if (!vs) return;
    if (shieldAbsorbed > 0 && shieldSide >= 1 && shieldSide <= 4) {
      const nextShd = Math.max(0, (vs.shieldHps[shieldSide] ?? 0) - shieldAbsorbed);
      vs.shieldHps[shieldSide] = nextShd;
      vs.sgStatus[shieldSide] = nextShd <= 0 ? 'destroyed' : 'damaged';
      let total = 0;
      for (let s = 1; s <= 4; s++) total += vs.shieldHps[s] ?? 0;
      vs.shields = total;
    }
    if (hullPen > 0) {
      vs.hull = Math.max(0, vs.hull - hullPen);
    }
  }

  function launchWeaponFX(ev, nowSec) {
    const fromPos = visualPos[ev.fromId];
    const toPos = visualPos[ev.toId];
    if (!fromPos || !toPos) return;

    let sx = fromPos.x, sy = fromPos.y;
    let ex = toPos.x, ey = toPos.y;
    const dx = ex - sx, dy = ey - sy;
    const len = Math.max(0.001, Math.hypot(dx, dy));

    if (ev.weaponKind === 'beam') {
      sx += (dx / len) * 0.48;
      sy += (dy / len) * 0.48;
    }
    if (!ev.hit) {
      const ndx = dx / len, ndy = dy / len;
      const px = -ndy, py = ndx;
      const side = Math.random() > 0.5 ? 1 : -1;
      ex += ndx * 0.9 + px * side * 0.85;
      ey += ndy * 0.9 + py * side * 0.85;
    }

    const isFed = ev.fromFaction === 'UFP';
    if (ev.weaponKind === 'beam') {
      const coreRgb = isFed ? [1.0, 0.957, 0.871] : [0.82, 0.98, 0.9];
      const outerRgb = isFed ? [1.0, 0.302, 0.094] : [0.0, 0.902, 0.463];
      beams.push({
        sx, sy, ex, ey,
        mx: (sx + ex) * 0.5, my: (sy + ey) * 0.5,
        dist: Math.hypot(ex - sx, ey - sy),
        rot: Math.atan2(ey - sy, ex - sx),
        coreRgb, outerRgb,
        isFed,
        t0: nowSec,
        duration: 0.78,
        hit: ev.hit,
        shieldSide: ev.shieldSide,
        shieldAbsorbed: ev.shieldAbsorbed,
        targetShipId: ev.toId,
        hullPen: ev.hullPenetrated,
        impactSpawned: false,
      });
      shockwaves.push({ x: sx, y: sy, rgb: isFed ? rgbFromHex(0xff7b36) : rgbFromHex(0x10b981), t0: nowSec, duration: 0.32, maxScale: 0.55 });
      spawnSparks(sx, sy, 10, isFed ? 1.0 : 0.25, isFed ? 0.6 : 0.95, isFed ? 0.2 : 0.5, 0.35, 1.4, 0.18, 0.38);
    } else {
      const colHex = isFed ? 0xff6a2b : 0x00e676;
      const rgb = rgbFromHex(colHex);
      shockwaves.push({ x: sx, y: sy, rgb, t0: nowSec, duration: 0.35, maxScale: 0.65 });
      torpedoes.push({
        sx, sy, ex, ey,
        x: sx, y: sy,
        isFed,
        rgb,
        coreRgb: isFed ? [1.0, 0.973, 0.922] : [0.82, 0.98, 0.9],
        outerRgb: isFed ? [1.0, 0.353, 0.122] : [0.0, 0.902, 0.463],
        t0: nowSec,
        duration: 0.72,
        hit: ev.hit,
        shieldSide: ev.shieldSide,
        shieldAbsorbed: ev.shieldAbsorbed,
        targetShipId: ev.toId,
        hullPen: ev.hullPenetrated,
        trailTimer: 0,
      });
    }
  }

  // Pointer & wheel controls
  let drag = null;

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    const halfW = camState.halfH * (rect.width / Math.max(1, rect.height));
    const flipped = props.viewerSide === 2;
    const wx = flipped ? camState.x - ndcX * halfW : camState.x + ndcX * halfW;
    const wy = flipped ? camState.y - ndcY * camState.halfH : camState.y + ndcY * camState.halfH;
    return [wx, wy];
  }

  function pickMoveTarget(wx, wy) {
    const { canMove } = isOverlayAllowed();
    if (!canMove || moveTargets.length === 0) return null;
    let best = null;
    let bestDist = Infinity;
    for (const t of moveTargets) {
      const d = Math.hypot(wx - t.wx, wy - t.wy);
      if (d <= t.radius && d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  const onPointerDown = (e) => {
    callbacks.onUserInteract?.();
    drag = {
      x: e.clientX,
      y: e.clientY,
      camX: camState.targetX,
      camY: camState.targetY,
      moved: false,
    };
  };

  const onPointerMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    const flipped = props.viewerSide === 2;
    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
      if (drag.moved) {
        const worldPerPx = (camState.halfH * 2) / Math.max(1, rect.height);
        camState.targetX = flipped ? drag.camX + dx * worldPerPx : drag.camX - dx * worldPerPx;
        camState.targetY = flipped ? drag.camY - dy * worldPerPx : drag.camY + dy * worldPerPx;
      }
    }

    const [wx, wy] = clientToWorld(e.clientX, e.clientY);
    const hitTarget = pickMoveTarget(wx, wy);
    hoveredMoveId = hitTarget ? hitTarget.move.id : null;

    if (props.game) {
      const [hq, hr] = worldXYToHex(wx, wy);
      const { cols, rows, hazards } = props.game;
      hoveredHex = inBoard(hq, hr, cols, rows) ? [hq, hr] : null;
      if (hitTarget) {
        publishHoverLabel(`${hitTarget.move.label} (Click to pre-select)`);
      } else if (hoveredHex) {
        const hz = getHazardAtHex(hazards, hq, hr);
        if (hz === 'black_hole_core') publishHoverLabel('Black Hole Core — Instant destruction · Blocks all shots');
        else if (hz === 'black_hole_ring') publishHoverLabel('Gravity Well — 25% Direct Hull/turn · Blocks all shots');
        else if (hz === 'asteroid') publishHoverLabel('Asteroid Belt — Impassable terrain · Blocks all shots');
        else if (hz === 'nebula') publishHoverLabel('Space Nebula — Stealth cover (blocks all shots) · -25% Shields/turn');
        else publishHoverLabel(null);
      } else {
        publishHoverLabel(null);
      }
    }
  };

  const onPointerUp = (e) => {
    if (drag && !drag.moved && props.game) {
      const [wx, wy] = clientToWorld(e.clientX, e.clientY);
      const hitTarget = pickMoveTarget(wx, wy);
      if (hitTarget) {
        callbacks.onSelectPlanningMove(hitTarget.move.id);
        drag = null;
        return;
      }
      const [hq, hr] = worldXYToHex(wx, wy);
      if (inBoard(hq, hr, props.game.cols, props.game.rows)) {
        callbacks.onHexClick(hq, hr);
      }
    }
    drag = null;
  };

  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 0.88 : 1.14;
    camState.targetHalfH = Math.max(5, Math.min(72, camState.targetHalfH * factor));
  };

  const handleContextLost = (e) => e.preventDefault();
  const handleContextRestored = () => fitCameraToBoard(true);

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  function syncCanvasSize() {
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor((container.clientWidth || 800) * dpr));
    const h = Math.max(1, Math.floor((container.clientHeight || 600) * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  const resizeObserver = new ResizeObserver(syncCanvasSize);
  resizeObserver.observe(container);
  syncCanvasSize();

  // Drawing helpers
  let activeCam = [0, 0, 20, 20];
  let activeFlip = 1;

  function drawColor(buf, mode, vertCount, x, y, rot, sx, sy, rgb, alpha) {
    gl.useProgram(progColor);
    gl.uniform4fv(locColor.uCam, activeCam);
    gl.uniform1f(locColor.uFlip, activeFlip);
    gl.uniform2f(locColor.uOffset, x, y);
    gl.uniform1f(locColor.uRot, rot);
    gl.uniform2f(locColor.uScale, sx, sy);
    gl.uniform4f(locColor.uColor, rgb[0], rgb[1], rgb[2], alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(locColor.aPos);
    gl.vertexAttribPointer(locColor.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(mode, 0, vertCount);
  }

  function drawTexturedQuad(tex, x, y, rot, sx, sy, alpha, tint = [1, 1, 1]) {
    gl.useProgram(progTex);
    gl.uniform4fv(locTex.uCam, activeCam);
    gl.uniform1f(locTex.uFlip, activeFlip);
    gl.uniform2f(locTex.uOffset, x, y);
    gl.uniform1f(locTex.uRot, rot);
    gl.uniform2f(locTex.uScale, sx, sy);
    gl.uniform1f(locTex.uAlpha, alpha);
    gl.uniform3f(locTex.uTint, tint[0], tint[1], tint[2]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(locTex.uTex, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, unitQuadPos);
    gl.enableVertexAttribArray(locTex.aPos);
    gl.vertexAttribPointer(locTex.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, unitQuadUv);
    gl.enableVertexAttribArray(locTex.aUv);
    gl.vertexAttribPointer(locTex.aUv, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function drawPoints(posBuf, colBuf, sizeBuf, count, tex, useTex) {
    if (count <= 0) return;
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    gl.useProgram(progPoints);
    gl.uniform4fv(locPoints.uCam, activeCam);
    gl.uniform1f(locPoints.uFlip, activeFlip);
    gl.uniform1f(locPoints.uPointScale, dpr);
    gl.uniform1f(locPoints.uUseTex, useTex ? 1 : 0);
    if (tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(locPoints.uTex, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.enableVertexAttribArray(locPoints.aPos);
    gl.vertexAttribPointer(locPoints.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.enableVertexAttribArray(locPoints.aColor);
    gl.vertexAttribPointer(locPoints.aColor, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, sizeBuf);
    gl.enableVertexAttribArray(locPoints.aSize);
    gl.vertexAttribPointer(locPoints.aSize, 1, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function drawFX(posBuf, uvBuf, count, mode, x, y, rot, sx, sy, nowSec, center, progress = 1, fade = 1, coreRgb = [1, 1, 1], outerRgb = [1, 0.5, 0]) {
    gl.useProgram(progFX);
    gl.uniform4fv(locFX.uCam, activeCam);
    gl.uniform1f(locFX.uFlip, activeFlip);
    gl.uniform2f(locFX.uOffset, x, y);
    gl.uniform1f(locFX.uRot, rot);
    gl.uniform2f(locFX.uScale, sx, sy);
    gl.uniform1i(locFX.uMode, mode);
    gl.uniform1f(locFX.uTime, nowSec);
    gl.uniform2f(locFX.uCenter, center[0], center[1]);
    gl.uniform1f(locFX.uHexRadius, HEX_RADIUS);
    gl.uniform1f(locFX.uProgress, progress);
    gl.uniform1f(locFX.uFade, fade);
    gl.uniform3f(locFX.uCoreColor, coreRgb[0], coreRgb[1], coreRgb[2]);
    gl.uniform3f(locFX.uOuterColor, outerRgb[0], outerRgb[1], outerRgb[2]);

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.enableVertexAttribArray(locFX.aPos);
    gl.vertexAttribPointer(locFX.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.enableVertexAttribArray(locFX.aUv);
    gl.vertexAttribPointer(locFX.aUv, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  // Render loop
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now() / 1000;
  let leakTimer = 0;
  let lastHazardsRef = null;

  const afterDraw = (cb) => {
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
        return;
      }
    }
    frameId = window.setTimeout(cb, 80);
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.0005, now - lastTime));
    lastTime = now;

    syncCanvasSize();

    const g = props.game;
    if (!g) {
      gl.clearColor(0.008, 0.016, 0.043, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
      return;
    }

    const boardKey = `${g.cols}x${g.rows}`;
    if (camState.lastBoardKey !== boardKey) {
      camState.lastBoardKey = boardKey;
      rebuildHexGrid(g.cols, g.rows);
      fitCameraToBoard(true);
    }

    if (lastHazardsRef !== g.hazards) {
      lastHazardsRef = g.hazards;
      const hazardSig = JSON.stringify(g.hazards || null);
      if (hazardData.lastSig !== hazardSig) {
        hazardData.lastSig = hazardSig;
        rebuildHazards(g.hazards);
        if (g.turn === 1 && g.phase === 'plan' && g.ships.every((s) => !s.submitted)) {
          sparkCount = 0;
          sparkCursor = 0;
          leakTimer = 0;
          for (const k of Object.keys(shieldHitFlash)) delete shieldHitFlash[k];
          for (const k of Object.keys(visualShipState)) delete visualShipState[k];
          for (const k of Object.keys(visualPos)) delete visualPos[k];
          eventQueue.length = 0;
          activeMoveAnims = [];
          activeStep = null;
          beams.length = 0;
          torpedoes.length = 0;
          shockwaves.length = 0;
        }
      }
    }

    const curW = container.clientWidth || 800;
    const curH = container.clientHeight || 600;
    camState.x = damp(camState.x, camState.targetX, 9, dt);
    camState.y = damp(camState.y, camState.targetY, 9, dt);
    camState.halfH = damp(camState.halfH, camState.targetHalfH, 9, dt);

    const aspect = curW / Math.max(1, curH);
    const halfW = camState.halfH * aspect;
    activeCam = [camState.x, camState.y, halfW, camState.halfH];
    activeFlip = props.viewerSide === 2 ? -1.0 : 1.0;

    // Drain combat event queue sequentially
    while (!activeStep && activeMoveAnims.length === 0 && eventQueue.length > 0) {
      const nextEv = eventQueue.shift();
      if (nextEv.kind === 'sound') {
        if (nextEv.delayMs) window.setTimeout(() => callbacks.onSound(nextEv.name), nextEv.delayMs);
        else callbacks.onSound(nextEv.name);
      } else if (nextEv.kind === 'repair_done') {
        const targetShip = g.ships.find((sh) => sh.id === nextEv.shipId);
        const vp = visualPos[nextEv.shipId];
        if (targetShip && visualShipState[targetShip.id]) {
          const vs = visualShipState[targetShip.id];
          vs.hull = Math.max(vs.hull, targetShip.hull);
          for (let si = 1; si <= 4; si++) {
            if ((targetShip.partHp.shields[si] ?? 0) > (vs.shieldHps[si] ?? 0)) {
              vs.shieldHps[si] = targetShip.partHp.shields[si];
              vs.sgStatus[si] = targetShip.sgStatus[si];
            }
          }
        }
        if (vp) spawnSparks(vp.x, vp.y, 16, 0.45, 0.85, 1.0, 0.25, 1.1, 0.28, 0.55);
      } else if (nextEv.kind === 'move_step') {
        activeMoveAnims.push({ event: nextEv, t0: now, duration: 0.45 });
        while (eventQueue.length > 0) {
          const peek = eventQueue[0];
          if (peek.kind === 'move_step') {
            activeMoveAnims.push({ event: eventQueue.shift(), t0: now, duration: 0.45 });
          } else if (peek.kind === 'sound' && peek.name.startsWith('move_')) {
            callbacks.onSound(eventQueue.shift().name);
          } else {
            break;
          }
        }
      } else if (nextEv.kind === 'shot') {
        launchWeaponFX(nextEv, now);
        activeStep = { event: nextEv, t0: now, duration: nextEv.weaponKind === 'beam' ? 0.82 : 0.84 };
      } else if (nextEv.kind === 'ship_destroyed') {
        const vs = visualShipState[nextEv.shipId];
        if (vs) {
          vs.dead = true; vs.hull = 0; vs.shields = 0;
          vs.shieldHps = [0, 0, 0, 0, 0];
          vs.sgStatus = ['destroyed', 'destroyed', 'destroyed', 'destroyed', 'destroyed'];
          vs.warpPort = 'destroyed'; vs.warpStbd = 'destroyed';
          vs.impulse = 'destroyed'; vs.sensorStatus = 'destroyed';
          vs.beamStatus = 'destroyed'; vs.missileStatus = 'destroyed';
        }
        if (eventQueue[0]?.kind === 'sound') {
          callbacks.onSound(eventQueue.shift().name);
        }
        const vp = visualPos[nextEv.shipId];
        if (vp) {
          shockwaves.push({ x: vp.x, y: vp.y, rgb: rgbFromHex(0xff5a1f), t0: now, duration: 0.95, maxScale: 3.2 });
          spawnSparks(vp.x, vp.y, 95, 1.0, 0.55, 0.2, 0.9, 4.4, 0.5, 1.25);
        }
        activeStep = { event: nextEv, t0: now, duration: 0.78 };
      }
    }

    if (activeMoveAnims.length > 0) {
      let allDone = true;
      for (const anim of activeMoveAnims) {
        const k = Math.min(1, Math.max(0, (now - anim.t0) / anim.duration));
        if (k < 1) allDone = false;
        const ev = anim.event;
        const [fx, fy] = toWorldXY(ev.fromQ, ev.fromR);
        const [tx, ty] = toWorldXY(ev.toQ, ev.toR);
        const ease = k >= 1 ? 1 : 1 - Math.pow(1 - k, 3);
        const fRot = headingToRotZ(ev.fromH);
        let tRot = headingToRotZ(ev.toH);
        while (tRot - fRot > Math.PI) tRot -= Math.PI * 2;
        while (tRot - fRot < -Math.PI) tRot += Math.PI * 2;
        visualPos[ev.shipId] = {
          x: fx + (tx - fx) * ease,
          y: fy + (ty - fy) * ease,
          rotZ: k >= 1 ? headingToRotZ(ev.toH) : fRot + (tRot - fRot) * ease,
        };
      }
      if (allDone) activeMoveAnims = [];
    }

    if (activeStep) {
      const k = Math.min(1, Math.max(0, (now - activeStep.t0) / activeStep.duration));
      if (k >= 1) activeStep = null;
    }

    const playingNow = !!activeStep || activeMoveAnims.length > 0 || eventQueue.length > 0 || beams.length > 0 || torpedoes.length > 0;
    if (playingNow !== isPlaying) {
      isPlaying = playingNow;
      callbacks.onAnimationStateChange(playingNow);
      syncOverlays();
      updateLockBanner();
    } else {
      syncOverlays();
      updateLockBanner();
    }

    leakTimer += dt;
    const shouldSpawnLeak = leakTimer >= 0.09;
    if (shouldSpawnLeak) leakTimer = 0;

    // Update ship interpolation & plasma leaks
    const rotAlpha = 1 - Math.exp(-14 * dt);
    for (const ship of g.ships) {
      const [targetX, targetY] = toWorldXY(ship.q, ship.r);
      const targetRotZ = headingToRotZ(ship.h);
      if (!visualShipState[ship.id] || !playingNow) {
        visualShipState[ship.id] = snapshotVisualState(ship);
      }
      const vState = visualShipState[ship.id];
      const isMovingAnim =
        activeMoveAnims.some((a) => a.event.shipId === ship.id) ||
        eventQueue.some((e) => e.kind === 'move_step' && e.shipId === ship.id);

      if (!visualPos[ship.id] || !isMovingAnim) {
        const cur = visualPos[ship.id] || { x: targetX, y: targetY, rotZ: targetRotZ };
        const jumpDist = Math.hypot(targetX - cur.x, targetY - cur.y);
        if (jumpDist > HEX_RADIUS * 4.5) {
          cur.x = targetX; cur.y = targetY; cur.rotZ = targetRotZ;
        } else {
          let dRot = targetRotZ - cur.rotZ;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          cur.x = damp(cur.x, targetX, 14, dt);
          cur.y = damp(cur.y, targetY, 14, dt);
          cur.rotZ += dRot * rotAlpha;
        }
        visualPos[ship.id] = cur;
      }

      if (shouldSpawnLeak && !vState.dead) {
        const markers = SHIP_MARKERS[ship.key] || [];
        const spec = SHIP_SPECS[ship.key];
        const [worldW, worldH] = spec.worldSize;
        const vp = visualPos[ship.id];
        const cosR = Math.cos(vp.rotZ);
        const sinR = Math.sin(vp.rotZ);
        const isFed = ship.faction === 'UFP';
        for (const m of markers) {
          if (!m.plasmaEmitter) continue;
          let st = 'ok';
          if (m.id === 'warp_port') st = vState.warpPort;
          else if (m.id === 'warp_stbd') st = vState.warpStbd;
          else if (m.id === 'impulse') st = vState.impulse;
          if (st === 'damaged' || st === 'repairing') {
            const lx = (m.x - 0.5) * worldW;
            const ly = (0.5 - m.y) * worldH;
            const wx = vp.x + lx * cosR - ly * sinR;
            const wy = vp.y + lx * sinR + ly * cosR;
            spawnSparks(wx, wy, 2, isFed ? 0.35 : 0.15, isFed ? 0.78 : 0.98, isFed ? 1.0 : 0.45, 0.18, 0.68, 0.35, 0.72);
          }
        }
      }
    }

    // Update animated nebula motes, black hole infall & sparks
    if (hazardData.nebMotePosArr) {
      for (let i = 0; i < hazardData.nebMotes.length; i++) {
        const m = hazardData.nebMotes[i];
        m.a += m.sp * dt;
        hazardData.nebMotePosArr[i * 2] = m.cx + Math.cos(m.a) * m.r;
        hazardData.nebMotePosArr[i * 2 + 1] = m.cy + Math.sin(m.a) * m.r;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, hazardData.nebMotePosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, hazardData.nebMotePosArr);
    }

    if (hazardData.bhInfallPosArr) {
      for (let i = 0; i < hazardData.bhInfall.length; i++) {
        const p = hazardData.bhInfall[i];
        p.angle += p.angVel * dt;
        p.radius -= p.speed * dt;
        if (p.radius <= HEX_RADIUS * 0.36) p.radius = HEX_RADIUS * (1.2 + Math.random() * 0.72);
        hazardData.bhInfallPosArr[i * 2] = hazardData.bhCenter[0] + Math.cos(p.angle) * p.radius;
        hazardData.bhInfallPosArr[i * 2 + 1] = hazardData.bhCenter[1] + Math.sin(p.angle) * p.radius;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, hazardData.bhInfallPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, hazardData.bhInfallPosArr);
    }

    const sparkDrag = Math.exp(-2.45 * dt);
    for (let i = sparkCount - 1; i >= 0; i--) {
      const nextLife = sparkLife[i] - dt;
      if (nextLife <= 0) {
        const last = --sparkCount;
        if (i !== last) {
          sparkX[i] = sparkX[last]; sparkY[i] = sparkY[last];
          sparkVx[i] = sparkVx[last]; sparkVy[i] = sparkVy[last];
          sparkLife[i] = sparkLife[last]; sparkMaxLife[i] = sparkMaxLife[last];
          sparkR[i] = sparkR[last]; sparkG[i] = sparkG[last]; sparkB[i] = sparkB[last];
        }
        continue;
      }
      sparkLife[i] = nextLife;
      sparkX[i] += sparkVx[i] * dt;
      sparkY[i] += sparkVy[i] * dt;
      sparkVx[i] *= sparkDrag;
      sparkVy[i] *= sparkDrag;
    }
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.max(0, sparkLife[i] / sparkMaxLife[i]);
      sparkPosOut[i * 2] = sparkX[i];
      sparkPosOut[i * 2 + 1] = sparkY[i];
      sparkColOut[i * 4] = sparkR[i] * a;
      sparkColOut[i * 4 + 1] = sparkG[i] * a;
      sparkColOut[i * 4 + 2] = sparkB[i] * a;
      sparkColOut[i * 4 + 3] = a;
    }

    // ------------------------------------------------------------------------
    // WebGL Render Pass
    // ------------------------------------------------------------------------
    gl.clearColor(0.008, 0.016, 0.043, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // 1. Starfield
    drawPoints(starPosBuf, starColBuf, starSizeBuf, STAR_COUNT, null, false);

    // 2. Hex Grid
    if (gridBuf && gridVertCount > 0) {
      drawColor(gridBuf, gl.LINES, gridVertCount, 0, 0, 0, 1, 1, rgbFromHex(0x3b67a8), 0.28);
    }

    // 3. Space Hazards (Nebula Shader, Asteroid Hex Tints & 3D Rocks, Black Hole Vortex)
    for (const [ax, ay] of hazardData.asteroidHexCenters) {
      drawColor(hexFillBuf, gl.TRIANGLES, 18, ax, ay, 0, 1, 1, rgbFromHex(0x44403c), 0.22);
      drawColor(hexOutline95Buf, gl.LINES, 12, ax, ay, 0, 1, 1, rgbFromHex(0xa8a29e), 0.48);
    }

    if (hazardData.nebPosBuf) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      drawFX(hazardData.nebPosBuf, hazardData.nebUvBuf, hazardData.nebCount, 0, 0, 0, 0, 1, 1, now, hazardData.nebCenter);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const [nx, ny] of hazardData.nebHexCenters) {
        drawColor(hexOutline96Buf, gl.LINES, 12, nx, ny, 0, 1, 1, rgbFromHex(0x2dd4bf), 0.42);
      }
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      drawPoints(hazardData.nebMotePosBuf, hazardData.nebMoteColBuf, hazardData.nebMoteSizeBuf, hazardData.nebMotes.length, sparkTex, true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    if (hazardData.bhPosBuf) {
      drawFX(hazardData.bhPosBuf, hazardData.bhUvBuf, hazardData.bhCount, 1, 0, 0, 0, 1, 1, now, hazardData.bhCenter);
      const bhPulse = 0.46 + Math.sin(now * 2.6) * 0.16;
      for (const [rx, ry] of hazardData.bhRingCenters) {
        drawColor(hexOutline95Buf, gl.LINES, 12, rx, ry, 0, 1, 1, rgbFromHex(0xf97316), bhPulse);
      }
      drawColor(hexOutline96Buf, gl.LINES, 12, hazardData.bhCenter[0], hazardData.bhCenter[1], 0, 1, 1, rgbFromHex(0xef4444), 0.85);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      drawPoints(hazardData.bhInfallPosBuf, hazardData.bhInfallColBuf, hazardData.bhInfallSizeBuf, hazardData.bhInfall.length, sparkTex, true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    // 3D Lit Tumbling Asteroids
    if (hazardData.rocks.length > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.clearDepth(1.0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(progRock);
      gl.uniform4fv(locRock.uCam, activeCam);
      gl.uniform1f(locRock.uFlip, activeFlip);
      for (const rk of hazardData.rocks) {
        rk.rx += rk.rxSp * dt;
        rk.ry += rk.rySp * dt;
        rk.rz += rk.rzSp * dt;
        const bobZ = rk.bz + Math.sin(now * 1.4 + rk.bobPhase) * 0.06;
        gl.uniform3f(locRock.uWorldOffset, rk.bx, rk.by, bobZ);
        gl.uniform3f(locRock.uEuler, rk.rx, rk.ry, rk.rz);
        gl.uniform3f(locRock.uRockColor, rk.color[0], rk.color[1], rk.color[2]);
        gl.bindBuffer(gl.ARRAY_BUFFER, rk.posBuf);
        gl.enableVertexAttribArray(locRock.aPos);
        gl.vertexAttribPointer(locRock.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, rk.normBuf);
        gl.enableVertexAttribArray(locRock.aNormal);
        gl.vertexAttribPointer(locRock.aNormal, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, rk.count);
      }
      gl.disable(gl.DEPTH_TEST);
    }
    if (hazardData.dustCount > 0) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      drawPoints(hazardData.dustPosBuf, hazardData.dustColBuf, hazardData.dustSizeBuf, hazardData.dustCount, sparkTex, true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    // 4. Interactive Move Overlays & Weapon Cones (Strictly empty when locked out!)
    if (overlayShowCones && overlayConeShip) {
      const coneRgb = rgbFromHex(0xf97316);
      const rayRgb = rgbFromHex(0xfb923c);
      drawColor(coneFwdBuf, gl.TRIANGLES, 60, overlayConeShip.x, overlayConeShip.y, overlayConeShip.rot, 1, 1, coneRgb, 0.08);
      drawColor(coneAftBuf, gl.TRIANGLES, 60, overlayConeShip.x, overlayConeShip.y, overlayConeShip.rot, 1, 1, coneRgb, 0.08);
      drawColor(coneFwdRayBuf, gl.LINES, 4, overlayConeShip.x, overlayConeShip.y, overlayConeShip.rot, 1, 1, rayRgb, 0.52);
      drawColor(coneAftRayBuf, gl.LINES, 4, overlayConeShip.x, overlayConeShip.y, overlayConeShip.rot, 1, 1, rayRgb, 0.52);
    }

    if (overlayTargetLock) {
      drawColor(hexOutline96Buf, gl.LINES, 12, overlayTargetLock[0], overlayTargetLock[1], 0, 1, 1, rgbFromHex(0xf97316), 0.95);
    }

    for (const tile of overlayTiles) {
      drawColor(hexFillBuf, gl.TRIANGLES, 18, tile.wx, tile.wy, 0, 1, 1, tile.fillRgb, tile.fillAlpha);
      drawColor(hexOutline94Buf, gl.LINES, 12, tile.wx, tile.wy, 0, 1, 1, tile.outlineRgb, tile.outlineAlpha);
    }

    if (hoveredHex) {
      const [hx, hy] = toWorldXY(hoveredHex[0], hoveredHex[1]);
      drawColor(hexOutline97Buf, gl.LINES, 12, hx, hy, 0, 1, 1, rgbFromHex(0xe2e8f0), 0.55);
    }

    // 5. Ships, Heading Chevrons, Selection Rings, 4-Facing Shields & Damage Markers
    const { canAct } = isOverlayAllowed();
    const activePlanId = canAct ? props.planningShipId : null;

    for (const ship of g.ships) {
      const vp = visualPos[ship.id];
      const vState = visualShipState[ship.id];
      if (!vp || !vState) continue;
      const spec = SHIP_SPECS[ship.key];
      const [worldW, worldH] = spec.worldSize;

      // Active planning hex ring (only when active commander's turn, or subtle outline on inspected own ship)
      if (ship.id === activePlanId) {
        const ringRgb = ship.side === 1 ? rgbFromHex(0x4169e1) : rgbFromHex(0xef4444);
        drawColor(hexOutline93Buf, gl.LINES, 12, vp.x, vp.y, vp.rotZ, 1, 1, ringRgb, 0.65 + 0.35 * Math.sin(now * 4.5));
      } else if (ship.id === props.selectedShipId && ship.side === props.viewerSide) {
        const ringRgb = ship.side === 1 ? rgbFromHex(0x4169e1) : rgbFromHex(0xef4444);
        drawColor(hexOutline93Buf, gl.LINES, 12, vp.x, vp.y, vp.rotZ, 1, 1, ringRgb, 0.42);
      }

      // Nose chevron
      const arrowRgb = ship.side === 1 ? rgbFromHex(0x6094ff) : rgbFromHex(0xef4444);
      drawColor(headingArrowBuf, gl.TRIANGLES, 3, vp.x, vp.y, vp.rotZ, 1, 1, arrowRgb, vState.dead ? 0.25 : 0.8);

      // 4-facing shield arcs + additive impact flash
      const showFullShields = props.viewerSide === null || ship.side === props.viewerSide;
      for (let i = 1; i <= 4; i++) {
        if (vState.dead) continue;
        const st = vState.sgStatus[i];
        const facingHp = vState.shieldHps[i] ?? 0;
        const flashUntil = shieldHitFlash[ship.id]?.[i] || 0;
        if (flashUntil > now) {
          drawColor(shieldArcBufs[i], gl.LINES, 36, vp.x, vp.y, vp.rotZ, 1, 1, [1, 1, 1], 0.98);
          const ratio = Math.max(0, Math.min(1, (flashUntil - now) / 0.42));
          const pScale = 1 + (1 - ratio) * 0.14;
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          drawColor(shieldFlareBufs[i], gl.TRIANGLES, 108, vp.x, vp.y, vp.rotZ, pScale, pScale, ship.side === 1 ? rgbFromHex(0x93c5fd) : rgbFromHex(0xfca5a5), ratio * 0.85);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        } else if (st !== 'destroyed' && facingHp > 0) {
          if (st === 'damaged' || st === 'repairing') {
            const flicker = Math.sin(now * 26 + i * 2.1) * Math.cos(now * 17);
            drawColor(shieldArcBufs[i], gl.LINES, 36, vp.x, vp.y, vp.rotZ, 1, 1, rgbFromHex(st === 'repairing' ? 0xfacc15 : 0xff5a1f), flicker > 0.05 ? 0.72 : 0.15);
          } else if (showFullShields) {
            drawColor(shieldArcBufs[i], gl.LINES, 36, vp.x, vp.y, vp.rotZ, 1, 1, rgbFromHex(0xfacc15), 0.3 + 0.6 * Math.min(1, facingHp / 25));
          }
        }
      }

      // Ship PNG sprite
      drawTexturedQuad(ship.faction === 'UFP' ? fedTex : kliTex, vp.x, vp.y, vp.rotZ, worldW, worldH, vState.dead ? 0.28 : 1.0);

      // Subsystem damage X markers
      const markers = SHIP_MARKERS[ship.key] || [];
      const cosR = Math.cos(vp.rotZ);
      const sinR = Math.sin(vp.rotZ);
      for (const m of markers) {
        let st = 'ok';
        if (m.id === 'warp_port') st = vState.warpPort;
        else if (m.id === 'warp_stbd') st = vState.warpStbd;
        else if (m.id === 'impulse') st = vState.impulse;
        else if (m.id === 'sensors') st = vState.sensorStatus;
        else if (m.id in SHIELD_MARKER_TO_INDEX) st = vState.sgStatus[SHIELD_MARKER_TO_INDEX[m.id]] || 'ok';
        else if (m.id.startsWith('weapon_')) {
          st = m.label.toLowerCase().includes('torpedo') ? vState.missileStatus : vState.beamStatus;
        }
        if (st === 'damaged' || st === 'repairing' || st === 'destroyed') {
          const lx = (m.x - 0.5) * worldW;
          const ly = (0.5 - m.y) * worldH;
          const wx = vp.x + lx * cosR - ly * sinR;
          const wy = vp.y + lx * sinR + ly * cosR;
          const tex = st === 'destroyed' ? blackXTex : st === 'repairing' ? yellowXTex : redXTex;
          drawTexturedQuad(tex, wx, wy, vp.rotZ, 0.28, 0.28, 1.0);
        }
      }
    }

    // 6. Move Target Arrows (Drawn above ships so selected move icons are crisp, ONLY when canMove === true)
    for (const t of moveTargets) {
      const hot = t.move.id === hoveredMoveId;
      const isChosen = t.move.id === props.planningMoveId;
      const isBhCenter = props.game.hazards && t.move.id.startsWith('MOVE_') && t.move.label.includes('LETHAL');
      const isBhRing = props.game.hazards && t.move.id.startsWith('MOVE_') && (t.move.label.includes('Black Hole Ring') || t.move.label.includes('Gravity Well'));
      const hexCol = hot
        ? 0xfde047
        : isChosen
          ? 0x4ade80
          : isBhCenter
            ? 0xef4444
            : isBhRing
              ? 0xf97316
              : t.move.id === 'H'
                ? 0x94a3b8
                : t.move.id === 'ROT_L' || t.move.id === 'ROT_R'
                  ? 0xfacc15
                  : 0x38bdf8;
      const buf = t.move.id === 'H' ? moveMarkerHoldBuf : (t.move.id === 'ROT_L' || t.move.id === 'ROT_R') ? moveMarkerRotBuf : moveMarkerMoveBuf;
      const vc = t.move.id === 'H' ? 24 : 6;
      const sc = hot || isChosen ? 1.24 : 1.0;
      drawColor(buf, gl.TRIANGLES, vc, t.wx, t.wy, t.rot, sc, sc, rgbFromHex(hexCol), hot || isChosen ? 0.98 : 0.76);
    }

    // 7. Additive Weapons Fire, Torpedoes, Shockwaves & Pooled Sparks
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    for (let i = beams.length - 1; i >= 0; i--) {
      const fx = beams[i];
      const t = (now - fx.t0) / fx.duration;
      if (t >= 1) {
        beams.splice(i, 1);
        continue;
      }
      const extend = Math.min(1, t * 3.6);
      const fade = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      drawFX(unitQuadPos, unitQuadUv, 6, 2, fx.mx, fx.my, fx.rot, fx.dist, fx.isFed ? 0.36 : 0.42, now, [0, 0], extend, fade, fx.coreRgb, fx.outerRgb);

      if (extend >= 1 && !fx.impactSpawned) {
        fx.impactSpawned = true;
        if (fx.hit) {
          applyImpactVisuals(fx.targetShipId, fx.shieldSide, fx.shieldAbsorbed, fx.hullPen);
          if (fx.shieldAbsorbed > 0 && fx.shieldSide >= 1 && fx.shieldSide <= 4) {
            if (!shieldHitFlash[fx.targetShipId]) shieldHitFlash[fx.targetShipId] = {};
            shieldHitFlash[fx.targetShipId][fx.shieldSide] = now + 0.42;
          }
          shockwaves.push({ x: fx.ex, y: fx.ey, rgb: rgbFromHex(fx.isFed ? 0xff7029 : 0x10b981), t0: now, duration: 0.52, maxScale: 1.6 });
          spawnSparks(fx.ex, fx.ey, fx.hullPen > 0 ? 44 : 24, fx.isFed ? 1.0 : 0.2, fx.isFed ? 0.55 : 0.95, fx.isFed ? 0.15 : 0.45, 0.6, 3.1, 0.28, 0.68);
        }
      }
    }

    for (let i = torpedoes.length - 1; i >= 0; i--) {
      const torp = torpedoes[i];
      const t = Math.min(1, Math.max(0, (now - torp.t0) / torp.duration));
      torp.x = torp.sx + (torp.ex - torp.sx) * t;
      torp.y = torp.sy + (torp.ey - torp.sy) * t;

      drawTexturedQuad(torp.isFed ? redGlowTex : greenGlowTex, torp.x, torp.y, 0, 1.35, 1.35, 0.92);
      drawFX(unitQuadPos, unitQuadUv, 6, 3, torp.x, torp.y, 0, 1.15, 1.15, now, [0, 0], 1, 1, torp.coreRgb, torp.outerRgb);

      torp.trailTimer += dt;
      if (torp.trailTimer >= 0.018) {
        torp.trailTimer = 0;
        spawnSparks(torp.x, torp.y, 4, torp.rgb[0], torp.rgb[1], torp.rgb[2], 0.12, 0.55, 0.26, 0.54);
      }

      if (t >= 1) {
        if (torp.hit) {
          applyImpactVisuals(torp.targetShipId, torp.shieldSide, torp.shieldAbsorbed, torp.hullPen);
          if (torp.shieldAbsorbed > 0 && torp.shieldSide >= 1 && torp.shieldSide <= 4) {
            if (!shieldHitFlash[torp.targetShipId]) shieldHitFlash[torp.targetShipId] = {};
            shieldHitFlash[torp.targetShipId][torp.shieldSide] = now + 0.42;
          }
          shockwaves.push({ x: torp.ex, y: torp.ey, rgb: torp.rgb, t0: now, duration: 0.72, maxScale: 2.45 });
          spawnSparks(torp.ex, torp.ey, 64, torp.rgb[0], torp.rgb[1], torp.rgb[2], 0.85, 4.2, 0.38, 0.9);
        }
        torpedoes.splice(i, 1);
      }
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      const t = (now - sw.t0) / sw.duration;
      if (t >= 1) {
        shockwaves.splice(i, 1);
        continue;
      }
      const sc = 0.76 + t * sw.maxScale * 2.4;
      drawFX(unitQuadPos, unitQuadUv, 6, 4, sw.x, sw.y, 0, sc, sc, now, [0, 0], 1, (1 - t) * 0.9, sw.rgb, sw.rgb);
    }

    if (sparkCount > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkPosBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkPosOut.subarray(0, sparkCount * 2));
      gl.bindBuffer(gl.ARRAY_BUFFER, sparkColBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparkColOut.subarray(0, sparkCount * 4));
      drawPoints(sparkPosBuf, sparkColBuf, sparkSizeBuf, sparkCount, sparkTex, true);
    }

    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  };

  tick();

  return {
    update(nextProps) {
      props = { ...props, ...nextProps };
      // Clear or rebuild interactive overlays synchronously so waiting players never see stale move arrows
      syncOverlays();
      updateLockBanner();
    },
    pushEvents(events) {
      if (!events || events.length === 0) return;
      const hasVisualCombat = events.some((ev) => ev.kind !== 'sound' && ev.kind !== 'phase_banner');
      if (!hasVisualCombat) {
        for (const ev of events) {
          if (ev.kind === 'sound') {
            if (ev.delayMs) window.setTimeout(() => callbacks.onSound(ev.name), ev.delayMs);
            else callbacks.onSound(ev.name);
          }
        }
        return;
      }
      eventQueue.push(...events);
      if (!isPlaying) {
        isPlaying = true;
        callbacks.onAnimationStateChange(true);
        syncOverlays();
        updateLockBanner();
      }
    },
    requestFit() {
      fitCameraToBoard(false);
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeHazardBuffers();
      if (gridBuf) gl.deleteBuffer(gridBuf);
      [
        unitQuadPos, unitQuadUv, hexFillBuf, hexOutline93Buf, hexOutline94Buf,
        hexOutline95Buf, hexOutline96Buf, hexOutline97Buf, moveMarkerMoveBuf,
        moveMarkerRotBuf, moveMarkerHoldBuf, headingArrowBuf, coneFwdBuf, coneAftBuf,
        coneFwdRayBuf, coneAftRayBuf, starPosBuf, starColBuf, starSizeBuf,
        sparkPosBuf, sparkColBuf, sparkSizeBuf,
      ].forEach((b) => gl.deleteBuffer(b));
      shieldArcBufs.forEach((b) => { if (b) gl.deleteBuffer(b); });
      shieldFlareBufs.forEach((b) => { if (b) gl.deleteBuffer(b); });
      [fedTex, kliTex, sparkTex, redGlowTex, greenGlowTex, redXTex, yellowXTex, blackXTex].forEach((t) => gl.deleteTexture(t));
      [progColor, progTex, progPoints, progRock, progFX].forEach((p) => gl.deleteProgram(p));
      canvas.remove();
      hoverBanner.remove();
      lockBanner.remove();
    },
  };
}
