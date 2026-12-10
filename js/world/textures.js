// ============================================================
//  手続き的に生成するテクスチャ（外部画像に依存しない）
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261211-002149';
import { mulberry32, Simplex } from './noise.js?v=20261211-002149';

const cache = new Map();

export function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function tex(canvas, { repeat = false, srgb = true, mips = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  t.generateMipmaps = mips;
  t.needsUpdate = true;
  return t;
}

function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

const hex = (c) => new THREE.Color(c);

// 周期的（タイル可能）な値ノイズ
function periodicNoise(S, seed) {
  const rnd = mulberry32(seed);
  const out = new Float32Array(S * S);
  let amp = 1, norm = 0;
  for (let P = 4; P <= 64; P *= 2) {
    const grid = new Float32Array(P * P);
    for (let i = 0; i < grid.length; i++) grid[i] = rnd();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = (x / S) * P, fy = (y / S) * P;
      const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      const g = (a, b) => grid[((b + P) % P) * P + ((a + P) % P)];
      const val = (g(ix, iy) * (1 - su) + g(ix + 1, iy) * su) * (1 - sv) + (g(ix, iy + 1) * (1 - su) + g(ix + 1, iy + 1) * su) * sv;
      out[y * S + x] += val * amp;
    }
    norm += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

// 地面のディテール（グレースケール、平均0.5）
export function detailTexture() {
  return memo('detail', () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d');
    const img = g.createImageData(S, S), rnd = mulberry32(5);
    const nz = periodicNoise(S, 77);
    for (let i = 0; i < S * S; i++) {
      let val = 0.5 + (nz[i] - 0.5) * 0.9 + (rnd() - 0.5) * 0.18;
      const cv = Math.max(0, Math.min(255, val * 255));
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = cv; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // 小石・土の粒
    for (let i = 0; i < 700; i++) {
      const x = rnd() * S, y = rnd() * S, r = 0.6 + rnd() * 1.6;
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    return tex(c, { repeat: true, srgb: false });
  });
}

// 樹皮
export function barkTexture(base = '#5a4632') {
  return memo('bark' + base, () => {
    const W = 128, H = 256, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry32(9);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const col = hex(base);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * W, w = 1 + rnd() * 4, d = (rnd() - 0.5) * 0.35;
      const cc = col.clone().offsetHSL(0, 0, d);
      g.fillStyle = `#${cc.getHexString()}`; g.globalAlpha = 0.6;
      g.fillRect(x, 0, w, H);
      g.fillRect(x - W, 0, w, H);
    }
    g.globalAlpha = 0.35;
    for (let i = 0; i < 120; i++) {
      g.fillStyle = rnd() < 0.5 ? '#1d150e' : '#8a7660';
      g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 6, 1 + rnd() * 2);
    }
    g.globalAlpha = 1;
    return tex(c, { repeat: true });
  });
}

// 葉の房（アルファ付き）
export function leafClusterTexture(kind = 'broad') {
  return memo('leaf' + kind, () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), rnd = mulberry32(kind.length * 31 + 7);
    g.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S / 2;
    const count = kind === 'needle' ? 120 : 170;
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * S * 0.42;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.9;
      const shade = 0.55 + rnd() * 0.45 - (r / S) * 0.2;
      g.save(); g.translate(x, y); g.rotate(rnd() * Math.PI * 2);
      const v = Math.floor(shade * 255);
      g.fillStyle = `rgb(${v * 0.85 | 0},${v},${v * 0.7 | 0})`;
      if (kind === 'needle') {
        // 針葉の小枝（扇状に密集）
        for (let k = 0; k < 9; k++) { g.save(); g.rotate((k - 4) * 0.22); g.fillRect(-1.2, -16, 2.6, 16); g.restore(); }
        g.beginPath(); g.ellipse(0, -8, 7, 10, 0, 0, Math.PI * 2); g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1;
      } else {
        const s = 6 + rnd() * 6;
        g.beginPath(); g.ellipse(0, 0, s * 0.55, s, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke();
      }
      g.restore();
    }
    // 細い枝
    g.strokeStyle = 'rgba(60,45,30,0.7)'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(cx, S * 0.95);
      g.quadraticCurveTo(cx + (rnd() - 0.5) * 60, cy, cx + (rnd() - 0.5) * 180, S * 0.15 + rnd() * 60); g.stroke();
    }
    const t = tex(c);
    return t;
  });
}

export function frondTexture(kind = 'fern') {
  return memo('frond' + kind, () => {
    const W = 128, H = 256, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry32(13);
    g.clearRect(0, 0, W, H);
    const cx = W / 2;
    g.strokeStyle = kind === 'palm' ? '#c9c79a' : '#d6e2b8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx, H); g.lineTo(cx, 6); g.stroke();
    const n = kind === 'palm' ? 34 : 22;
    for (let i = 0; i < n; i++) {
      const t = i / n, y = H - t * (H - 12);
      const len = (kind === 'palm' ? 58 : 50) * Math.sin(Math.PI * (0.15 + t * 0.85)) * (kind === 'palm' ? 1 : (1 - t * 0.6));
      for (const s of [-1, 1]) {
        const v = 170 + rnd() * 70;
        g.fillStyle = `rgb(${v * 0.8 | 0},${v | 0},${v * 0.62 | 0})`;
        g.beginPath(); g.moveTo(cx, y);
        g.quadraticCurveTo(cx + s * len * 0.5, y - 6, cx + s * len, y - (kind === 'palm' ? 18 : 8));
        g.quadraticCurveTo(cx + s * len * 0.5, y + 3, cx, y + 4); g.fill();
      }
    }
    return tex(c);
  });
}

