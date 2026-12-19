import * as THREE from 'three';
import {
  OrbitControls
} from 'three/addons/controls/OrbitControls.js';
import {
  PlayerModel
} from './playerModel.js';
import {
  Mountains
} from './mountains.js';

export class SceneManager {
  constructor(host, compositor) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance'
    });
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    host.append(r.domElement);
    r.domElement.setAttribute('aria-label', 'Трёхмерный предпросмотр персонажа');
    r.domElement.tabIndex = 0;
    this.scene = new THREE.Scene();
    this.haze = new THREE.Fog(0x282832, 6, 55);
    this.renderer.setClearColor(0, 0);
    this.camera = new THREE.PerspectiveCamera(28, 1, .05, 110);
    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: .10,
      enablePan: false,
      minDistance: 2.6,
      maxDistance: 7.6,
      minPolarAngle: .35,
      maxPolarAngle: Math.PI * .49,
      autoRotateSpeed: .68
    });
    this.assets = compositor;
    this.refreshLandscape();
    this.player = new PlayerModel(compositor);
    this.scene.add(this.player.root);
    this.sky = new THREE.HemisphereLight(0xffeadd, 0xa9a3b0, 1.45);
    this.scene.add(this.sky);
    this.key = new THREE.DirectionalLight(0xffead3, 2.5);
    this.key.position.set(-3.8, 6, 4.2);
    this.key.castShadow = true;
    Object.assign(this.key.shadow.camera, {
      left: -5,
      right: 5,
      top: 5,
      bottom: -5,
      near: .1,
      far: 18
    });
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.normalBias = .018;
    this.scene.add(this.key);
    this.rim = new THREE.DirectionalLight(0xffb675, 1.6);
    this.rim.position.set(-3, 2, -3);
    this.scene.add(this.rim);
    const fill = new THREE.DirectionalLight(0xbad2ff, .77);
    fill.position.set(4, 2, 3);
    this.scene.add(fill);
    this.portrait = new THREE.PointLight(0xffecda, 8, 4.8);
    this.portrait.position.set(-.85, 2.45, 2.25);
    this.scene.add(this.portrait);
    this.fire = new THREE.PointLight(0xff882d, 17, 8);
    this.fire.position.set(-1.98, 1.1, -1.05);
    this.fire.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.landscape.rotation.y);
    this.scene.add(this.fire);
    this.lantern = new THREE.PointLight(0xffa450, 11, 7);
    this.lantern.position.set(1.98, 1.1, -1.05);
    this.lantern.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.landscape.rotation.y);
    this.scene.add(this.lantern);
    this.setTime(15);
    this.setLandscape(true);
    this.resize = new ResizeObserver(() => this.size());
    this.resize.observe(host);
    this.size();
    this.reset();
    this.last = performance.now();
    this.t = 0;
    r.setAnimationLoop(now => {
      const dt = Math.min(.08, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      if (document.hidden) return;
      this.t += dt;
      this.player.update(dt, this.t);
      this.controls.update(dt);
      // Clip nearby fixtures as the camera circles the player.
      const near = Math.max(.05, this.controls.getDistance() - 1.95);
      if (Math.abs(near - this.camera.near) > .015) {
        this.camera.near = near;
        this.camera.updateProjectionMatrix()
      }

      if (this.landscape.clouds) this.landscape.clouds.material.map.offset.x = this.t * .001;
      r.render(this.scene, this.camera);
    });
  }
  refreshLandscape() {
    const visible = this.landscape?.visible ?? true;
    this.landscape?.dispose();
    this.landscape = new Mountains(this.assets);
    this.scene.add(this.landscape);
    this.landscape.visible = visible;
    this.landscape.setDay(this.daylight ?? 1);
  }
  setLandscape(on) {
    this.landscape.visible = on;
    this.scene.background = on ? this.skyColor : null;
    this.scene.fog = on ? this.haze : null;
  }
  size() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix()
  }
  reset() {
    this.controls.reset();
    this.controls.target.set(0, .98, 0);
    this.camera.position.set(2.24, 1.32, 4.97);
    this.controls.update()
  }
  setTime(hour) {
    const daylight = THREE.MathUtils.smoothstep(Math.cos((hour - 12) * Math.PI / 12), -.22, .68);
    const mix = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), daylight);
    this.sky.color.copy(mix(0x8dacf9, 0xffebdf));
    this.sky.groundColor.copy(mix(0x43374a, 0x89808b));
    this.sky.intensity = .54 + daylight * .89;
    this.key.color.copy(mix(0x99bfff, 0xffe3bf));
    this.key.intensity = .86 + 1.55 * daylight;
    this.key.position.x = -3.3 + 1.8 * Math.sin((hour - 12) * Math.PI / 12);
    this.fire.intensity = 6 - 4.5 * daylight;
    this.lantern.intensity = 6 - 4.5 * daylight;
    this.portrait.intensity = 4.9 + daylight * 3.1;
    this.daylight = daylight;
    this.landscape.setDay(daylight);
    this.skyColor ??= new THREE.Color();
    this.skyColor.copy(mix(0x101939, 0x76b8ea));
    this.haze.color.copy(mix(0x203052, 0x9bc6ec));
    this.host.closest('.viewport').style.setProperty('--day', daylight);
  }
  view() {
    return this.camera.position.toArray().map(n => +n.toFixed(4))
  }
  restoreView(pos) {
    if (Array.isArray(pos) && pos.length === 3 && pos.every(n => Number.isFinite(n) && Math.abs(n) < 12)) {
      this.camera.position.fromArray(pos);
      this.controls.update()
    }
  }
  async png() {
    this.renderer.render(this.scene, this.camera);
    return new Promise((ok, fail) => this.renderer.domElement.toBlob(b => b ? ok(b) : fail(Error(
      'Не удалось сохранить PNG')), 'image/png'))
  }
}
