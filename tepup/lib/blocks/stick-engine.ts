/**
 * Engine của block "Thí nghiệm nhiều bước" (`experiment`): người que và nội suy trạng thái.
 *
 * Chuyển từ engine video người que (stickman-video/code/core.js): cùng cách tính khớp tay chân,
 * cùng hàm `mix` và easing. Khác ở chỗ: ở đây mọi thứ là hàm thuần trả về dữ liệu để React vẽ,
 * và cảnh là dữ liệu do tác giả khai báo (không có code của tác giả).
 */
import type {
  ExperimentActor,
  ExperimentActorProps,
  ExperimentChange,
  ExperimentStep,
  StickMood,
  StickPose,
} from '@/lib/types/content';

// ---------- toán nhỏ ----------
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = {
  inOut: (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  out: (k: number) => 1 - Math.pow(1 - k, 3),
};
const deg = Math.PI / 180;

// ---------- người que ----------
/** Góc tay chân (độ; 0 = chỉ thẳng xuống, dương = sang phải), nghiêng thân và đầu. */
export interface Limbs {
  lean: number;
  tilt: number;
  la1: number;
  la2: number;
  ra1: number;
  ra2: number;
  ll1: number;
  ll2: number;
  rl1: number;
  rl2: number;
  /** Hệ số độ dài chân (ngồi = chân ngắn lại). */
  legK: number;
  /** Hạ thấp cả người (ngồi). */
  drop: number;
}

const BASE: Limbs = { lean: 0, tilt: 0, la1: -18, la2: 8, ra1: 18, ra2: -8, ll1: -11, ll2: 0, rl1: 11, rl2: 0, legK: 1, drop: 0 };

export const POSES: Record<StickPose, Limbs> = {
  stand: BASE,
  'raise-hand': { ...BASE, ra1: 165, ra2: 15 },
  point: { ...BASE, ra1: 95, ra2: -5 },
  talk: { ...BASE, ra1: 55, ra2: 45 },
  think: { ...BASE, tilt: 8, ra1: 35, ra2: 150 },
  shrug: { ...BASE, la1: -45, la2: -95, ra1: 45, ra2: 95, tilt: -6 },
  'head-down': { ...BASE, lean: 5, tilt: 24, la1: -8, la2: 0, ra1: 8, ra2: 0 },
  sit: { ...BASE, ll1: -70, ll2: 70, rl1: 70, rl2: -70, legK: 0.85, drop: 55 },
  write: { ...BASE, tilt: 14, ra1: 40, ra2: 75 },
  wave: { ...BASE, ra1: 150, ra2: -35 },
};

const EYES = {
  open: { d: 'M-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0', fill: true },
  wide: { d: 'M-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0', fill: true },
  half: { d: 'M-10 -3 L10 -3 A10 10 0 0 1 -10 -3 Z', fill: true },
} as const;
const MOUTHS = {
  smile: { d: 'M-18 16 Q0 32 18 16', fill: false },
  flat: { d: 'M-15 24 L15 24', fill: false },
  frown: { d: 'M-16 32 Q0 16 16 32', fill: false },
  o: { d: 'M-9 24 a9 12 0 1 0 18 0 a9 12 0 1 0 -18 0', fill: true },
  wavy: { d: 'M-20 24 q5 -7 10 0 t10 0 t10 0 t10 0', fill: false },
} as const;

export const MOODS: Record<StickMood, { eyes: keyof typeof EYES; mouth: keyof typeof MOUTHS; sweat: boolean }> = {
  neutral: { eyes: 'open', mouth: 'flat', sweat: false },
  happy: { eyes: 'open', mouth: 'smile', sweat: false },
  worried: { eyes: 'open', mouth: 'frown', sweat: true },
  surprised: { eyes: 'wide', mouth: 'o', sweat: false },
  awkward: { eyes: 'half', mouth: 'wavy', sweat: true },
  sad: { eyes: 'half', mouth: 'frown', sweat: false },
};

export function mixLimbs(a: Limbs, b: Limbs, k: number): Limbs {
  const o = { ...a };
  for (const key of Object.keys(a) as (keyof Limbs)[]) o[key] = lerp(a[key], b[key], k);
  return o;
}

export interface StickGeometry {
  /** Thân + tay + chân, một path. Gốc toạ độ ở hông, đơn vị engine (người cao ~420). */
  body: string;
  head: { cx: number; cy: number; r: number };
  /** Biến đổi cho nhóm mặt (đặt ở tâm đầu, xoay theo đầu). */
  face: string;
  eyes: { d: string; fill: boolean; dx: number }[];
  mouth: { d: string; fill: boolean };
  sweat: boolean;
}

const U = 80; // cánh tay trên / đùi
const LW = 80; // cẳng tay / cẳng chân
const T = 150; // thân

/** Hình học người que từ góc tay chân (cùng công thức với Stick.draw của engine video). */
export function stickGeometry(p: Limbs, mood: StickMood = 'neutral'): StickGeometry {
  const up: [number, number] = [Math.sin(p.lean * deg), -Math.cos(p.lean * deg)];
  const neck: [number, number] = [up[0] * T, up[1] * T];
  const sh: [number, number] = [up[0] * (T - 22), up[1] * (T - 22)];
  const ha = (p.lean + p.tilt) * deg;
  const hc: [number, number] = [neck[0] + Math.sin(ha) * 56, neck[1] - Math.cos(ha) * 56];
  const limb = (b: [number, number], a1: number, a2: number, k = 1): [[number, number], [number, number]] => {
    const A = a1 * deg;
    const B = (a1 + a2) * deg;
    const j: [number, number] = [b[0] + Math.sin(A) * U * k, b[1] + Math.cos(A) * U * k];
    return [j, [j[0] + Math.sin(B) * LW * k, j[1] + Math.cos(B) * LW * k]];
  };
  const la = limb(sh, p.la1 - p.lean, p.la2);
  const ra = limb(sh, p.ra1 - p.lean, p.ra2);
  const ll = limb([0, 0], p.ll1, p.ll2, p.legK);
  const rl = limb([0, 0], p.rl1, p.rl2, p.legK);
  const f = (v: [number, number]) => `${v[0].toFixed(1)} ${v[1].toFixed(1)}`;
  const body =
    `M0 0L${f(neck)}M${f(la[1])}L${f(la[0])}L${f(sh)}L${f(ra[0])}L${f(ra[1])}` +
    `M${f(ll[1])}L${f(ll[0])}L0 0L${f(rl[0])}L${f(rl[1])}`;
  const m = MOODS[mood] ?? MOODS.neutral;
  return {
    body,
    head: { cx: +hc[0].toFixed(1), cy: +hc[1].toFixed(1), r: 52 },
    face: `translate(${hc[0].toFixed(1)} ${hc[1].toFixed(1)}) rotate(${(p.lean + p.tilt).toFixed(2)})`,
    eyes: [-18, 18].map((dx) => ({ d: EYES[m.eyes].d, fill: EYES[m.eyes].fill, dx })),
    mouth: { d: MOUTHS[m.mouth].d, fill: MOUTHS[m.mouth].fill },
    sweat: m.sweat,
  };
}

// ---------- trạng thái diễn viên ----------
/** Trạng thái đầy đủ của một diễn viên tại một thời điểm. `limbs` là tư thế đang nội suy. */
export interface ActorState extends ExperimentActorProps {
  limbs: Limbs;
}

const NUMERIC: (keyof ExperimentActorProps)[] = ['x', 'y', 'scale', 'rotate', 'opacity', 'w', 'h', 'r', 'x2', 'y2', 'size'];

export function initialState(actor: ExperimentActor): ActorState {
  const { id: _id, kind: _kind, alt: _alt, ...props } = actor;
  void _id;
  void _kind;
  void _alt;
  return { ...props, limbs: POSES[actor.pose ?? 'stand'] ?? BASE };
}

/** Trạng thái sau khi áp trọn một thay đổi. */
export function applyProps(s: ActorState, to: ExperimentActorProps): ActorState {
  const next: ActorState = { ...s, ...to };
  if (to.pose) next.limbs = POSES[to.pose] ?? s.limbs;
  return next;
}

/** Nội suy từ `a` tới `b` (b = applyProps(a, to)): số và tư thế đi mượt, phần còn lại đổi ở giữa chặng. */
export function mixState(a: ActorState, b: ActorState, k: number): ActorState {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const o: ActorState = { ...(k < 0.5 ? a : b) };
  for (const key of NUMERIC) {
    const av = a[key] as number | undefined;
    const bv = b[key] as number | undefined;
    if (typeof av === 'number' && typeof bv === 'number') (o as unknown as Record<string, unknown>)[key] = lerp(av, bv, k);
  }
  o.limbs = mixLimbs(a.limbs, b.limbs, k);
  return o;
}

export type SceneState = Record<string, ActorState>;

export function initialScene(actors: ExperimentActor[]): SceneState {
  const s: SceneState = {};
  for (const a of actors) s[a.id] = initialState(a);
  return s;
}

/** Trạng thái cuối của một bước (áp trọn mọi thay đổi theo thứ tự thời gian). */
export function settleStep(scene: SceneState, changes: ExperimentChange[] = []): SceneState {
  const out: SceneState = { ...scene };
  for (const c of sortChanges(changes)) {
    if (out[c.actor]) out[c.actor] = applyProps(out[c.actor], c.to);
  }
  return out;
}

function sortChanges(changes: ExperimentChange[]) {
  return [...changes].sort((a, b) => (a.delay ?? 0) - (b.delay ?? 0));
}

/** Trạng thái đầu của bước `n`: ban đầu + trọn thay đổi của các bước 0..n-1. */
export function sceneBeforeStep(actors: ExperimentActor[], steps: ExperimentStep[], n: number): SceneState {
  let s = initialScene(actors);
  for (let i = 0; i < n && i < steps.length; i++) s = settleStep(s, steps[i].changes);
  return s;
}

/** Độ dài chuyển động của một bước (ms). */
export function stepDuration(changes: ExperimentChange[] = []): number {
  return changes.reduce((m, c) => Math.max(m, (c.delay ?? 0) + (c.dur ?? 0)), 0);
}

/**
 * Trạng thái tại thời điểm `t` (ms) trong bước, từ trạng thái đầu `start`.
 * Giống `keyed()` của engine video: mỗi thay đổi nội suy từ trạng thái hiện có tới đích của nó.
 */
export function sceneAt(start: SceneState, changes: ExperimentChange[] = [], t: number): SceneState {
  const out: SceneState = { ...start };
  for (const c of sortChanges(changes)) {
    const cur = out[c.actor];
    if (!cur) continue;
    const delay = c.delay ?? 0;
    if (t < delay) continue;
    const dur = c.dur ?? 0;
    const k = dur <= 0 ? 1 : ease.inOut(clamp((t - delay) / dur));
    out[c.actor] = mixState(cur, applyProps(cur, c.to), k);
  }
  return out;
}
