'use strict';

const $ = id => document.getElementById(id);
const board = $('board');
const viewport = $('viewport');
const cards = $('cards');
const pins = $('pins');
const threads = $('threads');
const editor = $('editor');
const reader = $('reader');
const threadEditor = $('thread-editor');
const svgNS = 'http://www.w3.org/2000/svg';
const catalogLanguage = new URLSearchParams(location.search).get('lang');
if (['es', 'ca', 'en'].includes(catalogLanguage)) $('back').href = `../?lang=${catalogLanguage}`;

const kinds = {
  note: { add: 'Añadir un post-it', edit: 'Editar post-it', size: [168, 155] },
  photo: { add: 'Colgar una imagen', edit: 'Editar imagen', size: [215, 164] },
  file: { add: 'Colgar un archivo', edit: 'Editar archivo', size: [142, 139] },
  pin: { add: 'Añadir una chincheta', edit: 'Editar chincheta', size: [32, 32] }
};
const paperColors = { yellow: '#f8df91', pink: '#f6bed0', blue: '#c2dfe9', green: '#d8e6ab', white: '#f6edda' };
const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const urls = new Map();
const files = new Map();
const cardNodes = new Map();
const pinNodes = new Map();
let state = { items: [], links: [] };
let db;
let writing = 0;
let currentEdit;
let linkEdit;
let linkMode = false;
let anchor = null;
let drag = null;
let boardScale = 1;
let suppressDragClick = false;
let pendingFrame = 0;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function icon(name) {
  const svg = document.createElementNS(svgNS, 'svg');
  const use = document.createElementNS(svgNS, 'use');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#icon-${name}`);
  svg.append(use);
  return svg;
}

function openStorage() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pizarra-investigacion', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('board');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readStorage(key) {
  return new Promise((resolve, reject) => {
    const request = db.transaction('board').objectStore('board').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function showSaveStatus(message, warning = false) {
  const status = $('saved');
  status.textContent = message;
  status.classList.toggle('warning', warning);
}

async function save(change) {
  if (!db) return;
  const revision = ++writing;
  showSaveStatus('Guardando…');
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction('board', 'readwrite');
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      const store = transaction.objectStore('board');
      store.put(state, 'layout');
      if (change?.blob) store.put(change.blob, change.id);
      if (change?.remove) store.delete(change.id);
    });
    if (revision === writing) showSaveStatus('Guardado en este navegador');
  } catch {
    if (revision === writing) showSaveStatus('No se pudo guardar el último cambio', true);
  }
}

function rememberFile(id, blob) {
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
  urls.delete(id);
  if (blob) {
    files.set(id, blob);
    urls.set(id, URL.createObjectURL(blob));
  } else {
    files.delete(id);
  }
}

function itemLabel(item) {
  if (item.kind === 'note') return item.text.trim().split('\n')[0].slice(0, 65) || 'Post-it';
  return item.title || item.name || 'Chincheta libre';
}

function activateItem(item) {
  if (linkMode) return chooseAnchor(item.id);
  if (item.kind === 'photo' || item.kind === 'file') return showReader(item);
  openEditor(item.kind, item);
}