export function rockTexture() {
  return memo('rock', () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), n = new Simplex(31), rnd = mulberry32(3);
    const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = (x / S) * Math.PI * 2, b = (y / S) * Math.PI * 2;
      const v = 0.62 + 0.18 * n.fbm(Math.cos(a) * 1.5 + 9, Math.sin(a) * 1.5 + Math.cos(b) * 1.5, 4) + 0.06 * n.noise(Math.sin(b) * 8, Math.cos(a) * 8) + (rnd() - 0.5) * 0.08;
      const i = (y * S + x) * 4, cv = Math.max(0, Math.min(255, v * 255));
      img.data[i] = cv; img.data[i + 1] = cv; img.data[i + 2] = cv * 0.97; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(30,30,30,0.25)';
    for (let i = 0; i < 30; i++) { g.lineWidth = 0.5 + rnd(); g.beginPath(); let x = rnd() * S, y = rnd() * S; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    return tex(c, { repeat: true });
  });
}

// 馬の毛並み（細かな流れの筋）
export function hairTexture(base = '#7a4325') {
  return memo('hair' + base, () => {
    const W = 256, H = 256, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry32(21);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const col = hex(base);
    for (let i = 0; i < 4200; i++) {
      const x = rnd() * W, y = rnd() * H, l = 4 + rnd() * 10;
      const cc = col.clone().offsetHSL(0, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.12);
      g.strokeStyle = `#${cc.getHexString()}`; g.globalAlpha = 0.45; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - 0.5) * 1.5); g.stroke();
    }
    g.globalAlpha = 1;
    return tex(c, { repeat: true });
  });
}

export function maneTexture(base = '#2a1a12') {
  return memo('mane' + base, () => {
    const W = 64, H = 256, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry32(44);
    g.clearRect(0, 0, W, H);
    const col = hex(base);
    for (let i = 0; i < 110; i++) {
      const x = 6 + rnd() * (W - 12), len = H * (0.55 + rnd() * 0.45);
      const cc = col.clone().offsetHSL(0, 0, (rnd() - 0.3) * 0.12);
      g.strokeStyle = `#${cc.getHexString()}`; g.lineWidth = 1 + rnd() * 1.6; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (rnd() - 0.5) * 8, len * 0.4, x + (rnd() - 0.5) * 14, len * 0.7, x + (rnd() - 0.5) * 18, len); g.stroke();
    }
    g.globalAlpha = 1;
    return tex(c);
  });
}

export function sparkleTexture() {
  return memo('sparkle', () => {
    const S = 64, c = makeCanvas(S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,250,230,0.85)'); gr.addColorStop(0.45, 'rgba(255,240,200,0.18)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(S / 2, 4); g.lineTo(S / 2, S - 4); g.moveTo(4, S / 2); g.lineTo(S - 4, S / 2); g.stroke();
    return tex(c, { mips: false });
  });
}

export function softDotTexture() {
  return memo('softdot', () => {
    const S = 64, c = makeCanvas(S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return tex(c, { mips: false });
  });
}

export function shadowBlobTexture() {
  return memo('blob', () => {
    const S = 128, c = makeCanvas(S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return tex(c, { srgb: false });
  });
}

export function rayTexture() {
  return memo('ray', () => {
    const W = 64, H = 256, c = makeCanvas(W, H), g = c.getContext('2d');
    const gx = g.createLinearGradient(0, 0, W, 0);
    gx.addColorStop(0, 'rgba(255,255,255,0)'); gx.addColorStop(0.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gx; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-in';
    const gy = g.createLinearGradient(0, 0, 0, H);
    gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.25, 'rgba(0,0,0,1)'); gy.addColorStop(0.8, 'rgba(0,0,0,0.6)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gy; g.fillRect(0, 0, W, H);
    return tex(c, { mips: false });
  });
}

export function woodTexture(base = '#8a6a48') {
  return memo('wood' + base, () => {
    const W = 256, H = 128, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = mulberry32(17);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const col = hex(base);
    for (let i = 0; i < 80; i++) {
      const y = rnd() * H, cc = col.clone().offsetHSL(0, 0, (rnd() - 0.5) * 0.18);
      g.strokeStyle = `#${cc.getHexString()}`; g.lineWidth = 1 + rnd() * 2; g.globalAlpha = 0.7;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= W; x += 16) g.lineTo(x, y + Math.sin(x / 30 + i) * 2);
      g.stroke();
    }
    g.globalAlpha = 0.4; g.fillStyle = '#2a1c10';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 3 + rnd() * 3, 2, 0, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    return tex(c, { repeat: true });
  });
}

export function hayTexture() {
  return memo('hay', () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), rnd = mulberry32(61);
    g.fillStyle = '#c9a85a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1800; i++) {
      const x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI, l = 6 + rnd() * 16;
      const v = rnd();
      g.strokeStyle = v < 0.3 ? '#8f7232' : v < 0.7 ? '#dcc278' : '#b3923f'; g.lineWidth = 1; g.globalAlpha = 0.7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.globalAlpha = 1;
    return tex(c, { repeat: true });
  });
}

// UI用の紙のテクスチャ（dataURL）
export function paperDataURL() {
  return memo('paper', () => {
    const S = 256, c = makeCanvas(S), g = c.getContext('2d'), rnd = mulberry32(88);
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, S, S);
    const img = g.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) {
      const d = (rnd() - 0.5) * 14;
      img.data[i] += d; img.data[i + 1] += d; img.data[i + 2] += d * 0.9;
    }
    g.putImageData(img, 0, 0);
    g.globalAlpha = 0.05; g.strokeStyle = '#7a6040';
    for (let i = 0; i < 60; i++) { g.beginPath(); const y = rnd() * S; g.moveTo(0, y); g.lineTo(S, y + (rnd() - 0.5) * 10); g.stroke(); }
    return c.toDataURL('image/png');
  });
}
