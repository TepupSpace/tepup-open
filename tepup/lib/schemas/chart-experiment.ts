/**
 * Schema của hai block `chart` và `experiment`.
 *
 * Dùng chung cho cả `BLOCK_SCHEMAS` (bản thường) lẫn `STRICT_BLOCK_SCHEMAS` (nội dung cộng tác viên):
 * hai block này chỉ là dữ liệu (không HTML, không công thức), nên một bộ giới hạn chặt là đủ cho cả hai.
 * Chữ là markdown inline, render qua `renderInlineMarkdown`. URL ảnh của diễn viên `image` được kiểm
 * allowlist ở `content-validation.ts` (checkMediaFields), như mọi URL media khác.
 */
import { z } from 'zod';
import { CHART_COLORS, STICK_MOODS, STICK_POSES } from '@/lib/types/content';
import { EXPERIMENT_LIMITS, CHART_LIMITS } from '@/lib/blockLimits';

const id = z.string().max(100);
const short = z.string().max(300);
const text = z.string().max(2_000);
const num = z.number();
const color = z.enum(CHART_COLORS);

/** Lệnh path SVG: chữ lệnh, số, dấu chấm, phẩy, trừ, khoảng trắng. */
export const SVG_PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\-\s]*$/;

const axis = z.object({
  label: short.optional(),
  min: num.optional(),
  max: num.optional(),
  unit: z.string().max(24).optional(),
});

const series = z.object({
  name: short,
  kind: z.enum(['bar', 'line', 'area', 'scatter']),
  data: z.union([
    z.array(num.nullable()).max(CHART_LIMITS.points),
    z.array(z.object({ x: num, y: num })).max(CHART_LIMITS.points * 10),
  ]),
  color,
  axis: z.enum(['left', 'right']).optional(),
  stack: z.string().max(40).optional(),
});

const pie = z.object({
  label: short.optional(),
  slices: z.array(z.object({ label: short, value: num.min(0), color })).min(1).max(CHART_LIMITS.slices),
});

const chartFields = {
  title: short.optional(),
  caption: text.optional(),
  variant: z.enum(['cartesian', 'pie']),
  orientation: z.enum(['vertical', 'horizontal']).optional(),
  categories: z.array(short).max(CHART_LIMITS.points).optional(),
  series: z.array(series).max(CHART_LIMITS.series).optional(),
  axes: z
    .object({ left: axis.optional(), right: axis.optional(), x: z.object({ label: short.optional(), unit: z.string().max(24).optional() }).optional() })
    .optional(),
  pies: z.array(pie).max(4).optional(),
  donut: z.boolean().optional(),
  source: text.optional(),
};

type ChartLike = {
  variant: 'cartesian' | 'pie';
  categories?: string[];
  series?: { kind: string; data: unknown[] }[];
  pies?: unknown[];
};

function refineChart(b: ChartLike, ctx: z.RefinementCtx, base: (string | number)[] = []) {
  if (b.variant === 'pie') {
    if (!b.pies?.length) ctx.addIssue({ code: 'custom', message: 'biểu đồ tròn cần ít nhất một hình (pies)', path: [...base, 'pies'] });
    return;
  }
  const s = b.series ?? [];
  if (!s.length) return; // bản nháp
  const scatter = s.filter((x) => x.kind === 'scatter').length;
  if (scatter && scatter !== s.length) {
    ctx.addIssue({ code: 'custom', message: 'dãy phân tán (scatter) không trộn được với cột/đường/miền', path: [...base, 'series'] });
  }
  const n = b.categories?.length ?? 0;
  s.forEach((x, i) => {
    if (x.kind === 'scatter') {
      if (x.data.some((p) => typeof p !== 'object' || p === null)) {
        ctx.addIssue({ code: 'custom', message: 'dãy phân tán cần các điểm { x, y }', path: [...base, 'series', i, 'data'] });
      }
    } else {
      if (x.data.some((p) => p !== null && typeof p !== 'number')) {
        ctx.addIssue({ code: 'custom', message: 'dãy cột/đường/miền cần một danh sách số', path: [...base, 'series', i, 'data'] });
      } else if (x.data.length !== n) {
        ctx.addIssue({ code: 'custom', message: `cần ${n} số, khớp với số nhãn (categories), đang có ${x.data.length}`, path: [...base, 'series', i, 'data'] });
      }
    }
  });
}

