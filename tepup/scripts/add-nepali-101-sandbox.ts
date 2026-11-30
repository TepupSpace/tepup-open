/**
 * Seed khoá "Tiếng Nepal 101" (bản 2, học nghe) vào danh mục Sandbox.
 * Nội dung: scripts/nepali-101/course.ts. Âm thanh: scripts/nepali-101/tts.ts.
 *
 * Khoá và các bài HIỂN THỊ (isActive: true), theo yêu cầu ngày 2026-11-29.
 * Cần block `listen` đã có trên site đích (deploy code trước khi seed production).
 *
 *   npx tsx scripts/add-nepali-101-sandbox.ts --env=<path>            # dry run
 *   npx tsx scripts/add-nepali-101-sandbox.ts --env=<path> --apply    # ghi
 *
 *   staging:    --env=.env
 *   production: --env='tepup-(.env)/.env.production'
 *
 * - Âm thanh: tạo bằng Piper trên máy (PIPER_* đọc từ env đích, thiếu thì từ ./.env;
 *   xem scripts/nepali-101/piper_tts.py), tải lên kho Supabase của env đích. Đã có thì bỏ qua.
 * - Upsert theo slug, chạy lại an toàn. Chạy lại GHI ĐÈ nội dung bài (sửa trong admin
 *   sẽ mất), nhưng nội dung cũ được snapshot vào ../_backups/ trước. Bài nào nội dung
 *   live giống hệt thì bỏ qua.
 * - Mỗi bài: một transaction lockLessonContent → ghi → recordRevision (SCRIPT) → rebuildUsage.
 * - Các bài của bản 1 (không có tiếng) được ẩn (isActive: false), không xoá.
 */

import dotenv from 'dotenv';
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import type { ContentBlock } from '../lib/types/content';
import { checkBlocks } from '../lib/schemas/blocks';
import { validateContributorBlocks } from '../lib/schemas/content-validation';
import { trimEmptyBlocks } from '../lib/editor/trim-empty-blocks';
import { lockLessonContent, recordRevision } from '../lib/services/revision-service';
import { rebuildUsage } from '../lib/library/usage-service';
import { allUtterances, buildCourse } from './nepali-101/course';
import { audioKey, ensureCache, uploadAll } from './nepali-101/tts';

const APPLY = process.argv.includes('--apply');
const envArg = process.argv.find((a) => a.startsWith('--env='));
if (!envArg) {
  console.error('ERROR: --env=<path to env file> is required.');
  console.error('  staging:    --env=.env');
  console.error("  production: --env='tepup-(.env)/.env.production'");
  process.exit(1);
}
const envPath = envArg.slice('--env='.length);
const databaseUrl = dotenv.config({ path: envPath, override: true }).parsed?.DATABASE_URL;
if (!databaseUrl) {
  console.error(`ERROR: no DATABASE_URL found in ${envPath}`);
  process.exit(1);
}
// Đường dẫn Piper chỉ nằm trong .env cục bộ (hoặc shell); không ghi đè biến của env đích.
{
  const local = dotenv.config({ path: '.env', override: false, quiet: true }).parsed ?? {};
  for (const k of ['PIPER_PYTHON', 'PIPER_MODELS', 'PIPER_ESPEAK']) if (!process.env[k] && local[k]) process.env[k] = local[k];
}
const projectRef = databaseUrl.match(/postgres\.([a-z]+)/)?.[1] ?? 'unknown';
const KNOWN: Record<string, string> = {}; // add your Supabase project refs: { '<ref>': 'STAGING' | 'PRODUCTION' }
const targetLabel = KNOWN[projectRef as keyof typeof KNOWN] ?? `UNKNOWN (${projectRef})`;
const storageRef = process.env.SUPABASE_URL?.match(/https:\/\/([a-z]+)\.supabase\.co/)?.[1];
if (storageRef !== projectRef) {
  console.error(`ERROR: SUPABASE_URL (${storageRef}) and DATABASE_URL (${projectRef}) point at different projects.`);
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 15_000 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool), log: ['error'] });

/** Chỉ dùng khi danh mục chưa có trên DB đích; danh mục có sẵn thì giữ nguyên. */
const CATEGORY = { slug: 'sandbox', name: 'Sandbox', description: 'Khu vực thử nghiệm.', icon: 'flask-conical', sortOrder: 99 };

const COURSE = {
  slug: 'tieng-nepal-101',
  name: 'Tiếng Nepal 101',
  description:
    'Học nghe tiếng Nepal từ đầu, thật chậm: mỗi bài 4 từ, mỗi bước một việc, có tiếng và nút nghe chậm. Cho người sắp làm việc hoặc sống ở Nepal. Giọng đọc máy: Piper, dữ liệu OpenSLR 43 (CC BY-SA 4.0) và Chitwan (CC0).',
  icon: 'languages',
  sortOrder: 0,
  isActive: true,
};

/** Bài của bản 1 (không có tiếng), ẩn đi khi bản 2 lên. */
const V1_LESSONS = ['chao-hoi-xung-ho', 'gioi-thieu-ban-than', 'so-tien-mac-ca', 'di-lai-hoi-duong', 'an-uong-nha-nepal', 'noi-lam-viec'];

