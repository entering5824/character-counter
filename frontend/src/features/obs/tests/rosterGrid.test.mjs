import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rosterGrid } from '../shared/rosterGrid.js';

test('equipment layouts use the available height with a side panel', () => {
  const grid = rosterGrid(6, 745, 417, 12, 480);
  assert.equal(grid.columns, 2);
  assert.equal(grid.rows, 3);
  assert.equal(grid.position(5), 'translate(757 834)');
});

test('roster preserves reading order and centers the last partial row', () => {
  for (let n = 1; n <= 64; n++) {
    const grid = rosterGrid(n, 240, 150, 8);
    if (n <= 6) assert.equal(grid.columns, Math.ceil(n / 2));
    let lastX = -1, lastY = 0;
    for (let i = 0; i < n; i++) {
      const [x,y] = grid.position(i).slice(10,-1).split(' ').map(Number);
      assert.ok(x >= 0 && x <= grid.extraWidth && y < grid.rows * 150);
      assert.ok(y === lastY ? x > lastX : y === lastY + 150);
      lastX = x;
      lastY = y;
    }
    const start = grid.position((grid.rows-1)*grid.columns);
    assert.equal(parseFloat(start.slice(10)), grid.extraWidth-lastX);
  }
});
