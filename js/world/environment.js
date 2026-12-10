// ============================================================
//  空・光・霧・遠景の山並み・空気中の粒子
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261210-224710';
import { Simplex, smoothstep } from './noise.js?v=20261210-224710';
import { softDotTexture, rayTexture } from './textures.js?v=20261210-224710';

const SKY_VS = `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = normalize(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w; // 常に最遠
}`;

const SKY_FS = `
uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 groundColor;
uniform vec3 sunDir; uniform vec3 sunColor; uniform float time; uniform float cloudCover; uniform float cloudOn;
varying vec3 vDir;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(horizonColor, topColor, pow(clamp(y, 0.0, 1.0), 0.5));
  col = mix(col, groundColor, smoothstep(0.0, -0.25, y));
  float sd = max(dot(d, sunDir), 0.0);
  // 太陽方向の地平線の暖かい霞
  float hz = pow(1.0 - abs(y), 6.0);
  col += sunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.45) ;
  col += sunColor * hz * pow(sd, 2.0) * 0.18;
  if (cloudOn > 0.5 && y > 0.0) {
    vec2 uv = d.xz / (y + 0.10) * 0.55 + vec2(time * 0.006, time * 0.002);
    float f = fbm(uv * 1.3);
    float f2 = fbm(uv * 1.3 + sunDir.xz * 0.08);
    float c = smoothstep(1.0 - cloudCover - 0.05, 1.0 - cloudCover + 0.32, f);
    float lit = clamp((f - f2) * 4.0 + 0.6, 0.0, 1.0);
    vec3 cc = mix(horizonColor * 0.82 + vec3(0.04), vec3(1.0, 0.99, 0.97), lit);
    cc += sunColor * pow(sd, 6.0) * 0.35;
    c *= smoothstep(0.0, 0.14, y);
    col = mix(col, cc, c * 0.92);
  }
  float disc = smoothstep(0.99935, 0.99965, sd);
  col += sunColor * disc * 6.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Environment {
  constructor(scene, stage, quality, terrain, overrides = null) {
    this.scene = scene;
    this.objects = [];
    const sky = { ...stage.sky, ...(overrides || {}) };
    this.sky = sky;
    const lin = (h) => new THREE.Color(h);
    const el = THREE.MathUtils.degToRad(sky.sunElev), az = THREE.MathUtils.degToRad(sky.sunAzim);
    this.sunDir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();

    // 霧
    scene.fog = new THREE.Fog(lin(sky.fog), sky.fogNear * quality.fogScale, sky.fogFar * quality.fogScale);
    scene.background = lin(sky.horizon);

    // 空
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        topColor: { value: lin(sky.top) }, horizonColor: { value: lin(sky.horizon) }, groundColor: { value: lin(sky.fog) },
        sunDir: { value: this.sunDir }, sunColor: { value: lin(sky.sun) }, time: { value: 0 },
        cloudCover: { value: sky.clouds ?? 0.4 }, cloudOn: { value: quality.clouds ? 1 : 0 },
      },
    });
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), this.skyMat);
    skyMesh.frustumCulled = false; skyMesh.renderOrder = -10;
    this.skyMesh = skyMesh;
    this._add(skyMesh);

    // 光
    const hemi = new THREE.HemisphereLight(lin(sky.hemiSky), lin(sky.hemiGround), sky.hemiIntensity);
    this._add(hemi);
    const sun = new THREE.DirectionalLight(lin(sky.sun), sky.sunIntensity);
    sun.position.copy(this.sunDir).multiplyScalar(200);
    this._add(sun);
    this.sun = sun;

    // 遠景の山並み
    this._add(this._mountains(stage, terrain, sky));

    // 空気中の粒子（光の粒・花粉）
    this.motes = this._motes(stage);
    this._add(this.motes);
    this.snow = null;
    if (stage.season && stage.season.snowfall) { this.snow = this._snowfall(); this._add(this.snow); this.motes.visible = false; }
    this.rays = null;
    if (stage.id === 'forest') { this.rays = this._godRays(terrain, stage); this._add(this.rays); }
  }

  _add(o) { this.scene.add(o); this.objects.push(o); }

  _mountains(stage, terrain, sky) {
    const n = new Simplex(stage.seed + 7);
    const A = 160, R = [0, 0.03, 0.08, 0.16, 0.3, 0.5, 0.75, 1.0];
    const rOuter = 820;
    const pos = [], col = [], idx = [];
    const horizon = new THREE.Color(sky.horizon), fogC = new THREE.Color(sky.fog);
    const green = new THREE.Color(stage.palette.grassA).multiplyScalar(0.55);
    const blue = new THREE.Color('#6f86a0');
    const isCoast = stage.id === 'coast';
    const c = new THREE.Color();
    for (let ai = 0; ai <= A; ai++) {
      const a = (ai / A) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const rIn = 189 / Math.max(Math.abs(ca), Math.abs(sa));
      const edgeH = terrain.heightAt(ca * rIn * 0.995, sa * rIn * 0.995);
      // 海側（+x）は山を沈める
      let seaF = 0;
      if (isCoast) seaF = smoothstep(0.55, 0.85, ca);
      const peak = 55 + 70 * (n.fbm(ca * 2.2 + 3, sa * 2.2, 4) * 0.5 + 0.5) + 30 * n.ridge(ca * 5, sa * 5, 3);
      for (let ri = 0; ri < R.length; ri++) {
        const t = R[ri];
        const r = rIn + (rOuter - rIn) * t;
        let h;
        if (t < 0.3) h = edgeH + (peak * 0.55 - edgeH) * smoothstep(0, 0.3, t) + 6 * n.noise(a * 9, t * 7);
        else h = peak * (0.55 + 0.45 * Math.sin(Math.min(1, (t - 0.3) / 0.4) * Math.PI * 0.5)) * (t > 0.75 ? 1 - (t - 0.75) * 1.4 : 1) + 10 * n.noise(a * 14, t * 3);
        h = h * (1 - seaF) + (-30) * seaF;
        if (t === 0) h = edgeH - 0.8 * (1 - seaF) - 30 * seaF;
        pos.push(ca * r, h, sa * r);
        // 大気遠近：遠いほど空の色に近づく
        const far = smoothstep(0.05, 0.9, t);
        c.copy(green).lerp(blue, smoothstep(0.0, 0.5, t)).lerp(horizon, 0.25 + far * 0.55);
        if (t < 0.05) c.copy(fogC);
        const hl = smoothstep(peak * 0.65, peak, h) * 0.12;
        c.offsetHSL(0, 0, hl);
        // 冬は山頂に雪
        if (stage.season && stage.season.snow) c.lerp(new THREE.Color('#e9eef3'), Math.min(1, smoothstep(peak * 0.45, peak * 0.85, h) * 0.85 + (t > 0.05 && t < 0.3 ? 0.55 : 0)));
        col.push(c.r, c.g, c.b);
      }
    }
    const RL = R.length;
    for (let ai = 0; ai < A; ai++) for (let ri = 0; ri < RL - 1; ri++) {
      const a = ai * RL + ri, b = (ai + 1) * RL + ri, cc = a + 1, d = b + 1;
      idx.push(a, cc, b, b, cc, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }

  _motes(stage) {
    const N = 160, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 40; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = (Math.random() - 0.5) * 40; seed[i] = Math.random() * 100; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const color = stage.id === 'grassland' ? '#fff3c8' : stage.id === 'coast' ? '#ffffff' : '#fff6d8';
    const m = new THREE.PointsMaterial({ map: softDotTexture(), color, size: 0.09, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.userData.base = pos.slice();
    return p;
  }

  _godRays(terrain, stage) {
    const grp = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ map: rayTexture(), color: '#fff4d6', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true });
    const geo = new THREE.PlaneGeometry(6, 26);
    geo.translate(0, 13, 0);
    const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const sunTilt = Math.atan2(this.sunDir.x, this.sunDir.y);
    for (let i = 0; i < 46; i++) {
      const x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 300;
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, terrain.heightAt(x, z) - 1, z);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.z = -sunTilt * 0.5;
      mesh.scale.set(0.6 + rnd() * 1.2, 0.8 + rnd() * 0.5, 1);
      grp.add(mesh);
    }
    return grp;
  }

  // 降雪：視点のまわりの箱の中で雪片を落とし続ける
  _snowfall() {
    const N = 1400, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 50; pos[i * 3 + 1] = Math.random() * 20; pos[i * 3 + 2] = (Math.random() - 0.5) * 50; seed[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ map: softDotTexture(), color: '#ffffff', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.userData = { base: pos.slice(), seed };
    return p;
  }

  update(dt, time, camera) {
    this.skyMat.uniforms.time.value = time;
    if (this.snow) {
      const cp = camera.getWorldPosition(this._sp || (this._sp = new THREE.Vector3()));
      const a = this.snow.geometry.attributes.position.array, { base, seed } = this.snow.userData;
      for (let i = 0; i < seed.length; i++) {
        const sd = seed[i];
        let y = base[i * 3 + 1] - time * (0.9 + sd * 0.7);
        y = ((y % 20) + 20) % 20;
        let x = base[i * 3] + Math.sin(time * 0.6 + sd * 30) * 0.8 + time * 0.4;
        let z = base[i * 3 + 2] + Math.cos(time * 0.5 + sd * 20) * 0.8;
        x = ((x - cp.x) % 50 + 75) % 50 - 25 + cp.x;
        z = ((z - cp.z) % 50 + 75) % 50 - 25 + cp.z;
        a[i * 3] = x; a[i * 3 + 1] = cp.y - 6 + y; a[i * 3 + 2] = z;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    if (this.rays) {
      const cp = camera.getWorldPosition(this._cp || (this._cp = new THREE.Vector3()));
      for (const r of this.rays.children) r.rotation.y = Math.atan2(cp.x - r.position.x, cp.z - r.position.z);
    }
    this.skyMesh.position.copy(camera.position);
    // 粒子は視点の周りで漂わせる
    const p = this.motes, pos = p.geometry.attributes.position.array, base = p.userData.base, seed = p.geometry.attributes.seed.array;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let i = 0; i < seed.length; i++) {
      const s = seed[i];
      let x = base[i * 3] + Math.sin(time * 0.2 + s) * 1.5 + time * 0.25;
      let z = base[i * 3 + 2] + Math.cos(time * 0.17 + s * 1.3) * 1.5;
      x = ((x - cx) % 40 + 60) % 40 - 20 + cx;
      z = ((z - cz) % 40 + 60) % 40 - 20 + cz;
      pos[i * 3] = x; pos[i * 3 + 2] = z;
      pos[i * 3 + 1] = cy - 2.0 + base[i * 3 + 1] * 0.7 + Math.sin(time * 0.3 + s) * 0.4;
    }
    p.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    for (const o of this.objects) {
      this.scene.remove(o);
      o.traverse?.((c) => { c.geometry?.dispose(); if (c.material) { (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => m.dispose()); } });
    }
    this.scene.fog = null;
  }
}
