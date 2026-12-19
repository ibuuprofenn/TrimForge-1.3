export function canvas(width, height = width) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

// UI controls use typographic labels. All item art comes from the texture catalog.
const labels = {
  link: '↗',
  download: '↓',
  box: '',
  dice: '⤨',
  shield: '',
  person: '',
  lock: 'Закр.',
  unlock: 'Откр.',
  chevron: '⌄',
  arrow: '→',
  layers: '',
  upload: '↑',
  package: '',
  plus: '+',
  sun: '☀',
  moon: '☾',
  mouse: '',
  pose: '',
  rotate: '⟳',
  focus: '⌖',
  terminal: '>_',
  copy: '⧉',
  history: '↶',
  close: '×'
};
export function icon(key) {
  const label = document.createElement('span');
  label.className = 'control-label';
  label.textContent = labels[key] ?? '';
  label.setAttribute('aria-hidden', 'true');
  return label;
}
