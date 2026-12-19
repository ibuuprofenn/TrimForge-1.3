import * as THREE from 'three';
import {
  BoxGeometry,
  Mesh,
  Group,
  MeshLambertMaterial
} from 'three';
import {
  faces,
  equipmentParts
} from './textureCompositor.js';
export function pixelTexture(image) {
  const tex = image instanceof HTMLCanvasElement ? new THREE.CanvasTexture(image) : new THREE.Texture(image);
  tex.needsUpdate = true;
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function cuboid(dims, padding, layout, atlas, material, mirror = false) {
  const [w, h, d] = dims, geometry = new BoxGeometry(w + 2 * padding, h + 2 * padding, d + 2 * padding);
  const rect = faces(...layout),
    uv = geometry.attributes.uv;
  ['left', 'right', 'top', 'bottom', 'front', 'back'].forEach((name, i) => {
    // Stay inside the face at grazing angles, where adjacent atlas cells may be opaque.
    const [x, y, r, b] = rect[name], inset = .0125, s = (x + inset) / atlas[0], e = (x + r - inset) / atlas[0];
    let t = 1 - (y + inset) / atlas[1],
      f = 1 - (y + b - inset) / atlas[1];
    if (name === 'bottom')[t, f] = [f, t];
    uv.setXY(i * 4, s, t);
    uv.setXY(i * 4 + 1, e, t);
    uv.setXY(i * 4 + 2, s, f);
    uv.setXY(i * 4 + 3, e, f);
  });
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  if (mirror) mesh.scale.x = -1;
  return mesh;
}

function skinLayout(slim) {
  const a = slim ? 3 : 4;
  return {
    head: [
      [0, 0],
      [32, 0],
      [8, 8, 8]
    ],
    torso: [
      [16, 16],
      [16, 32],
      [8, 12, 4]
    ],
    rArm: [
      [40, 16],
      [40, 32],
      [a, 12, 4]
    ],
    lArm: [
      [32, 48],
      [48, 48],
      [a, 12, 4]
    ],
    rLeg: [
      [0, 16],
      [0, 32],
      [4, 12, 4]
    ],
    lLeg: [
      [16, 48],
      [0, 48],
      [4, 12, 4]
    ]
  };
}
const skinMaterial = (map) => new MeshLambertMaterial({
  map,
  alphaTest: .5,
  side: THREE.DoubleSide
});
export class PlayerModel {
  constructor(compositor) {
    this.compositor = compositor;
    this.root = new Group();
    this.body = new Group();
    this.root.add(this.body);
    this.joints = {};
    this.armorMeshes = {};
    this.overlays = [];
    this.pose = 'stand';
    this.slim = false;
    this.external = null;
    this.overlay = true;
    this.root.scale.setScalar(1 / 16);
    this.rebuild();
  }
  rebuild() {
    this.body.traverse(o => {
      if (o.isMesh) o.geometry.dispose()
    });
    this.body.clear();
    this.skinMat?.map?.dispose();
    this.skinMat?.dispose();
    Object.values(this.armorMeshes).forEach(e => {
      e.mat.map.dispose();
      e.mat.dispose()
    });
    this.armorMeshes = {};
    this.skinMat = skinMaterial(this.external ? pixelTexture(this.external) : null);
    this.skinMat.visible = !!this.external;
    this.overlays = [];
    const hip = new Group();
    hip.position.y = 12;
    this.body.add(hip);
    this.hip = hip;
    const armX = 4 + (this.slim ? 1.5 : 2);
    const pivots = {
      head: [0, 12, 0],
      torso: [0, 0, 0],
      rArm: [-armX, 10, 0],
      lArm: [armX, 10, 0],
      rLeg: [-2, 12, 0],
      lLeg: [2, 12, 0]
    };
    this.centers = {
      head: 4,
      torso: 6,
      rArm: -4,
      lArm: -4,
      rLeg: -6,
      lLeg: -6
    };
    for (const [name, [inner, outer, dims]] of Object.entries(skinLayout(this.slim))) {
      const g = new Group();
      this.joints[name] = g;
      g.position.set(...pivots[name]);
      (name.endsWith('Leg') ? this.body : hip).add(g);
      for (const [index, origin] of [inner, outer].entries()) {
        const pad = index ? (name === 'head' ? .5 : .25) : 0;
        const mesh = cuboid(dims, pad, [...origin, ...dims], [64, 64], this.skinMat);
        mesh.position.y = this.centers[name];
        g.add(mesh);
        if (index) {
          mesh.visible = this.overlay;
          this.overlays.push(mesh)
        }
      }
    }
    if (this.build) this.setBuild(this.build, true);
  }
  setSkin(image) {
    this.external = image;
    const old = this.skinMat.map;
    this.skinMat.map = image ? pixelTexture(image) : null;
    this.skinMat.visible = !!image;
    this.skinMat.needsUpdate = true;
    old?.dispose()
  }
  setArms(slim) {
    if (this.slim !== slim) {
      this.slim = slim;
      this.rebuild()
    }
  }
  setOuter(on) {
    this.overlay = on;
    this.overlays.forEach(m => m.visible = on)
  }
  setBuild(build, force = false) {
    this.build = build;
    for (const [slot, piece] of Object.entries(build)) {
      const key = JSON.stringify(piece),
        old = this.armorMeshes[slot];
      if (old?.key === key && !force) continue;
      if (old) {
        old.meshes.forEach(m => {
          m.removeFromParent();
          m.geometry.dispose()
        });
        old.mat.map.dispose();
        old.mat.dispose();
        delete this.armorMeshes[slot]
      }
      if (piece.base === 'none') continue;
      const atlas = this.compositor.compose(slot, piece);
      if (!atlas) continue;
      const mat = skinMaterial(pixelTexture(atlas));
      const names = {
        helmet: ['head'],
        chestplate: ['torso', 'lArm', 'rArm'],
        leggings: ['torso', 'lLeg', 'rLeg'],
        boots: ['lLeg', 'rLeg']
      } [slot];
      const meshes = names.map(name => {
        const part = name.endsWith('Arm') ? 'arm' : name.endsWith('Leg') ? 'leg' : name,
          layout = equipmentParts[part];
        const dims = layout.slice(2);
        if (part === 'arm' && this.slim) dims[0] = 3;
        const mesh = cuboid(dims, slot === 'leggings' ? .47 : slot === 'helmet' ? .92 : .81, layout, [64,
          32
        ], mat, name === 'lArm' || name === 'lLeg');
        mesh.position.y = this.centers[name];
        this.joints[name].add(mesh);
        return mesh;
      });
      this.armorMeshes[slot] = {
        mat,
        meshes,
        key
      };
    }
  }
  update(dt, t) {
    const phase = Math.sin(t * (this.pose === 'run' ? 8 : 4.2)),
      angles = {
        rArm: [0, 0, -.07],
        lArm: [0, 0, .07],
        rLeg: [0, 0, -.027],
        lLeg: [0, 0, .027],
        head: [0, -.035, 0],
        torso: [0, 0, 0]
      },
      speed = 1 - Math.exp(-dt * 10);
    let lean = 0,
      offset = 0,
      z = 0;
    switch (this.pose) {
      case 'walk':
      case 'run': {
        const run = this.pose === 'run',
          s = phase * (run ? .98 : .52);
        angles.rArm[0] = -s;
        angles.lArm[0] = s;
        angles.rLeg[0] = s;
        angles.lLeg[0] = -s;
        lean = run ? .2 : .045;
        offset = .65 * Math.abs(phase);
        break
      }
      case 'sneak':
        lean = .5;
        angles.rLeg[0] = angles.lLeg[0] = -.53;
        angles.rArm[0] = angles.lArm[0] = -.44;
        angles.head[0] = -.33;
        offset = -1.9;
        z = -2;
        break;
      case 'combat':
        angles.rArm = [-1.15, -.18, -.2];
        angles.lArm = [-.57, .19, .23];
        angles.rLeg[0] = -.3;
        angles.lLeg[0] = .35;
        angles.head[1] = -.18;
        lean = .12;
        break;
      case 'tpose':
        angles.rArm[2] = -Math.PI / 2;
        angles.lArm[2] = Math.PI / 2;
        break;
    }
    for (const [name, a] of Object.entries(angles)) {
      const r = this.joints[name].rotation;
      r.set(r.x + (a[0] - r.x) * speed, r.y + (a[1] - r.y) * speed, r.z + (a[2] - r.z) * speed)
    }
    this.hip.rotation.x += (lean - this.hip.rotation.x) * speed;
    this.body.position.y += (.83 + offset - this.body.position.y) * speed;
    this.hip.position.z += (z - this.hip.position.z) * speed;
  }
}
