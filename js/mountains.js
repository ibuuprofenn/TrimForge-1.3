import * as THREE from 'three';
import {
  pixelTexture
} from './playerModel.js';

const unit = .58;
const lake = -2.46;
const roundLevel = y => Math.round(y / unit) * unit;

// Two ridgelines surround the camera. The opening between the front peaks
// looks down the valley across the frozen lake.
function elevation(x, z) {
  const r = Math.hypot(x, z);
  const a = Math.atan2(x, -z);
  const far = 5.1 + 1.9 * Math.sin(13 * a + .6) + 1.3 * Math.cos(23 * a + 1.1) +
    .72 * Math.sin(39 * a) - Math.abs(r - 34 - 2 * Math.sin(6 * a)) * .95;
  const ridge = 1.25 - 2.4 * Math.cos(10 * a) + 1.1 * Math.sin(27 * a - .1) -
    Math.abs(r - 21 - 3 * Math.sin(5 * a)) * .76;
  const bank = -2.95 + 1.35 * Math.sin(.38 * x + .12 * z) + .72 * Math.cos(.49 * z - .14 * x);
  const summit = Math.max(far, ridge, bank);
  const ledge = .35 * Math.sin(.9 * x + .62 * z) + .25 * Math.cos(1.64 * z - .31 * x);
  return Math.max(lake, roundLevel(Math.min(summit + ledge, (r - 10) * .53 - 1.25)));
}

export class Mountains extends THREE.Group {
  constructor(assets) {
    super();
    this.rotation.y = Math.atan2(2.24, 4.97);
    this.assets = assets;
    this.maps = new Map();
    this.batches = new Map();
    this.transform = new THREE.Object3D();
    this.buildTerrain();
    this.buildTerrace();
    this.flush();
    this.buildSky();
  }

  texture(path) {
    if (!this.maps.has(path)) {
      const img = this.assets.lookup(path);
      if (!img) return null;
      this.maps.set(path, pixelTexture(img));
    }
    return this.maps.get(path);
  }

  block(name, x, y, z, w = unit, h = w, d = w, near = false) {
    const key = (near ? 'near/' : 'far/') + name;
    if (!this.batches.has(key)) this.batches.set(key, {
      name,
      near,
      matrices: []
    });
    const o = this.transform;
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.updateMatrix();
    this.batches.get(key).matrices.push(o.matrix.clone());
  }

  flush() {
    const geometry = new THREE.BoxGeometry();
    for (const {
        name,
        near,
        matrices
      }
      of this.batches.values()) {
      const map = this.texture('block/' + name + '.png');
      if (!map) continue;
      const mat = new THREE.MeshLambertMaterial({
        map,
        alphaTest: .45
      });
      if (name === 'spruce_leaves') mat.color.setHex(0x52816a);
      const mesh = new THREE.InstancedMesh(geometry, mat, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.castShadow = mesh.receiveShadow = near;
      mesh.computeBoundingSphere();
      this.add(mesh);
    }
    this.batches.clear();
  }

  fir(x, y, z, size) {
    const u = size / 10;
    this.block('spruce_log', x, y + size * .34, z, u, size * .68, u);
    for (const [level, radius] of [
        [2, 2],
        [3, 1],
        [4, 2],
        [5, 1],
        [6, 1],
        [7, 0]
      ]) {
      for (let i = -radius; i <= radius; i++)
        for (let j = -radius; j <= radius; j++) {
          if (Math.abs(i) + Math.abs(j) > radius + 1) continue;
          if (i === 0 && j === 0 && level < 7) continue;
          const X = x + i * u,
            Z = z + j * u,
            top = y + (level + 1) * u;
          this.block('spruce_leaves', X, top - u / 2, Z, u);
          if (level === 7 || (level === 6 && (i || j)) || (radius === 2 && Math.max(Math.abs(i), Math.abs(
              j)) === 2))
            this.block('snow', X, top + .075 * u, Z, u, .15 * u, u);
        }
    }
  }

  buildTerrain() {
    // Omit buried cubes. Only the exposed wall down to the lowest neighbour
    // is necessary, even on the steepest slope.
    const radius = 72;
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        const x = i * unit,
          z = j * unit,
          r = Math.hypot(x, z);
        if (r > radius * unit) continue;
        const y = elevation(x, z);
        if (y === lake) {
          this.block('packed_ice', x, y - unit / 2, z);
          continue;
        }
        const low = Math.min(elevation(x - unit, z), elevation(x + unit, z),
          elevation(x, z - unit), elevation(x, z + unit));
        const rock = (i + 2 * j) % 5 === 0 ? 'andesite' : 'stone';
        const cap = y > 2.2 + .68 * Math.cos(x * 1.2) || (y < .6 && low > y - 1.1);
        this.block(cap ? 'snow' : rock, x, y - unit / 2, z);
        for (let h = y - unit; h > low + .01; h -= unit)
          this.block(h < 0 ? 'deepslate' : rock, x, h - unit / 2, z);
        if (r > 10 && r < 26 && y < 1 && low >= y - unit - .01 && i % 5 === 0 && j % 4 === 0 && (i + j) % 3)
          this.fir(x, y, z, 2.2 + .32 * Math.abs((i - j) % 5));
      }
    for (const [x, z, size] of [
        [-4.3, -5.4, 4.4],
        [4.1, -5.8, 4.15],
        [-3.5, -7.4, 3.8],
        [3.9, -8.6, 3.6],
        [-6.2, 4.5, 4.8],
        [6.3, 4.2, 5.1],
        [1.3, 8.1, 3.9]
      ]) {
      const y = elevation(x, z);
      this.block('stone', x, y + .25, z, 2, .8, 2);
      this.block('snow', x, y + .7, z, 2, .1, 2);
      this.fir(x, y + .75, z, size);
    }
  }

