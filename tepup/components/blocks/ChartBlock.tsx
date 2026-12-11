'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ChartBlock as ChartBlockType, ChartColor, ChartSeries } from '@/lib/types/content';
import { renderInlineMarkdown } from '@/lib/utils/renderInlineMarkdown';
import { usePrefersReducedMotion } from '@/lib/hooks/usePrefersReducedMotion';
import BlockShell from './BlockShell';
import { toPlainText, useAnnouncer } from './useAnnouncer';

interface Props {
  block: ChartBlockType | (Omit<ChartBlockType, 'type'> & { type?: 'chart' });
  onComplete?: () => void;
  /** Vẽ không có khung BlockShell (khi nằm trong block thí nghiệm). */
  bare?: boolean;
}

/**
 * Ô màu chú thích. Viết đủ tên class để Tailwind sinh cả class lẫn biến `--color-*-600`
 * mà các hình SVG bên dưới đọc qua `var()` (chế độ tối trỏ lại biến, xem app/reader.css).
 */
const SWATCH: Record<ChartColor, string> = {
  blue: 'bg-blue-600',
  amber: 'bg-amber-600',
  emerald: 'bg-emerald-600',
  rose: 'bg-rose-600',
  orange: 'bg-orange-600',
  teal: 'bg-teal-600',
  red: 'bg-red-600',
  lime: 'bg-lime-600',
  yellow: 'bg-yellow-600',
  slate: 'bg-slate-600',
};
export const chartColor = (c: ChartColor | undefined) => `var(--color-${c && c in SWATCH ? c : 'blue'}-600)`;

const INK = 'var(--color-gray-700)';
const GRID = 'var(--color-gray-200)';

const fmtNum = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const withUnit = (n: number | null | undefined, unit?: string) =>
  n === null || n === undefined || !Number.isFinite(n) ? 'không có số liệu' : `${fmtNum(n)}${unit ? (unit === '%' ? '%' : ` ${unit}`) : ''}`;


/** true khi phần tử đã vào màn hình ít nhất một lần. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === 'undefined') {
      queueMicrotask(() => setSeen(true));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

const isPoints = (s: ChartSeries): s is ChartSeries & { data: { x: number; y: number }[] } => s.kind === 'scatter';

/** Câu tóm tắt cho trình đọc màn hình. */
function describe(block: Props['block']): string {
  const parts: string[] = [];
  if (block.title) parts.push(toPlainText(block.title));
  if (block.variant === 'pie') {
    for (const p of block.pies ?? []) {
      const total = p.slices.reduce((s, x) => s + (x.value || 0), 0) || 1;
      parts.push(
        `${p.label ? `${toPlainText(p.label)}: ` : ''}${p.slices.map((x) => `${toPlainText(x.label)} ${fmtNum((x.value / total) * 100)}%`).join(', ')}`
      );
    }
  } else {
    const cats = block.categories ?? [];
    for (const s of block.series ?? []) {
      const unit = s.axis === 'right' ? block.axes?.right?.unit : block.axes?.left?.unit;
      if (isPoints(s)) parts.push(`${toPlainText(s.name)}: ${s.data.length} điểm`);
      else
        parts.push(
          `${toPlainText(s.name)}: ${(s.data as (number | null)[]).map((v, i) => `${toPlainText(cats[i] ?? String(i + 1))} ${withUnit(v, unit)}`).join(', ')}`
        );
    }
  }
  return parts.join('. ');
}

