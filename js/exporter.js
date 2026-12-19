import {
  slots,
  armor,
  patterns,
  ores,
  poses,
  defaultBuild,
  validArmor
} from './registry.js';
export const slotIds = Object.keys(slots),
  lockIds = ['slot', 'base', 'pattern', 'ore'];
export function cleanBuild(raw) {
  const build = defaultBuild();
  for (const slot of slotIds) {
    const p = raw?.[slot];
    if (!p || !validArmor(slot, p.base) || !Object.hasOwn(patterns, p.pattern) || !Object.hasOwn(ores, p.ore) || !
      /^#[0-9a-f]{6}$/i.test(p.dye)) throw Error('Некорректная сборка');
    build[slot] = {
      base: p.base,
      ore: p.ore,
      pattern: p.pattern,
      dye: p.dye
    };
  }
  return build;
}
export function createState() {
  return {
    v: 1,
    build: defaultBuild(),
    active: 'helmet',
    arms: 'classic',
    outer: true,
    pose: 'stand',
    time: 15,
    spin: false,
    landscape: true,
    skin: '',
    skinName: '',
    camera: null,
    locks: Object.fromEntries(slotIds.map(s => [s, Object.fromEntries(lockIds.map(l => [l, false]))]))
  };
}
export function validate(raw) {
  if (raw?.v !== 1) throw Error('Неподдерживаемая версия ссылки');
  const s = createState();
  s.build = cleanBuild(raw.build);
  if (slotIds.includes(raw.active)) s.active = raw.active;
  if (raw.arms === 'slim') s.arms = 'slim';
  s.outer = raw.outer !== false;
  s.spin = raw.spin === true;
  s.landscape = raw.landscape !== false;
  if (Object.hasOwn(poses, raw.pose)) s.pose = raw.pose;
  if (Number.isFinite(raw.time)) s.time = Math.max(0, Math.min(23.99, raw.time));
  if (typeof raw.skin === 'string' && raw.skin.length < 65536 && /^data:image\/png;base64,[a-z0-9+/=]+$/i.test(raw
      .skin)) {
    s.skin = raw.skin;
    s.skinName = String(raw.skinName || 'Свой скин').slice(0, 90)
  }
  for (const slot of slotIds)
    for (const id of lockIds) s.locks[slot][id] = raw.locks?.[slot]?.[id] === true;
  if (Array.isArray(raw.camera) && raw.camera.length === 3 && raw.camera.every(n => Number.isFinite(n) && Math.abs(
      n) <= 12)) s.camera = raw.camera;
  return s;
}
export function shareURL(state) {
  const url = new URL(location.href),
    bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  url.hash = 'set=' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return url.href;
}
export function fromHash() {
  if (!location.hash.startsWith('#set=')) return null;
  const text = location.hash.slice(5);
  if (text.length > 150000) throw Error('Ссылка слишком длинная');
  const bin = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return validate(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))));
}
export function give(slot, p) {
  if (p.base === 'none') return '';
  const item = armor[p.base].itemId ?? (armor[p.base].item ?? p.base) + '_' + slot,
    components = [];
  if (p.pattern !== 'none') components.push('minecraft:trim={pattern:"minecraft:' + p.pattern +
    '",material:"minecraft:' + p.ore + '"}');
  if (p.base === 'leather') components.push('minecraft:dyed_color=' + parseInt(p.dye.slice(1), 16));
  return '/give @p minecraft:' + item + (components.length ? '[' + components.join(',') + ']' : '') + ' 1';
}
export async function copy(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true
    } catch {
      /* Browser permissions may require a selection. */
    }
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  (document.querySelector('dialog[open]') ?? document.body).append(field);
  field.select();
  let ok = false;
  try {
    ok = document.execCommand('copy')
  } finally {
    field.remove()
  }
  return ok;
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
