import {
  armor,
  slots,
  ores,
  patterns,
  poses,
  validArmor
} from './registry.js';
import {
  icon
} from './art.js';
import {
  TextureCompositor,
  itemForSlot,
  template,
  ingredient,
  readFile,
  decodePNG,
  layerPaths
} from './textureCompositor.js';
import {
  createState,
  cleanBuild,
  validate,
  fromHash,
  shareURL,
  give,
  copy,
  download,
  slotIds,
  lockIds
} from './exporter.js';
const $ = id => document.getElementById(id);
const node = (tag, txt, cls) => {
  const n = document.createElement(tag);
  if (txt !== undefined) n.textContent = txt;
  if (cls) n.className = cls;
  return n
};
const option = (id, label) => new Option(label, id);
const choose = a => a[Math.floor(Math.random() * a.length)];
const key = 'trimforge.26.3.v1',
  historyKey = key + '.history',
  compositor = new TextureCompositor();
let state = createState(),
  history = [],
  scene = null,
  skinImage = null,
  toastTimer, pendingSkin = 0;
let loadMessage = '';
try {
  const local = localStorage.getItem(key);
  if (local) state = validate(JSON.parse(local))
} catch {}
try {
  state = fromHash() ?? state
} catch {
  loadMessage = 'Не удалось прочитать ссылку. Открыта локальная сборка.'
}
try {
  history = JSON.parse(localStorage.getItem(historyKey) || '[]').slice(0, 8).map(cleanBuild)
} catch {
  history = []
}
const piece = () => state.build[state.active];
const locks = () => state.locks[state.active];

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3200)
}

function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem(historyKey, JSON.stringify(history))
  } catch {}
}

function fingerprint(build) {
  return slotIds.map(s => [build[s].base, build[s].ore, build[s].pattern, build[s].dye].join('|')).join('/')
}

function remember() {
  const sig = fingerprint(state.build);
  history = [structuredClone(state.build), ...history.filter(h => fingerprint(h) !== sig)].slice(0, 8)
}

function edit(action) {
  action();
  remember();
  persist();
  draw();
  scene?.player.setBuild(state.build)
}

function modal(title, body) {
  $('dialogTitle').textContent = title;
  $('dialogBody').replaceChildren(body);
  if (!$('dialog').open) $('dialog').showModal()
}

function button(label, fn, cls) {
  const b = node('button', label, cls);
  b.onclick = fn;
  return b
}

function toggleButton(b, value, label) {
  b.setAttribute('aria-pressed', String(value));
  if (label) {
    b.title = label;
    b.setAttribute('aria-label', label)
  }
}

function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(el => el.replaceChildren(icon(el.dataset.icon)))
}
hydrateIcons();

$('closeDialog').onclick = () => $('dialog').close();
$('dialog').addEventListener('click', e => {
  if (e.target !== $('dialog')) return;
  const r = $('dialog').getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('dialog')
    .close()
});
for (const [id, title] of Object.entries(poses)) $('pose').add(option(id, title));

function selectTab(tab) {
  const char = tab === 'character';
  $('equipment').hidden = char;
  $('character').hidden = !char;
  $('armorTab').setAttribute('aria-selected', String(!char));
  $('characterTab').setAttribute('aria-selected', String(char))
}
$('armorTab').onclick = () => selectTab('armor');
$('characterTab').onclick = () => selectTab('character');
document.querySelector('.tabs').addEventListener('keydown', e => {
  if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
    e.preventDefault();
    const next = $('equipment').hidden ? 'armor' : 'character';
    selectTab(next);
    $(next === 'armor' ? 'armorTab' : 'characterTab').focus()
  }
});

const selectedSlots = new Set([state.active]);
const sprite = id => compositor.image(id);

function common(key) {
  const first = piece()[key];
  return [...selectedSlots].every(s => state.build[s][key] === first) ? first : 'mixed';
}

function updateSelected(key, value) {
  edit(() => {
    for (const slot of selectedSlots) state.build[slot][key] = value;
  });
}
$('multi').onchange = () => {
  selectedSlots.clear();
  selectedSlots.add(state.active);
  draw();
};