function renderItem(item) {
  const [width, height] = kinds[item.kind].size;
  if (item.kind !== 'pin') {
    const card = node('div', `piece ${item.kind}`);
    const body = node('button', 'piece-body');
    const edit = node('button', 'piece-edit', '⋯');
    body.type = edit.type = 'button';
    body.dataset.move = edit.dataset.item = item.id;
    body.setAttribute('aria-label', item.kind === 'note' ? `Editar post-it: ${itemLabel(item)}` : `Abrir ${itemLabel(item)}`);
    edit.setAttribute('aria-label', `Ajustes de ${itemLabel(item)}`);
    edit.title = 'Editar chincheta y pieza';
    card.style.setProperty('--piece-width', `${width}px`);
    card.style.setProperty('--piece-height', `${height}px`);
    card.style.setProperty('--angle', `${item.angle}deg`);
    if (item.kind === 'note') {
      card.style.setProperty('--paper', paperColors[item.paper]);
      body.append(node('span', 'note-preview', item.text));
    } else {
      if (item.kind === 'photo') {
        const hasTitle = item.showTitle !== false;
        card.classList.toggle('has-title', hasTitle);
        card.classList.toggle('no-paper', item.photoBackground === 'none');
        if (urls.has(item.id)) {
          const img = node('img');
          img.src = urls.get(item.id);
          img.alt = '';
          img.draggable = false;
          body.append(img);
        } else {
          body.append(icon('photo'));
        }
        if (hasTitle) {
          const caption = node('span', 'file-name photo-title', itemLabel(item));
          caption.title = itemLabel(item);
          body.append(caption);
        }
      } else {
        body.append(icon('file'), node('span', 'extension', item.extension || 'IMG'));
        const name = node('span', 'file-name', item.name);
        name.title = item.name;
        body.append(name);
      }
    }
    body.addEventListener('click', () => activateItem(item));
    edit.addEventListener('click', () => openEditor(item.kind, item));
    card.append(body, edit);
    cards.append(card);
    cardNodes.set(item.id, card);
  }
  const pin = node('button', `pin ${item.pinType}`);
  pin.type = 'button';
  pin.dataset.move = item.id;
  pin.style.setProperty('--pin', item.pinColor);
  pin.setAttribute('aria-label', `Chincheta: ${itemLabel(item)}`);
  pin.title = `Chincheta · ${itemLabel(item)}`;
  pin.addEventListener('click', () => linkMode ? chooseAnchor(item.id) : openEditor(item.kind, item));
  const art = node('span', `pin-art ${item.pinType}`);
  art.append(node('span'));
  pin.append(art);
  pins.append(pin);
  pinNodes.set(item.id, pin);
  placeItem(item);
}

function placeItem(item) {
  const [width] = kinds[item.kind].size;
  const card = cardNodes.get(item.id);
  if (card) {
    card.style.left = `${item.x - width / 2}px`;
    card.style.top = `${item.y - 12}px`;
  }
  const pin = pinNodes.get(item.id);
  pin.style.left = `${item.x}px`;
  pin.style.top = `${item.y}px`;
}

function sizeBoard() {
  let width = 1;
  let height = 1;
  for (const item of state.items) {
    const [w, h] = kinds[item.kind].size;
    width = Math.max(width, item.x + w / 2 + 25);
    height = Math.max(height, item.y + h + 18);
  }
  boardScale = 1;
  if ($('topbar').hidden) {
    const availableWidth = Math.max(1, viewport.clientWidth);
    const availableHeight = Math.max(1, viewport.clientHeight);
    boardScale = Math.min(1, availableWidth / width, availableHeight / height);
    width = Math.floor(availableWidth / boardScale);
    height = Math.floor(availableHeight / boardScale);
  }
  board.style.setProperty('--board-scale', boardScale);
  board.style.width = `${Math.ceil(width)}px`;
  board.style.height = `${Math.ceil(height)}px`;
}

function drawThreads() {
  const items = new Map(state.items.map(item => [item.id, item]));
  const groups = state.links.map(link => {
    const from = items.get(link.from);
    const to = items.get(link.to);
    const sag = Math.min(20, Math.hypot(to.x - from.x, to.y - from.y) * .065);
    const d = `M ${from.x} ${from.y} Q ${(from.x + to.x) / 2} ${(from.y + to.y) / 2 + sag} ${to.x} ${to.y}`;
    const group = document.createElementNS(svgNS, 'g');
    const strand = document.createElementNS(svgNS, 'path');
    const hit = document.createElementNS(svgNS, 'path');
    group.setAttribute('tabindex', linkMode ? '-1' : '0');
    group.setAttribute('role', 'button');
    group.setAttribute('aria-label', `Editar hilo entre ${itemLabel(from)} y ${itemLabel(to)}`);
    strand.classList.add('strand');
    strand.setAttribute('d', d);
    strand.setAttribute('stroke', link.color);
    hit.classList.add('thread-hit');
    hit.setAttribute('d', d);
    group.addEventListener('click', () => !linkMode && openThreadEditor(link));
    group.addEventListener('keydown', event => {
      if (!linkMode && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        openThreadEditor(link);
      }
    });
    group.append(strand, hit);
    return group;
  });
  threads.replaceChildren(...groups);
}

