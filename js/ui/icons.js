// ============================================================
//  図鑑・発見演出用のアイコンを3Dモデルからその場で描画する
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261210-184504';
import { buildItemModel, disposeObject } from '../world/itemModels.js?v=20261210-184504';
import { HorseRig } from '../game/horse.js?v=20261210-184504';

export class IconRenderer {
  constructor(renderer) {
    this.renderer = renderer;
    this.cache = new Map();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50);
    const hemi = new THREE.HemisphereLight('#fffaf0', '#6a5a40', 1.3);
    const key = new THREE.DirectionalLight('#fff4e0', 2.4); key.position.set(2, 4, 3);
    const rim = new THREE.DirectionalLight('#cfe0ff', 1.0); rim.position.set(-3, 2, -2);
    this.scene.add(hemi, key, rim);
    // 金属の映り込み用の簡易環境マップ
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const sph = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(0.35,0.3,0.24), vec3(1.0,0.97,0.9), smoothstep(-0.4, 0.6, y)); float s = pow(max(dot(normalize(vP), normalize(vec3(0.5,0.7,0.4))),0.0), 40.0); gl_FragColor = vec4(c + vec3(3.0)*s, 1.0); }',
    }));
    env.add(sph);
    this.envRT = pm.fromScene(env, 0.02);
    this.scene.environment = this.envRT.texture;
    pm.dispose(); sph.geometry.dispose(); sph.material.dispose();
  }

  _target(size) {
    if (!this.rt || this.rt.width !== size) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
      this.rt.texture.colorSpace = THREE.SRGBColorSpace;
    }
    return this.rt;
  }

  _render(obj, size, framing) {
    const r = this.renderer, rt = this._target(size);
    this.scene.add(obj);
    framing();
    const prevTarget = r.getRenderTarget(), prevClear = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha();
    const prevTone = r.toneMapping;
    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(this.scene, this.camera);
    const px = new Uint8Array(size * size * 4);
    r.readRenderTargetPixels(rt, 0, 0, size, size, px);
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClear, prevAlpha);
    r.toneMapping = prevTone;
    this.scene.remove(obj);
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const src = (size - 1 - y) * size * 4;
      img.data.set(px.subarray(src, src + size * 4), y * size * 4);
    }
    // プリマルチプライ解除（半透明部分の色を正しく）
    for (let i = 0; i < img.data.length; i += 4) {
      const a = img.data[i + 3];
      if (a > 0 && a < 255) { const k = 255 / a; img.data[i] = Math.min(255, img.data[i] * k); img.data[i + 1] = Math.min(255, img.data[i + 1] * k); img.data[i + 2] = Math.min(255, img.data[i + 2] * k); }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  item(def, size = 192) {
    if (this.cache.has(def.id)) return this.cache.get(def.id);
    let url = '';
    try {
      const obj = buildItemModel(def);
      obj.scale.setScalar(1);
      const box = new THREE.Box3().setFromObject(obj);
      const ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const rad = Math.max(sz.x, sz.y, sz.z) * 0.62;
      url = this._render(obj, size, () => {
        const dist = rad / Math.tan(THREE.MathUtils.degToRad(14)) * 1.05;
        const dir = new THREE.Vector3(0.55, 0.62, 1).normalize();
        this.camera.position.copy(ctr).addScaledVector(dir, dist);
        this.camera.lookAt(ctr);
        this.camera.near = dist * 0.05; this.camera.far = dist * 4; this.camera.updateProjectionMatrix();
      });
      disposeObject(obj);
    } catch (e) { console.warn('icon', def.id, e); }
    this.cache.set(def.id, url);
    return url;
  }

  horsePortrait(size = 384) {
    if (this.cache.has('__horse')) return this.cache.get('__horse');
    let url = '';
    try {
      const rig = new HorseRig();
      rig.update({ dt: 0.016, speed: 0, phase: 0, w: { stop: 1, walk: 0, trot: 0, canter: 0 }, turn: 0, lookYaw: 0, shake: 0, affection01: 0.5 });
      url = this._render(rig.root, size, () => {
        this.camera.position.set(-2.6, -0.35, -2.25);
        this.camera.lookAt(0, -0.95, -1.35);
        this.camera.fov = 34; this.camera.near = 0.05; this.camera.far = 20; this.camera.updateProjectionMatrix();
      });
      this.camera.fov = 28;
      rig.root.traverse((o) => { o.geometry?.dispose(); });
    } catch (e) { console.warn('portrait', e); }
    this.cache.set('__horse', url);
    return url;
  }
}
