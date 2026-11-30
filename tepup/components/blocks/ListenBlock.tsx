'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Eye, Headphones, Languages, Play, Turtle, Volume2, X } from 'lucide-react';
import type { ListenBlock as ListenBlockType, ListenClip } from '@/lib/types/content';
import { isAllowedMediaUrl } from '@/lib/security/safe-url';
import { renderInlineMarkdown } from '@/lib/utils/renderInlineMarkdown';
import { seededShuffle } from '@/lib/utils/seededShuffle';
import { BlockedMedia } from '@/components/learn/BlockedMedia';
import BlockShell from './BlockShell';
import { toPlainText, useAnnouncer, useFocusAfterRender } from './useAnnouncer';

interface Props {
  block: ListenBlockType;
  onComplete?: () => void;
}

/** Tốc độ của nút "Nghe chậm". Trình duyệt giữ nguyên cao độ (`preservesPitch`). */
const SLOW_RATE = 0.7;

const DEFAULT_TITLE: Record<ListenBlockType['mode'], string> = {
  intro: 'Từ mới',
  'pick-meaning': 'Bạn nghe thấy gì?',
  'pick-audio': 'Chọn đoạn đúng',
  match: 'Nối âm thanh với nghĩa',
  build: 'Nghe và ghép câu',
  dialogue: 'Nghe hội thoại',
};

const DEFAULT_PROMPT: Record<ListenBlockType['mode'], string> = {
  intro: 'Bấm loa để nghe. Nghe chậm nếu cần, bao nhiêu lần cũng được.',
  'pick-meaning': 'Nghe rồi chọn nghĩa đúng.',
  'pick-audio': 'Nghe từng đoạn rồi chọn đoạn có nghĩa bên dưới.',
  match: 'Chạm một đoạn âm thanh để nghe và chọn, rồi chạm nghĩa của nó.',
  build: 'Nghe rồi chạm các ô theo đúng thứ tự.',
  dialogue: 'Nghe từng câu. Bật chữ hoặc nghĩa khi cần.',
};

// ─── Phát âm thanh ────────────────────────────────────────────────────────────

/**
 * Một thẻ <audio> cho cả block: phát đoạn mới thì đoạn cũ dừng. `play` trả về
 * promise: `true` khi phát hết, `false` khi lỗi hoặc bị đoạn khác chen ngang.
 */
function useClipPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const play = useCallback((key: string, url: string, slow: boolean) => {
    return new Promise<boolean>((resolve) => {
      if (!isAllowedMediaUrl(url)) return resolve(false);
      let a = audioRef.current;
      if (!a) {
        a = new Audio();
        a.preload = 'auto';
        audioRef.current = a;
      }
      a.pause(); // kết thúc promise của đoạn đang phát (nếu có)
      const el = a;
      const done = (ok: boolean) => {
        el.removeEventListener('ended', onEnded);
        el.removeEventListener('error', onFail);
        el.removeEventListener('pause', onPause);
        setPlaying((p) => (p === key ? null : p));
        resolve(ok);
      };
      const onEnded = () => done(true);
      const onFail = () => done(false);
      // Phát hết một đoạn thì trình duyệt bắn `pause` trước `ended`: lúc đó coi là xong.
      const onPause = () => done(el.ended);
      if (el.src !== url) el.src = url;
      el.currentTime = 0;
      const rate = slow ? SLOW_RATE : 1;
      el.defaultPlaybackRate = rate;
      el.playbackRate = rate;
      (el as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
      el.addEventListener('ended', onEnded);
      el.addEventListener('error', onFail);
      el.addEventListener('pause', onPause);
      setPlaying(key);
      el.play().catch(() => done(false));
    });
  }, []);

  const stop = useCallback(() => audioRef.current?.pause(), []);

  useEffect(() => () => audioRef.current?.pause(), []);

  return { play, stop, playing };
}

type Player = ReturnType<typeof useClipPlayer>;

