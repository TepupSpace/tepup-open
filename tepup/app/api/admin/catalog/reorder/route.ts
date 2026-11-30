import { NextResponse } from 'next/server';
import { revalidateContent } from '@/lib/cache';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/admin-auth';
import { audit } from '@/lib/services/audit-service';

interface ReorderCategory {
  id: string;
  courseIds: string[];
}

/**
 * PUT /api/admin/catalog/reorder — rewrite the whole catalogue order at once.
 *
 * Body: `{ categories: [{ id, courseIds: [...] }, ...] }`. The arrays ARE the order:
 * the server sets `Category.sortOrder` and `Course.sortOrder` to the index (same
 * contract as /api/admin/courses/[id]/reorder). A course listed under another
 * category than its current one is moved there, so this one call covers category
 * reorder, course reorder and moving a course between categories.
 *
 * The payload must list EVERY category and EVERY course exactly once, so a stale or
 * partial client can't leave the order half-rewritten (409 → reload).
 * Catalogue order isn't part of a course outline, so no revision is recorded.
 */
export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Dữ liệu không hợp lệ' }, { status: 400 });
    }
    const categories = (body as { categories?: unknown }).categories as ReorderCategory[] | undefined;
    if (
      !Array.isArray(categories) ||
      categories.some(
        (c) =>
          !c || typeof c.id !== 'string' || !Array.isArray(c.courseIds) ||
          c.courseIds.some((x) => typeof x !== 'string')
      )
    ) {
      return NextResponse.json({ error: 'Dữ liệu sắp xếp không hợp lệ' }, { status: 400 });
    }

    const categoryIds = categories.map((c) => c.id);
    const courseIds = categories.flatMap((c) => c.courseIds);
    if (new Set(categoryIds).size !== categoryIds.length || new Set(courseIds).size !== courseIds.length) {
      return NextResponse.json({ error: 'Có id bị lặp trong yêu cầu' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const [liveCategories, liveCourses] = await Promise.all([
        tx.category.findMany({ select: { id: true } }),
        tx.course.findMany({ select: { id: true, categoryId: true } }),
      ]);
      const sameSet = (live: string[], sent: string[]) =>
        live.length === sent.length && live.every((x) => sent.includes(x));
      if (!sameSet(liveCategories.map((c) => c.id), categoryIds) || !sameSet(liveCourses.map((c) => c.id), courseIds)) {
        return 'stale' as const;
      }

      const moved: { courseId: string; from: string; to: string }[] = [];
      const currentCategory = new Map(liveCourses.map((c) => [c.id, c.categoryId]));
      for (const [ci, cat] of categories.entries()) {
        await tx.category.update({ where: { id: cat.id }, data: { sortOrder: ci } });
        for (const [i, courseId] of cat.courseIds.entries()) {
          await tx.course.update({ where: { id: courseId }, data: { sortOrder: i, categoryId: cat.id } });
          const from = currentCategory.get(courseId);
          if (from && from !== cat.id) moved.push({ courseId, from, to: cat.id });
        }
      }

      await audit(tx, {
        actorId: session.user.id,
        action: 'CATALOG_REORDERED',
        targetType: 'CATALOG',
        targetId: 'catalog',
        details: { moved },
      });
      return 'ok' as const;
    });

    if (result === 'stale') {
      return NextResponse.json(
        { error: 'Danh sách đã thay đổi ở nơi khác. Hãy tải lại trang rồi thử lại.' },
        { status: 409 }
      );
    }

    revalidateContent();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error reordering catalogue:', error);
    return NextResponse.json({ error: 'Không thể lưu thứ tự' }, { status: 500 });
  }
}
