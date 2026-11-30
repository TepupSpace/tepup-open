'use client';

import { useState, useEffect, useRef, useCallback, createElement, type CSSProperties, type ReactNode } from 'react';
import Link from '@/components/ui/AppLink';
import { Plus, Pencil, Trash2, Layers, GripVertical, ChevronUp, ChevronDown } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Announcements,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { getIcon } from '@/components/admin/IconPicker';
import Spinner from '@/components/ui/Spinner';
import { useAnnouncer } from '@/components/blocks/useAnnouncer';
import ConfirmDialog from '../../_components/ConfirmDialog';

/*
 * Trang gộp "Nhân vật & câu chuyện" (cùng cách với "Khóa học & danh mục"): mỗi nhân vật
 * là một nhóm, câu chuyện xếp bên dưới đúng thứ tự learner thấy. Đổi thứ tự bằng kéo thả
 * (chuột hoặc bàn phím: Space để nhấc, mũi tên để di chuyển, Space để thả) hoặc nút ↑↓;
 * chuyển nhân vật bằng ô chọn. Mỗi thay đổi gửi cả cây lên PUT /api/admin/stories/reorder.
 */

interface Character {
  id: string;
  name: string;
  role: string;
  description: string | null;
  icon: string;
  /** Lớp Tailwind cho màu chữ / nền biểu tượng (vd. text-blue-600 / bg-blue-100). */
  color: string;
  bgColor: string;
  sortOrder: number;
  isActive: boolean;
}

interface Story {
  id: string;
  slug: string;
  title: string;
  icon: string;
  isActive: boolean;
  sortOrder: number;
  character: { id: string; name: string };
  _count: { parts: number };
  chapterCount: number;
}

interface Group {
  character: Character;
  stories: Story[];
}

type DeleteTarget = { kind: 'story' | 'character'; id: string; name: string };

const CHAR_PREFIX = 'char:';
const moveButtonClass =
  'p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent';
const handleClass =
  'p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg cursor-grab active:cursor-grabbing touch-none';

/** Biểu tượng theo tên đã lưu (getIcon tra bảng icon có sẵn, không tạo component mới). */
function StoryIcon({ name, className }: { name: string; className: string }) {
  return createElement(getIcon(name), { className, 'aria-hidden': true });
}

