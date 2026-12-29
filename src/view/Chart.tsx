import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChartSpec } from '../format/types';
import { useSki } from '../context';
import { Safely } from './Safely';
import { formatNumber, formatValue, niceTicks } from './chartMath';

// Hand-built charts. They are drawn at the real pixel width of their
// container, so labels stay the same size on a phone and on a big screen.

// Okabe and Ito's colours, which stay apart for colour-blind readers.
const PLAIN_SERIES = ['#d55e00', '#0072b2', '#009e73', '#b45f93'];
const INK = 'var(--ski-ink)';
const MUTED = 'var(--ski-muted)';
const GRID = 'var(--ski-line)';

/** The theme's colours, with plain ones for any it leaves out. */
const useChartStyle = () => {
  const { series = [], Texture, highlight, quiet, Defs } = useSki().theme.chart ?? {};
  const colours = PLAIN_SERIES.map((colour, i) => series[i] ?? colour);
  return { colours, Texture, Defs, highlight: highlight ?? colours[0], quiet: quiet ?? colours[1] };
};

type PlotSpec = Extract<ChartSpec, { type: 'bar' | 'line' }>;
type NumberSpec = Extract<ChartSpec, { type: 'number' }>;

export interface ChartProps {
  chart: ChartSpec;
  /** 'stage' is the 1920x1080 recording canvas. */
  size?: 'page' | 'stage';
}

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Zero means hidden, not narrow: keep the drawing for when it is shown again.
    const measure = () => el.clientWidth && setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

