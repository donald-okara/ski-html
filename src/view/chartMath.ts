/** Round tick values that cover the data and always include zero for bars. */
export const niceTicks = (min: number, max: number, count = 4): number[] => {
  if (min === max) {
    if (max === 0) max = 1;
    else if (max > 0) min = 0;
    else max = 0;
  }
  const rough = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const ticks: number[] = [];
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  for (let i = first; i <= last; i++) ticks.push(Number((i * step).toPrecision(12)));
  return ticks;
};

const PREFIX_UNITS = ['$', '£', '€', '¥', 'KSh', 'KES', 'USh', '₦', '₹'];
const TIGHT_UNITS = ['%', '°', '°C', '°F', '×', 'x'];

export const formatNumber = (value: number, compact = false) =>
  value.toLocaleString('en', {
    maximumFractionDigits: 2,
    ...(compact && Math.abs(value) >= 10000 ? { notation: 'compact' as const, maximumFractionDigits: 1 } : {}),
  });

export const formatValue = (value: number, unit: string) => {
  const text = formatNumber(value);
  if (!unit) return text;
  if (PREFIX_UNITS.includes(unit)) return value < 0 ? `-${unit}${formatNumber(-value)}` : `${unit}${text}`;
  return TIGHT_UNITS.includes(unit) ? `${text}${unit}` : `${text} ${unit}`;
};