  buildTerrace() {
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++) {
        if (Math.abs(i) + Math.abs(j) > 6) continue;
        const edge = Math.max(Math.abs(i), Math.abs(j)) === 4 || Math.abs(i) + Math.abs(j) === 6;
        const x = i * .54,
          z = j * .54;
        this.block(edge ? 'stone_bricks' : 'spruce_planks', x, -.27, z, .54, .54, .54, true);
        this.block('deepslate', x, -1.52, z, .54, 1.96, .54);
        if (edge) this.block('snow', x, .035, z, .54, .07, .54, true);
      }
    for (const side of [-1, 1]) {
      const x = side * 1.98,
        z = -1.05;
      this.block('spruce_log', x, .42, z, .36, .84, .36, true);
      this.block('spruce_log_top', x, .85, z, .37, .03, .37, true);
      const map = this.texture('item/lantern.png');
      if (!map) continue;
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({
        map,
        alphaTest: .5,
        fog: false
      }));
      lamp.position.set(x, 1.075, z);
      lamp.scale.setScalar(.52);
      this.add(lamp);
    }
  }

  buildSky() {
    const clouds = this.texture('environment/clouds.png');
    if (clouds) {
      clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping;
      clouds.repeat.set(1.4, 1.4);
      this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(210, 210),
        new THREE.MeshBasicMaterial({
          map: clouds,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false
        }));
      this.clouds.rotation.x = Math.PI / 2;
      this.clouds.position.y = 9;
      this.add(this.clouds);
    }
    for (const [key, file] of [
        ['sun', 'sun'],
        ['moon', 'moon/full_moon']
      ]) {
      const map = this.texture('environment/celestial/' + file + '.png');
      if (!map) continue;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map,
        transparent: true,
        fog: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      }));
      sprite.position.set(-11, 9.1, -53);
      sprite.scale.setScalar(11);
      this[key] = sprite;
      this.add(sprite);
    }
  }

  setDay(daylight) {
    if (this.sun) this.sun.material.opacity = daylight;
    if (this.moon) this.moon.material.opacity = 1 - daylight;
    if (this.clouds) this.clouds.material.opacity = .1 + .55 * daylight;
  }

  dispose() {
    const geometries = new Set();
    this.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.isSprite) geometries.add(o.geometry);
      o.material?.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    for (const tex of this.maps.values()) tex.dispose();
    this.removeFromParent();
  }
}