async function main() {
  console.log(`\nTarget: ${targetLabel}  (${envPath})`);
  console.log(`Mode:   ${APPLY ? 'APPLY - will write' : 'DRY RUN - no writes'}\n`);

  // Âm thanh: cache cục bộ (cả khi dry run, để kiểm nội dung bằng URL thật), rồi tải lên.
  const utterances = allUtterances();
  console.log(`  ${utterances.length} câu cần âm thanh`);
  const files = await ensureCache(utterances);
  const urlFor = await uploadAll(files, APPLY);
  const levels = buildCourse((say, voice) => urlFor(audioKey(say, voice)));

  // Kiểm nội dung bằng cả schema thường lẫn kiểm tra nghiêm ngặt (gồm allowlist media).
  let total = 0;
  for (const level of levels) {
    console.log(`\n  ${level.name}`);
    for (const l of level.lessons) {
      const { blocks, removed } = trimEmptyBlocks(l.blocks);
      const errors = checkBlocks(blocks as ContentBlock[]);
      const strict = validateContributorBlocks(blocks);
      if (!strict.ok) errors.push(...strict.issues.map((i) => `${i.path}: ${i.message}`));
      if (errors.length) {
        for (const e of errors) console.error(`    ✗ ${l.slug}: ${e}`);
        throw new Error(`${errors.length} lỗi trong ${l.slug}`);
      }
      l.blocks = blocks;
      const steps = blocks.filter((b) => b.type === 'step-break').length + 1;
      const modes = blocks.filter((b) => b.type === 'listen').map((b) => (b as { mode: string }).mode);
      const counts = modes.reduce<Record<string, number>>((a, m) => ((a[m] = (a[m] ?? 0) + 1), a), {});
      console.log(
        `    ${l.slug}: ${steps} bước${removed ? ` (trimmed ${removed})` : ''} - ${Object.entries(counts)
          .map(([m, n]) => `${m}×${n}`)
          .join(', ')}`
      );
      total++;
    }
  }

  const category = await prisma.category.findUnique({ where: { slug: CATEGORY.slug } });
  const course = await prisma.course.findUnique({ where: { slug: COURSE.slug } });
  console.log(`\n  ${total} bài. Category "${CATEGORY.slug}": ${category ? 'exists' : 'will be created'}`);
  console.log(`  Course "${COURSE.slug}": ${course ? 'exists - will be updated' : 'will be created'} (isActive=${COURSE.isActive})`);

  if (!APPLY) {
    console.log('\n  Dry run - nothing written. Re-run with --apply.\n');
    return;
  }

  const cat = category ?? (await prisma.category.create({ data: CATEGORY }));
  const savedCourse = await prisma.course.upsert({
    where: { slug: COURSE.slug },
    create: { ...COURSE, categoryId: cat.id },
    update: { name: COURSE.name, description: COURSE.description, icon: COURSE.icon, isActive: COURSE.isActive, categoryId: cat.id },
  });
  console.log(`  ✓ course ${savedCourse.slug} (isActive=${savedCourse.isActive}) in ${cat.slug}`);

  let lessonOrder = 0;
  for (const [levelIndex, lv] of levels.entries()) {
    const level =
      (await prisma.level.findFirst({ where: { courseId: savedCourse.id, name: lv.name } })) ??
      (await prisma.level.create({ data: { name: lv.name, courseId: savedCourse.id, sortOrder: levelIndex } }));
    if (level.sortOrder !== levelIndex) await prisma.level.update({ where: { id: level.id }, data: { sortOrder: levelIndex } });

    for (const l of lv.lessons) {
      const lesson = await prisma.lesson.upsert({
        where: { courseId_slug: { courseId: savedCourse.id, slug: l.slug } },
        create: { slug: l.slug, name: l.name, levelId: level.id, courseId: savedCourse.id, sortOrder: lessonOrder, isActive: true },
        update: { name: l.name, levelId: level.id, sortOrder: lessonOrder, isActive: true },
      });
      lessonOrder++;

      const existing = await prisma.lessonContent.findUnique({ where: { lessonId: lesson.id } });
      const json = l.blocks as unknown as Prisma.InputJsonValue;
      if (existing && JSON.stringify(existing.blocks) === JSON.stringify(json) && existing.title === l.name) {
        console.log(`  = ${l.slug} unchanged`);
        continue;
      }
      if (existing) {
        const dir = path.join(__dirname, '..', '..', '_backups');
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, `nepali-101-${l.slug}-${targetLabel.toLowerCase()}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
        fs.writeFileSync(file, JSON.stringify(existing, null, 2));
        console.log(`    snapshot → ${path.relative(process.cwd(), file)}`);
      }

      await prisma.$transaction(
        async (tx) => {
          const live = await lockLessonContent(tx, lesson.id);
          await tx.lessonContent.upsert({
            where: { lessonId: lesson.id },
            create: { lessonId: lesson.id, title: l.name, blocks: json },
            update: { title: l.name, blocks: json },
          });
          await recordRevision(tx, {
            targetType: 'LESSON',
            targetId: lesson.id,
            courseId: savedCourse.id,
            label: l.name,
            snapshot: { title: l.name, blocks: json },
            source: 'SCRIPT',
            previous: live ? ({ title: live.title, blocks: live.blocks } as Prisma.InputJsonValue) : null,
            autoPatrol: true,
          });
          await rebuildUsage(tx, 'LESSON', lesson.id, l.blocks as ContentBlock[]);
        },
        { timeout: 60_000 }
      );
      console.log(`  ✓ ${l.slug} (${l.blocks.length} blocks) + SCRIPT revision`);
    }
  }

  const hidden = await prisma.lesson.updateMany({
    where: { courseId: savedCourse.id, slug: { in: V1_LESSONS }, isActive: true },
    data: { isActive: false, sortOrder: 1000 },
  });
  if (hidden.count) console.log(`  ✓ ẩn ${hidden.count} bài của bản 1`);

  console.log(`\n  Done. /courses/${COURSE.slug} - live pages refresh within ~10 min.\n`);
}

main()
  .catch((e) => {
    console.error('\nFAILED:', e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