function selectSlot(slot) {
  if (!$('multi').checked) selectedSlots.clear();
  if (selectedSlots.has(slot)) {
    if (selectedSlots.size === 1) return;
    selectedSlots.delete(slot);
    if (state.active === slot) state.active = [...selectedSlots].at(-1);
  } else {
    selectedSlots.add(slot);
    state.active = slot;
  }
  persist();
  draw();
}
$('base').onclick = () => {
  const list = node('div', undefined, 'pattern-list materials');
  for (const [base, entry] of Object.entries(armor)) {
    if (![...selectedSlots].every(slot => validArmor(slot, base))) continue;
    const b = button('', () => {
      $('dialog').close();
      updateSelected('base', base);
    });
    b.append(sprite(itemForSlot(state.active, base)), node('span', entry.name));
    b.dataset.value = base;
    toggleButton(b, common('base') === base);
    list.append(b);
  }
  modal('Материал брони', list);
};

function patternButton(id, close = false) {
  const selected = id === common('pattern'),
    b = button('', () => {
      if (close) $('dialog').close();
      updateSelected('pattern', id)
    });
  b.append(sprite(template(id)), node('span', patterns[id][0]));
  toggleButton(b, selected);
  b.title = patterns[id][0] + ' · ' + id;
  return b;
}
$('allPatterns').onclick = () => {
  const list = node('div', undefined, 'pattern-list');
  for (const id of Object.keys(patterns)) list.append(patternButton(id, true));
  modal('Шаблоны отделки', list)
};

function draw() {
  const p = piece(),
    locked = locks();
  document.querySelector('.mark').replaceChildren(sprite('mace'));
  $('slots').replaceChildren(...slotIds.map(id => {
    const v = state.build[id],
      b = button('', () => selectSlot(id));
    b.dataset.slot = id;
    toggleButton(b, selectedSlots.has(id));
    b.classList.toggle('locked', state.locks[id].slot);
    if ($('multi').checked) {
      const check = node('span', selectedSlots.has(id) ? '☑' : '☐', 'selection');
      check.setAttribute('aria-hidden', 'true');
      b.append(check);
    }
    b.append(sprite(itemForSlot(id, v.base)), node('span', slots[id]));
    return b;
  }));
  $('apply').title = 'Для всего сета взять настройки слота «' + slots[state.active] + '»';
  $('activeSlot').hidden = selectedSlots.size === 1;
  $('activeSlot').textContent = 'Для команды и всего сета — ' + slots[state.active].toLowerCase();
  const labels = {
    slot: 'слот',
    base: 'материал брони и цвет кожи',
    pattern: 'шаблон',
    ore: 'материал отделки'
  };
  for (const id of lockIds) {
    const b = $('lock-' + id);
    const mixed = [...selectedSlots].some(s => state.locks[s][id] !== locked[id]);
    b.replaceChildren(mixed ? 'mixed' : icon(locked[id] ? 'lock' : 'unlock'));
    toggleButton(b, locked[id], (locked[id] ? 'Разблокировать ' : 'Защитить от рандома: ') + labels[id])
  }
  const base = common('base'),
    pattern = common('pattern'),
    ore = common('ore');
  $('base').textContent = base === 'mixed' ? 'mixed' : armor[base].name;
  $('metalIcon').replaceChildren(...(base === 'mixed' ? [] : [sprite(itemForSlot(state.active, base))]));
  $('dyeRow').hidden = base !== 'leather';
  $('dye').value = p.dye;
  $('mixedDye').textContent = common('dye') === 'mixed' ? 'mixed' : '';
  $('mixedPattern').textContent = pattern === 'mixed' ? 'mixed' : '';
  const shown = Object.keys(patterns).slice(0, 6);
  if (pattern !== 'mixed' && !shown.includes(pattern)) shown[5] = pattern;
  $('motifs').replaceChildren(...shown.map(id => patternButton(id)));
  $('oreInfo').textContent = ore === 'mixed' ? 'mixed' : ores[ore][0];
  $('ores').replaceChildren(...Object.entries(ores).map(([id, [name]]) => {
    const b = button('', () => updateSelected('ore', id));
    b.append(sprite(ingredient(id)));
    b.dataset.value = id;
    toggleButton(b, ore === id, name);
    return b;
  }));
  $('skinName').textContent = state.skinName || 'Скин не загружен';
  $('skinHint').hidden = !!state.skin;
  $('resetSkin').disabled = !state.skin;
  $('arms').value = state.arms;
  $('outer').checked = state.outer;
  $('pose').value = state.pose;
  toggleButton($('spin'), state.spin, 'Автовращение');
  $('time').value = state.time;
  drawTime();
  const cmd = give(state.active, p);
  $('give').parentElement.setAttribute('aria-label', slots[state.active]);
  $('give').replaceChildren(...(cmd ? [node('strong', '/give'), document.createTextNode(cmd.slice(5))] : [document
    .createTextNode('Слот пуст')
  ]));
  $('give').title = cmd;
  $('copyCommand').disabled = !cmd;
  $('historyCount').textContent = history.length + ' / 8';
  $('history').replaceChildren(...history.map((h, i) => {
    const s = slotIds.find(s => s === 'chestplate' && h[s].base !== 'none') ?? slotIds.find(s => h[s]
      .base !== 'none') ?? 'helmet';
    const v = h[s],
      b = button('', () => {
        state.build = structuredClone(h);
        scene?.player.setBuild(state.build);
        persist();
        draw();
        toast('Сборка восстановлена')
      });
    b.title = slotIds.map(s => slots[s] + ' — ' + armor[h[s].base].name + ' / ' + patterns[h[s].pattern][0] +
      ' / ' + ores[h[s].ore][0]).join('\n');
    b.setAttribute('aria-label', 'Восстановить сборку ' + (i + 1));
    b.setAttribute('aria-current', String(fingerprint(h) === fingerprint(state.build)));
    b.append(sprite(itemForSlot(s, v.base)), node('span', String(i + 1).padStart(2, '0')));
    return b;
  }));
}