function render(focusId) {
  cards.replaceChildren();
  pins.replaceChildren();
  cardNodes.clear();
  pinNodes.clear();
  state.items.forEach(renderItem);
  sizeBoard();
  drawThreads();
  $('empty').hidden = state.items.length > 0;
  updateLinkControls();
  if (focusId) pinNodes.get(focusId)?.focus({ preventScroll: true });
}

function updateLinkControls(message) {
  $('thread-mode').setAttribute('aria-pressed', String(linkMode));
  board.classList.toggle('linking', linkMode);
  for (const [id, pin] of pinNodes) pin.classList.toggle('anchor', id === anchor);
  for (const group of threads.children) group.setAttribute('tabindex', linkMode ? '-1' : '0');
  const hint = $('thread-hint');
  hint.hidden = !linkMode;
  hint.textContent = linkMode
    ? message || (anchor ? 'Ahora elige la chincheta del otro extremo.' : 'Elige la primera chincheta del hilo.')
    : '';
}

function chooseAnchor(id) {
  if (!anchor || anchor === id) {
    anchor = anchor === id ? null : id;
    return updateLinkControls();
  }
  const from = anchor;
  anchor = null;
  const exists = state.links.some(link => (link.from === from && link.to === id) || (link.to === from && link.from === id));
  if (exists) return updateLinkControls('Estas chinchetas ya están unidas. Elige otra chincheta.');
  state.links.push({ id: makeId(), from, to: id, color: $('thread-color').value });
  drawThreads();
  updateLinkControls('Hilo colocado. Elige una chincheta para empezar otro.');
  save();
}

function openThreadEditor(link) {
  linkEdit = link;
  $('edit-thread-color').value = link.color;
  threadEditor.showModal();
}

function finishThreadEdit(remove) {
  if (remove) state.links = state.links.filter(link => link.id !== linkEdit.id);
  else linkEdit.color = $('edit-thread-color').value;
  threadEditor.close();
  drawThreads();
  $('thread-mode').focus();
  save();
}

function updatePinPreview() {
  const preview = $('pin-preview');
  preview.className = `pin-art ${$('pin-type').value}`;
  preview.style.setProperty('--pin', $('pin-color').value);
}

function updatePhotoFields() {
  $('photo-title-field').hidden = $('photo-presentation').value !== 'caption';
}

function openEditor(kind, item) {
  currentEdit = { kind, item };
  $('editor-title').textContent = kinds[kind][item ? 'edit' : 'add'];
  $('note-field').hidden = $('paper-field').hidden = kind !== 'note';
  $('note-text').required = kind === 'note';
  $('note-text').value = item?.text || '';
  $('paper-color').value = item?.paper || 'yellow';
  const hasUpload = kind === 'photo' || kind === 'file';
  $('upload-field').hidden = !hasUpload || Boolean(item);
  $('upload').required = hasUpload && !item;
  $('upload').value = '';
  $('upload').accept = kind === 'photo' ? 'image/*' : '.pdf,.md,application/pdf,text/markdown';
  $('upload-label').textContent = kind === 'photo' ? 'Selecciona una imagen' : 'Selecciona un documento PDF o Markdown (.md)';
  $('photo-fields').hidden = kind !== 'photo';
  $('photo-presentation').value = item?.showTitle === false ? 'image' : 'caption';
  $('photo-background').value = item?.photoBackground || 'paper';
  $('photo-title').value = item?.title || '';
  $('photo-title').placeholder = item?.name || 'Nombre del archivo';
  updatePhotoFields();
  $('pin-type').value = item?.pinType || 'round';
  $('pin-color').value = item?.pinColor || '#a32029';
  updatePinPreview();
  $('remove-item').hidden = !item;
  $('save-item').textContent = item ? 'Guardar' : 'Colgar';
  $('form-error').hidden = true;
  editor.showModal();
  if (kind === 'note') $('note-text').focus();
  else if (hasUpload && !item) $('upload').focus();
  else $('pin-type').focus();
}

