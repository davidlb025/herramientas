(function (root) {
  'use strict';

  const geometry = typeof module === 'undefined' ? root.AxoGeo : require('../axonometria/geometry.js');
  const levels = {
    easy: { size: 3, height: 2, cubes: 6 },
    medium: { size: 4, height: 3, cubes: 12 },
    hard: { size: 5, height: 4, cubes: 22 }
  };
  const directions = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const key = cell => cell.join(',');
  const inGrid = (cell, size) => cell.every(value => Number.isInteger(value) && value >= 0 && value < size);

  function generate(level, random = Math.random) {
    const { size, height, cubes } = levels[level];
    const middle = Math.floor(size / 2);
    const cells = [[middle, middle, 0], [middle, middle, 1]];
    const occupied = new Set(cells.map(key));

    while (cells.length < cubes) {
      const candidates = new Map();
      for (const cell of cells) {
        for (const direction of directions) {
          const next = geometry.add(cell, direction);
          if (!inGrid(next, size) || next[2] >= height || occupied.has(key(next))) continue;
          const supported = next[2] === 0 || occupied.has(key([next[0], next[1], next[2] - 1]));
          if (supported || level === 'hard') candidates.set(key(next), next);
        }
      }
      const choices = [...candidates.values()];
      const next = choices[Math.floor(random() * choices.length)];
      cells.push(next);
      occupied.add(key(next));
    }

    const origin = [0, 1, 2].map(axis => Math.min(...cells.map(cell => cell[axis])));
    return cells.map(cell => geometry.sub(cell, origin));
  }

  // Merge contiguous cubes in each column before extracting the union's edges.
  function toBlocks(cells) {
    const occupied = new Set(cells.map(key));
    return cells.flatMap(([x, y, z]) => {
      if (occupied.has(key([x, y, z - 1]))) return [];
      let height = 1;
      while (occupied.has(key([x, y, z + height]))) height++;
      return [{ id: key([x, y, z]), type: 'box', position: [x, y, z], size: [1, 1, height] }];
    });
  }

  // One entry per unit of drawn line. Visible edges take precedence over hidden ones.
  function lineUnits(scene) {
    const units = new Map();
    for (const { a, b, hidden } of scene.segments) {
      const start = a.slice(0, 2).map(Math.round);
      const end = b.slice(0, 2).map(Math.round);
      const axis = start[0] === end[0] ? 1 : 0;
      const fixed = start[1 - axis];
      const lower = Math.min(start[axis], end[axis]);
      const upper = Math.max(start[axis], end[axis]);
      for (let at = lower; at < upper; at++) {
        const unit = key([axis, fixed, at]);
        if (!hidden || !units.has(unit)) units.set(unit, hidden ? 'hidden' : 'visible');
      }
    }
    return units;
  }

  function project(cells, views) {
    const model = geometry.build(toBlocks(cells));
    return Object.fromEntries(views.map(view => [view, lineUnits(geometry.scene(model, geometry.CAMERAS[view]))]));
  }

  function sameView(expected, actual) {
    return expected.size === actual.size && [...expected].every(([line, kind]) => actual.get(line) === kind);
  }

  function paths(units) {
    const groups = { visible: new Map(), hidden: new Map() };
    for (const [unit, kind] of units) {
      const [axis, fixed, at] = unit.split(',').map(Number);
      const line = key([axis, fixed]);
      if (!groups[kind].has(line)) groups[kind].set(line, []);
      groups[kind].get(line).push(at);
    }

    return Object.fromEntries(Object.entries(groups).map(([kind, lines]) => {
      let path = '';
      for (const [line, offsets] of lines) {
        const [axis, fixed] = line.split(',').map(Number);
        const point = at => axis === 0 ? `${at} ${fixed}` : `${fixed} ${at}`;
        offsets.sort((a, b) => a - b);
        let start = offsets[0];
        for (let i = 0; i < offsets.length; i++) {
          if (offsets[i + 1] === offsets[i] + 1) continue;
          path += `M${point(start)}L${point(offsets[i] + 1)}`;
          start = offsets[i + 1];
        }
      }
      return [kind, path];
    }));
  }

  const api = { levels, key, inGrid, generate, project, sameView, paths };
  if (typeof module === 'undefined') root.DiedricoGame = api;
  else module.exports = api;
})(globalThis);
