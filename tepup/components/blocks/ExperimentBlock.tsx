'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FlaskConical, RotateCcw } from 'lucide-react';
import type { ChartColor, ExperimentActor, ExperimentBlock as ExperimentBlockType } from '@/lib/types/content';
import { isAllowedMediaUrl } from '@/lib/security/safe-url';
import { renderInlineMarkdown } from '@/lib/utils/renderInlineMarkdown';
import { sceneAt, sceneBeforeStep, stepDuration, stickGeometry, type ActorState } from '@/lib/blocks/stick-engine';
import { usePrefersReducedMotion } from '@/lib/hooks/usePrefersReducedMotion';
import BlockShell from './BlockShell';
import ChartBlockComponent, { chartColor } from './ChartBlock';
import { toPlainText, useAnnouncer } from './useAnnouncer';

interface Props {
  block: ExperimentBlockType;
  onComplete?: () => void;
}

/** Người que cao ~420 đơn vị engine; scale 1 của diễn viên = cao ~150 đơn vị sân khấu. */
const STICK_UNIT = 0.36;
const INK = 'var(--color-gray-900)';
const PAPER = 'var(--color-white)';
const PATH_OK = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\-\s]*$/;

function paint(c: ChartColor | 'ink' | 'paper' | 'none' | undefined, fallback: string) {
  if (!c) return fallback;
  if (c === 'ink') return INK;
  if (c === 'paper') return PAPER;
  if (c === 'none') return 'none';
  return chartColor(c);
}


