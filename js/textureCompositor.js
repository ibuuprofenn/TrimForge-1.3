import {
  armor,
  patterns,
  trimColors,
  palette,
  slots,
  ores,
  validArmor
} from './registry.js';
import {
  canvas
} from './art.js';
export function faces(u, v, w, h, d) {
  return {
    right: [u, v + d, d, h],
    front: [u + d, v + d, w, h],
    left: [u + d + w, v + d, d, h],
    back: [u + 2 * d + w, v + d, w, h],
    top: [u + d, v, w, d],
    bottom: [u + d + w, v, w, d]
  };
}
export const equipmentParts = {
  head: [0, 0, 8, 8, 8],
  torso: [16, 16, 8, 12, 4],
  arm: [40, 16, 4, 12, 4],
  leg: [0, 16, 4, 12, 4]
};

export const itemPath = id => 'item/' + id + '.png';
export const itemForSlot = (slot, base) => base === 'none' ? 'barrier' : armor[base].itemId ?? (armor[base].item ??
  base) + '_' + slot;
export const template = id => id === 'none' ? 'barrier' : id + '_armor_trim_smithing_template';
export const ingredient = id => ({
  gold: 'gold_ingot',
  iron: 'iron_ingot',
  copper: 'copper_ingot',
  netherite: 'netherite_ingot',
  lapis: 'lapis_lazuli',
  amethyst: 'amethyst_shard',
  resin: 'resin_brick'
})[id] ?? id;
export function layerPaths(slot, piece) {
  const layer = slot === 'leggings' ? 'humanoid_leggings' : 'humanoid';
  const material = piece.base === 'turtle' ? 'turtle_scute' : piece.base;
  return {
    base: 'entity/equipment/' + layer + '/' + material + '.png',
    mask: 'trims/entity/' + layer + '/' + piece.pattern + '.png'
  };
}
const needed = new Set(['lantern', 'mace', 'barrier'].map(itemPath));
for (const path of [
    'block/andesite.png',
    'block/deepslate.png',
    'block/packed_ice.png',
    'block/snow.png',
    'block/spruce_leaves.png',
    'block/spruce_log.png',
    'block/spruce_log_top.png',
    'block/spruce_planks.png',
    'block/stone.png',
    'block/stone_bricks.png',
    'environment/celestial/moon/full_moon.png',
    'environment/celestial/sun.png',
    'environment/clouds.png'
  ]) needed.add(path);
for (const slot of Object.keys(slots)) {
  for (const base of Object.keys(armor)) {
    if (base === 'none' || !validArmor(slot, base)) continue;
    needed.add(itemPath(itemForSlot(slot, base)));
    const path = layerPaths(slot, {
      base
    }).base;
    needed.add(path);
    if (base === 'leather') needed.add(path.replace('.png', '_overlay.png'));
  }
  for (const pattern of Object.keys(patterns)) {
    if (pattern === 'none') continue;
    needed.add(itemPath(template(pattern)));
    needed.add(layerPaths(slot, {
      pattern
    }).mask);
  }
}
for (const id of Object.keys(ores)) needed.add(itemPath(ingredient(id)));