function focusById(id: string) {
  // React di chuyển node khi đổi thứ tự, trình duyệt có thể làm mất focus: đặt lại sau khi vẽ.
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function buildGroups(characters: Character[], stories: Story[]): Group[] {
  return [...characters]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((character) => ({
      character,
      stories: stories
        .filter((s) => s.character.id === character.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }));
}

export default function StoriesClient() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [message, announce] = useAnnouncer();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Các lần lưu chạy nối tiếp nhau, để bản gửi sau không bị bản gửi trước ghi đè.
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    try {
      const [charRes, storyRes] = await Promise.all([
        fetch('/api/admin/characters'),
        fetch('/api/admin/stories'),
      ]);
      const [charData, storyData] = await Promise.all([charRes.json(), storyRes.json()]);
      if (!charRes.ok || !storyRes.ok) throw new Error('load failed');
      setGroups(buildGroups(charData.data ?? [], storyData.data ?? []));
      setLoadError('');
    } catch (err) {
      console.error('Error loading stories:', err);
      setLoadError('Không tải được danh sách. Hãy tải lại trang.');
    } finally {
      setLoading(false);
    }
  }

  /** Cập nhật ngay trên màn hình, rồi lưu; lỗi thì quay lại bản trước. */
  const commit = useCallback(
    (next: Group[], prev: Group[], doneMessage: string) => {
      setGroups(next);
      setSaveError('');
      const payload = {
        characters: next.map((g) => ({ id: g.character.id, storyIds: g.stories.map((s) => s.id) })),
      };
      saveChain.current = saveChain.current.then(async () => {
        try {
          const res = await fetch('/api/admin/stories/reorder', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'Không thể lưu thứ tự');
          announce(doneMessage);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Không thể lưu thứ tự';
          setGroups(prev);
          setSaveError(msg);
          announce(`Chưa lưu được: ${msg}`);
        }
      });
    },
    [announce]
  );

  // ---------- thao tác ----------

  function moveCharacter(index: number, delta: number, focusId?: string) {
    const to = index + delta;
    if (to < 0 || to >= groups.length) return;
    const name = groups[index].character.name;
    commit(arrayMove(groups, index, to), groups, `Đã chuyển nhân vật ${name} tới vị trí ${to + 1}/${groups.length}.`);
    if (focusId) focusById(focusId);
  }

  function moveStory(groupIndex: number, index: number, delta: number, focusId?: string) {
    const list = groups[groupIndex].stories;
    const to = index + delta;
    if (to < 0 || to >= list.length) return;
    const next = groups.map((g, gi) => (gi === groupIndex ? { ...g, stories: arrayMove(list, index, to) } : g));
    commit(next, groups, `Đã chuyển ${list[index].title} tới vị trí ${to + 1}/${list.length} của ${groups[groupIndex].character.name}.`);
    if (focusId) focusById(focusId);
  }

  function changeCharacter(storyId: string, fromIndex: number, toCharacterId: string) {
    const toIndex = groups.findIndex((g) => g.character.id === toCharacterId);
    if (toIndex < 0 || toIndex === fromIndex) return;
    const story = groups[fromIndex].stories.find((s) => s.id === storyId);
    if (!story) return;
    const target = groups[toIndex].character;
    const moved: Story = { ...story, character: { id: target.id, name: target.name } };
    const next = groups.map((g, gi) => {
      if (gi === fromIndex) return { ...g, stories: g.stories.filter((s) => s.id !== storyId) };
      if (gi === toIndex) return { ...g, stories: [...g.stories, moved] };
      return g;
    });
    commit(next, groups, `Đã chuyển ${story.title} sang nhân vật ${target.name}, ở cuối danh sách.`);
    focusById(`story-${storyId}-character`);
  }

  function onCharacterDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = groups.findIndex((g) => CHAR_PREFIX + g.character.id === active.id);
    const to = groups.findIndex((g) => CHAR_PREFIX + g.character.id === over.id);
    if (from < 0 || to < 0) return;
    moveCharacter(from, to - from);
  }

  function onStoryDragEnd(groupIndex: number) {
    return ({ active, over }: DragEndEvent) => {
      if (!over || active.id === over.id) return;
      const list = groups[groupIndex].stories;
      const from = list.findIndex((s) => s.id === active.id);
      const to = list.findIndex((s) => s.id === over.id);
      if (from < 0 || to < 0) return;
      moveStory(groupIndex, from, to - from);
    };
  }

  async function handleDelete(target: DeleteTarget) {
    setDeleting(true);
    setDeleteError('');
    try {
      const url = target.kind === 'story' ? `/api/admin/stories/${target.id}` : `/api/admin/characters/${target.id}`;
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error || (target.kind === 'story' ? 'Không thể xóa câu chuyện' : 'Không thể xóa nhân vật'));
        return;
      }
      setGroups((gs) =>
        target.kind === 'story'
          ? gs.map((g) => ({ ...g, stories: g.stories.filter((s) => s.id !== target.id) }))
          : gs.filter((g) => g.character.id !== target.id)
      );
      setDeleteTarget(null);
      announce(`Đã xóa ${target.kind === 'story' ? 'câu chuyện' : 'nhân vật'} ${target.name}.`);
    } catch (err) {
      console.error('Error deleting:', err);
      setDeleteError('Đã xảy ra lỗi khi xóa');
    } finally {
      setDeleting(false);
    }
  }

  // ---------- thông báo kéo thả cho trình đọc màn hình ----------

  const nameOf = (id: string | number) => {
    const s = String(id);
    if (s.startsWith(CHAR_PREFIX)) return groups.find((g) => CHAR_PREFIX + g.character.id === s)?.character.name ?? '';
    for (const g of groups) {
      const st = g.stories.find((x) => x.id === s);
      if (st) return st.title;
    }
    return '';
  };
  const positionOf = (id: string | number) => {
    const s = String(id);
    if (s.startsWith(CHAR_PREFIX)) {
      const i = groups.findIndex((g) => CHAR_PREFIX + g.character.id === s);
      return `${i + 1}/${groups.length}`;
    }
    for (const g of groups) {
      const i = g.stories.findIndex((x) => x.id === s);
      if (i >= 0) return `${i + 1}/${g.stories.length}`;
    }
    return '';
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Đã nhấc ${nameOf(active.id)}, đang ở vị trí ${positionOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} đang ở chỗ của ${nameOf(over.id)}, vị trí ${positionOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Đã thả ${nameOf(active.id)} vào vị trí ${positionOf(over.id)}.` : `Đã thả ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `Đã huỷ kéo ${nameOf(active.id)}, giữ nguyên vị trí.`,
  };
  const screenReaderInstructions = {
    draggable: 'Nhấn Space hoặc Enter để nhấc lên, dùng mũi tên lên xuống để di chuyển, Space hoặc Enter để thả, Escape để huỷ.',
  };
  const accessibility = { announcements, screenReaderInstructions };

  // ---------- render ----------

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" label="Đang tải câu chuyện…" />
      </div>
    );
  }

  return (
    <div>
      <p className="sr-only" aria-live="polite">
        {message}
      </p>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-gray-900">
            Nhân vật & câu chuyện
          </h1>
          <p className="text-gray-600 mt-1">
            Kéo thả hoặc dùng nút mũi tên để đổi thứ tự hiển thị cho người học. Thay đổi được lưu ngay.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/characters/new" className="staff-btn staff-btn--secondary">
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span>Thêm nhân vật</span>
          </Link>
          <Link href="/admin/stories/new" className="staff-btn staff-btn--primary">
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span>Thêm câu chuyện</span>
          </Link>
        </div>
      </div>

      <div role="alert" className="empty:hidden mb-4">
        {(loadError || saveError) && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError || saveError}</p>
        )}
      </div>

      {groups.length === 0 && !loadError ? (
        <div className="staff-card px-6 py-12 text-center text-gray-500">
          Chưa có nhân vật nào. Hãy tạo nhân vật đầu tiên!
        </div>
      ) : (
        <DndContext
          id="story-characters"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onCharacterDragEnd}
          accessibility={accessibility}
        >
          <SortableContext items={groups.map((g) => CHAR_PREFIX + g.character.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-6">
              {groups.map((group, gi) => (
                <SortableGroup key={group.character.id} id={CHAR_PREFIX + group.character.id}>
                  {(handle) => (
                    <CharacterHeader
                      group={group}
                      first={gi === 0}
                      last={gi === groups.length - 1}
                      handle={handle}
                      onMove={(delta, focusId) => moveCharacter(gi, delta, focusId)}
                      onDelete={() => {
                        setDeleteError('');
                        setDeleteTarget({ kind: 'character', id: group.character.id, name: group.character.name });
                      }}
                    >
                      <DndContext
                        id={`story-list-${group.character.id}`}
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={onStoryDragEnd(gi)}
                        accessibility={accessibility}
                      >
                        <SortableContext items={group.stories.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                          <StoryTable
                            group={group}
                            groups={groups}
                            onMove={(index, delta, focusId) => moveStory(gi, index, delta, focusId)}
                            onChangeCharacter={(storyId, characterId) => changeCharacter(storyId, gi, characterId)}
                            onDelete={(story) => {
                              setDeleteError('');
                              setDeleteTarget({ kind: 'story', id: story.id, name: story.title });
                            }}
                          />
                        </SortableContext>
                      </DndContext>
                    </CharacterHeader>
                  )}
                </SortableGroup>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {deleteTarget && (
        <ConfirmDialog
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => handleDelete(deleteTarget)}
          busy={deleting}
          error={deleteError}
          fallbackFocus={() => headingRef.current}
        >
          Bạn có chắc chắn muốn xóa {deleteTarget.kind === 'story' ? 'câu chuyện' : 'nhân vật'} “{deleteTarget.name}”? Hành
          động này không thể hoàn tác.
        </ConfirmDialog>
      )}
    </div>
  );
}

// ============================================================

type Handle = { attributes: DraggableAttributes; listeners: DraggableSyntheticListeners };

function SortableGroup({ id, children }: { id: string; children: (h: Handle) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    position: 'relative',
    zIndex: isDragging ? 10 : undefined,
  };
  return (
    <div ref={setNodeRef} style={style} className={isDragging ? 'opacity-80 shadow-lg rounded-2xl' : undefined}>
      {children({ attributes, listeners })}
    </div>
  );
}

function CharacterHeader({
  group,
  first,
  last,
  handle,
  onMove,
  onDelete,
  children,
}: {
  group: Group;
  first: boolean;
  last: boolean;
  handle: Handle;
  onMove: (delta: number, focusId: string) => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const { character, stories } = group;
  const headingId = `character-${character.id}-heading`;
  return (
    <section aria-labelledby={headingId} className="staff-card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-100">
        <button
          type="button"
          {...handle.attributes}
          {...handle.listeners}
          aria-label={`Kéo để sắp xếp nhân vật ${character.name}`}
          title="Kéo để sắp xếp"
          className={handleClass}
        >
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </button>
        <div className={`w-9 h-9 ${character.bgColor} rounded-xl flex items-center justify-center shrink-0`}>
          <StoryIcon name={character.icon} className={`w-5 h-5 ${character.color}`} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="flex flex-wrap items-center gap-2 text-lg font-semibold text-gray-900">
            {character.name}
            <span className="text-sm font-normal text-gray-600">({stories.length} câu chuyện)</span>
            <span
              className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                character.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-700'
              }`}
            >
              {character.isActive ? 'Hoạt động' : 'Ẩn'}
            </span>
          </h2>
          <p className="text-xs text-gray-600 truncate">
            {character.role}
            {character.description && <span> · {character.description}</span>}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            id={`character-${character.id}-up`}
            onClick={() => {
              if (!first) onMove(-1, `character-${character.id}-up`);
            }}
            aria-disabled={first || undefined}
            aria-label={`Chuyển nhân vật ${character.name} lên`}
            title="Chuyển lên"
            className={moveButtonClass}
          >
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            id={`character-${character.id}-down`}
            onClick={() => {
              if (!last) onMove(1, `character-${character.id}-down`);
            }}
            aria-disabled={last || undefined}
            aria-label={`Chuyển nhân vật ${character.name} xuống`}
            title="Chuyển xuống"
            className={moveButtonClass}
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </button>
          <Link
            href={`/admin/stories/new?characterId=${character.id}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Thêm câu chuyện cho nhân vật này"
            aria-label={`Thêm câu chuyện cho nhân vật ${character.name}`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/admin/characters/${character.id}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Chỉnh sửa nhân vật"
            aria-label={`Chỉnh sửa nhân vật ${character.name}`}
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={onDelete}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Xóa nhân vật"
            aria-label={`Xóa nhân vật ${character.name}`}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {children}
    </section>
  );
}

function StoryTable({
  group,
  groups,
  onMove,
  onChangeCharacter,
  onDelete,
}: {
  group: Group;
  groups: Group[];
  onMove: (index: number, delta: number, focusId: string) => void;
  onChangeCharacter: (storyId: string, characterId: string) => void;
  onDelete: (story: Story) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <caption className="sr-only">Câu chuyện của {group.character.name}, theo thứ tự hiển thị</caption>
        <thead className="border-b border-gray-100">
          <tr>
            <th scope="col" className="text-left px-4 py-3 text-sm font-medium text-gray-600 w-32">
              Thứ tự
            </th>
            <th scope="col" className="text-left px-4 py-3 text-sm font-medium text-gray-600">
              Câu chuyện
            </th>
            <th scope="col" className="text-left px-4 py-3 text-sm font-medium text-gray-600">
              Nhân vật
            </th>
            <th scope="col" className="text-center px-4 py-3 text-sm font-medium text-gray-600">
              Phần
            </th>
            <th scope="col" className="text-center px-4 py-3 text-sm font-medium text-gray-600">
              Chương
            </th>
            <th scope="col" className="text-center px-4 py-3 text-sm font-medium text-gray-600">
              Trạng thái
            </th>
            <th scope="col" className="text-right px-4 py-3 text-sm font-medium text-gray-600">
              Thao tác
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {group.stories.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                Nhân vật này chưa có câu chuyện nào.{' '}
                <Link href={`/admin/stories/new?characterId=${group.character.id}`} className="text-blue-700 underline">
                  Thêm câu chuyện
                </Link>
              </td>
            </tr>
          ) : (
            group.stories.map((story, i) => (
              <StoryRow
                key={story.id}
                story={story}
                index={i}
                count={group.stories.length}
                groups={groups}
                onMove={onMove}
                onChangeCharacter={onChangeCharacter}
                onDelete={onDelete}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function StoryRow({
  story,
  index,
  count,
  groups,
  onMove,
  onChangeCharacter,
  onDelete,
}: {
  story: Story;
  index: number;
  count: number;
  groups: Group[];
  onMove: (index: number, delta: number, focusId: string) => void;
  onChangeCharacter: (storyId: string, characterId: string) => void;
  onDelete: (story: Story) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: story.id });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    position: 'relative',
    zIndex: isDragging ? 10 : undefined,
  };
  const first = index === 0;
  const last = index === count - 1;
  const upId = `story-${story.id}-up`;
  const downId = `story-${story.id}-down`;
  return (
    <tr ref={setNodeRef} style={style} className={isDragging ? 'bg-blue-50 shadow-md' : 'bg-white hover:bg-gray-50'}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Kéo để sắp xếp câu chuyện ${story.title}`}
            title="Kéo để sắp xếp"
            className={handleClass}
          >
            <GripVertical className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            id={upId}
            onClick={() => {
              if (!first) onMove(index, -1, upId);
            }}
            aria-disabled={first || undefined}
            aria-label={`Chuyển ${story.title} lên`}
            title="Chuyển lên"
            className={moveButtonClass}
          >
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            id={downId}
            onClick={() => {
              if (!last) onMove(index, 1, downId);
            }}
            aria-disabled={last || undefined}
            aria-label={`Chuyển ${story.title} xuống`}
            title="Chuyển xuống"
            className={moveButtonClass}
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </td>
      <th scope="row" className="px-4 py-3 text-left font-normal">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-pink-100 rounded-xl flex items-center justify-center shrink-0">
            <StoryIcon name={story.icon} className="w-5 h-5 text-pink-600" />
          </div>
          <div className="min-w-0">
            <span className="font-medium text-gray-900">{story.title}</span>
            <p className="text-sm text-gray-500">/{story.slug}</p>
          </div>
        </div>
      </th>
      <td className="px-4 py-3">
        <select
          id={`story-${story.id}-character`}
          value={story.character.id}
          onChange={(e) => onChangeCharacter(story.id, e.target.value)}
          aria-label={`Nhân vật của ${story.title}`}
          className="max-w-[12rem] rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm text-gray-700"
        >
          {groups.map((g) => (
            <option key={g.character.id} value={g.character.id}>
              {g.character.name}
            </option>
          ))}
        </select>
      </td>
      <td className="px-4 py-3 text-center text-gray-600">{story._count.parts}</td>
      <td className="px-4 py-3 text-center text-gray-600">{story.chapterCount}</td>
      <td className="px-4 py-3 text-center">
        <span
          className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
            story.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {story.isActive ? 'Hoạt động' : 'Ẩn'}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/admin/stories/${story.id}/parts`}
            className="p-2 text-gray-500 hover:text-pink-600 hover:bg-pink-50 rounded-lg transition-colors"
            title="Quản lý phần & chương"
            aria-label={`Quản lý phần và chương của ${story.title}`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/admin/stories/${story.id}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Chỉnh sửa"
            aria-label={`Chỉnh sửa câu chuyện ${story.title}`}
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => onDelete(story)}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Xóa"
            aria-label={`Xóa câu chuyện ${story.title}`}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}
