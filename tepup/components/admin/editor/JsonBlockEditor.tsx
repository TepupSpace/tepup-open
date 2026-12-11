'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import type { ChartBlock, ExperimentBlock } from './types';
import { chartBlockSchema, experimentBlockSchema } from '@/lib/schemas/chart-experiment';

const ChartPreview = dynamic(() => import('@/components/blocks/ChartBlock'), { ssr: false });
const ExperimentPreview = dynamic(() => import('@/components/blocks/ExperimentBlock'), { ssr: false });

type Block = ChartBlock | ExperimentBlock;

interface Props {
  block: Block;
  onChange: (block: Block) => void;
}

const HELP: Record<Block['type'], string> = {
  chart:
    'Sửa số liệu, nhãn, màu ngay trong JSON. variant: "cartesian" hoặc "pie"; mỗi dãy (series) có name, kind (bar | line | area | scatter), data, color; axes.left/right có label, min, max, unit.',
  experiment:
    'Mỗi bước (steps) có caption, alt và changes [{actor, delay, dur, to}] hoặc chart. Diễn viên (actors) có id, kind (stick | rect | circle | line | arrow | text | bubble | path | image) và trạng thái ban đầu.',
};

/**
 * Soạn block `chart` / `experiment` bằng JSON, kèm lỗi schema và xem trước trực tiếp.
 * Form kéo-thả để đợt sau; nội dung chủ yếu được dựng bằng script.
 */
export default function JsonBlockEditor({ block, onChange }: Props) {
  const uid = useId();
  const { id, ...rest } = block as Block & { id?: string };
  const initial = useMemo(() => JSON.stringify(rest, null, 2), []); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ lấy giá trị lúc mở form
  const [text, setText] = useState(initial);
  const [parseError, setParseError] = useState<string | null>(null);

  const schema = block.type === 'chart' ? chartBlockSchema : experimentBlockSchema;
  const issues = useMemo(() => {
    const r = schema.safeParse(block);
    return r.success ? [] : r.error.issues.slice(0, 8).map((i) => `${i.path.join('.') || '(gốc)'}: ${i.message}`);
  }, [block, schema]);

  useEffect(() => {
    // Block đổi từ ngoài (hoàn tác, nạp nháp): đồng bộ lại ô chữ nếu đang khớp JSON hợp lệ.
    if (parseError) return;
    const next = JSON.stringify(rest, null, 2);
    setText((cur) => {
      try {
        return JSON.stringify(JSON.parse(cur), null, 2) === next ? cur : next;
      } catch {
        return cur;
      }
    });
  }, [block]); // eslint-disable-line react-hooks/exhaustive-deps -- so theo block

  function handle(value: string) {
    setText(value);
    try {
      const parsed = JSON.parse(value);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Cần một đối tượng JSON { … }');
      setParseError(null);
      onChange({ ...parsed, type: block.type, ...(id ? { id } : {}) } as Block);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : 'JSON không hợp lệ');
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-700">{HELP[block.type]}</p>
      <label htmlFor={`${uid}-json`} className="block text-sm font-medium text-gray-700">
        JSON của block
      </label>
      <textarea
        id={`${uid}-json`}
        value={text}
        onChange={(e) => handle(e.target.value)}
        spellCheck={false}
        rows={18}
        aria-describedby={`${uid}-status`}
        className="w-full rounded-lg border border-gray-500 px-3 py-2 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <div id={`${uid}-status`} aria-live="polite">
        {parseError ? (
          <p className="text-sm text-red-700">JSON chưa hợp lệ: {parseError}</p>
        ) : issues.length ? (
          <ul className="list-disc pl-5 text-sm text-amber-800">
            {issues.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-green-800">Hợp lệ.</p>
        )}
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-gray-700">Xem trước</p>
        <div className="rounded-xl border border-dashed border-gray-300 p-2">
          {block.type === 'chart' ? <ChartPreview block={block} /> : <ExperimentPreview block={block} />}
        </div>
      </div>
    </div>
  );
}