/** Hai nút: nghe thường và nghe chậm. */
function PlayControls({
  clipKey,
  url,
  label,
  player,
  big = false,
  onPlay,
}: {
  clipKey: string;
  url: string;
  label: string;
  player: Player;
  big?: boolean;
  onPlay?: () => void;
}) {
  const active = player.playing === clipKey || player.playing === `${clipKey}:slow`;
  const press = (slow: boolean) => {
    onPlay?.();
    void player.play(slow ? `${clipKey}:slow` : clipKey, url, slow);
  };
  const base =
    'inline-flex items-center justify-center rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400';
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => press(false)}
        aria-label={`Nghe: ${label}`}
        className={`${base} ${big ? 'w-16 h-16' : 'w-11 h-11'} ${
          active ? 'border-cyan-700 bg-cyan-700 text-white' : 'border-cyan-600 bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
        }`}
      >
        <Volume2 className={big ? 'w-8 h-8' : 'w-5 h-5'} aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => press(true)}
        aria-label={`Nghe chậm: ${label}`}
        className={`${base} ${big ? 'w-12 h-12' : 'w-10 h-10'} border-gray-300 bg-white text-gray-700 hover:bg-gray-50`}
      >
        <Turtle className={big ? 'w-6 h-6' : 'w-5 h-5'} aria-hidden="true" />
      </button>
    </span>
  );
}

