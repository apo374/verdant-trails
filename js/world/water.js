// ============================================================
//  水面：池・川・滝・海（手続き的シェーダー）
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261210-184504';

const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(127.1, 311.7)); p += dot(p, p+34.5); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
`;

const WATER_VS = `
attribute float aDepth;
uniform float time; uniform float waveAmp;
varying vec3 vWPos; varying float vDepth;
#include <fog_pars_vertex>
void main(){
  vec3 p = position;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  if (waveAmp > 0.0) {
    float w = sin(wp.x * 0.11 + time * 0.9) * 0.6 + sin(wp.z * 0.07 - time * 0.7) * 0.4 + sin((wp.x + wp.z) * 0.23 + time * 1.6) * 0.25;
    wp.y += w * waveAmp * clamp(aDepth * 0.5, 0.15, 1.0);
  }
  vWPos = wp.xyz; vDepth = aDepth;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const WATER_FS = `
uniform float time; uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 deepColor; uniform vec3 shallowColor; uniform vec3 skyColor;
uniform vec2 flow; uniform float foamAmt; uniform float isSea; uniform float opacityMax;
varying vec3 vWPos; varying float vDepth;
#include <fog_pars_fragment>
${NOISE}
vec2 grad(vec2 p){
  float e = 0.15;
  float a = vnoise(p), b = vnoise(p + vec2(e, 0.0)), c = vnoise(p + vec2(0.0, e));
  return vec2(b - a, c - a) / e;
}
void main(){
  vec2 uv = vWPos.xz;
  vec2 f = flow * time;
  vec2 g = grad(uv * 0.35 - f * 0.35) * 0.55 + grad(uv * 0.9 + vec2(time * 0.05, -time * 0.04) - f) * 0.35 + grad(uv * 2.4 - f * 1.7) * 0.15;
  vec3 n = normalize(vec3(-g.x * 0.35, 1.0, -g.y * 0.35));
  vec3 v = normalize(cameraPosition - vWPos);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  fres = mix(0.06, 1.0, fres);
  float d = max(vDepth, 0.0);
  vec3 water = mix(shallowColor, deepColor, smoothstep(0.0, isSea > 0.5 ? 6.0 : 2.2, d));
  vec3 col = mix(water, skyColor, fres * 0.85);
  vec3 h = normalize(sunDir + v);
  float spec = pow(max(dot(n, h), 0.0), 220.0) * 3.0 + pow(max(dot(n, h), 0.0), 30.0) * 0.12;
  col += sunColor * spec;
  // 泡（岸辺・波打ち際）
  float foam = 0.0;
  if (isSea > 0.5) {
    float sw = sin(d * 2.4 - time * 1.1 + vnoise(uv * 0.08) * 6.0);
    foam = smoothstep(0.82, 1.0, sw) * smoothstep(3.0, 0.4, d);
    foam += smoothstep(0.45, 0.0, d) * (0.55 + 0.45 * sin(time * 0.9 + uv.y * 0.05));
    foam *= smoothstep(0.35, 0.7, vnoise(uv * 1.6 + time * 0.2));
  } else {
    foam = smoothstep(0.35, 0.0, d) * 0.6 * smoothstep(0.3, 0.8, vnoise(uv * 2.0 - f));
  }
  foam += foamAmt * smoothstep(0.55, 0.9, vnoise(uv * 1.3 - f * 1.4)) ;
  col = mix(col, vec3(0.95, 0.97, 0.98), clamp(foam, 0.0, 1.0) * 0.85);
  float alpha = mix(0.28, opacityMax, smoothstep(0.0, isSea > 0.5 ? 3.5 : 1.4, d));
  alpha = max(alpha, fres * 0.9);
  alpha = max(alpha, clamp(foam, 0.0, 1.0));
  alpha *= smoothstep(-0.05, 0.08, d);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function waterMaterial(env, opts) {
  const sky = env.sky;
  return new THREE.ShaderMaterial({
    vertexShader: WATER_VS, fragmentShader: WATER_FS, transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      time: { value: 0 }, sunDir: { value: env.sunDir }, sunColor: { value: new THREE.Color(sky.sun) },
      deepColor: { value: new THREE.Color(opts.deep) }, shallowColor: { value: new THREE.Color(opts.shallow) },
      skyColor: { value: new THREE.Color(sky.horizon).lerp(new THREE.Color(sky.top), 0.35) },
      flow: { value: new THREE.Vector2(...(opts.flow || [0, 0])) }, foamAmt: { value: opts.foam || 0 },
      isSea: { value: opts.sea ? 1 : 0 }, waveAmp: { value: opts.wave || 0 }, opacityMax: { value: opts.opacity || 0.9 },
    }]),
  });
}

const FALL_FS = `
uniform float time; uniform vec3 sunColor;
varying vec2 vUv;
#include <fog_pars_fragment>
${NOISE}
void main(){
  float streak = vnoise(vec2(vUv.x * 40.0, vUv.y * 3.0 + time * 2.6));
  float streak2 = vnoise(vec2(vUv.x * 90.0 + 3.0, vUv.y * 6.0 + time * 4.0));
  float w = smoothstep(0.25, 0.95, streak * 0.6 + streak2 * 0.5);
  vec3 col = mix(vec3(0.62, 0.74, 0.78), vec3(0.97, 0.99, 1.0), w) * (0.8 + 0.2 * sunColor);
  float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  float a = (0.55 + 0.45 * w) * edge;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const FALL_VS = `
varying vec2 vUv;
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

export class WaterSystem {
  constructor(scene, recipe, terrain, env, stage) {
    this.scene = scene;
    this.season = stage.season || {};
    this.objects = [];
    this.mats = [];
    for (const w of recipe.water) {
      if (w.type === 'pond') this._pond(w, terrain, env);
      if (w.type === 'river') this._river(w, terrain, env);
      if (w.type === 'sea') this._sea(w, terrain, env);
    }
  }

  _add(mesh, mat) { this.scene.add(mesh); this.objects.push(mesh); if (mat) this.mats.push(mat); }

  _pond(w, terrain, env) {
    const rings = 10, segs = 56, pos = [], dep = [], idx = [];
    pos.push(w.x, w.level, w.z); dep.push(w.level - terrain.heightAt(w.x, w.z));
    for (let r = 1; r <= rings; r++) for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2, rr = (r / rings) * w.r;
      const x = w.x + Math.cos(a) * rr, z = w.z + Math.sin(a) * rr;
      pos.push(x, w.level, z); dep.push(w.level - terrain.heightAt(x, z));
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
    for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) {
      const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + ((s + 1) % segs), c = a + segs, d = b + segs;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    g.setIndex(idx);
    if (this.season.frozenPond) {
      // 凍った池：白っぽい氷の面
      const ice = new THREE.MeshStandardMaterial({ color: '#cfdfe8', roughness: 0.12, metalness: 0.0, transparent: true, opacity: 0.95, envMapIntensity: 1.2 });
      const mesh = new THREE.Mesh(g, ice); mesh.position.y = 0.02;
      this._add(mesh);
      return;
    }
    const m = waterMaterial(env, { deep: '#1f3a2e', shallow: '#4a6a4a', opacity: 0.92 });
    this._add(new THREE.Mesh(g, m), m);
  }

  _ribbon(rx, hw, levelFn, z0, z1, terrain, env, step = 2) {
    const across = 10, pos = [], dep = [], idx = [];
    let rows = 0;
    for (let z = z0; z <= z1 + 1e-6; z += step) {
      const r = rx(z), w = hw(z) + 2.2, y = levelFn(z);
      for (let i = 0; i <= across; i++) {
        const x = r - w + (2 * w * i) / across;
        pos.push(x, y, z); dep.push(y - terrain.heightAt(x, z));
      }
      rows++;
    }
    const A = across + 1;
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < across; i++) {
      const a = r * A + i, b = a + 1, c = a + A, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    g.setIndex(idx);
    return g;
  }

  _river(w, terrain, env) {
    const { rx, hw, level, fallZ } = w;
    const upper = this._ribbon(rx, hw, (z) => level(Math.min(z, fallZ - 0.01)), w.z0, fallZ, terrain, env);
    const lower = this._ribbon(rx, hw, (z) => level(Math.max(z, fallZ)), fallZ, w.z1, terrain, env);
    const wint = this.season.snow;
    const m = waterMaterial(env, { deep: wint ? '#1a3640' : '#1d4a52', shallow: wint ? '#5a7a7e' : '#5d8c80', flow: [0, 0.9], foam: 0.12, opacity: 0.88 });
    this._add(new THREE.Mesh(upper, m), m);
    this._add(new THREE.Mesh(lower, m));
    // 滝
    const top = level(fallZ - 0.01), bot = level(fallZ) - 0.2;
    const r = rx(fallZ), ww = hw(fallZ) + 0.4;
    const fg = new THREE.PlaneGeometry(ww * 2, top - bot, 12, 6);
    const p = fg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), x = p.getX(i);
      const t = (y + (top - bot) / 2) / (top - bot); // 0 下 .. 1 上
      p.setZ(i, (1 - t) * (1 - t) * 1.6 + Math.sin(x * 0.8) * 0.12);
    }
    fg.computeVertexNormals();
    const fm = new THREE.ShaderMaterial({
      vertexShader: FALL_VS, fragmentShader: FALL_FS, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, sunColor: { value: new THREE.Color(env.sky.sun) } }]),
    });
    const fall = new THREE.Mesh(fg, fm);
    fall.position.set(r, (top + bot) / 2, fallZ + 0.1);
    this._add(fall, fm);
    // 滝つぼの泡
    const foamG = new THREE.CircleGeometry(ww * 1.1, 32);
    foamG.rotateX(-Math.PI / 2);
    const dep = new Float32Array(foamG.attributes.position.count).fill(0.05);
    foamG.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1));
    const foamM = waterMaterial(env, { deep: '#e8f0f0', shallow: '#ffffff', foam: 1.4, flow: [0, 1.8], opacity: 0.8 });
    const foam = new THREE.Mesh(foamG, foamM);
    foam.position.set(r, bot + 0.27, fallZ + 2.6);
    foam.scale.set(1, 1, 0.6);
    this._add(foam, foamM);
    // しぶき
    this.mist = this._mist(r, bot + 0.6, fallZ + 1.5, ww);
    this._add(this.mist);
  }

  _mist(x, y, z, w) {
    const N = 120, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) seed[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const gg = c.getContext('2d'); const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
    const m = new THREE.PointsMaterial({ map: tex, size: 1.6, transparent: true, opacity: 0.35, depthWrite: false, color: '#f4f8fa' });
    const p = new THREE.Points(g, m);
    p.userData = { x, y, z, w, seed };
    p.frustumCulled = false;
    return p;
  }

  _sea(w, terrain, env) {
    // 近景（陸地付近を細かく）
    const x0 = -40, x1 = 240, z0 = -200, z1 = 200, st = 2.5;
    const nx = Math.round((x1 - x0) / st), nz = Math.round((z1 - z0) / st);
    const pos = [], dep = [], idx = [];
    for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * st, z = z0 + iz * st;
      pos.push(x, w.level, z);
      const inside = Math.abs(x) <= 190 && Math.abs(z) <= 190;
      dep.push(inside ? w.level - terrain.heightAt(x, z) : 9);
    }
    const A = nx + 1;
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const a = iz * A + ix, b = a + 1, c = a + A, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    g.setIndex(idx);
    const wint = this.season.snow;
    const m = waterMaterial(env, { deep: wint ? '#1d4561' : '#0f4f7a', shallow: wint ? '#4f8a92' : '#3fb3b0', sea: true, wave: wint ? 0.3 : 0.22, opacity: 0.94 });
    this._add(new THREE.Mesh(g, m), m);
    // 遠景の海（粗いグリッド）
    const far = new THREE.PlaneGeometry(3000, 3000, 30, 30);
    far.rotateX(-Math.PI / 2);
    const fp = far.attributes.position;
    const fd = new Float32Array(fp.count).fill(12);
    far.setAttribute('aDepth', new THREE.BufferAttribute(fd, 1));
    const farMesh = new THREE.Mesh(far, m);
    farMesh.position.set(0, w.level - 0.06, 0);
    // 近景と重ならないよう、中央部を下げる
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), z = fp.getZ(i);
      if (x > -40 && x < 240 && Math.abs(z) < 200) fp.setY(i, -2);
    }
    this._add(farMesh);
  }

  update(dt, time) {
    for (const m of this.mats) m.uniforms.time.value = time;
    if (this.mist) {
      const { x, y, z, w, seed } = this.mist.userData;
      const pos = this.mist.geometry.attributes.position.array;
      for (let i = 0; i < seed.length; i++) {
        const t = (time * 0.35 + seed[i] * 7) % 1;
        pos[i * 3] = x + (seed[i] - 0.5) * w * 2 + Math.sin(seed[i] * 40 + time) * 0.5;
        pos[i * 3 + 1] = y + t * 3.5;
        pos[i * 3 + 2] = z + (seed[(i + 7) % seed.length] - 0.3) * 3 + t * 1.5;
      }
      this.mist.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    for (const o of this.objects) { this.scene.remove(o); o.geometry.dispose(); o.material.map?.dispose?.(); o.material.dispose(); }
  }
}
