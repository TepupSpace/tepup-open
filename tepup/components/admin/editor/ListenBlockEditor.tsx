'use client';

import { useId } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ListenBlock, ListenClip, ListenMode } from './types';

interface Props {
  block: ListenBlock;
  onChange: (block: ListenBlock) => void;
}

const inputClass =
  'w-full px-3 py-2 border border-gray-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500';

const MODES: { value: ListenMode; label: string; hint: string }[] = [
  { value: 'intro', label: 'Giới thiệu từ mới', hint: '1 đoạn: chữ, phiên âm, nghĩa hiện sẵn. Xong khi người học đã nghe.' },
  { value: 'pick-meaning', label: 'Nghe → chọn nghĩa', hint: '1 đoạn và các lựa chọn nghĩa (đúng 1 lựa chọn đúng).' },
  { value: 'pick-audio', label: 'Nghĩa → chọn đoạn nghe', hint: '2-4 đoạn; chọn đoạn đúng. Đoạn đúng phải có nghĩa.' },
  { value: 'match', label: 'Nối âm thanh với nghĩa', hint: '2-6 đoạn, mỗi đoạn có nghĩa.' },
  { value: 'build', label: 'Nghe → ghép câu', hint: '1 đoạn; các ô chữ, ô có số thứ tự là đáp án, ô để trống là ô nhiễu.' },
  { value: 'dialogue', label: 'Nghe hội thoại', hint: 'Mỗi đoạn là một câu; ghi tên người nói.' },
];

function nextId(prefix: string, count: number): string {
  return `${prefix}${Date.now().toString(36)}${count}`;
}

