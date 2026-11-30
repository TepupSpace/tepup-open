import { NextResponse } from 'next/server';
import { revalidateContent } from '@/lib/cache';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/admin-auth';
import { audit } from '@/lib/services/audit-service';

interface ReorderCharacter {
  id: string;
  storyIds: string[];
}

/**
 * PUT /api/admin/stories/reorder — rewrite the whole character/story order at once
 * (same contract as /api/admin/catalog/reorder for categories and courses).
 *
 * Body: `{ characters: [{ id, storyIds: [...] }, ...] }`. The arrays ARE the order: the
 * server sets `Character.sortOrder` and `Story.sortOrder` to the index. A story listed
 * under another character than its current one is moved there.
 *
 * The payload must list EVERY character and EVERY story exactly once, so a stale or
 * partial client can't leave the order half-rewritten (409 → reload).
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
    const characters = (body as { characters?: unknown }).characters as ReorderCharacter[] | undefined;
    if (
      !Array.isArray(characters) ||
      characters.some(
        (c) =>
          !c || typeof c.id !== 'string' || !Array.isArray(c.storyIds) ||
          c.storyIds.some((x) => typeof x !== 'string')
      )
    ) {
      return NextResponse.json({ error: 'Dữ liệu sắp xếp không hợp lệ' }, { status: 400 });
    }

    const characterIds = characters.map((c) => c.id);
    const storyIds = characters.flatMap((c) => c.storyIds);
    if (new Set(characterIds).size !== characterIds.length || new Set(storyIds).size !== storyIds.length) {
      return NextResponse.json({ error: 'Có id bị lặp trong yêu cầu' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const [liveCharacters, liveStories] = await Promise.all([
        tx.character.findMany({ select: { id: true } }),
        tx.story.findMany({ select: { id: true, characterId: true } }),
      ]);
      const sameSet = (live: string[], sent: string[]) =>
        live.length === sent.length && live.every((x) => sent.includes(x));
      if (!sameSet(liveCharacters.map((c) => c.id), characterIds) || !sameSet(liveStories.map((s) => s.id), storyIds)) {
        return 'stale' as const;
      }

      const moved: { storyId: string; from: string; to: string }[] = [];
      const currentCharacter = new Map(liveStories.map((s) => [s.id, s.characterId]));
      for (const [ci, ch] of characters.entries()) {
        await tx.character.update({ where: { id: ch.id }, data: { sortOrder: ci } });
        for (const [i, storyId] of ch.storyIds.entries()) {
          await tx.story.update({ where: { id: storyId }, data: { sortOrder: i, characterId: ch.id } });
          const from = currentCharacter.get(storyId);
          if (from && from !== ch.id) moved.push({ storyId, from, to: ch.id });
        }
      }

      await audit(tx, {
        actorId: session.user.id,
        action: 'STORIES_REORDERED',
        targetType: 'STORIES',
        targetId: 'stories',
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
    console.error('Error reordering stories:', error);
    return NextResponse.json({ error: 'Không thể lưu thứ tự' }, { status: 500 });
  }
}
