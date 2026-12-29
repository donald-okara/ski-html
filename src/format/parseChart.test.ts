import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseChart } from './parseChart';

const ok = (text: string) => {
  const result = parseChart(text);
  assert.ok('chart' in result, 'problem' in result ? result.problem : '');
  return result.chart;
};
const problem = (text: string) => {
  const result = parseChart(text);
  assert.ok('problem' in result, 'expected a problem');
  return result;
};

test('a bar chart reads one "label: value" per line', () => {
  assert.deepEqual(ok('type: bar\ntitle: Frame time\nunit: ms\nBefore: 18\nAfter: 6.5'), {
    type: 'bar',
    title: 'Frame time',
    unit: 'ms',
    note: '',
    labels: ['Before', 'After'],
    series: [{ name: 'Frame time', values: [18, 6.5] }],
    highlight: null,
  });
});

test('with an x line, every row is a series', () => {
  const chart = ok('type: line\ntitle: Start-up\nx: v1, v2, v3\nCold: 900, 700, 420\nWarm: 300, 280, 190');
  assert.ok(chart.type === 'line');
  assert.deepEqual(chart.labels, ['v1', 'v2', 'v3']);
  assert.deepEqual(chart.series, [
    { name: 'Cold', values: [900, 700, 420] },
    { name: 'Warm', values: [300, 280, 190] },
  ]);
});

test('a big number needs only a value', () => {
  assert.deepEqual(ok('type: number\nvalue: 120,000\nunit: words\nnote: loaded at once'), {
    type: 'number',
    title: '',
    unit: 'words',
    note: 'loaded at once',
    value: 120000,
  });
});

test('labels may contain colons, and negative values are allowed', () => {
  const chart = ok('type: bar\n16:9: 4\nLoss: -3');
  assert.ok(chart.type === 'bar');
  assert.deepEqual(chart.labels, ['16:9', 'Loss']);
  assert.deepEqual(chart.series[0].values, [4, -3]);
});

test('blank lines and capital letters in settings are fine', () => {
  assert.equal(ok('Type: Bar\n\nA: 1\n').type, 'bar');
});

test('a missing or unknown type is explained', () => {
  assert.match(problem('A: 1').problem, /type: bar/);
  assert.match(problem('type: pie\nA: 1').problem, /"pie"/);
});

test('a value with a unit stuck to it points at the unit setting, with its line', () => {
  const result = problem('type: bar\nBefore: 18ms');
  assert.match(result.problem, /18ms/);
  assert.match(result.problem, /unit:/);
  assert.equal(result.offset, 1);
});

test('a row whose length does not match x is explained', () => {
  assert.match(problem('type: line\nx: a, b, c\nCold: 1, 2').problem, /3.*2|2.*3/);
});

test('a line with no colon is explained', () => {
  assert.match(problem('type: bar\nBefore 18').problem, /Before 18/);
});

test('no data, a one-point line and too many series are explained', () => {
  assert.match(problem('type: bar\ntitle: Empty').problem, /value/i);
  assert.match(problem('type: line\nA: 1').problem, /two points/);
  assert.match(problem('type: number').problem, /value:/);
  assert.match(problem('type: line\nx: a, b\nA: 1,2\nB: 1,2\nC: 1,2\nD: 1,2\nE: 1,2').problem, /four/);
});

const highlightOf = (text: string) => {
  const result = parseChart(text);
  assert.ok('chart' in result);
  return { highlight: result.chart.type === 'number' ? null : result.chart.highlight, warning: result.warning };
};

test('a bar chart highlights the bar it is told to, and nothing otherwise', () => {
  assert.deepEqual(highlightOf('type: bar\nBefore: 42\nAfter: 7'), { highlight: null, warning: undefined });
  assert.deepEqual(highlightOf('type: bar\nhighlight: after\nBefore: 42\nAfter: 7'), { highlight: 1, warning: undefined });
  assert.deepEqual(highlightOf('type: bar\nBefore: 42\nAfter: 7\nhighlight:'), { highlight: null, warning: undefined });
});

test('with grouped bars the highlight is one of the x labels', () => {
  assert.equal(highlightOf('type: bar\nx: v1, v2\nhighlight: v2\nCold: 1, 2\nWarm: 3, 4').highlight, 1);
});

test('a highlight that cannot work leaves the chart alone and says why', () => {
  const missing = highlightOf('type: bar\nBefore: 42\nhighlight: Later');
  assert.equal(missing.highlight, null);
  assert.equal(missing.warning?.offset, 2);
  assert.match(missing.warning?.problem ?? '', /Later.*Before/s);
  assert.match(highlightOf('type: line\nhighlight: a\na: 1\nb: 2').warning?.problem ?? '', /bar charts/);
  assert.match(highlightOf('type: number\nhighlight: a\nvalue: 2').warning?.problem ?? '', /bar charts/);
});