function normalized(path) {
  const clean = path.replaceAll('\\', '/');
  if (needed.has(clean)) return clean;
  const match = clean.match(/(?:^|\/)(?:assets\/minecraft\/textures|assets\/mc|mc|textures)\/(.+)$/);
  return match && needed.has(match[1]) ? match[1] : null;
}
export function readFile(file, method = 'readAsArrayBuffer') {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('Не удалось прочитать файл'));
    reader[method](file)
  });
}
export async function decodePNG(bytes, skin = false, sprite = false) {
  const a = new Uint8Array(bytes),
    v = new DataView(bytes);
  if (a.length < 33 || v.getUint32(0) !== 0x89504e47 || v.getUint32(4) !== 0x0d0a1a0a) throw Error(
    'Нужен файл в формате PNG');
  const w = v.getUint32(16),
    h = v.getUint32(20);
  if (skin && (w !== 64 || h !== 64)) throw Error('Скин должен иметь размер 64 × 64');
  if (!w || !h || w * h > 2097152 || w > 4096 || h > 4096) throw Error('Слишком большая текстура');
  const url = URL.createObjectURL(new Blob([bytes], {
    type: 'image/png'
  }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (sprite) return img;
    const c = canvas(w, h);
    c.getContext('2d').drawImage(img, 0, 0);
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}
async function checkedImage(bytes, path) {
  const square = /^(item|block|environment)\//.test(path);
  const c = await decodePNG(bytes, false, square);
  if (path.startsWith('item/')) c.originalPNG = new Blob([bytes], {
    type: 'image/png'
  });
  if (square ? c.width !== c.height : c.width !== 2 * c.height || c.width % 64 !== 0)
    throw Error('Неверные размеры текстуры ' + path);
  return c;
}
let zipLoader;

function zipLibrary() {
  if (!zipLoader) zipLoader = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js';
    s.onload = () => resolve(window.JSZip);
    s.onerror = () => {
      zipLoader = null;
      reject(Error('Не удалось загрузить JSZip с CDN'))
    };
    document.head.append(s)
  });
  return zipLoader;
}

