/**
 * Âm thanh cho khoá Tiếng Nepal 101: Piper (chạy trên máy) → cache cục bộ → Supabase Storage.
 *
 * - Không cần key hay tài khoản: giọng đọc là mô hình mở của Piper, chạy trên máy người
 *   seed (scripts/nepali-101/piper_tts.py, xem cách cài ở đầu file đó). Người học chỉ
 *   tải các tệp mp3 đã tạo sẵn.
 * - Chỉ đường cho script Python bằng biến môi trường (trong .env cục bộ hoặc shell):
 *     PIPER_PYTHON   python của venv có piper-tts
 *     PIPER_MODELS   thư mục chứa ne_NP-google-medium.onnx và ne_NP-chitwan-medium.onnx (+ .json)
 *     PIPER_ESPEAK   (tuỳ chọn) đường dẫn ngắn tới espeak-ng-data của piper
 * - Tên tệp là hash của (giọng + câu), nên cùng câu thì cùng tệp; đổi câu là tệp mới.
 * - Cache ở scripts/nepali-101/.audio/ (gitignore): đã có thì không tạo lại.
 * - Tải lên bucket `course_images`, đường dẫn `audio/nepali-101/<hash>.mp3`, của
 *   project Supabase trong file env đích (staging và production là hai kho khác nhau).
 *
 * Dùng từ add-nepali-101-sandbox.ts (`ensureCache`, `uploadAll`).
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { detectMedia } from '../../lib/security/media-type';
import type { Voice } from './course';

const CACHE_DIR = path.join(__dirname, '.audio');
const STORAGE_PREFIX = 'audio/nepali-101';

export function audioKey(say: string, voice: Voice): string {
  return crypto.createHash('sha1').update(`${voice}|${say}`).digest('hex').slice(0, 20);
}

/** Tạo các tệp còn thiếu trong cache. Trả về đường dẫn tệp theo key. */
export async function ensureCache(items: { say: string; voice: Voice }[]): Promise<Map<string, string>> {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const fileOf = (it: { say: string; voice: Voice }) => path.join(CACHE_DIR, `${audioKey(it.say, it.voice)}.mp3`);
  const missing = items.filter((it) => !fs.existsSync(fileOf(it)));
  if (missing.length) {
    const python = process.env.PIPER_PYTHON;
    const models = process.env.PIPER_MODELS;
    if (!python || !models) {
      throw new Error(`${missing.length} câu chưa có âm thanh. Đặt PIPER_PYTHON và PIPER_MODELS (xem scripts/nepali-101/piper_tts.py).`);
    }
    console.log(`  TTS: tạo ${missing.length} câu bằng Piper`);
    const job = {
      out_dir: CACHE_DIR,
      models,
      espeak: process.env.PIPER_ESPEAK || undefined,
      items: missing.map((it) => ({ key: audioKey(it.say, it.voice), text: it.say, voice: it.voice })),
    };
    const r = spawnSync(python, [path.join(__dirname, 'piper_tts.py')], { input: JSON.stringify(job), stdio: ['pipe', 'inherit', 'inherit'] });
    if (r.status !== 0) throw new Error(`piper_tts.py thoát với mã ${r.status}`);
  }
  const files = new Map<string, string>();
  for (const it of items) {
    const file = fileOf(it);
    if (detectMedia(fs.readFileSync(file))?.contentType !== 'audio/mpeg') throw new Error(`Tệp không phải mp3: ${file}`);
    files.set(audioKey(it.say, it.voice), file);
  }
  return files;
}

/**
 * Tải các tệp chưa có lên Supabase của env đang nạp (cần SUPABASE_URL và
 * SUPABASE_SERVICE_ROLE_KEY). `apply=false` chỉ đếm. Trả về hàm key → URL công khai.
 */
export async function uploadAll(files: Map<string, string>, apply: boolean): Promise<(key: string) => string> {
  const { getSupabaseAdmin, IMAGES_BUCKET } = await import('../../lib/supabase-storage');
  const storage = getSupabaseAdmin().storage.from(IMAGES_BUCKET);
  const existing = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.list(STORAGE_PREFIX, { limit: 1000, offset });
    if (error) throw new Error(`Không liệt kê được ${STORAGE_PREFIX}: ${error.message}`);
    for (const f of data ?? []) existing.add(f.name);
    if (!data || data.length < 1000) break;
  }
  const todo = [...files].filter(([k]) => !existing.has(`${k}.mp3`));
  console.log(`  Storage: ${existing.size} tệp đã có, ${todo.length} tệp cần tải lên${apply ? '' : ' (dry run: chưa tải)'}`);
  if (apply) {
    for (const [k, file] of todo) {
      const { error } = await storage.upload(`${STORAGE_PREFIX}/${k}.mp3`, fs.readFileSync(file), {
        contentType: 'audio/mpeg',
        upsert: false,
        cacheControl: '31536000',
      });
      if (error && !/exists/i.test(error.message)) throw new Error(`Tải ${k}.mp3 thất bại: ${error.message}`);
    }
  }
  return (key: string) => storage.getPublicUrl(`${STORAGE_PREFIX}/${key}.mp3`).data.publicUrl;
}