// Good enough to decide whether labels collide, without measuring the DOM.
const textWidth = (text: string, fontSize: number) => text.length * fontSize * 0.58;
const fit = (text: string, fontSize: number, width: number) => {
  const max = Math.max(3, Math.floor(width / (fontSize * 0.58)));
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

const Bars: React.FC<{ chart: PlotSpec; width: number; k: number; active: number | null; onActive: (i: number | null) => void }> = ({
  chart, width, k, active, onActive,
}) => {
  const filter = useId();
  const { colours, Texture, Defs, highlight, quiet } = useChartStyle();
  const font = 14 * k;
  const bar = Math.min(24, chart.series.length > 1 ? 16 : 22) * k;
  const gap = 2 * k;
  const group = font * 1.5 + chart.series.length * (bar + gap);
  const rowGap = 14 * k;
  const height = chart.labels.length * (group + rowGap) - rowGap + 4 * k;
  const all = chart.series.flatMap((s) => s.values);
  const min = Math.min(0, ...all);
  const max = Math.max(0, ...all);
  const labelRoom = Math.max(...all.map((v) => textWidth(formatValue(v, chart.unit), font))) + 12 * k;
  const left = min < 0 ? labelRoom : 0;
  const plot = Math.max(20, width - labelRoom - left);
  const span = max - min || 1;
  const x = (v: number) => left + ((v - min) / span) * plot;
  const zero = x(0);
  const grouped = chart.series.length > 1;
  const picked = (i: number) => chart.highlight === i;
  const colour = (i: number, j: number) => (grouped ? colours[j] : picked(i) ? highlight : quiet);

  return (
    <svg width={width} height={height} className="ski-chart-drawing" aria-hidden="true">
      {Texture && <defs><Texture id={filter} scale={k} /></defs>}
      {Defs && <defs><Defs /></defs>}
      {chart.labels.map((label, i) => {
        const top = i * (group + rowGap);
        return (
          <g key={i} opacity={active === null || active === i ? 1 : 0.45} style={{ transition: 'opacity .15s' }}>
            <text x={0} y={top + font} fontSize={font} fill={picked(i) ? INK : MUTED} fontWeight={picked(i) ? 700 : 400}>{fit(label, font, width)}</text>
            {chart.series.map((s, j) => {
              const v = s.values[i];
              const y = top + font * 1.5 + j * (bar + gap);
              const w = Math.max(1.5 * k, Math.abs(x(v) - zero));
              const r = Math.min(4 * k, w / 2);
              const d = v >= 0
                ? `M${zero} ${y} h${w - r} q${r} 0 ${r} ${r} v${bar - 2 * r} q0 ${r} ${-r} ${r} h${-(w - r)} Z`
                : `M${zero} ${y} h${-(w - r)} q${-r} 0 ${-r} ${r} v${bar - 2 * r} q0 ${r} ${r} ${r} h${w - r} Z`;
              return (
                <g key={j}>
                  <path
                    d={d} fill={colour(i, j)} opacity={grouped && chart.highlight !== null && !picked(i) ? 0.45 : 1} filter={Texture && `url(#${filter})`} className="ski-chart-bar"
                    style={{ transformOrigin: `${zero}px 0`, animationDelay: `${i * 60 + j * 30}ms` }}
                  />
                  <text
                    x={v >= 0 ? zero + w + 8 * k : zero - w - 8 * k} y={y + bar / 2 + font * 0.35}
                    textAnchor={v >= 0 ? 'start' : 'end'} fontSize={font} fontWeight={600} fill={INK}
                  >
                    {formatValue(v, chart.unit)}
                  </text>
                </g>
              );
            })}
            <rect
              x={0} y={top - rowGap / 2} width={width} height={group + rowGap} fill="transparent"
              onPointerEnter={() => onActive(i)} onPointerDown={() => onActive(i)}
            />
          </g>
        );
      })}
      {min < 0 && <line x1={zero} x2={zero} y1={0} y2={height} stroke={MUTED} strokeWidth={k} />}
    </svg>
  );
};

const Lines: React.FC<{ chart: PlotSpec; width: number; k: number; active: number | null; onActive: (i: number | null) => void }> = ({
  chart, width, k, active, onActive,
}) => {
  const filter = useId();
  const { colours, Texture, Defs } = useChartStyle();
  const font = 13 * k;
  const all = chart.series.flatMap((s) => s.values);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(...all, 0));
  const tickText = ticks.map((t) => formatNumber(t, true));
  const n = chart.labels.length;
  const single = chart.series.length === 1;
  const lastText = single ? formatValue(chart.series[0].values[n - 1], chart.unit) : '';
  const left = Math.max(...tickText.map((t) => textWidth(t, font))) + 10 * k;
  const right = Math.max(14 * k, single ? textWidth(lastText, font * 1.1) + 14 * k : 0);
  const top = 12 * k;
  const bottom = font * 2.1;
  const height = Math.min(320, Math.max(210, width * 0.42 / k)) * k;
  const plotW = Math.max(20, width - left - right);
  const plotH = height - top - bottom;
  const x = (i: number) => left + (i / (n - 1)) * plotW;
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const y = (v: number) => top + plotH - ((v - lo) / (hi - lo)) * plotH;

  // Show as many x labels as fit, always keeping the first and last.
  const widest = Math.max(...chart.labels.map((l) => textWidth(l, font))) + 12 * k;
  const every = Math.max(1, Math.ceil((widest * (n - 1)) / plotW));
  const showLabel = (i: number) => i === n - 1 || (i % every === 0 && n - 1 - i >= every);

  const nearest = (e: React.PointerEvent<SVGRectElement>) => {
    // Works under CSS scaling too: position as a share of the drawn width.
    const box = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - box.left) / box.width;
    onActive(Math.max(0, Math.min(n - 1, Math.round(share * (n - 1)))));
  };

  return (
    <svg width={width} height={height} className="ski-chart-drawing" aria-hidden="true">
      {Texture && <defs><Texture id={filter} scale={k} /></defs>}
      {Defs && <defs><Defs /></defs>}
      {ticks.map((t, i) => (
        <g key={t}>
          <line x1={left} x2={left + plotW} y1={y(t)} y2={y(t)} stroke={t === 0 ? MUTED : GRID} strokeWidth={k} />
          <text x={left - 8 * k} y={y(t) + font * 0.35} textAnchor="end" fontSize={font} fill={MUTED}>{tickText[i]}</text>
        </g>
      ))}
      {chart.labels.map((label, i) =>
        showLabel(i) ? (
          <text
            key={i} x={x(i)} y={height - font * 0.4} fontSize={font} fill={active === i ? INK : MUTED}
            textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
          >
            {fit(label, font, plotW / 2)}
          </text>
        ) : null
      )}
      {active !== null && <line x1={x(active)} x2={x(active)} y1={top} y2={top + plotH} stroke={MUTED} strokeWidth={k} />}
      {chart.series.map((s, j) => (
        <g key={j}>
          <path
            d={s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')}
            pathLength={1} className="ski-chart-line" fill="none" stroke={colours[j]} strokeWidth={2.6 * k}
            strokeLinejoin="round" strokeLinecap="round"
            filter={!Texture || s.values.every((v) => v === s.values[0]) ? undefined : `url(#${filter})`}
          />
          {s.values.map((v, i) => (
            <circle
              key={i} cx={x(i)} cy={y(v)} r={(active === i ? 6 : i === n - 1 ? 4.5 : n > 14 ? 0 : 3.5) * k}
              fill={colours[j]} stroke="var(--ski-board)" strokeWidth={2 * k} className="ski-chart-dot"
            />
          ))}
        </g>
      ))}
      {single && (
        <text x={x(n - 1) + 10 * k} y={y(chart.series[0].values[n - 1]) + font * 0.35} fontSize={font * 1.1} fontWeight={600} fill={INK}>
          {lastText}
        </text>
      )}
      <rect
        x={left} y={top} width={plotW} height={plotH} fill="transparent"
        onPointerMove={nearest} onPointerDown={nearest}
      />
    </svg>
  );
};

