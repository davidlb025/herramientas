(() => {
  'use strict';

  const geo = window.AxoGeo;
  const game = window.DiedricoGame;
  const $ = id => document.getElementById(id);
  const stage = $('model');
  const drawings = $('drawings');
  const feedback = $('feedback');
  const viewNames = { front: 'Alzado', top: 'Planta', right: 'Perfil derecho' };
  const levelNames = { easy: 'Fácil', medium: 'Media', hard: 'Difícil' };
  const cameraAngles = [[1, -1, .9], [1, 1, .9], [-1, 1, .9], [-1, -1, .9]];
  const keyboardMoves = {
    ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 1, 0],
    ArrowDown: [0, -1, 0], PageUp: [0, 0, 1], PageDown: [0, 0, -1]
  };

  let round = null;
  let cells = new Map();
  let history = [];
  let mode = 'add';
  let angle = 0;
  let cursor = [0, 0, 0];
  let checked = false;

  const language = new URLSearchParams(location.search).get('lang');
  if (['es', 'ca', 'en'].includes(language)) $('hub-back').href = `../?lang=${language}`;

  function cubeMesh(cell) {
    return geo.mesh({ position: cell, size: [1, 1, 1], type: 'cube' });
  }

  function renderModel() {
    const size = round?.size ?? game.levels.easy.size;
    const camera = geo.basis(cameraAngles[angle]);
    const bounds = geo.bounds([{ type: 'box', position: [0, 0, 0], size: [size, size, size] }], camera);
    const scale = Math.min(420 / bounds.width, 314 / bounds.height);
    const point = world => {
      const [x, y] = geo.project(world, camera);
      return `${(250 + (x - bounds.center[0]) * scale).toFixed(2)},${(157 + (y - bounds.center[1]) * scale).toFixed(2)}`;
    };

    const floor = [];
    for (let x = 0; x < size; x++) {
      for (let y = 0; y < size; y++) {
        const cell = [x, y, 0];
        const vertices = [cell, [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]];
        const hit = round && !cells.has(game.key(cell)) ? ` data-add="${game.key(cell)}"` : '';
        floor.push(`<polygon class="floor-cell" points="${vertices.map(point).join(' ')}"${hit}/>`);
      }
    }

    const cubes = [...cells.values()].sort((a, b) => geo.dot(a, camera.d) - geo.dot(b, camera.d));
    const faces = cubes.flatMap(cell => cubeMesh(cell).surfaces.flatMap(face => {
      const next = geo.add(cell, face.normal);
      if (geo.dot(face.normal, camera.d) <= 0 || cells.has(game.key(next))) return [];
      const hit = game.inGrid(next, size) ? ` data-add="${game.key(next)}"` : '';
      const side = face.normal[2] ? 'top' : face.normal[0] ? 'x' : 'y';
      return [`<polygon class="cube cube-${side}" points="${face.points.map(point).join(' ')}" data-cell="${game.key(cell)}"${hit}/>`];
    }));

    const outline = round ? cubeMesh(cursor).edges.map(({ a, b }) => `M${point(a)}L${point(b)}`).join('') : '';
    const [originX, originY] = point([-.27, 0, 0]).split(',');
    stage.innerHTML = `<g aria-hidden="true">${floor.join('')}
      <path class="front-edge" d="M${point([0, 0, 0])}L${point([size, 0, 0])}"/>
      <text class="axis-text" x="${originX}" y="${originY}" text-anchor="middle" dominant-baseline="central">0</text>
      ${faces.join('')}<path class="cursor" d="${outline}"/></g>`;
    stage.dataset.mode = mode;
    stage.toggleAttribute('data-active', Boolean(round));
    $('cursor-label').textContent = `Ancho ${cursor[0] + 1} · Fondo ${cursor[1] + 1} · Altura ${cursor[2] + 1}`;
    $('cube-count').textContent = `${cells.size} ${cells.size === 1 ? 'cubo' : 'cubos'}`;
    $('undo').disabled = history.length === 0;
  }

  function projection(units, name) {
    const { size } = round;
    const { hidden, visible } = game.paths(units);
    const grid = Array.from({ length: size + 1 }, (_, i) => `M${i} 0V${-size}M0 ${-i}H${size}`).join('');
    return `<svg class="projection" viewBox="-.36 ${-size - .36} ${size + .72} ${size + .72}" role="img" aria-label="${name}">
      <path class="grid" d="${grid}"/><path class="axis" d="M0 ${-size}V0H${size}"/>
      <path class="hidden" d="${hidden}"/><path class="visible" d="${visible}"/>
    </svg>`;
  }

  function renderDrawings(actual = null) {
    drawings.innerHTML = round.views.map(view => {
      const name = viewNames[view];
      const clue = round.clues[view];
      const matches = actual && game.sameView(clue, actual[view]);
      const comparison = actual ? `<figure data-result="${matches ? 'match' : 'different'}">
        <figcaption>Tu vista<small>${matches ? 'Coincide' : 'No coincide'}</small></figcaption>
        ${projection(actual[view], `Tu ${name.toLowerCase()}`)}</figure>` : '';
      return `<div class="drawing"><figure><figcaption>${name}${actual ? '<small>Objetivo</small>' : ''}</figcaption>
        ${projection(clue, `${name} del reto`)}</figure>${comparison}</div>`;
    }).join('');
  }

  function setMode(next) {
    mode = next;
    $('add').setAttribute('aria-pressed', String(mode === 'add'));
    $('remove').setAttribute('aria-pressed', String(mode === 'remove'));
    $('mode-help').textContent = mode === 'add' ? 'Pulsa la rejilla o una cara para añadir un cubo.' : 'Pulsa un cubo para quitarlo.';
    stage.dataset.mode = mode;
  }

  function resetFeedback(message = 'Tus vistas aparecerán al verificar.') {
    delete feedback.dataset.result;
    feedback.textContent = message;
    $('comparison-link').hidden = true;
  }

  function afterEdit() {
    if (checked) {
      checked = false;
      renderDrawings();
      resetFeedback('Vuelve a verificar para ver los cambios.');
    }
    renderModel();
  }

  function edit(cell, action) {
    const id = game.key(cell);
    const adding = action === 'add';
    if (cells.has(id) === adding) return;
    history.push({ cell, adding });
    if (adding) cells.set(id, cell);
    else cells.delete(id);
    cursor = cell;
    afterEdit();
  }

  $('settings').addEventListener('submit', event => {
    event.preventDefault();
    const level = $('difficulty').value;
    const views = $('profile').checked ? ['front', 'top', 'right'] : ['front', 'top'];
    let clues;
    for (let tries = 0; tries < 8; tries++) {
      clues = game.project(game.generate(level), views);
      if (!round || round.level !== level || round.views.length !== views.length ||
        views.some(view => !game.sameView(clues[view], round.clues[view]))) break;
    }
    round = { level, size: game.levels[level].size, views, clues, attempts: 0 };
    cells = new Map();
    history = [];
    checked = false;
    angle = 0;
    cursor = [0, 0, 0];
    setMode('add');
    $('start').textContent = 'Nuevo reto';
    $('round-level').textContent = `${levelNames[level]} · Rejilla ${round.size}³`;
    $('sheet-empty').hidden = true;
    $('attempt-count').hidden = true;
    ['round-level', 'drawings', 'sheet-note', 'cube-count', 'cursor-label'].forEach(id => { $(id).hidden = false; });
    ['add', 'remove', 'rotate-left', 'rotate-right', 'verify'].forEach(id => { $(id).disabled = false; });
    drawings.toggleAttribute('data-profile', views.length === 3);
    stage.setAttribute('tabindex', '0');
    resetFeedback();
    renderDrawings();
    renderModel();
  });

  $('add').addEventListener('click', () => setMode('add'));
  $('remove').addEventListener('click', () => setMode('remove'));
  $('rotate-left').addEventListener('click', () => { angle = (angle + 3) % 4; renderModel(); });
  $('rotate-right').addEventListener('click', () => { angle = (angle + 1) % 4; renderModel(); });
  $('undo').addEventListener('click', () => {
    const { cell, adding } = history.pop();
    const id = game.key(cell);
    if (adding) cells.delete(id);
    else cells.set(id, cell);
    cursor = cell;
    afterEdit();
  });

  stage.addEventListener('click', event => {
    const target = event.target.dataset[mode === 'add' ? 'add' : 'cell'];
    if (round && target) edit(target.split(',').map(Number), mode);
  });

  stage.addEventListener('keydown', event => {
    if (!round) return;
    if (Object.hasOwn(keyboardMoves, event.key)) {
      event.preventDefault();
      cursor = geo.add(cursor, keyboardMoves[event.key]).map(value => Math.max(0, Math.min(round.size - 1, value)));
      renderModel();
    } else if (['Enter', ' ', 'Delete'].includes(event.key)) {
      event.preventDefault();
      if (event.repeat) return;
      edit(cursor, event.key === 'Delete' ? 'remove' : mode);
    }
  });

  $('verify').addEventListener('click', () => {
    const actual = game.project([...cells.values()], round.views);
    const matches = round.views.filter(view => game.sameView(round.clues[view], actual[view])).length;
    const solved = matches === round.views.length;
    checked = true;
    round.attempts++;
    renderDrawings(actual);
    feedback.dataset.result = solved ? 'match' : 'different';
    feedback.textContent = solved ? '¡Reto resuelto! Todas las vistas coinciden.' :
      `Coinciden ${matches} de ${round.views.length} vistas. Ajusta la pieza y vuelve a verificar.`;
    $('attempt-count').hidden = false;
    $('attempt-count').textContent = round.attempts === 1 ? '1 intento' : `${round.attempts} intentos`;
    $('comparison-link').hidden = false;
  });

  renderModel();
})();