export default function ListenBlockEditor({ block, onChange }: Props) {
  const uid = useId();
  const clips = block.clips ?? [];
  const mode = block.mode ?? 'intro';
  const modeInfo = MODES.find((m) => m.value === mode);

  const updateClip = (i: number, patch: Partial<ListenClip>) =>
    onChange({ ...block, clips: clips.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const addClip = () =>
    onChange({ ...block, clips: [...clips, { id: nextId('c', clips.length), audio: '', text: '', roman: '', meaning: '' }] });
  const removeClip = (i: number) => onChange({ ...block, clips: clips.filter((_, j) => j !== i) });

  const options = block.options ?? [];
  const tiles = block.tiles ?? [];
  const order = block.order ?? [];

  /** Đặt vị trí đúng của một ô (rỗng = ô nhiễu), rồi dựng lại `order`. */
  const setTilePosition = (tileId: string, pos: string) => {
    const n = Number.parseInt(pos, 10);
    const rest = order.filter((id) => id !== tileId);
    if (Number.isFinite(n) && n >= 1) rest.splice(Math.min(n - 1, rest.length), 0, tileId);
    onChange({ ...block, order: rest });
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`${uid}-mode`} className="block text-sm font-medium text-gray-700 mb-1">
          Chế độ
        </label>
        <select
          id={`${uid}-mode`}
          value={mode}
          onChange={(e) => onChange({ ...block, mode: e.target.value as ListenMode })}
          aria-describedby={`${uid}-mode-hint`}
          className={inputClass}
        >
          {MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        <p id={`${uid}-mode-hint`} className="text-xs text-gray-500 mt-1">
          {modeInfo?.hint}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${uid}-title`} className="block text-sm font-medium text-gray-700 mb-1">
            Tiêu đề
          </label>
          <input
            id={`${uid}-title`}
            type="text"
            value={block.title ?? ''}
            onChange={(e) => onChange({ ...block, title: e.target.value || undefined })}
            placeholder="Để trống dùng tiêu đề mặc định"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`${uid}-prompt`} className="block text-sm font-medium text-gray-700 mb-1">
            Lời dẫn
          </label>
          <input
            id={`${uid}-prompt`}
            type="text"
            value={block.prompt ?? ''}
            onChange={(e) => onChange({ ...block, prompt: e.target.value || undefined })}
            placeholder="Để trống dùng lời dẫn mặc định"
            className={inputClass}
          />
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-gray-700">Các đoạn âm thanh</legend>
        <p className="text-xs text-gray-500">URL âm thanh phải nằm trong kho Supabase của Tépup (cùng quy định với ảnh).</p>
        {clips.map((clip, i) => (
          <div key={clip.id} role="group" aria-label={`Đoạn ${i + 1}`} className="rounded-lg border border-gray-300 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Đoạn {i + 1}</span>
              <button
                type="button"
                onClick={() => removeClip(i)}
                className="p-1.5 text-gray-500 hover:text-red-600"
                aria-label={`Xoá đoạn ${i + 1}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <input
              type="url"
              aria-label={`URL âm thanh đoạn ${i + 1}`}
              value={clip.audio}
              onChange={(e) => updateClip(i, { audio: e.target.value })}
              placeholder="https://…supabase.co/storage/v1/object/public/…/x.mp3"
              className={inputClass}
            />
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                lang="ne"
                aria-label={`Chữ gốc đoạn ${i + 1}`}
                value={clip.text}
                onChange={(e) => updateClip(i, { text: e.target.value })}
                placeholder="Chữ gốc (vd. नमस्ते)"
                className={inputClass}
              />
              <input
                type="text"
                aria-label={`Phiên âm đoạn ${i + 1}`}
                value={clip.roman ?? ''}
                onChange={(e) => updateClip(i, { roman: e.target.value || undefined })}
                placeholder="Phiên âm (vd. namaste)"
                className={inputClass}
              />
              <input
                type="text"
                aria-label={`Nghĩa đoạn ${i + 1}`}
                value={clip.meaning ?? ''}
                onChange={(e) => updateClip(i, { meaning: e.target.value || undefined })}
                placeholder="Nghĩa tiếng Việt"
                className={inputClass}
              />
            </div>
            {mode === 'dialogue' && (
              <input
                type="text"
                aria-label={`Người nói đoạn ${i + 1}`}
                value={clip.speaker ?? ''}
                onChange={(e) => updateClip(i, { speaker: e.target.value || undefined })}
                placeholder="Người nói"
                className={inputClass}
              />
            )}
            {mode === 'pick-audio' && (
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="radio"
                  name={`${uid}-answer`}
                  checked={block.answerId === clip.id}
                  onChange={() => onChange({ ...block, answerId: clip.id })}
                />
                Đoạn đúng
              </label>
            )}
          </div>
        ))}
        <button type="button" onClick={addClip} className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline">
          <Plus className="w-4 h-4" aria-hidden="true" /> Thêm đoạn
        </button>
      </fieldset>

      {mode === 'pick-meaning' && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-gray-700">Lựa chọn nghĩa (chọn 1 đáp án đúng)</legend>
          {options.map((o, i) => (
            <div key={o.id} className="flex items-center gap-2">
              <input
                type="radio"
                name={`${uid}-correct`}
                aria-label={`Lựa chọn ${i + 1} là đáp án đúng`}
                checked={o.isCorrect}
                onChange={() => onChange({ ...block, options: options.map((x, j) => ({ ...x, isCorrect: j === i })) })}
              />
              <input
                type="text"
                aria-label={`Lựa chọn ${i + 1}`}
                value={o.text}
                onChange={(e) => onChange({ ...block, options: options.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => onChange({ ...block, options: options.filter((_, j) => j !== i) })}
                className="p-1.5 text-gray-500 hover:text-red-600"
                aria-label={`Xoá lựa chọn ${i + 1}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({ ...block, options: [...options, { id: nextId('o', options.length), text: '', isCorrect: options.length === 0 }] })
            }
            className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Thêm lựa chọn
          </button>
        </fieldset>
      )}

      {mode === 'build' && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-gray-700">Ô chữ</legend>
          <p className="text-xs text-gray-500">Ghi số thứ tự đúng cho từng ô của câu; để trống là ô nhiễu.</p>
          {tiles.map((t, i) => {
            const pos = order.indexOf(t.id);
            return (
              <div key={t.id} className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  aria-label={`Vị trí đúng của ô ${i + 1}`}
                  value={pos >= 0 ? pos + 1 : ''}
                  onChange={(e) => setTilePosition(t.id, e.target.value)}
                  className="w-20 px-2 py-2 border border-gray-500 rounded-lg"
                />
                <input
                  type="text"
                  lang="ne"
                  aria-label={`Chữ gốc ô ${i + 1}`}
                  value={t.text}
                  onChange={(e) => onChange({ ...block, tiles: tiles.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
                  className={inputClass}
                />
                <input
                  type="text"
                  aria-label={`Phiên âm ô ${i + 1}`}
                  value={t.roman ?? ''}
                  onChange={(e) =>
                    onChange({ ...block, tiles: tiles.map((x, j) => (j === i ? { ...x, roman: e.target.value || undefined } : x)) })
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...block, tiles: tiles.filter((_, j) => j !== i), order: order.filter((id) => id !== t.id) })
                  }
                  className="p-1.5 text-gray-500 hover:text-red-600"
                  aria-label={`Xoá ô ${i + 1}`}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => onChange({ ...block, tiles: [...tiles, { id: nextId('t', tiles.length), text: '' }] })}
            className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Thêm ô
          </button>
        </fieldset>
      )}
    </div>
  );
}