/** Nút bật/tắt dùng chung (nghe chậm, hiện chữ, hiện nghĩa). */
function Toggle({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
        on ? 'border-cyan-600 bg-cyan-50 text-cyan-900' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

/** Chữ gốc + phiên âm (+ nghĩa). Chữ gốc gắn `lang="ne"` để trình đọc màn hình đọc đúng. */
function ClipText({ clip, meaning = true, size = 'md' }: { clip: ListenClip; meaning?: boolean; size?: 'md' | 'lg' }) {
  return (
    <span className="flex flex-col">
      <span lang="ne" className={`${size === 'lg' ? 'text-3xl' : 'text-xl'} font-semibold text-gray-900 leading-snug`}>
        {clip.text}
      </span>
      {clip.roman && <span className={`${size === 'lg' ? 'text-lg' : 'text-sm'} italic text-gray-600`}>{clip.roman}</span>}
      {meaning && clip.meaning && <span className={`${size === 'lg' ? 'text-base' : 'text-sm'} text-gray-700`}>{clip.meaning}</span>}
    </span>
  );
}

function plainClip(clip: ListenClip | undefined): string {
  if (!clip) return '';
  return [clip.roman || clip.text, clip.meaning ? `nghĩa là ${toPlainText(clip.meaning)}` : ''].filter(Boolean).join(', ');
}

function Done({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 font-medium text-green-700">
      <Check className="w-4 h-4" aria-hidden="true" />
      {children}
    </span>
  );
}

function CantListen({ onClick, label = 'Không nghe được lúc này? Hiện chữ' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="text-sm text-gray-600 underline underline-offset-2 hover:text-gray-900">
      {label}
    </button>
  );
}

// ─── Block ────────────────────────────────────────────────────────────────────

export default function ListenBlockComponent({ block, onComplete }: Props) {
  const [done, setDone] = useState(false);
  const [message, announce] = useAnnouncer();
  const player = useClipPlayer();
  const blocked = block.clips.some((c) => !isAllowedMediaUrl(c.audio));

  // Block rỗng (tác giả xoá hết clip) không được chặn nút "Tiếp tục" mãi.
  const finished = done || block.clips.length === 0;
  useEffect(() => {
    if (finished) onComplete?.();
    // onComplete là closure mới mỗi lần render; chỉ cần bắn khi `finished` đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const complete = useCallback(() => setDone(true), []);
  const common = { block, player, announce, complete, done: finished, blocked };

  return (
    <BlockShell accent="cyan">
      <div className="flex items-center gap-2 mb-1">
        <Headphones className="w-5 h-5 text-cyan-600" aria-hidden="true" />
        <h2 className="font-semibold text-gray-900">{block.title || DEFAULT_TITLE[block.mode]}</h2>
      </div>
      <p className="text-sm text-gray-500 mb-4">{renderInlineMarkdown(block.prompt || DEFAULT_PROMPT[block.mode], { links: false })}</p>

      {blocked && <BlockedMedia kind="audio" label="chữ được hiện thay cho âm thanh" />}

      {block.mode === 'intro' && <Intro {...common} />}
      {block.mode === 'pick-meaning' && <PickMeaning {...common} />}
      {block.mode === 'pick-audio' && <PickAudio {...common} />}
      {block.mode === 'match' && <Match {...common} />}
      {block.mode === 'build' && <Build {...common} />}
      {block.mode === 'dialogue' && <Dialogue {...common} />}

      <p className="sr-only" aria-live="polite">{message}</p>
    </BlockShell>
  );
}

interface ModeProps {
  block: ListenBlockType;
  player: Player;
  announce: (text: string) => void;
  complete: () => void;
  done: boolean;
  /** Có clip bị chặn: hiện chữ ngay từ đầu. */
  blocked: boolean;
}

// ─── intro ────────────────────────────────────────────────────────────────────

function Intro({ block, player, complete, done }: ModeProps) {
  const clip = block.clips[0];
  if (!clip) return null;
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <PlayControls clipKey={clip.id} url={clip.audio} label={clip.roman || clip.text} player={player} big onPlay={complete} />
      <ClipText clip={clip} size="lg" />
      <div className="text-sm">{done ? <Done>Đã nghe</Done> : <CantListen onClick={complete} label="Không nghe được lúc này? Bỏ qua" />}</div>
    </div>
  );
}

// ─── pick-meaning ─────────────────────────────────────────────────────────────

function PickMeaning({ block, player, announce, complete, done, blocked }: ModeProps) {
  const clip = block.clips[0];
  const options = useMemo(
    () => seededShuffle(block.options ?? [], (block.options ?? []).map((o, i) => o.id ?? i).join('|')),
    [block.options]
  );
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState<string | null>(null);
  const [showText, setShowText] = useState(blocked);
  if (!clip) return null;

  const pick = (id: string, text: string, isCorrect: boolean) => {
    if (solved) return;
    if (isCorrect) {
      setSolved(id);
      complete();
      announce(`Đúng! ${clip.roman || clip.text} nghĩa là ${toPlainText(text)}.`);
    } else {
      setWrong((w) => (w.includes(id) ? w : [...w, id]));
      announce(`Chưa đúng: không phải "${toPlainText(text)}". Nghe lại rồi chọn tiếp.`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3">
        <PlayControls clipKey={clip.id} url={clip.audio} label="đoạn cần nghe" player={player} big />
        {solved || showText ? <ClipText clip={clip} meaning={Boolean(solved)} /> : <CantListen onClick={() => setShowText(true)} />}
      </div>
      <div className="grid gap-2">
        {options.map((o, i) => {
          const id = o.id ?? String(i);
          const isWrong = wrong.includes(id);
          const isRight = solved === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isRight || isWrong}
              aria-disabled={solved ? true : undefined}
              onClick={() => pick(id, o.text, o.isCorrect)}
              className={`flex items-center justify-between gap-2 text-left rounded-xl border-2 px-4 py-3 transition-colors ${
                isRight
                  ? 'border-green-500 bg-green-50 text-green-900'
                  : isWrong
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : solved
                      ? 'border-gray-200 bg-white text-gray-500'
                      : 'border-gray-200 bg-white text-gray-800 hover:border-cyan-400 hover:bg-cyan-50'
              }`}
            >
              <span>{renderInlineMarkdown(o.text, { links: false })}</span>
              {isRight && (
                <span className="flex items-center gap-1 text-sm font-medium text-green-700">
                  <Check className="w-4 h-4" aria-hidden="true" /> Đúng
                </span>
              )}
              {isWrong && (
                <span className="flex items-center gap-1 text-sm font-medium text-red-700">
                  <X className="w-4 h-4" aria-hidden="true" /> Chưa đúng
                </span>
              )}
            </button>
          );
        })}
      </div>
      {done && <Done>Chính xác!</Done>}
    </div>
  );
}

// ─── pick-audio ───────────────────────────────────────────────────────────────

function PickAudio({ block, player, announce, complete, done, blocked }: ModeProps) {
  const clips = useMemo(() => seededShuffle(block.clips, block.clips.map((c) => c.id).join('|')), [block.clips]);
  const answer = block.clips.find((c) => c.id === block.answerId);
  const [slow, setSlow] = useState(false);
  const [showText, setShowText] = useState(blocked);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);

  const choose = (clip: ListenClip, n: number) => {
    if (solved) return;
    if (clip.id === block.answerId) {
      setSolved(true);
      complete();
      announce(`Đúng! Đoạn ${n}: ${plainClip(clip)}.`);
    } else {
      setWrong((w) => (w.includes(clip.id) ? w : [...w, clip.id]));
      announce(`Chưa đúng: đoạn ${n} là ${clip.roman || clip.text}. Thử đoạn khác.`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl bg-cyan-50 border border-cyan-200 px-4 py-3 text-center text-lg font-medium text-cyan-900">
        “{answer?.meaning ?? ''}”
      </p>
      <div className="flex flex-wrap gap-2">
        <Toggle on={slow} onClick={() => setSlow((s) => !s)} icon={<Turtle className="w-4 h-4" aria-hidden="true" />}>
          Nghe chậm
        </Toggle>
        {!showText && !solved && <CantListen onClick={() => setShowText(true)} />}
      </div>
      <ul className="grid gap-2">
        {clips.map((clip, i) => {
          const n = i + 1;
          const isWrong = wrong.includes(clip.id);
          const isRight = solved && clip.id === block.answerId;
          const key = `${clip.id}${slow ? ':slow' : ''}`;
          return (
            <li
              key={clip.id}
              className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 ${
                isRight ? 'border-green-500 bg-green-50' : isWrong ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => void player.play(key, clip.audio, slow)}
                aria-label={`Nghe đoạn ${n}${slow ? ', chậm' : ''}`}
                className={`shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full border-2 border-cyan-600 ${
                  player.playing === key ? 'bg-cyan-700 text-white' : 'bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="flex-1 min-w-0">
                <span className="text-sm text-gray-500">Đoạn {n}</span>
                {(showText || solved || isWrong) && <ClipText clip={clip} meaning={solved} />}
              </span>
              <button
                type="button"
                onClick={() => choose(clip, n)}
                aria-pressed={isRight || isWrong}
                aria-disabled={solved ? true : undefined}
                aria-label={`Chọn đoạn ${n}`}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium ${
                  isRight
                    ? 'border-green-700 bg-green-700 text-white'
                    : isWrong
                      ? 'border-red-300 bg-white text-red-700'
                      : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
                }`}
              >
                {isRight ? <Check className="w-4 h-4" aria-hidden="true" /> : isWrong ? <X className="w-4 h-4" aria-hidden="true" /> : null}
                {isRight ? 'Đúng' : isWrong ? 'Chưa đúng' : 'Chọn'}
              </button>
            </li>
          );
        })}
      </ul>
      {done && <Done>Chính xác!</Done>}
    </div>
  );
}

// ─── match ────────────────────────────────────────────────────────────────────

const PAIR_COLORS = [
  'bg-blue-50 border-blue-300 text-blue-900',
  'bg-emerald-50 border-emerald-300 text-emerald-900',
  'bg-violet-50 border-violet-300 text-violet-900',
  'bg-amber-50 border-amber-300 text-amber-900',
  'bg-rose-50 border-rose-300 text-rose-900',
  'bg-teal-50 border-teal-300 text-teal-900',
];

function Match({ block, player, announce, complete, done, blocked }: ModeProps) {
  const right = useMemo(() => seededShuffle(block.clips, block.clips.map((c) => c.id).join('|')), [block.clips]);
  const [solved, setSolved] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [showText, setShowText] = useState(blocked);
  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const focusLater = useFocusAfterRender();
  const count = Object.keys(solved).length;

  const pickLeft = (clip: ListenClip) => {
    void player.play(`${clip.id}${slow ? ':slow' : ''}`, clip.audio, slow);
    if (solved[clip.id]) return;
    setWrong(null);
    setSelected(clip.id);
  };

  const pickRight = (clip: ListenClip) => {
    if (solved[clip.id] || !selected) return;
    if (selected === clip.id) {
      const nextSolved = { ...solved, [clip.id]: count + 1 };
      setSolved(nextSolved);
      setSelected(null);
      const total = count + 1;
      announce(`Đúng: ${plainClip(clip)}. ` + (total === block.clips.length ? 'Đã nối đúng tất cả!' : `Đã nối ${total}/${block.clips.length}.`));
      if (total === block.clips.length) complete();
      const next = block.clips.find((c) => !nextSolved[c.id]);
      if (next) focusLater(() => leftRefs.current[next.id]);
      return;
    }
    setWrong(clip.id);
    const back = selected;
    setSelected(null);
    focusLater(() => leftRefs.current[back]);
    announce(`Chưa đúng, thử lại. Đã nối ${count}/${block.clips.length}.`);
  };

  const colorFor = (id: string) => PAIR_COLORS[(solved[id] - 1) % PAIR_COLORS.length];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Toggle on={slow} onClick={() => setSlow((s) => !s)} icon={<Turtle className="w-4 h-4" aria-hidden="true" />}>
          Nghe chậm
        </Toggle>
        {!showText && !done && <CantListen onClick={() => setShowText(true)} />}
      </div>
      <div className="grid grid-cols-2 gap-2 items-start">
        <ul className="grid gap-2">
          {block.clips.map((clip, i) => {
            const isSolved = Boolean(solved[clip.id]);
            const isSel = selected === clip.id;
            return (
              <li key={clip.id}>
                <button
                  ref={(el) => {
                    leftRefs.current[clip.id] = el;
                  }}
                  type="button"
                  onClick={() => pickLeft(clip)}
                  aria-pressed={isSel}
                  aria-label={`Nghe và chọn đoạn ${i + 1}${isSolved ? `, đã nối: ${clip.roman || clip.text}` : ''}`}
                  className={`w-full min-h-[3.25rem] flex items-center gap-2 text-left rounded-xl border-2 px-3 py-2 ${
                    isSolved
                      ? colorFor(clip.id)
                      : isSel
                        ? 'border-cyan-600 bg-cyan-50 text-cyan-900 ring-2 ring-cyan-200'
                        : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
                  }`}
                >
                  <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  {isSolved || showText ? (
                    <span className="flex flex-col">
                      <span lang="ne" className="font-semibold">{clip.text}</span>
                      {clip.roman && <span className="text-xs italic">{clip.roman}</span>}
                    </span>
                  ) : (
                    <span className="text-sm">Đoạn {i + 1}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="grid gap-2">
          {right.map((clip) => {
            const isSolved = Boolean(solved[clip.id]);
            return (
              <li key={clip.id}>
                <button
                  type="button"
                  onClick={() => pickRight(clip)}
                  aria-disabled={isSolved || !selected ? true : undefined}
                  className={`w-full min-h-[3.25rem] text-left rounded-xl border-2 px-3 py-2 text-sm sm:text-base ${
                    isSolved
                      ? colorFor(clip.id)
                      : wrong === clip.id
                        ? 'border-red-400 bg-red-50 text-red-800 animate-shake'
                        : selected
                          ? 'border-gray-300 bg-white text-gray-800 hover:border-cyan-400 hover:bg-cyan-50'
                          : 'border-gray-200 bg-white text-gray-800'
                  }`}
                >
                  {renderInlineMarkdown(clip.meaning ?? '', { links: false })}
                  {isSolved && <span className="sr-only"> (đã nối)</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="text-sm">
        {done ? <Done>Đã nối đúng tất cả!</Done> : <span className="text-gray-500">Đã nối {count}/{block.clips.length}</span>}
      </div>
    </div>
  );
}

// ─── build ────────────────────────────────────────────────────────────────────

function Build({ block, player, announce, complete, done, blocked }: ModeProps) {
  const clip = block.clips[0];
  const tiles = useMemo(() => block.tiles ?? [], [block.tiles]);
  const bank = useMemo(() => seededShuffle(tiles, tiles.map((t) => t.id).join('|')), [tiles]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [result, setResult] = useState<'right' | 'wrong' | null>(null);
  const [showText, setShowText] = useState(blocked);
  const bankRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const focusLater = useFocusAfterRender();
  if (!clip) return null;
  const byId = new Map(tiles.map((t) => [t.id, t]));

  const add = (id: string) => {
    if (done || chosen.includes(id)) return;
    setChosen((c) => [...c, id]);
    setResult(null);
  };
  const remove = (id: string) => {
    if (done) return;
    setChosen((c) => c.filter((x) => x !== id));
    setResult(null);
    focusLater(() => bankRefs.current[id]);
  };
  const check = () => {
    if (done || chosen.length === 0) return;
    const order = block.order ?? [];
    const ok = chosen.length === order.length && chosen.every((id, i) => id === order[i]);
    setResult(ok ? 'right' : 'wrong');
    if (ok) {
      complete();
      announce(`Đúng! ${plainClip(clip)}.`);
    } else {
      announce('Chưa đúng thứ tự. Nghe lại, chạm một ô trong câu của bạn để bỏ ra, rồi kiểm tra lại.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3">
        <PlayControls clipKey={clip.id} url={clip.audio} label="câu cần ghép" player={player} big />
        {done || showText ? <ClipText clip={clip} meaning={done} /> : <CantListen onClick={() => setShowText(true)} />}
      </div>

      <div>
        <p className="text-sm text-gray-500 mb-1" id={`build-${clip.id}`}>Câu của bạn</p>
        <ul
          aria-labelledby={`build-${clip.id}`}
          className={`min-h-[3.5rem] flex flex-wrap gap-2 rounded-xl border-2 border-dashed p-2 ${
            result === 'right' ? 'border-green-500 bg-green-50' : result === 'wrong' ? 'border-red-300 bg-red-50' : 'border-gray-300'
          }`}
        >
          {chosen.length === 0 && <li className="text-sm text-gray-500 px-1 py-2">Chạm các ô bên dưới</li>}
          {chosen.map((id) => {
            const t = byId.get(id);
            if (!t) return null;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => remove(id)}
                  aria-label={`${t.roman || t.text}${done ? '' : ', chạm để bỏ ra'}`}
                  aria-disabled={done ? true : undefined}
                  className="rounded-lg border-2 border-cyan-600 bg-white px-3 py-1.5 text-gray-900"
                >
                  <Tile text={t.text} roman={t.roman} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ul className="flex flex-wrap gap-2" aria-label="Các ô chữ">
        {bank.map((t) => {
          const used = chosen.includes(t.id);
          return (
            <li key={t.id}>
              <button
                ref={(el) => {
                  bankRefs.current[t.id] = el;
                }}
                type="button"
                onClick={() => add(t.id)}
                aria-disabled={used || done ? true : undefined}
                aria-label={`${t.roman || t.text}${used ? ', đã dùng' : ''}`}
                className={`rounded-lg border-2 px-3 py-1.5 ${
                  used ? 'border-dashed border-gray-300 bg-gray-50 text-gray-500' : 'border-gray-300 bg-white text-gray-900 hover:border-cyan-500'
                }`}
              >
                <Tile text={t.text} roman={t.roman} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={check}
          aria-disabled={done || chosen.length === 0 ? true : undefined}
          className={`rounded-full px-5 py-2 font-medium ${
            done || chosen.length === 0 ? 'bg-gray-200 text-gray-600' : 'bg-cyan-700 text-white hover:bg-cyan-800'
          }`}
        >
          Kiểm tra
        </button>
        {result === 'right' && <Done>Chính xác!</Done>}
        {result === 'wrong' && (
          <span className="flex items-center gap-1.5 text-sm font-medium text-red-700">
            <X className="w-4 h-4" aria-hidden="true" /> Chưa đúng thứ tự, thử lại
          </span>
        )}
      </div>
    </div>
  );
}

function Tile({ text, roman }: { text: string; roman?: string }) {
  return (
    <span className="flex flex-col items-center leading-tight">
      <span lang="ne" className="font-semibold">{text}</span>
      {roman && <span className="text-xs italic text-gray-600">{roman}</span>}
    </span>
  );
}

// ─── dialogue ─────────────────────────────────────────────────────────────────

function Dialogue({ block, player, complete, done, blocked, announce }: ModeProps) {
  const [heard, setHeard] = useState<string[]>([]);
  const [slow, setSlow] = useState(false);
  const [showText, setShowText] = useState(blocked);
  const [showMeaning, setShowMeaning] = useState(false);
  const runRef = useRef(0);

  const markHeard = useCallback((id: string) => {
    setHeard((h) => (h.includes(id) ? h : [...h, id]));
  }, []);

  useEffect(() => {
    if (block.clips.every((c) => heard.includes(c.id))) complete();
  }, [heard, block.clips, complete]);

  const playOne = (clip: ListenClip) => {
    runRef.current++;
    markHeard(clip.id);
    void player.play(`${clip.id}${slow ? ':slow' : ''}`, clip.audio, slow);
  };

  const playAll = async () => {
    const run = ++runRef.current;
    for (const clip of block.clips) {
      if (runRef.current !== run) return;
      markHeard(clip.id);
      const ok = await player.play(`${clip.id}${slow ? ':slow' : ''}`, clip.audio, slow);
      if (!ok || runRef.current !== run) return;
      await new Promise((r) => setTimeout(r, 500)); // nghỉ giữa hai câu
    }
  };

  const turnOnText = () => {
    setShowText((s) => !s);
    if (!showText) {
      complete();
      announce('Đã hiện chữ của hội thoại.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void playAll()}
          className="inline-flex items-center gap-1.5 rounded-full bg-cyan-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-cyan-800"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          Nghe cả đoạn
        </button>
        <Toggle on={slow} onClick={() => setSlow((s) => !s)} icon={<Turtle className="w-4 h-4" aria-hidden="true" />}>
          Nghe chậm
        </Toggle>
        <Toggle on={showText} onClick={turnOnText} icon={<Eye className="w-4 h-4" aria-hidden="true" />}>
          Hiện chữ
        </Toggle>
        <Toggle on={showMeaning} onClick={() => setShowMeaning((s) => !s)} icon={<Languages className="w-4 h-4" aria-hidden="true" />}>
          Hiện nghĩa
        </Toggle>
      </div>
      <ol className="grid gap-2">
        {block.clips.map((clip, i) => {
          const isPlaying = player.playing === clip.id || player.playing === `${clip.id}:slow`;
          const wasHeard = heard.includes(clip.id);
          return (
            <li
              key={clip.id}
              className={`flex items-start gap-3 rounded-xl border-2 px-3 py-2 ${isPlaying ? 'border-cyan-500 bg-cyan-50' : 'border-gray-200 bg-white'}`}
            >
              <button
                type="button"
                onClick={() => playOne(clip)}
                aria-label={`Nghe câu ${i + 1}${clip.speaker ? `, ${clip.speaker}` : ''}${slow ? ', chậm' : ''}`}
                className={`shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full border-2 border-cyan-600 ${
                  isPlaying ? 'bg-cyan-700 text-white' : 'bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                <Volume2 className="w-5 h-5" aria-hidden="true" />
              </button>
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="text-sm font-semibold text-gray-700">
                  {clip.speaker || `Câu ${i + 1}`}
                  {wasHeard && (
                    <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-normal text-green-700">
                      <Check className="w-3 h-3" aria-hidden="true" /> đã nghe
                    </span>
                  )}
                </span>
                {showText && (
                  <>
                    <span lang="ne" className="text-lg text-gray-900">{clip.text}</span>
                    {clip.roman && <span className="text-sm italic text-gray-600">{clip.roman}</span>}
                  </>
                )}
                {showMeaning && clip.meaning && <span className="text-sm text-gray-700">{clip.meaning}</span>}
                {!showText && !showMeaning && <span className="text-sm text-gray-500">…</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="text-sm">
        {done ? <Done>Đã nghe hết hội thoại</Done> : <span className="text-gray-500">Đã nghe {heard.length}/{block.clips.length} câu</span>}
      </div>
    </div>
  );
}
