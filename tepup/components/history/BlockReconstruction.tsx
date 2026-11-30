'use client';

import { useMemo, useState } from 'react';
import { diffBlocksVersion, humanizePath, type BlockDiffEntry } from '@/lib/diff';
import { getBlockLabel } from '@/components/admin/editor/block-utils';
import { BLOCK_FIELD_LABELS, type BlocksVersion } from '@/components/review/BlockDiff';
import { PreviewBlock } from '@/components/review/ContributionPreview';
import { ChangeBadge, FieldChanges, WordDiffText } from './DiffParts';

/**
 * "Xem bản dựng lại": the whole version `after`, block by block as learners see it, numbered
 * like the editor gutter (1-based index into the trimmed array), with each added/changed
 * block marked in place and removed blocks shown faded where they used to be (no number).
 * Read-only: answers are revealed and removed blocks are `inert`. Lessons and chapters only.
 */

/** Rows rendered at first; huge lessons show the rest on request. */
const FIRST_ROWS = 150;

const ROW_STYLE: Record<BlockDiffEntry['kind'], string> = {
  same: 'border-l-4 border-transparent',
  added: 'border-l-4 border-green-600 bg-green-50/40',
  changed: 'border-l-4 border-amber-500 bg-amber-50/40',
  removed: 'border-l-4 border-dashed border-red-500 bg-red-50/40',
};

export default function BlockReconstruction({ before, after }: { before: BlocksVersion | null; after: BlocksVersion }) {
  const diff = useMemo(() => diffBlocksVersion(before, after), [before, after]);
  const [limit, setLimit] = useState(FIRST_ROWS);
  const { added, removed, changed, unchanged } = diff.summary;
  const rows = diff.entries;

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-800">
        {before === null ? 'Phiên bản đầu tiên: ' : ''}
        {added} block thêm, {removed} block xóa, {changed} block sửa, {unchanged} block không đổi
        {diff.title.changed ? '; tiêu đề đã đổi' : ''}.
      </p>
      {diff.approximate && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-sm text-amber-900">
          Bài rất dài: các block được so theo vị trí nên đánh dấu có thể kém chính xác.
        </p>
      )}

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-4 py-3 sm:px-6">
          {diff.title.changed ? (
            <div className="space-y-1">
              <ChangeBadge kind="changed" label="Tiêu đề đã sửa" />
              <h3 className="text-xl font-bold text-gray-900">
                <WordDiffText segments={diff.title.words} />
              </h3>
            </div>
          ) : (
            <h3 className="text-xl font-bold text-gray-900">{after.title || 'Chưa có tiêu đề'}</h3>
          )}
        </div>

        {rows.length === 0 ? (
          <p className="px-4 py-3 text-sm text-gray-600 sm:px-6">Phiên bản này chưa có nội dung.</p>
        ) : (
          <ol className="divide-y divide-gray-100">
            {rows.slice(0, limit).map((row) => (
              <Row
                key={row.kind === 'removed' ? `r${row.beforeIndex}` : `a${row.afterIndex}`}
                row={row}
                before={before}
                after={after}
              />
            ))}
          </ol>
        )}
      </div>

      {rows.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((l) => l + 300)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50"
        >
          Hiện thêm ({rows.length - limit} block còn lại)
        </button>
      )}
    </div>
  );
}

function Row({ row, before, after }: { row: BlockDiffEntry; before: BlocksVersion | null; after: BlocksVersion }) {
  const label = getBlockLabel(row.type);
  const removed = row.kind === 'removed';
  const block = removed ? before?.blocks[row.beforeIndex] : after.blocks[row.afterIndex];

  return (
    <li className={`flex gap-3 py-3 pr-4 sm:pr-6 ${ROW_STYLE[row.kind]}`}>
      <div className="w-10 flex-shrink-0 pt-0.5 text-right font-mono text-xs text-gray-600">
        {row.kind !== 'removed' ? (
          <span>
            <span className="sr-only">Block </span>#{row.afterIndex + 1}
          </span>
        ) : (
          <span>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Block #{row.beforeIndex + 1} của bản cũ</span>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        {row.kind !== 'same' && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <ChangeBadge kind={row.kind} />
            <span className="text-xs text-gray-700">
              {label}
              {row.kind === 'changed' && row.beforeIndex !== row.afterIndex ? ` · trước là #${row.beforeIndex + 1}` : ''}
              {removed ? ` · #${row.beforeIndex + 1} ở bản cũ` : ''}
            </span>
          </div>
        )}
        {row.kind === 'changed' && (
          <details className="mb-3 rounded-lg border border-amber-200 bg-white p-2 text-sm">
            <summary className="cursor-pointer font-medium text-gray-900">Xem chỗ sửa</summary>
            <div className="mt-2">
              <FieldChanges changes={row.fields} truncated={row.truncated} labelOf={(p) => humanizePath(p, BLOCK_FIELD_LABELS)} />
            </div>
          </details>
        )}
        {removed ? (
          <div inert className="opacity-60">
            <PreviewBlock block={block} index={row.beforeIndex} revealAnswers label={`Block #${row.beforeIndex + 1} (bản cũ)`} />
          </div>
        ) : (
          <PreviewBlock block={block} index={row.afterIndex} revealAnswers />
        )}
      </div>
    </li>
  );
}