export const chartBlockSchema = z
  .object({ id: z.string().optional(), type: z.literal('chart'), ...chartFields })
  .superRefine((b, ctx) => refineChart(b, ctx));

// ---------- experiment ----------
const paint = z.union([color, z.literal('ink'), z.literal('paper'), z.literal('none')]);
const coord = num.min(-2_000).max(4_000);

const actorProps = {
  x: coord.optional(),
  y: coord.optional(),
  scale: num.min(0).max(10).optional(),
  rotate: num.min(-360).max(360).optional(),
  opacity: num.min(0).max(1).optional(),
  color: z.union([color, z.literal('ink')]).optional(),
  fill: paint.optional(),
  w: num.min(0).max(4_000).optional(),
  h: num.min(0).max(4_000).optional(),
  r: num.min(0).max(2_000).optional(),
  x2: coord.optional(),
  y2: coord.optional(),
  text: z.string().max(EXPERIMENT_LIMITS.actorText).optional(),
  size: num.min(8).max(120).optional(),
  pose: z.enum(STICK_POSES).optional(),
  mood: z.enum(STICK_MOODS).optional(),
  flip: z.boolean().optional(),
  d: z.string().max(4_000).regex(SVG_PATH_RE, 'path chỉ được chứa lệnh SVG và số').optional(),
  src: z.string().max(2_048).optional(),
};

const actor = z.object({
  id,
  kind: z.enum(['stick', 'rect', 'circle', 'line', 'arrow', 'text', 'bubble', 'path', 'image']),
  alt: short.optional(),
  ...actorProps,
});

const change = z.object({
  actor: id,
  delay: num.min(0).max(EXPERIMENT_LIMITS.ms).optional(),
  dur: num.min(0).max(EXPERIMENT_LIMITS.ms).optional(),
  to: z.object(actorProps),
});

const step = z.object({
  caption: text,
  alt: text,
  changes: z.array(change).max(EXPERIMENT_LIMITS.changes).optional(),
  chart: z.object(chartFields).optional(),
});

export const experimentBlockSchema = z
  .object({
    id: z.string().optional(),
    type: z.literal('experiment'),
    title: short,
    stage: z.object({ width: num.min(200).max(1_600), height: num.min(100).max(1_600) }),
    actors: z.array(actor).max(EXPERIMENT_LIMITS.actors),
    steps: z.array(step).max(EXPERIMENT_LIMITS.steps),
  })
  .superRefine((b, ctx) => {
    if (b.stage.height > b.stage.width) {
      ctx.addIssue({ code: 'custom', message: 'sân khấu phải nằm ngang (cao không quá rộng)', path: ['stage', 'height'] });
    }
    const ids = new Set<string>();
    b.actors.forEach((a, i) => {
      if (ids.has(a.id)) ctx.addIssue({ code: 'custom', message: `trùng id diễn viên "${a.id}"`, path: ['actors', i, 'id'] });
      ids.add(a.id);
    });
    b.steps.forEach((s, i) => {
      (s.changes ?? []).forEach((c, j) => {
        if (!ids.has(c.actor)) ctx.addIssue({ code: 'custom', message: `không có diễn viên "${c.actor}"`, path: ['steps', i, 'changes', j, 'actor'] });
        if ((c.delay ?? 0) + (c.dur ?? 0) > EXPERIMENT_LIMITS.ms) {
          ctx.addIssue({ code: 'custom', message: `một bước chỉ chuyển động tối đa ${EXPERIMENT_LIMITS.ms / 1000} giây`, path: ['steps', i, 'changes', j] });
        }
      });
      if (s.chart) refineChart(s.chart, ctx, ['steps', i, 'chart']);
    });
  });