function Actor({ actor, s, markerId }: { actor: ExperimentActor; s: ActorState; markerId: string }) {
  const x = s.x ?? 0;
  const y = s.y ?? 0;
  const scale = s.scale ?? 1;
  const opacity = s.opacity ?? 1;
  if (opacity <= 0.001) return null;
  const stroke = paint(s.color, INK);
  const rot = s.rotate ? ` rotate(${s.rotate})` : '';
  switch (actor.kind) {
    case 'stick': {
      const g = stickGeometry(s.limbs, s.mood ?? 'neutral');
      const k = scale * STICK_UNIT;
      return (
        <g opacity={opacity} transform={`translate(${x} ${y + s.limbs.drop * k})${rot} scale(${(s.flip ? -1 : 1) * k} ${k})`}>
          <path d={g.body} fill="none" stroke={stroke} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={g.head.cx} cy={g.head.cy} r={g.head.r} fill={paint(s.fill, PAPER)} stroke={stroke} strokeWidth={13} />
          <g transform={g.face}>
            {g.eyes.map((e, i) => (
              <path key={i} d={e.d} transform={`translate(${e.dx} -6)`} fill={e.fill ? stroke : 'none'} stroke={stroke} strokeWidth={6} strokeLinecap="round" />
            ))}
            <path d={g.mouth.d} fill={g.mouth.fill ? stroke : 'none'} stroke={stroke} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            {g.sweat && (
              <path d="M0 -18 C 10 -3 12 6 0 11 C -12 6 -10 -3 0 -18Z" transform="translate(50 -30)" fill="var(--color-blue-300)" stroke={stroke} strokeWidth={4} />
            )}
          </g>
        </g>
      );
    }
    case 'rect': {
      const w = s.w ?? 80;
      const h = s.h ?? 60;
      return (
        <g opacity={opacity} transform={`translate(${x} ${y})${rot} scale(${scale})`}>
          <rect x={0} y={0} width={w} height={h} rx={12} fill={paint(s.fill, 'none')} stroke={stroke} strokeWidth={3} />
          {s.text && (
            <text x={w / 2} y={h / 2} dy="0.35em" textAnchor="middle" fontSize={s.size ?? 22} fill={stroke}>
              {s.text}
            </text>
          )}
        </g>
      );
    }
    case 'circle':
      return (
        <g opacity={opacity} transform={`translate(${x} ${y})${rot} scale(${scale})`}>
          <circle r={s.r ?? 20} fill={paint(s.fill, stroke)} stroke={s.fill === 'none' ? stroke : 'none'} strokeWidth={3} />
          {s.text && (
            <text dy="0.35em" textAnchor="middle" fontSize={s.size ?? 20} fill={PAPER} fontWeight={700}>
              {s.text}
            </text>
          )}
        </g>
      );
    case 'line':
    case 'arrow':
      return (
        <line
          opacity={opacity}
          x1={x}
          y1={y}
          x2={s.x2 ?? x + 80}
          y2={s.y2 ?? y}
          stroke={stroke}
          strokeWidth={s.size ?? 4}
          strokeLinecap="round"
          markerEnd={actor.kind === 'arrow' ? `url(#${markerId})` : undefined}
          color={stroke}
        />
      );
    case 'text':
      return (
        <text
          opacity={opacity}
          transform={`translate(${x} ${y})${rot} scale(${scale})`}
          textAnchor="middle"
          fontSize={s.size ?? 24}
          fontWeight={600}
          fill={stroke}
        >
          {s.text}
        </text>
      );
    case 'bubble': {
      const size = s.size ?? 22;
      const text = s.text ?? '';
      const w = s.w ?? Math.max(60, text.length * size * 0.56 + 32);
      const h = s.h ?? size * 2;
      return (
        <g opacity={opacity} transform={`translate(${x} ${y})${rot} scale(${scale})`}>
          <path
            d={`M${-w / 2 + 14} ${-h / 2} H${w / 2 - 14} Q${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + 14} V${h / 2 - 14} Q${w / 2} ${h / 2} ${w / 2 - 14} ${h / 2} H${-w / 2 + 34} L${-w / 2 + 14} ${h / 2 + 16} L${-w / 2 + 20} ${h / 2} H${-w / 2 + 14} Q${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - 14} V${-h / 2 + 14} Q${-w / 2} ${-h / 2} ${-w / 2 + 14} ${-h / 2} Z`}
            fill={paint(s.fill, PAPER)}
            stroke={stroke}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <text dy="0.35em" textAnchor="middle" fontSize={size} fontWeight={600} fill={stroke}>
            {text}
          </text>
        </g>
      );
    }
    case 'path':
      if (!s.d || !PATH_OK.test(s.d)) return null;
      return (
        <path
          opacity={opacity}
          transform={`translate(${x} ${y})${rot} scale(${scale})`}
          d={s.d}
          fill={paint(s.fill, 'none')}
          stroke={stroke}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'image':
      if (!s.src || !isAllowedMediaUrl(s.src)) return null;
      return <image opacity={opacity} href={s.src} x={x} y={y} width={s.w ?? 120} height={s.h ?? 120} transform={rot ? `rotate(${s.rotate} ${x} ${y})` : undefined} />;
  }
}

export default function ExperimentBlockComponent({ block, onComplete }: Props) {
  const uid = useId();
  const markerId = `${uid.replace(/:/g, '')}-arrow`;
  const reduce = usePrefersReducedMotion();
  const steps = useMemo(() => block.steps ?? [], [block.steps]);
  const actors = useMemo(() => block.actors ?? [], [block.actors]);
  const last = Math.max(0, steps.length - 1);
  const [step, setStep] = useState(0);
  const [t, setT] = useState(0);
  const [message, announce] = useAnnouncer();
  const raf = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const completed = useRef(false);

  const width = block.stage?.width || 800;
  const height = Math.min(block.stage?.height || 450, width);
  const current = steps[step];
  const dur = stepDuration(current?.changes);
  const start = useMemo(() => sceneBeforeStep(actors, steps, step), [actors, steps, step]);
  const scene = useMemo(() => sceneAt(start, current?.changes, t), [start, current, t]);

  const stop = () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
  };

  const play = useCallback(
    (total: number) => {
      stop();
      if (reduce || total <= 0) {
        setT(total);
        return;
      }
      setT(0);
      const t0 = performance.now();
      const tick = (now: number) => {
        const e = now - t0;
        setT(Math.min(e, total));
        if (e < total) raf.current = requestAnimationFrame(tick);
        else raf.current = null;
      };
      raf.current = requestAnimationFrame(tick);
    },
    [reduce]
  );

  useEffect(() => stop, []);

  // Bước đầu: chạy chuyển động khi block vào màn hình lần đầu.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || started.current) return;
    const go = () => {
      if (started.current) return;
      started.current = true;
      play(stepDuration(steps[0]?.changes));
    };
    if (typeof IntersectionObserver === 'undefined') return go();
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (go(), io.disconnect()), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [play, steps]);

  useEffect(() => {
    if (step === last && !completed.current && steps.length) {
      completed.current = true;
      onComplete?.();
    }
  }, [step, last, steps.length, onComplete]);

  const say = (n: number) => {
    const s = steps[n];
    if (s) announce(`Bước ${n + 1} trên ${steps.length}. ${toPlainText(s.caption)}${s.chart ? '' : ` ${s.alt}`}`);
  };

  const next = () => {
    if (step >= last) return;
    const n = step + 1;
    started.current = true;
    setStep(n);
    play(stepDuration(steps[n]?.changes));
    say(n);
  };
  const back = () => {
    if (step <= 0) return;
    const n = step - 1;
    stop();
    setStep(n);
    setT(stepDuration(steps[n]?.changes));
    say(n);
  };
  const replay = () => {
    if (dur <= 0) return;
    play(dur);
    announce(`Xem lại bước ${step + 1}.`);
  };
  const restart = () => {
    started.current = true;
    setStep(0);
    play(stepDuration(steps[0]?.changes));
    say(0);
  };

  if (!steps.length) return null;
  const atEnd = step >= last;
  const btn =
    'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors';

  return (
    <BlockShell accent="purple">
      <div ref={rootRef}>
        <div className="mb-3 flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-purple-700" aria-hidden="true" />
          <h3 className="font-semibold text-gray-900">{renderInlineMarkdown(block.title, { links: false })}</h3>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
          {current?.chart ? (
            <div className="bg-white p-3">
              <ChartBlockComponent block={current.chart} bare />
            </div>
          ) : (
            <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={current?.alt ?? ''}>
              <defs>
                <marker id={markerId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 Z" fill="context-stroke" />
                </marker>
              </defs>
              {actors.map((a) => (scene[a.id] ? <Actor key={a.id} actor={a} s={scene[a.id]} markerId={markerId} /> : null))}
            </svg>
          )}
        </div>

        <p className="mt-3 min-h-[3rem] text-gray-800 leading-relaxed">{renderInlineMarkdown(current?.caption ?? '')}</p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={back}
            aria-disabled={step === 0}
            className={`${btn} border border-gray-300 ${step === 0 ? 'cursor-not-allowed text-gray-500' : 'text-gray-800 hover:bg-gray-50'}`}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Lùi
          </button>

          <div className="flex items-center gap-2">
            <ol className="flex items-center gap-1.5" aria-label={`Bước ${step + 1} trên ${steps.length}`}>
              {steps.map((_, i) => (
                <li
                  key={i}
                  aria-current={i === step ? 'step' : undefined}
                  className={`h-2 rounded-full transition-all ${i === step ? 'w-5 bg-purple-700' : i < step ? 'w-2 bg-purple-300' : 'w-2 bg-gray-300'}`}
                >
                  <span className="sr-only">
                    Bước {i + 1}
                    {i === step ? ' (đang xem)' : ''}
                  </span>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={replay}
              aria-disabled={dur <= 0}
              aria-label="Xem lại chuyển động của bước này"
              title="Xem lại bước này"
              className={`${btn} px-2.5 ${dur <= 0 ? 'cursor-not-allowed text-gray-500' : 'text-purple-800 hover:bg-purple-50'}`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {atEnd ? (
            <button type="button" onClick={restart} className={`${btn} border-2 border-purple-700 text-purple-800 hover:bg-purple-50`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Xem từ đầu
            </button>
          ) : (
            <button type="button" onClick={next} className={`${btn} bg-purple-700 text-white hover:bg-purple-800`}>
              Tiếp
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="sr-only" aria-live="polite">
          {message}
        </p>
      </div>
    </BlockShell>
  );
}