function drawTime() {
  const h = state.time,
    night = h < 6 || h >= 18;
  $('lightTitle').textContent = night ? 'Ночь' : 'День';
  $('lightButton').firstElementChild.replaceChildren(icon(night ? 'moon' : 'sun'));
  $('clock').textContent = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60))
    .padStart(2, '0')
}
for (const id of lockIds) $('lock-' + id).onclick = () => {
  const value = !Array.from(selectedSlots).every(s => state.locks[s][id]);
  for (const s of selectedSlots) state.locks[s][id] = value;
  persist();
  draw()
};
$('skinHint').onclick = () => $('skinFile').click();
$('dye').onchange = e => updateSelected('dye', e.target.value);
$('apply').onclick = () => {
  const p = {
    ...piece()
  };
  let partial = false;
  edit(() => {
    for (const s of slotIds) {
      const base = validArmor(s, p.base) ? p.base : state.build[s].base;
      partial ||= base !== p.base;
      state.build[s] = {
        ...p,
        base
      }
    }
  });
  toast(partial ? 'Панцирь подходит только для шлема. Отделка применена ко всему сету.' :
    'Параметры применены ко всему сету')
};
$('random').onclick = () => {
  edit(() => {
    for (const s of slotIds) {
      const p = state.build[s],
        l = state.locks[s];
      if (l.slot) continue;
      if (!l.base) {
        p.base = choose(Object.keys(armor).filter(id => id !== 'none' && validArmor(s, id)));
        if (p.base === 'leather') p.dye = '#' + Math.floor(Math.random() * 16777216).toString(16).padStart(6,
          '0')
      }
      if (!l.ore) p.ore = choose(Object.keys(ores));
      if (!l.pattern) p.pattern = choose(Object.keys(patterns));
    }
  });
  toast(slotIds.every(s => state.locks[s].slot) ? 'Все слоты заблокированы' : 'Случайная сборка готова')
};
$('pose').onchange = e => {
  state.pose = e.target.value;
  if (scene) scene.player.pose = state.pose;
  persist()
};
$('arms').onchange = e => {
  state.arms = e.target.value;
  scene?.player.setArms(state.arms === 'slim');
  persist()
};
$('outer').onchange = e => {
  state.outer = e.target.checked;
  scene?.player.setOuter(state.outer);
  persist()
};
$('spin').onclick = () => {
  state.spin = !state.spin;
  if (scene) scene.controls.autoRotate = state.spin;
  persist();
  toggleButton($('spin'), state.spin)
};
$('resetView').onclick = () => {
  scene?.reset();
  state.camera = scene?.view() ?? null;
  persist()
};
$('lightButton').onclick = () => {
  $('lightPanel').hidden = !$('lightPanel').hidden;
  $('lightButton').setAttribute('aria-expanded', String(!$('lightPanel').hidden))
};
document.addEventListener('click', e => {
  if (!e.target.closest('#lightPanel,#lightButton')) {
    $('lightPanel').hidden = true;
    $('lightButton').setAttribute('aria-expanded', 'false')
  }
});