export default function ChartBlockComponent({ block, onComplete, bare = false }: Props) {
  const uid = useId();
  const reduce = usePrefersReducedMotion();
  const [boxRef, seen] = useSeen<HTMLDivElement>();
  const [hidden, setHidden] = useState<Set<number>>(() => new Set());
  const [showTable, setShowTable] = useState(false);
  const [message, announce] = useAnnouncer();
  const completed = useRef(false);

  useEffect(() => {
    if (seen && !completed.current) {
      completed.current = true;
      onComplete?.();
    }
  }, [seen, onComplete]);

  const series = useMemo(() => block.series ?? [], [block.series]);
  const categories = useMemo(() => block.categories ?? [], [block.categories]);
  const scatterOnly = series.length > 0 && series.every((s) => s.kind === 'scatter');
  const horizontal = block.orientation === 'horizontal' && !scatterOnly;
  const hasRight = series.some((s) => s.axis === 'right');
  const animate = seen && !reduce;

  const rows = useMemo(
    () =>
      categories.map((name, i) => {
        const row: Record<string, string | number | null> = { name: toPlainText(name) };
        series.forEach((s, j) => {
          if (!isPoints(s)) row[`s${j}`] = (s.data as (number | null)[])[i] ?? null;
        });
        return row;
      }),
    [categories, series]
  );

  const toggle = (j: number) => {
    setHidden((prev) => {
      const next = new Set(prev);
      const name = toPlainText(series[j]?.name ?? '');
      if (next.has(j)) {
        next.delete(j);
        announce(`Đã hiện dãy ${name}.`);
      } else {
        next.add(j);
        announce(`Đã ẩn dãy ${name}.`);
      }
      return next;
    });
  };

  const unitOf = (s: ChartSeries) => (s.axis === 'right' ? block.axes?.right?.unit : block.axes?.left?.unit);
  const tooltipFormatter = (value: unknown, _name: unknown, item: { dataKey?: unknown }) => {
    const j = Number(String(item?.dataKey ?? '').replace('s', ''));
    const s = series[j];
    return [withUnit(typeof value === 'number' ? value : Number(value), s ? unitOf(s) : undefined), s ? toPlainText(s.name) : ''];
  };

  const valueAxisProps = (side: 'left' | 'right') => {
    const ax = block.axes?.[side];
    return {
      domain: [ax?.min ?? 0, ax?.max ?? 'auto'] as [number, number | 'auto'],
      tick: { fill: INK, fontSize: '0.75rem' },
      stroke: GRID,
      tickFormatter: (v: number) => `${fmtNum(v)}${ax?.unit === '%' ? '%' : ''}`,
    };
  };

  const chart =
    block.variant === 'pie' ? (
      <div className="grid gap-2 sm:gap-4" style={{ gridTemplateColumns: `repeat(${Math.min(4, block.pies?.length ?? 1)}, minmax(0, 1fr))` }}>
        {(block.pies ?? []).slice(0, 4).map((p, pi) => {
          const total = p.slices.reduce((s, x) => s + (x.value || 0), 0) || 1;
          const first = p.slices[0];
          return (
            <figure key={pi} className="m-0">
              <div className="relative" style={{ height: (block.pies?.length ?? 1) > 1 ? '8.5rem' : '16rem' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart accessibilityLayer>
                    <Pie
                      data={p.slices.map((x) => ({ name: toPlainText(x.label), value: x.value, color: x.color }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={block.donut ? '62%' : 0}
                      outerRadius="92%"
                      startAngle={90}
                      endAngle={-270}
                      stroke="var(--color-white)"
                      strokeWidth={2}
                      isAnimationActive={animate}
                    >
                      {p.slices.map((x, i) => (
                        <Cell key={i} fill={chartColor(x.color)} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: unknown) => `${fmtNum((Number(v) / total) * 100)}%`} />
                  </PieChart>
                </ResponsiveContainer>
                {block.donut && first && (
                  <span
                    className={`pointer-events-none absolute inset-0 flex items-center justify-center font-bold tabular-nums text-gray-900 ${(block.pies?.length ?? 1) > 2 ? 'text-base sm:text-xl' : 'text-xl'}`}
                    aria-hidden="true"
                  >
                    {fmtNum((first.value / total) * 100)}%
                  </span>
                )}
              </div>
              {p.label && (
                <figcaption className="mt-1 text-center text-xs sm:text-sm text-gray-700 leading-snug">{renderInlineMarkdown(p.label, { links: false })}</figcaption>
              )}
            </figure>
          );
        })}
      </div>
    ) : (
      <>
      {(block.axes?.left?.label || (hasRight && block.axes?.right?.label)) && (
        <div className="mb-1 flex justify-between gap-2 text-xs text-gray-600" aria-hidden="true">
          <span>{block.axes?.left?.label ? toPlainText(block.axes.left.label) : ''}</span>
          <span>{hasRight && block.axes?.right?.label ? toPlainText(block.axes.right.label) : ''}</span>
        </div>
      )}
      <div style={{ height: horizontal ? `${Math.max(12, categories.length * 3.2)}rem` : '18rem' }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            accessibilityLayer
            data={scatterOnly ? undefined : rows}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 8, right: hasRight ? 8 : 16, bottom: block.axes?.x?.label ? 24 : 8, left: 4 }}
          >
            <CartesianGrid stroke={GRID} vertical={horizontal} horizontal={!horizontal} />
            {scatterOnly ? (
              <XAxis
                type="number"
                dataKey="x"
                tick={{ fill: INK, fontSize: '0.75rem' }}
                stroke={GRID}
                label={block.axes?.x?.label ? { value: block.axes.x.label, position: 'insideBottom', offset: -16, fill: INK, fontSize: '0.75rem' } : undefined}
              />
            ) : horizontal ? (
              <>
                <XAxis type="number" {...valueAxisProps('left')} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fill: INK, fontSize: '0.75rem' }} stroke={GRID} />
              </>
            ) : (
              <XAxis
                dataKey="name"
                tick={{ fill: INK, fontSize: '0.75rem' }}
                stroke={GRID}
                interval={0}
                label={block.axes?.x?.label ? { value: block.axes.x.label, position: 'insideBottom', offset: -16, fill: INK, fontSize: '0.75rem' } : undefined}
              />
            )}
            {!horizontal && <YAxis yAxisId="left" type="number" dataKey={scatterOnly ? 'y' : undefined} {...valueAxisProps('left')} width={48} />}
            {!horizontal && hasRight && <YAxis yAxisId="right" orientation="right" {...valueAxisProps('right')} width={56} />}
            <Tooltip
              formatter={tooltipFormatter as never}
              cursor={{ fill: 'var(--color-gray-100)' }}
              contentStyle={{ background: 'var(--color-white)', border: '1px solid var(--color-gray-200)', borderRadius: 12, color: 'var(--color-gray-900)' }}
            />
            {series.map((s, j) => {
              if (hidden.has(j)) return null;
              const color = chartColor(s.color);
              const axisId = horizontal ? undefined : s.axis === 'right' ? 'right' : 'left';
              const common = { name: toPlainText(s.name), isAnimationActive: animate };
              switch (s.kind) {
                case 'bar':
                  return (
                    <Bar key={j} {...common} dataKey={`s${j}`} yAxisId={axisId} fill={color} stackId={s.stack} radius={s.stack ? 0 : horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={48} />
                  );
                case 'line':
                  return (
                    <Line key={j} {...common} dataKey={`s${j}`} yAxisId={axisId} stroke={color} strokeWidth={2.5} dot={{ r: 4, fill: 'var(--color-white)', stroke: color, strokeWidth: 2 }} connectNulls />
                  );
                case 'area':
                  return <Area key={j} {...common} dataKey={`s${j}`} yAxisId={axisId} stroke={color} fill={color} fillOpacity={0.18} strokeWidth={2.5} stackId={s.stack} connectNulls />;
                case 'scatter':
                  return <Scatter key={j} {...common} data={(s.data as { x: number; y: number }[]) ?? []} yAxisId="left" fill={color} />;
              }
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      </>
    );

  const legendItems =
    block.variant === 'pie'
      ? []
      : series.map((s, j) => ({ j, name: s.name, color: s.color, kind: s.kind }));
  const pieLegend =
    block.variant === 'pie'
      ? Array.from(new Map((block.pies ?? []).flatMap((p) => p.slices).map((x) => [toPlainText(x.label) + x.color, x])).values())
      : [];

  const body = (
    <div ref={boxRef}>
      {block.title && (
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-indigo-700" aria-hidden="true" />
          <h3 className="font-semibold text-gray-900">{renderInlineMarkdown(block.title, { links: false })}</h3>
        </div>
      )}
      {block.caption && <p className="mb-3 text-gray-700 leading-relaxed">{renderInlineMarkdown(block.caption)}</p>}

      <figure className="m-0" role="group" aria-labelledby={`${uid}-sum`}>
        <p id={`${uid}-sum`} className="sr-only">
          Biểu đồ. {describe(block)}
        </p>
        <div aria-hidden={showTable ? true : undefined}>{seen || reduce ? chart : <div style={{ height: '18rem' }} />}</div>
      </figure>

      {legendItems.length > 0 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-2" aria-label="Chú thích, bấm để ẩn hoặc hiện dãy">
          {legendItems.map((it) => {
            const off = hidden.has(it.j);
            return (
              <li key={it.j}>
                <button
                  type="button"
                  onClick={() => toggle(it.j)}
                  aria-pressed={!off}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors ${
                    off ? 'border-gray-200 text-gray-500 line-through' : 'border-gray-300 text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <span
                    className={`inline-block ${it.kind === 'line' ? 'h-1 w-4 rounded-full' : 'h-3 w-4 rounded'} ${SWATCH[it.color] ?? SWATCH.blue} ${off ? 'opacity-40' : ''}`}
                    aria-hidden="true"
                  />
                  {renderInlineMarkdown(it.name, { links: false })}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {pieLegend.length > 0 && (
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-gray-800">
          {pieLegend.map((x, i) => (
            <li key={i} className="inline-flex items-center gap-2">
              <span className={`inline-block h-3 w-4 rounded ${SWATCH[x.color] ?? SWATCH.blue}`} aria-hidden="true" />
              {renderInlineMarkdown(x.label, { links: false })}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {block.source ? <p className="text-xs text-gray-600">{renderInlineMarkdown(block.source)}</p> : <span />}
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          aria-expanded={showTable}
          aria-controls={`${uid}-table`}
          className="inline-flex items-center gap-1.5 rounded-full border border-indigo-700 px-3 py-1 text-sm font-medium text-indigo-800 hover:bg-indigo-50"
        >
          <Table2 className="h-4 w-4" aria-hidden="true" />
          {showTable ? 'Ẩn bảng số liệu' : 'Xem bảng số liệu'}
        </button>
      </div>

      <div id={`${uid}-table`} hidden={!showTable} className="mt-3 overflow-x-auto">
        {block.variant === 'pie' ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-700">
                {(block.pies?.length ?? 0) > 1 && <th scope="col" className="py-1 pr-3 font-semibold">Hình</th>}
                <th scope="col" className="py-1 pr-3 font-semibold">Phần</th>
                <th scope="col" className="py-1 pr-3 text-right font-semibold">Giá trị</th>
                <th scope="col" className="py-1 text-right font-semibold">Tỉ lệ</th>
              </tr>
            </thead>
            <tbody>
              {(block.pies ?? []).flatMap((p, pi) => {
                const total = p.slices.reduce((s, x) => s + (x.value || 0), 0) || 1;
                return p.slices.map((x, i) => (
                  <tr key={`${pi}-${i}`} className="border-b border-gray-100 text-gray-800">
                    {(block.pies?.length ?? 0) > 1 && <td className="py-1 pr-3">{i === 0 ? toPlainText(p.label ?? `Hình ${pi + 1}`) : ''}</td>}
                    <td className="py-1 pr-3">{toPlainText(x.label)}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{fmtNum(x.value)}</td>
                    <td className="py-1 text-right tabular-nums">{fmtNum((x.value / total) * 100)}%</td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        ) : scatterOnly ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-700">
                <th scope="col" className="py-1 pr-3 font-semibold">Dãy</th>
                <th scope="col" className="py-1 pr-3 text-right font-semibold">{block.axes?.x?.label ?? 'x'}</th>
                <th scope="col" className="py-1 text-right font-semibold">{block.axes?.left?.label ?? 'y'}</th>
              </tr>
            </thead>
            <tbody>
              {series.flatMap((s, j) =>
                (s.data as { x: number; y: number }[]).map((pt, i) => (
                  <tr key={`${j}-${i}`} className="border-b border-gray-100 text-gray-800">
                    <td className="py-1 pr-3">{toPlainText(s.name)}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{fmtNum(pt.x)}</td>
                    <td className="py-1 text-right tabular-nums">{fmtNum(pt.y)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-700">
                <th scope="col" className="py-1 pr-3 font-semibold">{block.axes?.x?.label ?? ''}</th>
                {series.map((s, j) => (
                  <th key={j} scope="col" className="py-1 pr-3 text-right font-semibold">
                    {toPlainText(s.name)}
                    {unitOf(s) ? ` (${unitOf(s)})` : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c, i) => (
                <tr key={i} className="border-b border-gray-100 text-gray-800">
                  <th scope="row" className="py-1 pr-3 text-left font-normal">
                    {toPlainText(c)}
                  </th>
                  {series.map((s, j) => {
                    const v = (s.data as (number | null)[])[i];
                    return (
                      <td key={j} className="py-1 pr-3 text-right tabular-nums">
                        {v === null || v === undefined ? 'không có' : fmtNum(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {message}
      </p>
    </div>
  );

  if (bare) return body;
  return <BlockShell accent="indigo">{body}</BlockShell>;
}