function nextPosition(kind) {
  const [width, height] = kinds[kind].size;
  const stepX = width + 24;
  const stepY = height + 18;
  const availableWidth = $('topbar').hidden ? board.clientWidth : viewport.clientWidth;
  const columns = Math.max(1, Math.floor((availableWidth - 14) / stepX));
  const left = Math.max(12, Math.floor((availableWidth - columns * stepX) / 2));
  const start = Math.max(0, Math.floor(viewport.scrollTop / stepY));
  for (let index = start * columns; ; index++) {
    const x = Math.round(left + (index % columns) * stepX + width / 2);
    const y = 44 + Math.floor(index / columns) * stepY;
    const occupied = state.items.some(item => {
      const [w, h] = kinds[item.kind].size;
      return Math.abs(x - item.x) < (width + w) / 2 + 11
        && y - 12 < item.y + h + 7 && item.y - 12 < y + height + 7;
    });
    if (!occupied) return { x, y };
  }
}

async function validateFile(kind, file) {
  if (kind === 'photo') {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { blob: file };
    } catch {
      throw new Error('Elige una imagen que el navegador pueda abrir.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const extension = file.name.match(/\.(pdf|md)$/i)?.[1].toUpperCase();
  if (!extension) throw new Error('Elige un archivo con extensión .pdf o .md.');
  if (extension === 'PDF' && !(await file.slice(0, 1024).text()).includes('%PDF-')) {
    throw new Error('El archivo seleccionado no parece un PDF válido.');
  }
  return { extension, blob: new Blob([file], { type: extension === 'PDF' ? 'application/pdf' : 'text/markdown' }) };
}

async function submitItem(event) {
  event.preventDefault();
  const editing = currentEdit;
  const { kind, item } = editing;
  const input = $('upload').files[0];
  const text = $('note-text').value.trim();
  const updates = { pinType: $('pin-type').value, pinColor: $('pin-color').value };
  $('form-error').hidden = true;
  $('save-item').disabled = true;
  try {
    if (kind === 'note') {
      if (!text) throw new Error('Escribe algo en el post-it.');
      Object.assign(updates, { text, paper: $('paper-color').value });
    }
    if (kind === 'photo') {
      Object.assign(updates, {
        showTitle: $('photo-presentation').value === 'caption',
        photoBackground: $('photo-background').value,
        title: $('photo-title').value.trim()
      });
    }
    const asset = input && await validateFile(kind, input);
    if (!editor.open || currentEdit !== editing) return;
    if (asset) Object.assign(updates, { name: input.name, extension: asset.extension });
    const destination = item || {
      id: makeId(), kind, ...nextPosition(kind),
      angle: [-4, 3, -2, 4, 0][state.items.length % 5]
    };
    Object.assign(destination, updates);
    if (!item) state.items.push(destination);
    if (asset) rememberFile(destination.id, asset.blob);
    editor.close();
    render(destination.id);
    if (!item && !$('topbar').hidden) {
      const piece = cardNodes.get(destination.id) || pinNodes.get(destination.id);
      piece.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    save(asset && { id: destination.id, blob: asset.blob });
  } catch (error) {
    if (editor.open && currentEdit === editing) {
      $('form-error').textContent = error.message;
      $('form-error').hidden = false;
    }
  } finally {
    $('save-item').disabled = false;
  }
}

function removeItem() {
  const { id } = currentEdit.item;
  state.items = state.items.filter(item => item.id !== id);
  state.links = state.links.filter(link => link.from !== id && link.to !== id);
  if (anchor === id) anchor = null;
  rememberFile(id, null);
  editor.close();
  render();
  document.querySelector('[data-add]').focus();
  save({ id, remove: true });
}

function addInline(parent, text) {
  const tokens = /\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let offset = 0;
  for (const match of text.matchAll(tokens)) {
    parent.append(text.slice(offset, match.index));
    const [, bold, code, emphasis, label, url] = match;
    if (url) {
      const link = node('a', '', label);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      parent.append(link);
    } else {
      parent.append(node(bold ? 'strong' : code ? 'code' : 'em', '', bold || code || emphasis));
    }
    offset = match.index + match[0].length;
  }
  parent.append(text.slice(offset));
}

function markdown(text) {
  const article = node('article', 'markdown');
  let block = null;
  let code = null;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      if (code) code = null;
      else {
        code = node('code');
        const pre = node('pre');
        pre.append(code);
        article.append(pre);
      }
      block = null;
    } else if (code) {
      code.append(line + '\n');
    } else if (!line.trim()) {
      block = null;
    } else {
      const heading = line.match(/^(#{1,6})\s+(.+)/);
      const listItem = line.match(/^\s*([-*+]|\d+\.)\s+(.+)/);
      const quote = line.match(/^>\s?(.*)/);
      const tag = heading ? `h${Math.min(6, heading[1].length + 2)}`
        : listItem ? (/^\d/.test(listItem[1]) ? 'ol' : 'ul') : quote ? 'blockquote' : 'p';
      if (heading || block?.localName !== tag) {
        block = node(tag);
        article.append(block);
        if (tag === 'ol') block.start = Number.parseInt(listItem[1], 10);
      }
      if (listItem) {
        const entry = node('li');
        addInline(entry, listItem[2]);
        block.append(entry);
      } else {
        if (block.hasChildNodes()) block.append(' ');
        addInline(block, heading?.[2] ?? quote?.[1] ?? line);
      }
    }
  }
  return article;
}

async function showReader(item) {
  const content = $('reader-content');
  const download = $('download');
  const url = urls.get(item.id);
  $('reader-title').textContent = itemLabel(item);
  content.replaceChildren();
  download.hidden = !url;
  download.href = url || '#';
  download.download = item.name;
  reader.showModal();
  if (!url) {
    content.textContent = 'El archivo no está disponible en este navegador.';
  } else if (item.kind === 'photo') {
    const image = node('img');
    image.alt = item.name;
    image.src = url;
    content.append(image);
  } else if (item.extension === 'PDF') {
    const frame = node('iframe');
    frame.title = `Visor PDF: ${item.name}`;
    frame.src = url;
    content.append(frame);
  } else {
    const loading = node('p', '', 'Abriendo el documento…');
    content.append(loading);
    try {
      const text = await files.get(item.id).text();
      if (loading.isConnected) loading.replaceWith(markdown(text));
    } catch {
      loading.textContent = 'No se pudo leer el documento.';
    }
  }
}

function moveItem(item, x, y) {
  const [width, height] = kinds[item.kind].size;
  const padding = item.kind === 'pin' ? 16 : width / 2 + 10;
  const bottom = item.kind === 'pin' ? 16 : height + 6;
  item.x = Math.round(Math.max(padding, Math.min(board.clientWidth - padding, x)));
  item.y = Math.round(Math.max(19, Math.min(board.clientHeight - bottom, y)));
  placeItem(item);
  if (!pendingFrame) {
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      drawThreads();
    });
  }
}

board.addEventListener('pointerdown', event => {
  suppressDragClick = false;
  if (linkMode || drag || event.button !== 0) return;
  const handle = event.target.closest('[data-move]');
  if (!handle) return;
  const item = state.items.find(candidate => candidate.id === handle.dataset.move);
  drag = { handle, item, id: event.pointerId, x: event.clientX, y: event.clientY, startX: item.x, startY: item.y, scale: boardScale, moved: false };
});

document.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  if (!drag.moved) drag.handle.setPointerCapture(event.pointerId);
  drag.moved = true;
  moveItem(drag.item, drag.startX + dx / drag.scale, drag.startY + dy / drag.scale);
});