$('landscape').onchange = () => {
  state.landscape = $('landscape').checked;
  scene?.setLandscape(state.landscape);
  persist();
};

function setTime(t) {
  state.time = t;
  $('time').value = t;
  drawTime();
  scene?.setTime(t);
  persist()
}
$('time').oninput = e => setTime(+e.target.value);
$('day').onclick = () => setTime(12);
$('night').onclick = () => setTime(0);
async function skinFile(file) {
  if (!file) return;
  const token = ++pendingSkin;
  try {
    if (file.size > 2097152) throw Error('Максимальный размер скина — 2 МБ');
    const img = await decodePNG(await readFile(file), true);
    if (token !== pendingSkin) return;
    skinImage = img;
    state.skin = img.toDataURL('image/png');
    state.skinName = file.name.slice(0, 90);
    scene?.player.setSkin(img);
    persist();
    draw();
    toast('Скин загружен');
  } catch (e) {
    toast(e.message)
  }
}
$('skinDrop').onclick = () => $('skinFile').click();
$('skinFile').onchange = e => {
  skinFile(e.target.files[0]);
  e.target.value = ''
};
for (const id of ['skinDrop', 'viewport']) {
  const el = $(id);
  el.ondragover = e => {
    e.preventDefault();
    el.classList.add('dragover')
  };
  el.ondragleave = () => el.classList.remove('dragover');
  el.ondrop = e => {
    e.preventDefault();
    el.classList.remove('dragover');
    skinFile(e.dataTransfer.files[0])
  };
}
$('resetSkin').onclick = () => {
  pendingSkin++;
  skinImage = null;
  state.skin = '';
  state.skinName = '';
  scene?.player.setSkin(null);
  persist();
  draw();
  toast('Скин снят')
};
async function copyOrShow(value, title) {
  if (await copy(value)) {
    toast(title === 'Ссылка на сборку' ? 'Ссылка скопирована' : 'Команда скопирована');
    return
  }
  const field = node('textarea', undefined, 'inputwide');
  field.value = value;
  field.readOnly = true;
  modal(title, field);
  field.select()
}
$('share').onclick = () => {
  state.camera = scene?.view() ?? null;
  const url = shareURL(state);
  window.history.replaceState(null, '', url);
  persist();
  copyOrShow(url, 'Ссылка на сборку')
};
$('copyCommand').onclick = () => copyOrShow(give(state.active, piece()), 'Команда выдачи');
$('showCommands').onclick = () => {
  const body = node('div');
  for (const s of slotIds) {
    const cmd = give(s, state.build[s]);
    const row = node('div', undefined, 'cmd-row'),
      code = node('div', undefined, 'codebox'),
      b = button('', () => copyOrShow(cmd, 'Команда выдачи'), 'mini');
    b.append(icon('copy'));
    b.setAttribute('aria-label', 'Скопировать: ' + slots[s]);
    b.disabled = !cmd;
    code.append(node('code', cmd || 'Слот пуст'), b);
    row.append(node('label', slots[s]), code);
    body.append(row)
  }
  modal('Команды для всего сета', body);
};
$('png').onclick = async () => {
  if (!scene) return;
  try {
    download(await scene.png(), 'trimforge-26.3.png');
    toast('PNG сохранён')
  } catch (e) {
    toast(e.message)
  }
};