const Plot: React.FC<{ chart: PlotSpec; size: 'page' | 'stage' }> = ({ chart, size }) => {
  const [ref, width] = useWidth();
  const { colours } = useChartStyle();
  const [active, setActive] = useState<number | null>(null);
  const k = size === 'stage' ? 2.4 : 1;
  const n = chart.labels.length;

  const readout = (i: number) =>
    `${chart.labels[i]}: ${chart.series
      .map((s) => (chart.series.length > 1 ? `${s.name} ` : '') + formatValue(s.values[i], chart.unit))
      .join(', ')}`;

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) {
      setActive((i) => (i === null ? (step > 0 ? 0 : n - 1) : Math.max(0, Math.min(n - 1, i + step))));
    } else if (e.key === 'Escape') setActive(null);
    else return;
    // The player also listens for arrows; while a chart has focus they are its own.
    e.preventDefault();
    e.stopPropagation();
  };

  const Drawing = chart.type === 'bar' ? Bars : Lines;
  return (
    <figure className="ski-chart" data-no-advance>
      <div
        ref={ref}
        className="ski-chart-plot"
        role="group"
        tabIndex={size === 'page' ? 0 : -1}
        aria-label={`${chart.title || 'Chart'}. Use the arrow keys to read the values.`}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
      >
        {(chart.title || chart.series.length > 1) && (
          <figcaption>
            {chart.title && <div className="ski-chart-title">{chart.title}</div>}
            {chart.series.length > 1 && (
              <div className="ski-chart-legend">
                {chart.series.map((s, j) => (
                  <span key={j}><i style={{ background: colours[j] }} />{s.name}</span>
                ))}
              </div>
            )}
          </figcaption>
        )}
        {width > 0 && <Drawing chart={chart} width={width} k={k} active={active} onActive={setActive} />}
        {size === 'page' && (
          <div className="ski-chart-readout" aria-live="polite">
            {active === null ? <span className="ski-quiet" aria-hidden="true">Hover, tap or use arrow keys for values</span> : readout(active)}
          </div>
        )}
      </div>
      {chart.note && <div className="ski-chart-note">{chart.note}</div>}
      {size === 'page' && (
        <details className="ski-chart-table">
          <summary>Show as a table</summary>
          <div className="ski-sideways">
            <table>
              <thead>
                <tr><th scope="col"><span className="ski-hidden">Label</span></th>{chart.series.map((s, j) => <th key={j} scope="col">{s.name}</th>)}</tr>
              </thead>
              <tbody>
                {chart.labels.map((label, i) => (
                  <tr key={i}><th scope="row">{label}</th>{chart.series.map((s, j) => <td key={j}>{formatValue(s.values[i], chart.unit)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
};

const BigNumber: React.FC<{ chart: NumberSpec }> = ({ chart }) => {
  const NumberLine = useSki().theme.parts?.NumberLine;
  // About how many letters wide it is, so a theme with a wide font can make it fit.
  const letters = formatNumber(chart.value).length + (chart.unit ? 0.5 + chart.unit.length * 0.6 : 0);
  return (
  <figure className="ski-number">
    {chart.title && <figcaption className="ski-chart-title">{chart.title}</figcaption>}
    <div className="ski-number-value" style={{ '--ski-letters': letters } as React.CSSProperties}>
      {formatNumber(chart.value)}
      {chart.unit && <span className="ski-number-unit"> {chart.unit}</span>}
    </div>
    <div className="ski-number-line">{NumberLine && <Safely><NumberLine /></Safely>}</div>
    {chart.note && <div className="ski-chart-note">{chart.note}</div>}
  </figure>
  );
};

export const Chart: React.FC<ChartProps> = ({ chart, size = 'page' }) =>
  chart.type === 'number' ? <BigNumber chart={chart} /> : <Plot chart={chart} size={size} />;
