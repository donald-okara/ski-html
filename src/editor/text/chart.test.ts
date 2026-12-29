import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addColumn, addRow, readChart, removeColumn, removeRow, setCell, setLabel, setSetting, setType, toGroups } from './chart';

const BAR = ['type: bar', 'title: Frame time', 'Before: 42', 'After: 7', 'highlight: After'];
const LINE = ['type:line', 'x: a, b', 'Cold: 1, 2'];

test('a chart is read as settings and a table', () => {
  const chart = readChart(BAR)!;
  assert.deepEqual([chart.type, chart.settings.title, chart.settings.highlight, chart.columns], ['bar', 'Frame time', 'After', null]);
  assert.deepEqual(chart.rows, [{ label: 'Before', cells: ['42'], line: 2 }, { label: 'After', cells: ['7'], line: 3 }]);
  assert.deepEqual(readChart(LINE)!.columns, ['a', 'b']);
  assert.equal(readChart(['nonsense']), null);
});

test('a change touches one line, and keeps how it was written', () => {
  assert.deepEqual(setSetting(LINE, 'title', 'T'), ['type:line', 'title: T', ...LINE.slice(1)]);
  assert.deepEqual(setSetting(BAR, 'title', ''), BAR.filter((_, i) => i !== 1));
  assert.deepEqual(setSetting(BAR, 'note', 'n'), [...BAR, 'note: n']);
  assert.deepEqual(setType(LINE, 'bar')[0], 'type:bar');
  assert.deepEqual(setCell(LINE, 0, 1, '9'), ['type:line', 'x: a, b', 'Cold: 1, 9']);
  assert.deepEqual(setLabel(BAR, 0, '16:9'), ['type: bar', 'title: Frame time', '16:9: 42', 'After: 7', 'highlight: After']);
});

test('the highlight follows its bar when it is renamed or removed', () => {
  assert.deepEqual(setLabel(BAR, 1, 'Now').slice(3), ['Now: 7', 'highlight: Now']);
  assert.deepEqual(removeRow(BAR, 1), ['type: bar', 'title: Frame time', 'Before: 42']);
});

test('rows and columns come and go', () => {
  assert.deepEqual(addRow(BAR), ['type: bar', 'title: Frame time', 'Before: 42', 'After: 7', 'Bar 3: 0', 'highlight: After']);
  assert.deepEqual(addColumn(LINE), ['type:line', 'x: a, b, 3', 'Cold: 1, 2, 0']);
  assert.deepEqual(removeColumn(LINE, 0), ['type:line', 'x: b', 'Cold: 2']);
  assert.deepEqual(toGroups(BAR), ['type: bar', 'title: Frame time', 'x: Before, After', 'Frame time: 42, 7', 'highlight: After']);
});

test('changing the kind of chart keeps its numbers', () => {
  const number = setType(BAR, 'number');
  assert.ok(number.includes('value: 42'));
  assert.ok(!number.includes('highlight: After'));
  assert.equal(readChart(setType(number, 'bar'))!.rows.length, 2);
  assert.ok(readChart(setType(['type: number', 'value: 5'], 'line'))!.rows.length >= 2);
});

test('what is typed in a cell stays in its cell', () => {
  assert.deepEqual(setCell(LINE, 0, 0, '1,5\n```'), ['type:line', 'x: a, b', 'Cold: 15 ```, 2']);
  assert.deepEqual(setLabel(BAR, 0, '```x'), setLabel(BAR, 0, 'x'));
});