function finishDrag(event) {
  if (drag?.id !== event.pointerId) return;
  if (drag.moved) {
    suppressDragClick = true;
    save();
  }
  drag = null;
}

document.addEventListener('pointerup', finishDrag);
document.addEventListener('pointercancel', finishDrag);
board.addEventListener('click', event => {
  if (event.detail && suppressDragClick) {
    suppressDragClick = false;
    event.preventDefault();
    event.stopPropagation();
  }
}, true);

board.addEventListener('keydown', event => {
  if (linkMode || !event.target.matches('[data-move]')) return;
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  const item = state.items.find(candidate => candidate.id === event.target.dataset.move);
  const step = event.shiftKey ? 20 : 5;
  moveItem(item, item.x + direction[0] * step, item.y + direction[1] * step);
  if (!$('topbar').hidden) event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  save();
});

document.querySelectorAll('[data-add]').forEach(button => {
  button.disabled = true;
  button.addEventListener('click', () => openEditor(button.dataset.add));
});
document.querySelectorAll('[data-close]').forEach(button => {
  button.addEventListener('click', () => $(button.dataset.close).close());
});
$('photo-presentation').addEventListener('change', updatePhotoFields);
$('upload').addEventListener('change', () => {
  if (currentEdit.kind !== 'photo') return;
  $('photo-title').placeholder = $('upload').files[0]?.name || 'Nombre del archivo';
});
$('pin-type').addEventListener('change', updatePinPreview);
$('pin-color').addEventListener('input', updatePinPreview);
$('item-form').addEventListener('submit', submitItem);
$('remove-item').addEventListener('click', removeItem);
reader.addEventListener('close', () => $('reader-content').replaceChildren());
$('thread-mode').addEventListener('click', () => {
  linkMode = !linkMode;
  anchor = null;
  updateLinkControls();
});
$('thread-form').addEventListener('submit', event => {
  event.preventDefault();
  finishThreadEdit(false);
});
$('remove-thread').addEventListener('click', () => finishThreadEdit(true));