function refreshAssets() {
  scene?.player.setBuild(state.build, true);
  scene?.refreshLandscape();
  draw();
}
$('openAssets').onclick = () => {
  const body = node('div'),
    info = node('p',
      'Выберите папку mc, ZIP ресурс-пака или отдельный PNG. Для одиночного файла укажите назначение.', 'notice'
    );
  const label = node('label', 'Назначение PNG · ' + slots[state.active], 'stack'),
    select = node('select');
  const paths = layerPaths(state.active, piece());
  if (piece().base !== 'none') select.add(option(paths.base, 'База брони'));
  if (piece().pattern !== 'none') select.add(option(paths.mask, 'Маска отделки'));
  label.append(select);
  const input = node('input'),
    folder = node('input');
  input.type = folder.type = 'file';
  input.hidden = folder.hidden = true;
  input.accept = '.zip,.png';
  folder.webkitdirectory = true;
  folder.multiple = true;
  const status = node('p', 'Импортировано текстур: ' + compositor.imported.size, 'statusbox');
  status.setAttribute('role', 'status');
  const pick = button('PNG / ZIP', () => input.click(), 'btn primary');
  const directory = button('Папка', () => folder.click(), 'btn');
  const reset = button('Сбросить импорт', () => {
    compositor.reset();
    refreshAssets();
    reset.disabled = true;
    status.textContent = 'Восстановлены текстуры проекта';
  }, 'btn');
  reset.disabled = !compositor.imported.size;
  for (const field of [input, folder]) field.onchange = async () => {
    if (!field.files.length) return;
    pick.disabled = directory.disabled = reset.disabled = true;
    status.textContent = 'Чтение файлов…';
    try {
      const n = await compositor.importFiles([...field.files], field === input ? select.value : null);
      refreshAssets();
      status.textContent = 'Загружено текстур: ' + n;
    } catch (e) {
      status.textContent = e.message
    } finally {
      field.value = '';
      pick.disabled = directory.disabled = false;
      reset.disabled = !compositor.imported.size;
    }
  };
  body.append(info, label, input, folder, pick, directory, reset, status, node('p',
    'Импорт действует до перезагрузки вкладки.', 'notice'));
  modal('Импорт текстур', body);
};
if (!history.some(h => fingerprint(h) === fingerprint(state.build))) remember();
if (loadMessage) toast(loadMessage);
async function restoreSkin() {
  const token = ++pendingSkin;
  if (!state.skin) {
    skinImage = null;
    return
  }
  try {
    const bytes = Uint8Array.from(atob(state.skin.split(',')[1]), c => c.charCodeAt(0));
    const img = await decodePNG(bytes.buffer, true);
    if (token === pendingSkin) skinImage = img
  } catch {
    if (token === pendingSkin) {
      skinImage = null;
      state.skin = '';
      state.skinName = '';
      toast('Не удалось восстановить скин')
    }
  }
}

function syncScene() {
  if (!scene) return;
  scene.player.setArms(state.arms === 'slim');
  scene.player.setSkin(skinImage);
  scene.player.setOuter(state.outer);
  scene.player.setBuild(state.build);
  scene.player.pose = state.pose;
  scene.setTime(state.time);
  $('landscape').checked = state.landscape;
  scene.setLandscape(state.landscape);
  scene.controls.autoRotate = state.spin;
  scene.reset();
  scene.restoreView(state.camera);
}
window.addEventListener('hashchange', async () => {
  try {
    const next = fromHash();
    if (!next) return;
    state = next;
    selectedSlots.clear();
    selectedSlots.add(state.active);
    await restoreSkin();
    remember();
    persist();
    syncScene();
    draw()
  } catch {
    toast('Ссылка повреждена')
  }
});
async function start() {
  $('png').disabled = true;
  await restoreSkin();
  try {
    await compositor.loadLocal()
  } catch (e) {
    compositor.fail('tree.txt');
    toast('Ошибка локальных текстур: ' + e.message)
  }
  draw();
  try {
    const {
      SceneManager
    } = await import('./sceneManager.js');
    scene = new SceneManager($('scene'), compositor);
    syncScene();
    $('png').disabled = false;
    scene.controls.addEventListener('end', () => {
      state.camera = scene.view();
      persist()
    });
  } catch (e) {
    const note = node('div', undefined, 'error-note');
    note.append(node('p', 'Для 3D-просмотра нужны WebGL 2 и доступ к unpkg.com.'), button('Повторить загрузку',
      () => location.reload(), 'btn'));
    $('scene').replaceChildren(note)
  }
  draw();
  persist();
}
start();
