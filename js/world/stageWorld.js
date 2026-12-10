// ============================================================
//  ステージ管理：1ステージ分の3D世界を構築・更新・破棄する
//  （現在のステージだけを読み込み、退出時にすべて解放）
// ============================================================
import * as THREE from '../../vendor/three.module.js?v=20261210-224710';
import { RECIPES } from './heightfields.js?v=20261210-224710';
import { Terrain } from './terrain.js?v=20261210-224710';
import { Environment } from './environment.js?v=20261210-224710';
import { WaterSystem } from './water.js?v=20261210-224710';
import { Vegetation, GrassField } from './vegetation.js?v=20261210-224710';
import { Props } from './props.js?v=20261210-224710';

const tick = () => new Promise((r) => setTimeout(r, 0));

export class StageWorld {
  constructor(renderer, scene, stage, quality, opts = {}) {
    this.renderer = renderer; this.scene = scene; this.stage = stage; this.quality = quality; this.opts = opts;
  }

  async build(progress = () => {}) {
    const { scene, stage, quality } = this;
    progress(0.05, '地形を形づくっています');
    await tick();
    this.recipe = RECIPES[stage.terrain.recipe](stage);
    this.terrain = new Terrain(this.recipe, stage, quality);
    progress(0.2, '木々を植えています');
    await tick();
    this.vegetation = new Vegetation(scene, this.recipe, this.terrain, stage, quality);
    this.colliders = this.vegetation.colliders;
    progress(0.35, '地面を描いています');
    await tick();
    const groundTex = this.terrain.paintGround(quality, this.vegetation.trees);
    scene.add(this.terrain.buildMesh(groundTex));
    progress(0.5, '空と光を整えています');
    await tick();
    this.env = new Environment(scene, stage, quality, this.terrain, this.opts.sky);
    this._envMap();
    this.water = new WaterSystem(scene, this.recipe, this.terrain, this.env, stage);
    progress(0.65, '森を育てています');
    await tick();
    this.vegetation.build(stage);
    this.props = new Props(scene, this.recipe, this.terrain, stage, this.colliders, this.vegetation.uniforms);
    progress(0.8, '草花を揺らしています');
    await tick();
    this.grass = new GrassField(scene, this.recipe, this.terrain, stage, quality);
    progress(0.9, 'もうすぐです');
    await tick();
  }

  // 金属・宝石や馬の毛並みの反射に使う環境マップ（空から生成）
  _envMap() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    const s = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.env.skyMat.clone());
    sky.material.uniforms.cloudOn.value = 0;
    sky.material.uniforms.groundColor.value = new THREE.Color(this.stage.palette.grassA).multiplyScalar(0.6);
    s.add(sky);
    this.envRT = pm.fromScene(s, 0.03);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.85;
    sky.geometry.dispose(); sky.material.dispose(); pm.dispose();
  }

  update(dt, time, camera, playerPos) {
    this.env.update(dt, time, camera);
    this.water.update(dt, time);
    this.vegetation.update(dt, time, camera, this.quality.far);
    this.grass.update(dt, time, playerPos);
  }

  dispose() {
    this.grass?.dispose();
    this.props?.dispose();
    this.vegetation?.dispose();
    this.water?.dispose();
    this.env?.dispose();
    if (this.terrain) { this.scene.remove(this.terrain.mesh); this.terrain.dispose(); }
    this.envRT?.dispose();
    this.scene.environment = null;
  }
}