function setImmersive(active) {
  document.body.toggleAttribute('data-immersive', active);
  $('topbar').hidden = active;
  const toggle = $('immersive-toggle');
  const label = active ? 'Mostrar cabecera' : 'Ocultar cabecera';
  toggle.setAttribute('aria-expanded', String(!active));
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
  toggle.querySelector('use').setAttribute('href', active ? '#icon-collapse' : '#icon-expand');
  sizeBoard();
}

$('immersive-toggle').addEventListener('click', () => setImmersive(!$('topbar').hidden));
new ResizeObserver(() => {
  if ($('topbar').hidden) sizeBoard();
}).observe(viewport);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (linkMode) {
    linkMode = false;
    anchor = null;
    updateLinkControls();
  } else if ($('topbar').hidden) {
    setImmersive(false);
    $('immersive-toggle').focus();
  }
});

async function init() {
  try {
    db = await openStorage();
    state = await readStorage('layout') || state;
    await Promise.all(state.items.filter(item => item.name).map(async item => {
      const blob = await readStorage(item.id);
      if (blob) rememberFile(item.id, blob);
    }));
    showSaveStatus(state.items.length ? 'Guardado en este navegador' : 'Guardado automático');
  } catch {
    db?.close();
    db = null;
    showSaveStatus('Guardado local no disponible', true);
  }
  render();
  document.querySelectorAll('[data-add]').forEach(button => { button.disabled = false; });
}

init();