export class TextureCompositor {
  constructor() {
    this.local = new Map();
    this.imported = new Map();
    this.allowed = new Set();
    this.missing = new Set();
    this.urls = new Map();
  }
  lookup(path) {
    return this.imported.get(path) ?? this.local.get(path)
  }
  report() {
    const list = [...this.missing].filter(k => !this.imported.has(k)).map(k => k === 'tree.txt' ? k :
      'assets/mc/' + k);
    const badge = document.getElementById('missing');
    badge.hidden = !list.length;
    if (!list.length) document.getElementById('missingPaths').hidden = true;
    badge.textContent = 'missing texture · ' + list.length;
    badge.title = list.join('\n');
    badge.onclick = () => document.getElementById('missingPaths').toggleAttribute('hidden');
    document.getElementById('missingPaths').textContent = badge.title;
  }
  fail(path) {
    if (!this.missing.has(path)) console.warn('missing texture', path === 'tree.txt' ? path : 'assets/mc/' +
      path);
    this.missing.add(path);
    this.report();
  }
  imageError(path) {
    const badge = document.createElement('small');
    badge.className = 'missing-icon';
    badge.textContent = 'missing texture';
    badge.title = 'assets/mc/' + path;
    return badge;
  }
  image(item) {
    const path = itemPath(item),
      source = this.lookup(path);
    if (!source) return this.imageError(path);
    const img = new Image();
    img.alt = '';
    img.className = 'sprite';
    img.title = 'assets/mc/' + path;
    if (this.imported.has(path)) {
      if (!this.urls.has(source)) this.urls.set(source, URL.createObjectURL(source.originalPNG));
      img.src = this.urls.get(source);
    } else {
      img.src = new URL('../assets/mc/' + path, import.meta.url).href;
      img.onerror = () => {
        this.fail(path);
        img.replaceWith(this.imageError(path))
      };
    }
    return img;
  }
  async loadLocal() {
    const root = new URL('../', import.meta.url);
    const manifest = await fetch(new URL('tree.txt', root));
    if (!manifest.ok) throw Error('tree.txt');
    for (const line of (await manifest.text()).split(/\r?\n/)) {
      if (line.startsWith('assets/mc/')) this.allowed.add(line.slice(10));
    }
    const queue = [...needed];
    const worker = async () => {
      while (queue.length) {
        const path = queue.pop();
        if (!this.allowed.has(path)) {
          this.fail(path);
          continue
        }
        try {
          const r = await fetch(new URL('assets/mc/' + path, root));
          if (!r.ok) throw Error(String(r.status));
          this.local.set(path, await checkedImage(await r.arrayBuffer(), path));
        } catch {
          this.fail(path)
        }
      }
    };
    await Promise.all(Array.from({
      length: 8
    }, worker));
    this.report();
  }
  reset() {
    this.imported.clear();
    for (const url of this.urls.values()) URL.revokeObjectURL(url);
    this.urls.clear();
    this.report();
  }
  async importFiles(files, target) {
    const next = new Map();
    let pixels = 0;
    const add = async (path, bytes) => {
      const img = await checkedImage(bytes, path);
      pixels += img.width * img.height;
      if (pixels > 16777216) throw Error('Превышен общий размер текстур');
      next.set(path, img)
    };
    for (const file of files) {
      if (file.size > 128 * 1024 * 1024) throw Error('Максимальный размер файла — 128 МБ');
      if (file.webkitRelativePath && !normalized(file.webkitRelativePath)) continue;
      const bytes = await readFile(file);
      if (/\.zip$/i.test(file.name)) {
        const zip = await (await zipLibrary()).loadAsync(bytes);
        for (const entry of Object.values(zip.files)) {
          const path = normalized(entry.name);
          if (!path || !this.allowed.has(path) || entry.dir) continue;
          if (entry._data?.uncompressedSize > 8388608) throw Error('В архиве слишком большая текстура');
          await add(path, await entry.async('arraybuffer'));
        }
      } else {
        const path = normalized(file.webkitRelativePath || file.name) ?? target;
        if (this.allowed.has(path) && needed.has(path)) await add(path, bytes)
      }
    }
    if (!next.size) throw Error('В паке не найдены поддерживаемые текстуры');
    for (const [k, v] of next) this.imported.set(k, v);
    for (const url of this.urls.values()) URL.revokeObjectURL(url);
    this.urls.clear();
    this.report();
    return next.size;
  }
  compose(slot, piece) {
    const p = layerPaths(slot, piece),
      base = this.lookup(p.base),
      mask = this.lookup(p.mask);
    const overlay = piece.base === 'leather' ? this.lookup(p.base.replace('.png', '_overlay.png')) : null;
    if (!base || (piece.pattern !== "none" && !mask) || (piece.base === "leather" && !overlay)) return null;
    const w = Math.max(64, base?.width ?? 0, mask?.width ?? 0, overlay?.width ?? 0),
      c = canvas(w, w / 2),
      g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(base, 0, 0, c.width, c.height);
    if (base && piece.base === 'leather') {
      const im = g.getImageData(0, 0, c.width, c.height),
        rgb = parseInt(piece.dye.slice(1), 16);
      for (let i = 0; i < im.data.length; i += 4) {
        im.data[i] *= (rgb >> 16) / 255;
        im.data[i + 1] *= ((rgb >> 8) & 255) / 255;
        im.data[i + 2] *= (rgb & 255) / 255
      }
      g.putImageData(im, 0, 0);
    }
    if (overlay) g.drawImage(overlay, 0, 0, c.width, c.height);
    if (piece.pattern === 'none') return c;
    const source = mask,
      mapped = canvas(source.width, source.height),
      m = mapped.getContext('2d');
    m.drawImage(source, 0, 0);
    const px = m.getImageData(0, 0, mapped.width, mapped.height);
    const keys = trimColors.base;
    const target = palette(piece.ore, piece.base);
    const lut = new Map(keys.map((k, i) => [parseInt(k.slice(1), 16), parseInt(target[i].slice(1), 16)]));
    for (let i = 0; i < px.data.length; i += 4) {
      if (!px.data[i + 3]) continue;
      const n = lut.get((px.data[i] << 16) | (px.data[i + 1] << 8) | px.data[i + 2]);
      if (n !== undefined) {
        px.data[i] = n >> 16;
        px.data[i + 1] = (n >> 8) & 255;
        px.data[i + 2] = n & 255
      }
    }
    m.putImageData(px, 0, 0);
    g.drawImage(mapped, 0, 0, c.width, c.height);
    return c;
  }
}
