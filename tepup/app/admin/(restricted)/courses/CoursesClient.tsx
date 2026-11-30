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
import { resolveCategoryColor } from '@/lib/paper/category-colors';

/*
 * Trang gộp "Khóa học & danh mục": mỗi danh mục là một nhóm, khoá học xếp bên dưới
 * đúng thứ tự learner thấy. Đổi thứ tự bằng kéo thả (chuột hoặc bàn phím: Space để
 * nhấc, mũi tên để di chuyển, Space để thả) hoặc nút ↑↓; chuyển danh mục bằng ô chọn.
 * Mỗi thay đổi gửi cả cây thứ tự lên PUT /api/admin/catalog/reorder.
 */

interface Category {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color?: string;
  sortOrder: number;
  isActive: boolean;
}

interface Course {
  id: string;
  slug: string;
  name: string;
  icon: string;
  isNew: boolean;
  isActive: boolean;
  sortOrder: number;
  category: { id: string; name: string };
  _count: { levels: number };
  lessonCount: number;
}

interface Group {
  category: Category;
  courses: Course[];
}

type DeleteTarget = { kind: 'course' | 'category'; id: string; name: string };

const CAT_PREFIX = 'cat:';
const moveButtonClass =
  'p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent';
const handleClass =
  'p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-lg cursor-grab active:cursor-grabbing touch-none';

/** Biểu tượng theo tên đã lưu (getIcon tra bảng icon có sẵn, không tạo component mới). */
function CatalogIcon({ name, className }: { name: string; className: string }) {
  return createElement(getIcon(name), { className, 'aria-hidden': true });
}

function focusById(id: string) {
  // React di chuyển node khi đổi thứ tự, trình duyệt có thể làm mất focus: đặt lại sau khi vẽ.
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function buildGroups(categories: Category[], courses: Course[]): Group[] {
  return [...categories]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((category) => ({
      category,
      courses: courses
        .filter((c) => c.category.id === category.id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    }));
}

export default function CoursesClient() {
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
      const [catRes, courseRes] = await Promise.all([
        fetch('/api/admin/categories'),
        fetch('/api/admin/courses'),
      ]);
      const [catData, courseData] = await Promise.all([catRes.json(), courseRes.json()]);
      if (!catRes.ok || !courseRes.ok) throw new Error('load failed');
      setGroups(buildGroups(catData.data ?? [], courseData.data ?? []));
      setLoadError('');
    } catch (err) {
      console.error('Error loading catalogue:', err);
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
        categories: next.map((g) => ({ id: g.category.id, courseIds: g.courses.map((c) => c.id) })),
      };
      saveChain.current = saveChain.current.then(async () => {
        try {
          const res = await fetch('/api/admin/catalog/reorder', {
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

  function moveCategory(index: number, delta: number, focusId?: string) {
    const to = index + delta;
    if (to < 0 || to >= groups.length) return;
    const name = groups[index].category.name;
    commit(arrayMove(groups, index, to), groups, `Đã chuyển danh mục ${name} tới vị trí ${to + 1}/${groups.length}.`);
    if (focusId) focusById(focusId);
  }

  function moveCourse(groupIndex: number, index: number, delta: number, focusId?: string) {
    const list = groups[groupIndex].courses;
    const to = index + delta;
    if (to < 0 || to >= list.length) return;
    const next = groups.map((g, gi) => (gi === groupIndex ? { ...g, courses: arrayMove(list, index, to) } : g));
    commit(next, groups, `Đã chuyển ${list[index].name} tới vị trí ${to + 1}/${list.length} trong ${groups[groupIndex].category.name}.`);
    if (focusId) focusById(focusId);
  }

  function changeCategory(courseId: string, fromIndex: number, toCategoryId: string) {
    const toIndex = groups.findIndex((g) => g.category.id === toCategoryId);
    if (toIndex < 0 || toIndex === fromIndex) return;
    const course = groups[fromIndex].courses.find((c) => c.id === courseId);
    if (!course) return;
    const target = groups[toIndex].category;
    const moved: Course = { ...course, category: { id: target.id, name: target.name } };
    const next = groups.map((g, gi) => {
      if (gi === fromIndex) return { ...g, courses: g.courses.filter((c) => c.id !== courseId) };
      if (gi === toIndex) return { ...g, courses: [...g.courses, moved] };
      return g;
    });
    commit(next, groups, `Đã chuyển ${course.name} sang danh mục ${target.name}, ở cuối danh sách.`);
    focusById(`course-${courseId}-category`);
  }

  function onCategoryDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = groups.findIndex((g) => CAT_PREFIX + g.category.id === active.id);
    const to = groups.findIndex((g) => CAT_PREFIX + g.category.id === over.id);
    if (from < 0 || to < 0) return;
    moveCategory(from, to - from);
  }

  function onCourseDragEnd(groupIndex: number) {
    return ({ active, over }: DragEndEvent) => {
      if (!over || active.id === over.id) return;
      const list = groups[groupIndex].courses;
      const from = list.findIndex((c) => c.id === active.id);
      const to = list.findIndex((c) => c.id === over.id);
      if (from < 0 || to < 0) return;
      moveCourse(groupIndex, from, to - from);
    };
  }

  async function handleDelete(target: DeleteTarget) {
    setDeleting(true);
    setDeleteError('');
    try {
      const url = target.kind === 'course' ? `/api/admin/courses/${target.id}` : `/api/admin/categories/${target.id}`;
      const res = await fetch(url, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error || (target.kind === 'course' ? 'Không thể xóa khóa học' : 'Không thể xóa danh mục'));
        return;
      }
      setGroups((gs) =>
        target.kind === 'course'
          ? gs.map((g) => ({ ...g, courses: g.courses.filter((c) => c.id !== target.id) }))
          : gs.filter((g) => g.category.id !== target.id)
      );
      setDeleteTarget(null);
      announce(`Đã xóa ${target.kind === 'course' ? 'khóa học' : 'danh mục'} ${target.name}.`);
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
    if (s.startsWith(CAT_PREFIX)) return groups.find((g) => CAT_PREFIX + g.category.id === s)?.category.name ?? '';
    for (const g of groups) {
      const c = g.courses.find((x) => x.id === s);
      if (c) return c.name;
    }
    return '';
  };
  const positionOf = (id: string | number) => {
    const s = String(id);
    if (s.startsWith(CAT_PREFIX)) {
      const i = groups.findIndex((g) => CAT_PREFIX + g.category.id === s);
      return `${i + 1}/${groups.length}`;
    }
    for (const g of groups) {
      const i = g.courses.findIndex((x) => x.id === s);
      if (i >= 0) return `${i + 1}/${g.courses.length}`;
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
        <Spinner size="lg" label="Đang tải khóa học…" />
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
            Khóa học & danh mục
          </h1>
          <p className="text-gray-600 mt-1">
            Kéo thả hoặc dùng nút mũi tên để đổi thứ tự hiển thị cho người học. Thay đổi được lưu ngay.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/categories/new"
            className="staff-btn staff-btn--secondary"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span>Thêm danh mục</span>
          </Link>
          <Link
            href="/admin/courses/new"
            className="staff-btn staff-btn--primary"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span>Thêm khóa học</span>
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
          Chưa có danh mục nào. Hãy tạo danh mục đầu tiên!
        </div>
      ) : (
        <DndContext
          id="catalog-categories"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onCategoryDragEnd}
          accessibility={accessibility}
        >
          <SortableContext items={groups.map((g) => CAT_PREFIX + g.category.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-6">
              {groups.map((group, gi) => (
                <SortableCategory key={group.category.id} id={CAT_PREFIX + group.category.id}>
                  {({ attributes, listeners }) => (
                    <CategoryHeader
                      group={group}
                      first={gi === 0}
                      last={gi === groups.length - 1}
                      handle={{ attributes, listeners }}
                      onMove={(delta, focusId) => moveCategory(gi, delta, focusId)}
                      onDelete={() => {
                        setDeleteError('');
                        setDeleteTarget({ kind: 'category', id: group.category.id, name: group.category.name });
                      }}
                    >
                      <DndContext
                        id={`catalog-courses-${group.category.id}`}
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={onCourseDragEnd(gi)}
                        accessibility={accessibility}
                      >
                        <SortableContext items={group.courses.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                          <CourseTable
                            group={group}
                            groups={groups}
                            onMove={(index, delta, focusId) => moveCourse(gi, index, delta, focusId)}
                            onChangeCategory={(courseId, categoryId) => changeCategory(courseId, gi, categoryId)}
                            onDelete={(course) => {
                              setDeleteError('');
                              setDeleteTarget({ kind: 'course', id: course.id, name: course.name });
                            }}
                          />
                        </SortableContext>
                      </DndContext>
                    </CategoryHeader>
                  )}
                </SortableCategory>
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
          Bạn có chắc chắn muốn xóa {deleteTarget.kind === 'course' ? 'khóa học' : 'danh mục'} “{deleteTarget.name}”? Hành
          động này không thể hoàn tác.
        </ConfirmDialog>
      )}
    </div>
  );
}

// ============================================================

type Handle = { attributes: DraggableAttributes; listeners: DraggableSyntheticListeners };

function SortableCategory({
  id,
  children,
}: {
  id: string;
  children: (p: { attributes: DraggableAttributes; listeners: DraggableSyntheticListeners }) => ReactNode;
}) {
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

function CategoryHeader({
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
  const { category, courses } = group;
  const headingId = `category-${category.id}-heading`;
  const tone = resolveCategoryColor(category.color);
  return (
    <section aria-labelledby={headingId} className="staff-card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-100">
        <button
          type="button"
          {...handle.attributes}
          {...handle.listeners}
          aria-label={`Kéo để sắp xếp danh mục ${category.name}`}
          title="Kéo để sắp xếp"
          className={handleClass}
        >
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </button>
        <div className="w-9 h-9 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
          <CatalogIcon name={category.icon} className="w-5 h-5 text-blue-600" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="flex flex-wrap items-center gap-2 text-lg font-semibold text-gray-900">
            {category.name}
            <span className="text-sm font-normal text-gray-600">({courses.length} khóa học)</span>
            <span
              className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                category.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-700'
              }`}
            >
              {category.isActive ? 'Hoạt động' : 'Ẩn'}
            </span>
          </h2>
          <p className="flex items-center gap-1.5 text-xs text-gray-600">
            <span
              className="w-2.5 h-2.5 rounded-full border border-gray-300 shrink-0"
              style={{ background: tone.base }}
              aria-hidden="true"
            />
            <span>Màu: {tone.label}</span>
            {category.description && <span className="truncate">· {category.description}</span>}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            id={`category-${category.id}-up`}
            onClick={() => {
              if (!first) onMove(-1, `category-${category.id}-up`);
            }}
            aria-disabled={first || undefined}
            aria-label={`Chuyển danh mục ${category.name} lên`}
            title="Chuyển lên"
            className={moveButtonClass}
          >
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            id={`category-${category.id}-down`}
            onClick={() => {
              if (!last) onMove(1, `category-${category.id}-down`);
            }}
            aria-disabled={last || undefined}
            aria-label={`Chuyển danh mục ${category.name} xuống`}
            title="Chuyển xuống"
            className={moveButtonClass}
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </button>
          <Link
            href={`/admin/courses/new?categoryId=${category.id}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Thêm khóa học vào danh mục này"
            aria-label={`Thêm khóa học vào danh mục ${category.name}`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/admin/categories/${category.id}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Chỉnh sửa danh mục"
            aria-label={`Chỉnh sửa danh mục ${category.name}`}
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={onDelete}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Xóa danh mục"
            aria-label={`Xóa danh mục ${category.name}`}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {children}
    </section>
  );
}

function CourseTable({
  group,
  groups,
  onMove,
  onChangeCategory,
  onDelete,
}: {
  group: Group;
  groups: Group[];
  onMove: (index: number, delta: number, focusId: string) => void;
  onChangeCategory: (courseId: string, categoryId: string) => void;
  onDelete: (course: Course) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <caption className="sr-only">Khóa học trong danh mục {group.category.name}, theo thứ tự hiển thị</caption>
        <thead className="border-b border-gray-100">
          <tr>
            <th scope="col" className="text-left px-4 py-3 text-sm font-medium text-gray-600 w-32">
              Thứ tự
            </th>
            <th scope="col" className="text-left px-4 py-3 text-sm font-medium text-gray-600">
              Khóa học
            </th>
            <th scope="col" className="text-left px-4 py-3 text-sm font-medium text-gray-600">
              Danh mục
            </th>
            <th scope="col" className="text-center px-4 py-3 text-sm font-medium text-gray-600">
              Cấp độ
            </th>
            <th scope="col" className="text-center px-4 py-3 text-sm font-medium text-gray-600">
              Bài học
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
          {group.courses.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                Chưa có khóa học nào trong danh mục này.{' '}
                <Link href={`/admin/courses/new?categoryId=${group.category.id}`} className="text-blue-700 underline">
                  Thêm khóa học
                </Link>
              </td>
            </tr>
          ) : (
            group.courses.map((course, i) => (
              <CourseRow
                key={course.id}
                course={course}
                index={i}
                count={group.courses.length}
                groups={groups}
                onMove={onMove}
                onChangeCategory={onChangeCategory}
                onDelete={onDelete}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function CourseRow({
  course,
  index,
  count,
  groups,
  onMove,
  onChangeCategory,
  onDelete,
}: {
  course: Course;
  index: number;
  count: number;
  groups: Group[];
  onMove: (index: number, delta: number, focusId: string) => void;
  onChangeCategory: (courseId: string, categoryId: string) => void;
  onDelete: (course: Course) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: course.id });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    position: 'relative',
    zIndex: isDragging ? 10 : undefined,
  };
  const first = index === 0;
  const last = index === count - 1;
  const upId = `course-${course.id}-up`;
  const downId = `course-${course.id}-down`;
  return (
    <tr ref={setNodeRef} style={style} className={isDragging ? 'bg-blue-50 shadow-md' : 'bg-white hover:bg-gray-50'}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Kéo để sắp xếp khóa học ${course.name}`}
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
            aria-label={`Chuyển ${course.name} lên`}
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
            aria-label={`Chuyển ${course.name} xuống`}
            title="Chuyển xuống"
            className={moveButtonClass}
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </td>
      <th scope="row" className="px-4 py-3 text-left font-normal">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
            <CatalogIcon name={course.icon} className="w-5 h-5 text-blue-600" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900">{course.name}</span>
              {course.isNew && (
                <span className="px-1.5 py-0.5 text-xs bg-green-100 text-green-700 rounded">Mới</span>
              )}
            </div>
            <span className="text-sm text-gray-500">/{course.slug}</span>
          </div>
        </div>
      </th>
      <td className="px-4 py-3">
        <select
          id={`course-${course.id}-category`}
          value={course.category.id}
          onChange={(e) => onChangeCategory(course.id, e.target.value)}
          aria-label={`Danh mục của ${course.name}`}
          className="max-w-[12rem] rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm text-gray-700"
        >
          {groups.map((g) => (
            <option key={g.category.id} value={g.category.id}>
              {g.category.name}
            </option>
          ))}
        </select>
      </td>
      <td className="px-4 py-3 text-center text-gray-600">{course._count.levels}</td>
      <td className="px-4 py-3 text-center text-gray-600">{course.lessonCount}</td>
      <td className="px-4 py-3 text-center">
        <span
          className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
            course.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {course.isActive ? 'Hoạt động' : 'Ẩn'}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/admin/courses/${course.id}/levels`}
            className="p-2 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
            title="Quản lý cấp độ và bài học"
            aria-label={`Quản lý cấp độ và bài học của ${course.name}`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
          </Link>
          <Link
            href={`/admin/courses/${course.id}`}
            className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
            title="Chỉnh sửa"
            aria-label={`Chỉnh sửa khóa học ${course.name}`}
          >
            <Pencil className="w-4 h-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => onDelete(course)}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Xóa"
            aria-label={`Xóa khóa học ${course.name}`}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  );
}
