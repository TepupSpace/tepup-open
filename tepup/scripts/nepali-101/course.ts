/**
 * Khoá "Tiếng Nepal 101" (bản 2, học nghe). Seed bằng scripts/add-nepali-101-sandbox.ts.
 *
 * Cách học (chốt với người yêu cầu ngày 2026-11-29/30):
 * - mỗi bài chỉ 4 từ mới (bài số: 5), mỗi bước chỉ làm một việc;
 * - mọi từ và câu đều có tiếng (Piper chạy trên máy, giọng ne_NP), nút nghe chậm;
 * - các dạng bài kiểu Duolingo, gom trong block `listen`;
 * - từ của các bài trước quay lại làm đáp án nhiễu, trong câu ghép và hội thoại.
 *
 * File này chỉ khai báo nội dung. `buildCourse(audio)` sinh block; `audio(say, voice)`
 * trả URL của tệp âm thanh (scripts/nepali-101/tts.ts tạo và tải lên).
 */

import type { ContentBlock, ListenBlock, ListenClip } from '../../lib/types/content';

/** Giọng Piper (xem piper_tts.py): nữ = ne_NP-google speaker 0, nam = ne_NP-chitwan. */
export const VOICE_F = 'piper-ne-google-0';
export const VOICE_M = 'piper-ne-chitwan';
export type Voice = typeof VOICE_F | typeof VOICE_M;

// ─── Từ vựng ──────────────────────────────────────────────────────────────────

interface Word {
  ne: string;
  roman: string;
  vi: string;
  /** Câu đọc cho TTS nếu khác `ne` (vd. hậu tố "-बाट" đọc là "बाट"). */
  say?: string;
  /** Các từ không được làm đáp án nhiễu cho từ này (nghĩa gần hoặc phát âm giống). */
  avoid?: string[];
  /** Ghi chú hiện ở màn giới thiệu từ. */
  note?: string;
}

const W: Record<string, Word> = {
  // Bài 1
  namaste: { ne: 'नमस्ते', roman: 'namaste', vi: 'xin chào', avoid: ['namaskar'], note: 'Dùng cả khi gặp và khi chia tay, kèm động tác chắp tay.' },
  namaskar: { ne: 'नमस्कार', roman: 'namaskār', vi: 'xin chào (lễ phép)', avoid: ['namaste'], note: 'Trang trọng hơn namaste: dùng với người lớn tuổi, cấp trên.' },
  dhanyavad: { ne: 'धन्यवाद', roman: 'dhanyavād', vi: 'cảm ơn' },
  hajur: { ne: 'हजुर', roman: 'hajur', vi: 'dạ, vâng', note: 'Đáp khi được gọi. Hỏi lại "hajur?" nghĩa là "dạ, anh/chị nói gì ạ?".' },
  // Bài 2
  tapai: { ne: 'तपाईं', roman: 'tapāī̃', vi: 'anh, chị (lịch sự)', avoid: ['timi'], note: 'Cách gọi "bạn" lịch sự. Không chắc thì dùng từ này.' },
  timi: { ne: 'तिमी', roman: 'timī', vi: 'bạn, em (thân mật)', avoid: ['tapai'], note: 'Với bạn thân ngang tuổi hoặc người nhỏ tuổi hơn.' },
  dai: { ne: 'दाइ', roman: 'dāi', vi: 'anh trai', note: 'Gọi cả người lạ là nam, hơn tuổi mình.' },
  didi: { ne: 'दिदी', roman: 'didī', vi: 'chị gái', note: 'Gọi cả người lạ là nữ, hơn tuổi mình.' },
  // Bài 3
  bhai: { ne: 'भाइ', roman: 'bhāi', vi: 'em trai' },
  bahini: { ne: 'बहिनी', roman: 'bahinī', vi: 'em gái' },
  ma: { ne: 'म', roman: 'ma', vi: 'tôi', avoid: ['mero'] },
  mero: { ne: 'मेरो', roman: 'mero', vi: 'của tôi', avoid: ['ma'], note: 'Đứng trước danh từ, như "mero bhāi" (em trai của tôi).' },
  // Bài 5
  nam: { ne: 'नाम', roman: 'nām', vi: 'tên' },
  ke: { ne: 'के', roman: 'ke', vi: 'gì, cái gì' },
  ho: { ne: 'हो', roman: 'ho', vi: 'là', avoid: ['hu'], note: 'Động từ đứng cuối câu: "mero nām Lān ho" (tên tôi Lan là).' },
  hu: { ne: 'हुँ', roman: 'hũ', vi: 'là (khi nói về "tôi")', avoid: ['ho'], note: 'Đi với "ma": "ma Lān hũ" (tôi là Lan).' },
  // Bài 6
  kasto: { ne: 'कस्तो', roman: 'kasto', vi: 'thế nào' },
  thik: { ne: 'ठिक', roman: 'ṭhik', vi: 'ổn, được' },
  cha: { ne: 'छ', roman: 'cha', vi: 'có, ở, thì', avoid: ['chu', 'cha6'], note: 'Nói về trạng thái, vị trí: "ṭhik cha" (ổn).' },
  chu: { ne: 'छु', roman: 'chu', vi: 'có, ở, thì (khi nói về "tôi")', avoid: ['cha'] },
  // Bài 7
  kaha: { ne: 'कहाँ', roman: 'kahā̃', vi: 'ở đâu' },
  bhiyatnami: { ne: 'भियतनामी', roman: 'Bhiyatnāmī', vi: 'người Việt Nam' },
  nepali: { ne: 'नेपाली', roman: 'Nepālī', vi: 'người Nepal, tiếng Nepal' },
  bata: { ne: '-बाट', roman: '-bāṭa', vi: 'từ (đứng sau danh từ)', say: 'बाट', note: 'Viết liền sau danh từ: "Bhiyatnāmbāṭa" (từ Việt Nam).' },
  // Bài 9-10
  ek: { ne: 'एक', roman: 'ek', vi: 'một (1)' },
  dui: { ne: 'दुई', roman: 'dui', vi: 'hai (2)' },
  tin: { ne: 'तीन', roman: 'tīn', vi: 'ba (3)' },
  car: { ne: 'चार', roman: 'cār', vi: 'bốn (4)' },
  panc: { ne: 'पाँच', roman: 'pā̃c', vi: 'năm (5)' },
  cha6: { ne: 'छ', roman: 'cha', vi: 'sáu (6)', avoid: ['cha', 'chu'], note: 'Đọc giống hệt "cha" (có, ở). Nghe theo ngữ cảnh.' },
  sat: { ne: 'सात', roman: 'sāt', vi: 'bảy (7)' },
  ath: { ne: 'आठ', roman: 'āṭh', vi: 'tám (8)' },
  nau: { ne: 'नौ', roman: 'nau', vi: 'chín (9)' },
  das: { ne: 'दस', roman: 'das', vi: 'mười (10)' },
  // Bài 11
  saya: { ne: 'सय', roman: 'saya', vi: 'trăm' },
  hajar: { ne: 'हजार', roman: 'hajār', vi: 'nghìn', avoid: ['hajur'] },
  rupiya: { ne: 'रुपियाँ', roman: 'rupiyā̃', vi: 'rupi (tiền Nepal)' },
  kati: { ne: 'कति', roman: 'kati', vi: 'bao nhiêu' },
  // Bài 12
  yo: { ne: 'यो', roman: 'yo', vi: 'cái này' },
  mahango: { ne: 'महँगो', roman: 'mahãgo', vi: 'đắt', avoid: ['sasto'] },
  sasto: { ne: 'सस्तो', roman: 'sasto', vi: 'rẻ', avoid: ['mahango'] },
  linchu: { ne: 'लिन्छु', roman: 'linchu', vi: 'tôi lấy (mua)' },
  // Bài 14
  daya: { ne: 'दायाँ', roman: 'dāyā̃', vi: 'bên phải', avoid: ['baya'] },
  baya: { ne: 'बायाँ', roman: 'bāyā̃', vi: 'bên trái', avoid: ['daya'] },
  sidha: { ne: 'सिधा', roman: 'sidhā', vi: 'thẳng' },
  roknuhos: { ne: 'रोक्नुहोस्', roman: 'roknuhos', vi: 'xin dừng lại', note: 'Đuôi -nuhos biến động từ thành lời đề nghị lịch sự.' },
  // Bài 15
  mapost: { ne: '-मा', roman: '-mā', vi: 'ở, trong (sau danh từ)', say: 'मा', avoid: ['samma'], note: 'Viết liền sau danh từ: "Kāṭhmāḍaũmā" (ở Kathmandu).' },
  samma: { ne: '-सम्म', roman: '-samma', vi: 'đến, tới (sau danh từ)', say: 'सम्म', avoid: ['mapost'], note: '"Ṭhamelsamma" (đến Thamel).' },
  yaha: { ne: 'यहाँ', roman: 'yahā̃', vi: 'ở đây', avoid: ['tyaha'] },
  tyaha: { ne: 'त्यहाँ', roman: 'tyahā̃', vi: 'ở đó', avoid: ['yaha'] },
  // Bài 17
  khana: { ne: 'खाना', roman: 'khānā', vi: 'bữa ăn, đồ ăn', avoid: ['bhat'] },
  bhat: { ne: 'भात', roman: 'bhāt', vi: 'cơm', avoid: ['khana'] },
  pani: { ne: 'पानी', roman: 'pānī', vi: 'nước' },
  ciya: { ne: 'चिया', roman: 'ciyā', vi: 'trà sữa', note: 'Trà nấu với sữa và gia vị. Được mời ciyā là được chào đón.' },
  // Bài 18
  mitho: { ne: 'मीठो', roman: 'mīṭho', vi: 'ngon' },
  piro: { ne: 'पिरो', roman: 'piro', vi: 'cay' },
  pugyo: { ne: 'पुग्यो', roman: 'pugyo', vi: 'đủ rồi', note: 'Câu quan trọng nhất trong bữa ăn: chủ nhà sẽ mời thêm mãi.' },
  alikati: { ne: 'अलिकति', roman: 'alikati', vi: 'một chút' },
  // Bài 20
  bujhe: { ne: 'बुझेँ', roman: 'bujhẽ', vi: 'tôi hiểu rồi', avoid: ['bujhina'] },
  bujhina: { ne: 'बुझिनँ', roman: 'bujhinã', vi: 'tôi không hiểu', avoid: ['bujhe'] },
  pheri: { ne: 'फेरि', roman: 'pheri', vi: 'lại, lần nữa' },
  bistarai: { ne: 'बिस्तारै', roman: 'bistārai', vi: 'chậm, từ từ' },
  // Bài 21
  aja: { ne: 'आज', roman: 'āja', vi: 'hôm nay', avoid: ['bholi'] },
  bholi: { ne: 'भोलि', roman: 'bholi', vi: 'ngày mai', avoid: ['aja'] },
  baithak: { ne: 'बैठक', roman: 'baiṭhak', vi: 'cuộc họp' },
  ekchin: { ne: 'एकछिन', roman: 'ekchin', vi: 'một lát' },
};

// ─── Đặc tả bài ───────────────────────────────────────────────────────────────

/** [chữ gốc, phiên âm] của một ô ghép câu. */
type Tile = [string, string];
/** [chữ gốc, phiên âm, nghĩa, người nói?, giọng?] */
type Line = [string, string, string, string?, Voice?];

interface BuildSpec {
  /** Câu nghe được: [chữ gốc, phiên âm, nghĩa]. */
  line: Line;
  tiles: Tile[];
  /** Ô nhiễu. */
  extra: Tile[];
}

interface LessonSpec {
  slug: string;
  name: string;
  /** Tình huống mở bài (markdown). */
  scene: string[];
  /** Từ mới (khoá trong W). Bài ôn tập để trống. */
  words: string[];
  /** Bài ôn tập: các từ được ôn. */
  review?: string[];
  builds: BuildSpec[];
  dialogue: Line[];
  /** Câu hội thoại dùng cho câu hỏi hiểu (chỉ số trong `dialogue`). */
  askLine: number;
  culture: { title: string; text: string };
}

interface LevelSpec {
  name: string;
  lessons: LessonSpec[];
}

const F = VOICE_F;
const M = VOICE_M;

export const LEVELS: LevelSpec[] = [
  {
    name: 'Làm quen',
    lessons: [
      {
        slug: 'xin-chao',
        name: 'Xin chào',
        scene: [
          'Ngày đầu đi làm ở Kathmandu. Mọi người chào bạn, gọi tên bạn, cảm ơn bạn. Bài này dạy 4 từ để đáp lại.',
          'Cứ bấm loa và nghe trước. Nút 🐢 phát chậm hơn. Nghe bao nhiêu lần cũng được.',
        ],
        words: ['namaste', 'namaskar', 'dhanyavad', 'hajur'],
        builds: [{ line: ['हजुर, धन्यवाद।', 'hajur, dhanyavād.', 'Dạ, cảm ơn.'], tiles: [['हजुर', 'hajur'], ['धन्यवाद', 'dhanyavād']], extra: [['नमस्ते', 'namaste']] }],
        dialogue: [
          ['नमस्ते!', 'namaste!', 'Xin chào!', 'Sita', F],
          ['नमस्कार!', 'namaskār!', 'Xin chào chị ạ!', 'Lan', F],
          ['लान!', 'Lān!', 'Lan ơi!', 'Sita', F],
          ['हजुर?', 'hajur?', 'Dạ?', 'Lan', F],
          ['धन्यवाद!', 'dhanyavād!', 'Cảm ơn em!', 'Sita', F],
        ],
        askLine: 3,
        culture: { title: 'Chắp tay khi chào', text: 'Khi nói namaste, người Nepal chắp hai tay trước ngực và cúi đầu nhẹ. Với phụ nữ và người lớn tuổi, hãy chắp tay thay vì chủ động bắt tay.' },
      },
      {
        slug: 'xung-ho',
        name: 'Gọi "anh, chị, bạn"',
        scene: [
          'Ở Nepal, người ta gọi nhau bằng từ chỉ người trong nhà, giống tiếng Việt: "anh", "chị". Cũng như tiếng Việt, có cách gọi "bạn" lịch sự và cách gọi thân mật.',
        ],
        words: ['tapai', 'timi', 'dai', 'didi'],
        builds: [
          { line: ['नमस्ते, दाइ!', 'namaste, dāi!', 'Chào anh!'], tiles: [['नमस्ते', 'namaste'], ['दाइ', 'dāi']], extra: [['दिदी', 'didī']] },
          { line: ['धन्यवाद, दिदी।', 'dhanyavād, didī.', 'Cảm ơn chị.'], tiles: [['धन्यवाद', 'dhanyavād'], ['दिदी', 'didī']], extra: [['तिमी', 'timī']] },
        ],
        dialogue: [
          ['नमस्ते, दाइ!', 'namaste, dāi!', 'Chào anh!', 'Lan', F],
          ['नमस्ते, बहिनी!', 'namaste, bahinī!', 'Chào em!', 'Bikash', M],
          ['नमस्कार, दिदी!', 'namaskār, didī!', 'Chào chị ạ!', 'Lan', F],
          ['नमस्ते!', 'namaste!', 'Chào em!', 'Sita', F],
        ],
        askLine: 0,
        culture: { title: 'Khi không chắc', text: 'Gọi người lạ là tapāī̃, hoặc dāi / didī nếu họ hơn tuổi bạn. Gọi sai theo hướng lịch sự hơn thì không ai phật lòng.' },
      },
      {
        slug: 'em-va-toi',
        name: 'Em và tôi',
        scene: ['Bạn dẫn em trai đến chơi nhà đồng nghiệp và giới thiệu: "Em trai của tôi". Bài này có 4 từ để làm việc đó.'],
        words: ['bhai', 'bahini', 'ma', 'mero'],
        builds: [
          { line: ['मेरो भाइ।', 'mero bhāi.', 'Em trai của tôi.'], tiles: [['मेरो', 'mero'], ['भाइ', 'bhāi']], extra: [['म', 'ma']] },
          { line: ['मेरो बहिनी।', 'mero bahinī.', 'Em gái của tôi.'], tiles: [['मेरो', 'mero'], ['बहिनी', 'bahinī']], extra: [['दिदी', 'didī']] },
        ],
        dialogue: [
          ['नमस्ते, दिदी!', 'namaste, didī!', 'Chào chị!', 'Lan', F],
          ['मेरो भाइ।', 'mero bhāi.', 'Đây là em trai em.', 'Lan', F],
          ['नमस्कार, दिदी!', 'namaskār, didī!', 'Em chào chị ạ!', 'Em trai', M],
          ['नमस्ते, भाइ!', 'namaste, bhāi!', 'Chào em!', 'Sita', F],
        ],
        askLine: 1,
        culture: { title: 'Bhāi, bahinī với người lạ', text: 'Người nhỏ tuổi hơn bạn, kể cả người phục vụ ở quán, có thể được gọi là bhāi hoặc bahinī. Đó là cách gọi thân thiện, không coi thường.' },
      },
      {
        slug: 'on-tap-lam-quen',
        name: 'Ôn tập: Làm quen',
        scene: ['Bài ôn tập, không có từ mới. Nghe lại 12 từ của ba bài vừa học.'],
        words: [],
        review: ['namaste', 'namaskar', 'dhanyavad', 'hajur', 'tapai', 'timi', 'dai', 'didi', 'bhai', 'bahini', 'ma', 'mero'],
        builds: [
          { line: ['नमस्ते, बहिनी!', 'namaste, bahinī!', 'Chào em!'], tiles: [['नमस्ते', 'namaste'], ['बहिनी', 'bahinī']], extra: [['भाइ', 'bhāi']] },
          { line: ['हजुर, दाइ।', 'hajur, dāi.', 'Dạ, anh.'], tiles: [['हजुर', 'hajur'], ['दाइ', 'dāi']], extra: [['मेरो', 'mero']] },
        ],
        dialogue: [
          ['लान!', 'Lān!', 'Lan ơi!', 'Bikash', M],
          ['हजुर, दाइ?', 'hajur, dāi?', 'Dạ, anh gọi em?', 'Lan', F],
          ['मेरो बहिनी।', 'mero bahinī.', 'Đây là em gái anh.', 'Bikash', M],
          ['नमस्कार, दिदी!', 'namaskār, didī!', 'Em chào chị ạ!', 'Em gái', F],
          ['नमस्ते, बहिनी!', 'namaste, bahinī!', 'Chào em!', 'Lan', F],
        ],
        askLine: 2,
        culture: { title: 'Cảm ơn ít thôi', text: 'Giữa người thân và bạn bè, người Nepal ít nói dhanyavād. Nói cảm ơn mỗi chút có thể nghe khách sáo; một nụ cười là đủ.' },
      },
    ],
  },
  {
    name: 'Giới thiệu',
    lessons: [
      {
        slug: 'ten-toi-la',
        name: 'Tên tôi là…',
        scene: [
          'Buổi họp nhóm đầu tiên: mỗi người nói tên mình. Trong tiếng Nepal, **động từ đứng cuối câu**: "Tên tôi Lan **là**".',
          '"tapāī̃ko" là "của anh/chị" (tapāī̃ + -ko).',
        ],
        words: ['nam', 'ke', 'ho', 'hu'],
        builds: [
          { line: ['मेरो नाम लान हो।', 'mero nām Lān ho.', 'Tên tôi là Lan.'], tiles: [['मेरो', 'mero'], ['नाम', 'nām'], ['लान', 'Lān'], ['हो', 'ho']], extra: [['हुँ', 'hũ']] },
          { line: ['म लान हुँ।', 'ma Lān hũ.', 'Tôi là Lan.'], tiles: [['म', 'ma'], ['लान', 'Lān'], ['हुँ', 'hũ']], extra: [['हो', 'ho']] },
        ],
        dialogue: [
          ['नमस्ते! मेरो नाम विकास हो।', 'namaste! mero nām Bikās ho.', 'Xin chào! Tên tôi là Bikash.', 'Bikash', M],
          ['तपाईंको नाम के हो?', 'tapāī̃ko nām ke ho?', 'Tên chị là gì?', 'Bikash', M],
          ['मेरो नाम लान हो।', 'mero nām Lān ho.', 'Tên tôi là Lan.', 'Lan', F],
          ['धन्यवाद, लान!', 'dhanyavād, Lān!', 'Cảm ơn Lan!', 'Bikash', M],
        ],
        askLine: 1,
        culture: { title: 'Thêm -jī để kính trọng', text: 'Thêm -jī sau tên hoặc chức danh để tỏ sự kính trọng, ví dụ "Bikās-jī". Ở văn phòng, nhiều người gọi sếp là "sar" (từ chữ "sir").' },
      },
      {
        slug: 'toi-on',
        name: 'Tôi ổn',
        scene: [
          'Người Nepal hỏi thăm "anh thế nào?" như cách người Việt hỏi "khoẻ không?".',
          'Câu hỏi là **tapāī̃lāī kasto cha?** - "với anh thì thế nào?". "-lāī" gắn sau người được hỏi; "malāī" là "với tôi".',
        ],
        words: ['kasto', 'thik', 'cha', 'chu'],
        builds: [
          { line: ['मलाई ठिक छ।', 'malāī ṭhik cha.', 'Tôi ổn.'], tiles: [['मलाई', 'malāī'], ['ठिक', 'ṭhik'], ['छ', 'cha']], extra: [['छु', 'chu']] },
          { line: ['म ठिक छु।', 'ma ṭhik chu.', 'Tôi ổn.'], tiles: [['म', 'ma'], ['ठिक', 'ṭhik'], ['छु', 'chu']], extra: [['छ', 'cha']] },
        ],
        dialogue: [
          ['नमस्ते, लान! तपाईंलाई कस्तो छ?', 'namaste, Lān! tapāī̃lāī kasto cha?', 'Chào Lan! Em thế nào?', 'Sita', F],
          ['मलाई ठिक छ, दिदी। तपाईंलाई नि?', 'malāī ṭhik cha, didī. tapāī̃lāī ni?', 'Em ổn, chị ạ. Còn chị?', 'Lan', F],
          ['ठिक छ। धन्यवाद!', 'ṭhik cha. dhanyavād!', 'Chị ổn. Cảm ơn em!', 'Sita', F],
        ],
        askLine: 0,
        culture: { title: '"ni?" để hỏi lại', text: 'Thêm "ni?" sau một từ để hỏi lại "còn … thì sao?": "tapāī̃lāī ni?" là "còn anh/chị?".' },
      },
      {
        slug: 'den-tu-dau',
        name: 'Đến từ đâu',
        scene: ['Ai cũng sẽ hỏi bạn từ đâu đến. Bài này dạy hỏi và trả lời câu đó.', 'Hậu tố **-bāṭa** (từ) viết liền sau tên nơi chốn: "Bhiyatnāmbāṭa" = từ Việt Nam.'],
        words: ['kaha', 'bhiyatnami', 'nepali', 'bata'],
        builds: [
          { line: ['म भियतनामी हुँ।', 'ma Bhiyatnāmī hũ.', 'Tôi là người Việt Nam.'], tiles: [['म', 'ma'], ['भियतनामी', 'Bhiyatnāmī'], ['हुँ', 'hũ']], extra: [['नेपाली', 'Nepālī']] },
          { line: ['तपाईं कहाँबाट?', 'tapāī̃ kahā̃bāṭa?', 'Anh/chị từ đâu đến?'], tiles: [['तपाईं', 'tapāī̃'], ['कहाँबाट', 'kahā̃bāṭa']], extra: [['तिमी', 'timī']] },
        ],
        dialogue: [
          ['तपाईं कहाँबाट?', 'tapāī̃ kahā̃bāṭa?', 'Chị từ đâu đến?', 'Bikash', M],
          ['म भियतनामबाट। म भियतनामी हुँ।', 'ma Bhiyatnāmbāṭa. ma Bhiyatnāmī hũ.', 'Tôi từ Việt Nam. Tôi là người Việt.', 'Lan', F],
          ['तपाईं नेपाली?', 'tapāī̃ Nepālī?', 'Anh là người Nepal à?', 'Lan', F],
          ['हजुर, म नेपाली हुँ।', 'hajur, ma Nepālī hũ.', 'Vâng, tôi là người Nepal.', 'Bikash', M],
        ],
        askLine: 1,
        culture: { title: 'Câu hỏi làm quen', text: 'Mới quen, người Nepal có thể hỏi tuổi, gia đình, cả lương của bạn. Đó là cách làm quen, giống ở Việt Nam; bạn có thể trả lời chung chung.' },
      },
      {
        slug: 'on-tap-gioi-thieu',
        name: 'Ôn tập: Giới thiệu',
        scene: ['Bài ôn tập, không có từ mới. Ghép lại thành một lần tự giới thiệu đầy đủ.'],
        words: [],
        review: ['nam', 'ke', 'ho', 'hu', 'kasto', 'thik', 'cha', 'chu', 'kaha', 'bhiyatnami', 'nepali', 'bata'],
        builds: [
          { line: ['तपाईंको नाम के हो?', 'tapāī̃ko nām ke ho?', 'Tên anh/chị là gì?'], tiles: [['तपाईंको', 'tapāī̃ko'], ['नाम', 'nām'], ['के', 'ke'], ['हो', 'ho']], extra: [['कहाँ', 'kahā̃']] },
          { line: ['म नेपाली हुँ।', 'ma Nepālī hũ.', 'Tôi là người Nepal.'], tiles: [['म', 'ma'], ['नेपाली', 'Nepālī'], ['हुँ', 'hũ']], extra: [['छु', 'chu']] },
        ],
        dialogue: [
          ['नमस्ते! मेरो नाम सीता हो।', 'namaste! mero nām Sītā ho.', 'Xin chào! Tên tôi là Sita.', 'Sita', F],
          ['तपाईंको नाम के हो?', 'tapāī̃ko nām ke ho?', 'Tên bạn là gì?', 'Sita', F],
          ['मेरो नाम लान हो। म भियतनामी हुँ।', 'mero nām Lān ho. ma Bhiyatnāmī hũ.', 'Tên tôi là Lan. Tôi là người Việt Nam.', 'Lan', F],
          ['तपाईंलाई कस्तो छ?', 'tapāī̃lāī kasto cha?', 'Bạn thế nào?', 'Sita', F],
          ['मलाई ठिक छ, धन्यवाद।', 'malāī ṭhik cha, dhanyavād.', 'Tôi ổn, cảm ơn.', 'Lan', F],
        ],
        askLine: 2,
        culture: { title: 'ho hay cha?', text: 'Cả hai đều dịch là "là", nhưng **ho** nói X là cái gì, ai ("mero nām Lān ho"), còn **cha** nói X ở đâu, thế nào ("ṭhik cha").' },
      },
    ],
  },
  {
    name: 'Số và tiền',
    lessons: [
      {
        slug: 'so-1-5',
        name: 'Số 1 đến 5',
        scene: ['Đi chợ, đi taxi, hẹn giờ: cái gì cũng cần số. Bài này có 5 số đầu tiên (riêng bài số có 5 từ, vì số dễ nhớ theo dãy).'],
        words: ['ek', 'dui', 'tin', 'car', 'panc'],
        builds: [
          { line: ['एक, दुई, तीन', 'ek, dui, tīn', '1, 2, 3'], tiles: [['एक', 'ek'], ['दुई', 'dui'], ['तीन', 'tīn']], extra: [['चार', 'cār']] },
          { line: ['तीन, चार, पाँच', 'tīn, cār, pā̃c', '3, 4, 5'], tiles: [['तीन', 'tīn'], ['चार', 'cār'], ['पाँच', 'pā̃c']], extra: [['दुई', 'dui']] },
        ],
        dialogue: [
          ['एक, दुई, तीन…', 'ek, dui, tīn…', 'Một, hai, ba…', 'Sita', F],
          ['चार, पाँच!', 'cār, pā̃c!', 'Bốn, năm!', 'Lan', F],
          ['दुई चिया?', 'dui ciyā?', 'Hai trà nhé?', 'Bikash', M],
          ['तीन चिया, दाइ।', 'tīn ciyā, dāi.', 'Ba trà, anh ạ.', 'Lan', F],
        ],
        askLine: 3,
        culture: { title: 'Chữ số Nepal', text: 'Nepal có chữ số riêng: १ २ ३ ४ ५ là 1 2 3 4 5. Trên biển số xe, hoá đơn và giá ở chợ, bạn sẽ gặp cả hai loại chữ số.' },
      },
      {
        slug: 'so-6-10',
        name: 'Số 6 đến 10',
        scene: ['Thêm 5 số nữa. Chú ý số 6 là **cha**, đọc giống hệt "cha" (có, ở) bạn đã học.'],
        words: ['cha6', 'sat', 'ath', 'nau', 'das'],
        builds: [
          { line: ['छ, सात, आठ', 'cha, sāt, āṭh', '6, 7, 8'], tiles: [['छ', 'cha'], ['सात', 'sāt'], ['आठ', 'āṭh']], extra: [['नौ', 'nau']] },
          { line: ['नौ, दस', 'nau, das', '9, 10'], tiles: [['नौ', 'nau'], ['दस', 'das']], extra: [['दुई', 'dui']] },
        ],
        dialogue: [
          ['कति बजे?', 'kati baje?', 'Mấy giờ?', 'Lan', F],
          ['दस बजे।', 'das baje.', 'Mười giờ.', 'Bikash', M],
          ['नौ बजे?', 'nau baje?', 'Chín giờ à?', 'Lan', F],
          ['होइन, दस बजे।', 'hoina, das baje.', 'Không, mười giờ.', 'Bikash', M],
        ],
        askLine: 1,
        culture: { title: 'Học số 11-99 dần dần', text: 'Khác tiếng Việt, các số 11-99 trong tiếng Nepal không ghép theo quy tắc mà mỗi số có tên riêng. Lúc đầu, số tròn chục, trăm, nghìn là đủ dùng.' },
      },
      {
        slug: 'tram-nghin',
        name: 'Trăm, nghìn, rupi',
        scene: ['Giá ở Nepal thường là vài trăm hoặc vài nghìn rupi. Ghép số với **saya** (trăm) và **hajār** (nghìn): "tīn saya" = 300.'],
        words: ['saya', 'hajar', 'rupiya', 'kati'],
        builds: [
          { line: ['तीन सय रुपियाँ', 'tīn saya rupiyā̃', '300 rupi'], tiles: [['तीन', 'tīn'], ['सय', 'saya'], ['रुपियाँ', 'rupiyā̃']], extra: [['हजार', 'hajār']] },
          { line: ['दुई हजार', 'dui hajār', '2000'], tiles: [['दुई', 'dui'], ['हजार', 'hajār']], extra: [['सय', 'saya']] },
        ],
        dialogue: [
          ['दाइ, कति?', 'dāi, kati?', 'Anh ơi, bao nhiêu?', 'Lan', F],
          ['पाँच सय रुपियाँ।', 'pā̃c saya rupiyā̃.', 'Năm trăm rupi.', 'Người bán', M],
          ['पाँच सय?', 'pā̃c saya?', 'Năm trăm à?', 'Lan', F],
          ['हजुर।', 'hajur.', 'Vâng.', 'Người bán', M],
        ],
        askLine: 1,
        culture: { title: 'Lākh: một trăm nghìn', text: 'Người Nepal đếm số lớn theo **lākh** (100.000) và **karoḍ** (10 triệu), nên giá nhà, lương thường được nói theo lākh.' },
      },
      {
        slug: 'mua-ban',
        name: 'Mua bán',
        scene: ['Ở chợ, mặc cả là bình thường. Bài này dạy hỏi giá, chê đắt, và chốt mua.'],
        words: ['yo', 'mahango', 'sasto', 'linchu'],
        builds: [
          { line: ['यो कति हो?', 'yo kati ho?', 'Cái này bao nhiêu?'], tiles: [['यो', 'yo'], ['कति', 'kati'], ['हो', 'ho']], extra: [['छ', 'cha']] },
          { line: ['ठिक छ, लिन्छु।', 'ṭhik cha, linchu.', 'Được, tôi lấy.'], tiles: [['ठिक', 'ṭhik'], ['छ', 'cha'], ['लिन्छु', 'linchu']], extra: [['महँगो', 'mahãgo']] },
        ],
        dialogue: [
          ['दाइ, यो कति हो?', 'dāi, yo kati ho?', 'Anh ơi, cái này bao nhiêu?', 'Lan', F],
          ['आठ सय।', 'āṭh saya.', 'Tám trăm.', 'Người bán', M],
          ['महँगो भयो! अलि सस्तो?', 'mahãgo bhayo! ali sasto?', 'Đắt quá! Rẻ hơn chút nhé?', 'Lan', F],
          ['सात सय।', 'sāt saya.', 'Bảy trăm.', 'Người bán', M],
          ['ठिक छ, लिन्छु।', 'ṭhik cha, linchu.', 'Được, tôi lấy.', 'Lan', F],
        ],
        askLine: 2,
        culture: { title: 'Khi nào mặc cả', text: 'Mặc cả ở chợ, quầy lưu niệm và taxi không đồng hồ. Siêu thị, hiệu thuốc và cửa hàng ghi "fixed price" thì không. Đã đồng ý giá thì nên mua.' },
      },
      {
        slug: 'on-tap-so-tien',
        name: 'Ôn tập: Số và tiền',
        scene: ['Bài ôn tập, không có từ mới. Nghe giá và chọn đúng số.'],
        words: [],
        review: ['ek', 'dui', 'tin', 'car', 'panc', 'cha6', 'sat', 'ath', 'nau', 'das', 'saya', 'hajar', 'rupiya', 'kati', 'yo', 'mahango', 'sasto', 'linchu'],
        builds: [
          { line: ['चार सय रुपियाँ', 'cār saya rupiyā̃', '400 rupi'], tiles: [['चार', 'cār'], ['सय', 'saya'], ['रुपियाँ', 'rupiyā̃']], extra: [['आठ', 'āṭh']] },
          { line: ['महँगो भयो!', 'mahãgo bhayo!', 'Đắt quá!'], tiles: [['महँगो', 'mahãgo'], ['भयो', 'bhayo']], extra: [['सस्तो', 'sasto']] },
        ],
        dialogue: [
          ['दिदी, यो कति हो?', 'didī, yo kati ho?', 'Chị ơi, cái này bao nhiêu?', 'Lan', F],
          ['तीन सय रुपियाँ।', 'tīn saya rupiyā̃.', 'Ba trăm rupi.', 'Người bán', F],
          ['महँगो भयो! दुई सय?', 'mahãgo bhayo! dui saya?', 'Đắt quá! Hai trăm nhé?', 'Lan', F],
          ['ठिक छ।', 'ṭhik cha.', 'Được.', 'Người bán', F],
          ['लिन्छु, धन्यवाद!', 'linchu, dhanyavād!', 'Tôi lấy, cảm ơn chị!', 'Lan', F],
        ],
        askLine: 2,
        culture: { title: 'Tiền lẻ', text: 'Quán nhỏ và tài xế thường không đủ tiền thối cho tờ 1000 rupi. Hãy giữ sẵn vài tờ 100 và 50.' },
      },
    ],
  },
  {
    name: 'Đi lại',
    lessons: [
      {
        slug: 'phuong-huong',
        name: 'Trái, phải, thẳng',
        scene: ['Bạn ngồi taxi và cần chỉ đường cho tài xế. Thêm **-nuhos** sau động từ là thành lời đề nghị lịch sự: "jānuhos" = xin hãy đi.'],
        words: ['daya', 'baya', 'sidha', 'roknuhos'],
        builds: [
          { line: ['दायाँ जानुहोस्।', 'dāyā̃ jānuhos.', 'Xin rẽ phải.'], tiles: [['दायाँ', 'dāyā̃'], ['जानुहोस्', 'jānuhos']], extra: [['बायाँ', 'bāyā̃']] },
          { line: ['सिधा जानुहोस्।', 'sidhā jānuhos.', 'Xin đi thẳng.'], tiles: [['सिधा', 'sidhā'], ['जानुहोस्', 'jānuhos']], extra: [['दायाँ', 'dāyā̃']] },
        ],
        dialogue: [
          ['सिधा जानुहोस्।', 'sidhā jānuhos.', 'Anh đi thẳng nhé.', 'Lan', F],
          ['हजुर।', 'hajur.', 'Vâng.', 'Tài xế', M],
          ['बायाँ जानुहोस्।', 'bāyā̃ jānuhos.', 'Anh rẽ trái nhé.', 'Lan', F],
          ['रोक्नुहोस्! धन्यवाद, दाइ।', 'roknuhos! dhanyavād, dāi.', 'Dừng lại! Cảm ơn anh.', 'Lan', F],
        ],
        askLine: 2,
        culture: { title: 'Chỉ đường bằng chok', text: 'Đường phố Kathmandu ít khi được gọi bằng tên. Người ta chỉ đường theo các **chok** (ngã tư, quảng trường), đền chùa hoặc cửa hàng nổi tiếng.' },
      },
      {
        slug: 'o-dau-den-dau',
        name: 'Ở đâu, đến đâu',
        scene: ['Tiếng Việt nói "**ở** Kathmandu", "**đến** Thamel". Tiếng Nepal đặt các từ này **sau** tên nơi chốn và viết liền: "Kāṭhmāḍaũ**mā**", "Ṭhamel**samma**".'],
        words: ['mapost', 'samma', 'yaha', 'tyaha'],
        builds: [
          { line: ['यहाँ रोक्नुहोस्।', 'yahā̃ roknuhos.', 'Xin dừng ở đây.'], tiles: [['यहाँ', 'yahā̃'], ['रोक्नुहोस्', 'roknuhos']], extra: [['त्यहाँ', 'tyahā̃']] },
          { line: ['म काठमाडौंमा छु।', 'ma Kāṭhmāḍaũmā chu.', 'Tôi đang ở Kathmandu.'], tiles: [['म', 'ma'], ['काठमाडौंमा', 'Kāṭhmāḍaũmā'], ['छु', 'chu']], extra: [['छ', 'cha']] },
        ],
        dialogue: [
          ['दाइ, ठमेलसम्म कति?', 'dāi, Ṭhamelsamma kati?', 'Anh ơi, đến Thamel bao nhiêu?', 'Lan', F],
          ['पाँच सय।', 'pā̃c saya.', 'Năm trăm.', 'Tài xế', M],
          ['ठिक छ।', 'ṭhik cha.', 'Được.', 'Lan', F],
          ['यहाँ रोक्नुहोस्। धन्यवाद!', 'yahā̃ roknuhos. dhanyavād!', 'Dừng ở đây giúp tôi. Cảm ơn anh!', 'Lan', F],
        ],
        askLine: 0,
        culture: { title: 'Thoả thuận giá trước', text: 'Taxi ở Kathmandu thường không bật đồng hồ. Hỏi "… samma kati?" và chốt giá trước khi lên xe, hoặc dùng ứng dụng gọi xe.' },
      },
      {
        slug: 'on-tap-di-lai',
        name: 'Ôn tập: Đi lại',
        scene: ['Bài ôn tập, không có từ mới. Một chuyến taxi từ đầu đến cuối.'],
        words: [],
        review: ['daya', 'baya', 'sidha', 'roknuhos', 'mapost', 'samma', 'yaha', 'tyaha', 'kati', 'saya'],
        builds: [
          { line: ['बायाँ जानुहोस्।', 'bāyā̃ jānuhos.', 'Xin rẽ trái.'], tiles: [['बायाँ', 'bāyā̃'], ['जानुहोस्', 'jānuhos']], extra: [['सिधा', 'sidhā']] },
          { line: ['त्यहाँ रोक्नुहोस्।', 'tyahā̃ roknuhos.', 'Xin dừng ở đó.'], tiles: [['त्यहाँ', 'tyahā̃'], ['रोक्नुहोस्', 'roknuhos']], extra: [['यहाँ', 'yahā̃']] },
        ],
        dialogue: [
          ['ठमेलसम्म कति?', 'Ṭhamelsamma kati?', 'Đến Thamel bao nhiêu?', 'Lan', F],
          ['चार सय।', 'cār saya.', 'Bốn trăm.', 'Tài xế', M],
          ['ठिक छ। सिधा जानुहोस्।', 'ṭhik cha. sidhā jānuhos.', 'Được. Anh đi thẳng nhé.', 'Lan', F],
          ['दायाँ जानुहोस्।', 'dāyā̃ jānuhos.', 'Anh rẽ phải nhé.', 'Lan', F],
          ['यहाँ रोक्नुहोस्। धन्यवाद!', 'yahā̃ roknuhos. dhanyavād!', 'Dừng ở đây giúp tôi. Cảm ơn!', 'Lan', F],
        ],
        askLine: 3,
        culture: { title: 'Giờ Nepal', text: 'Giờ Nepal là UTC+5:45, chậm hơn giờ Việt Nam 1 giờ 15 phút. Nhớ đổi giờ khi hẹn họp với người ở Việt Nam.' },
      },
    ],
  },
  {
    name: 'Ăn uống',
    lessons: [
      {
        slug: 'bua-com',
        name: 'Bữa cơm',
        scene: ['Người Nepal cũng chào nhau bằng câu "Ăn cơm chưa?" - **khānā khānubhayo?**, y như người Việt. Bài này có 4 từ về bữa ăn.'],
        words: ['khana', 'bhat', 'pani', 'ciya'],
        builds: [
          { line: ['पानी दिनुहोस्।', 'pānī dinuhos.', 'Cho tôi xin nước.'], tiles: [['पानी', 'pānī'], ['दिनुहोस्', 'dinuhos']], extra: [['चिया', 'ciyā']] },
          { line: ['दुई चिया', 'dui ciyā', 'Hai trà sữa'], tiles: [['दुई', 'dui'], ['चिया', 'ciyā']], extra: [['तीन', 'tīn']] },
        ],
        dialogue: [
          ['खाना खानुभयो?', 'khānā khānubhayo?', 'Em ăn cơm chưa?', 'Sita', F],
          ['खाएँ, दिदी।', 'khāẽ, didī.', 'Em ăn rồi, chị ạ.', 'Lan', F],
          ['चिया?', 'ciyā?', 'Uống trà nhé?', 'Sita', F],
          ['हजुर, धन्यवाद!', 'hajur, dhanyavād!', 'Vâng, cảm ơn chị!', 'Lan', F],
        ],
        askLine: 0,
        culture: { title: 'Dāl bhāt hai lần mỗi ngày', text: 'Bữa chính là **dāl bhāt**: cơm, súp đậu lăng, rau và dưa. Nhiều gia đình ăn món này cả bữa sáng muộn và bữa tối.' },
      },
      {
        slug: 'no-roi',
        name: 'No rồi',
        scene: ['Chủ nhà Nepal sẽ múc thêm cơm mỗi khi đĩa của bạn vơi. Bài này dạy khen ngon, xin ít, và từ chối lịch sự.'],
        words: ['mitho', 'piro', 'pugyo', 'alikati'],
        builds: [
          { line: ['खाना मीठो छ।', 'khānā mīṭho cha.', 'Đồ ăn ngon.'], tiles: [['खाना', 'khānā'], ['मीठो', 'mīṭho'], ['छ', 'cha']], extra: [['पिरो', 'piro']] },
          { line: ['पुग्यो, धन्यवाद।', 'pugyo, dhanyavād.', 'Đủ rồi, cảm ơn.'], tiles: [['पुग्यो', 'pugyo'], ['धन्यवाद', 'dhanyavād']], extra: [['अलिकति', 'alikati']] },
        ],
        dialogue: [
          ['खाना मीठो छ?', 'khānā mīṭho cha?', 'Đồ ăn có ngon không?', 'Chủ nhà', F],
          ['धेरै मीठो छ!', 'dherai mīṭho cha!', 'Ngon lắm ạ!', 'Lan', F],
          ['अलिकति भात?', 'alikati bhāt?', 'Thêm chút cơm nhé?', 'Chủ nhà', F],
          ['अलिकति मात्र।', 'alikati mātra.', 'Chỉ một chút thôi ạ.', 'Lan', F],
          ['पुग्यो, पुग्यो! धन्यवाद।', 'pugyo, pugyo! dhanyavād.', 'Đủ rồi ạ! Cảm ơn ạ.', 'Lan', F],
        ],
        askLine: 3,
        culture: { title: 'Tay phải và juṭho', text: 'Ăn, đưa và nhận đồ bằng tay phải. Thứ gì đã chạm vào miệng ai đó là **juṭho**: đừng mời người khác đồ ăn dở, và uống bình chung thì rót từ trên cao, không chạm môi.' },
      },
      {
        slug: 'on-tap-an-uong',
        name: 'Ôn tập: Ăn uống',
        scene: ['Bài ôn tập, không có từ mới. Một bữa tối ở nhà đồng nghiệp.'],
        words: [],
        review: ['khana', 'bhat', 'pani', 'ciya', 'mitho', 'piro', 'pugyo', 'alikati'],
        builds: [
          { line: ['अलिकति मात्र।', 'alikati mātra.', 'Chỉ một chút thôi.'], tiles: [['अलिकति', 'alikati'], ['मात्र', 'mātra']], extra: [['पुग्यो', 'pugyo']] },
          { line: ['पिरो छ!', 'piro cha!', 'Cay quá!'], tiles: [['पिरो', 'piro'], ['छ', 'cha']], extra: [['मीठो', 'mīṭho']] },
        ],
        dialogue: [
          ['खाना खानुभयो?', 'khānā khānubhayo?', 'Ăn cơm chưa em?', 'Chủ nhà', F],
          ['अहिले खान्छु!', 'ahile khānchu!', 'Em ăn bây giờ đây ạ!', 'Lan', F],
          ['पिरो छ?', 'piro cha?', 'Có cay không?', 'Chủ nhà', F],
          ['अलिकति पिरो, तर मीठो छ!', 'alikati piro, tara mīṭho cha!', 'Hơi cay, nhưng ngon ạ!', 'Lan', F],
          ['पुग्यो, धन्यवाद।', 'pugyo, dhanyavād.', 'Đủ rồi ạ, cảm ơn ạ.', 'Lan', F],
        ],
        askLine: 3,
        culture: { title: 'Cởi giày, hỏi trước khi vào bếp', text: 'Cởi giày trước khi vào nhà. Với nhiều gia đình theo đạo Hindu, bếp là nơi thiêng: đừng vào nếu chưa được mời.' },
      },
    ],
  },
  {
    name: 'Nơi làm việc',
    lessons: [
      {
        slug: 'khong-hieu',
        name: 'Tôi không hiểu',
        scene: ['Người ta sẽ nói nhanh hơn bạn nghe kịp. Bài này dạy những câu cứu nguy: "tôi không hiểu", "nói lại giúp", "nói chậm thôi".'],
        words: ['bujhe', 'bujhina', 'pheri', 'bistarai'],
        builds: [
          { line: ['फेरि भन्नुहोस्।', 'pheri bhannuhos.', 'Xin nói lại.'], tiles: [['फेरि', 'pheri'], ['भन्नुहोस्', 'bhannuhos']], extra: [['बिस्तारै', 'bistārai']] },
          { line: ['बिस्तारै बोल्नुहोस्।', 'bistārai bolnuhos.', 'Xin nói chậm.'], tiles: [['बिस्तारै', 'bistārai'], ['बोल्नुहोस्', 'bolnuhos']], extra: [['फेरि', 'pheri']] },
        ],
        dialogue: [
          ['लान!', 'Lān!', 'Lan!', 'Sếp', M],
          ['हजुर?', 'hajur?', 'Dạ?', 'Lan', F],
          ['तपाईंको काम ठिक छ?', 'tapāī̃ko kām ṭhik cha?', 'Công việc của em ổn chứ?', 'Sếp', M],
          ['बुझिनँ। फेरि भन्नुहोस्।', 'bujhinã. pheri bhannuhos.', 'Em không hiểu. Anh nói lại giúp em.', 'Lan', F],
          ['काम… ठिक… छ?', 'kām… ṭhik… cha?', 'Công việc… ổn… chứ?', 'Sếp', M],
          ['बुझेँ! ठिक छ, धन्यवाद।', 'bujhẽ! ṭhik cha, dhanyavād.', 'Em hiểu rồi! Ổn ạ, cảm ơn anh.', 'Lan', F],
        ],
        askLine: 3,
        culture: { title: 'Lắc đầu nghiêng', text: 'Người Nepal hay nghiêng đầu qua lại khi nghe: thường là "ừ, tôi đang nghe", không phải "không". Khi cần chắc chắn, hỏi lại bằng lời.' },
      },
      {
        slug: 'lich-hop',
        name: 'Lịch họp',
        scene: ['Hôm nay hay ngày mai? Họp hay không họp? Bài này có 4 từ để hiểu lịch làm việc. Câu phủ định của "cha" là **chaina** (không có).'],
        words: ['aja', 'bholi', 'baithak', 'ekchin'],
        builds: [
          { line: ['भोलि बैठक छ।', 'bholi baiṭhak cha.', 'Mai có họp.'], tiles: [['भोलि', 'bholi'], ['बैठक', 'baiṭhak'], ['छ', 'cha']], extra: [['आज', 'āja']] },
          { line: ['एकछिन पर्खनुहोस्।', 'ekchin parkhanuhos.', 'Xin chờ một lát.'], tiles: [['एकछिन', 'ekchin'], ['पर्खनुहोस्', 'parkhanuhos']], extra: [['फेरि', 'pheri']] },
        ],
        dialogue: [
          ['आज बैठक छ?', 'āja baiṭhak cha?', 'Hôm nay có họp không?', 'Lan', F],
          ['आज छैन। भोलि बैठक छ।', 'āja chaina. bholi baiṭhak cha.', 'Hôm nay không. Mai có họp.', 'Sếp', M],
          ['भोलि कति बजे?', 'bholi kati baje?', 'Mai mấy giờ ạ?', 'Lan', F],
          ['एकछिन पर्खनुहोस्… दस बजे।', 'ekchin parkhanuhos… das baje.', 'Chờ một lát… mười giờ.', 'Sếp', M],
          ['बुझेँ, धन्यवाद!', 'bujhẽ, dhanyavād!', 'Em hiểu rồi, cảm ơn anh!', 'Lan', F],
        ],
        askLine: 1,
        culture: { title: 'Lịch Bikram Sambat', text: 'Giấy tờ ở Nepal ghi ngày theo lịch Bikram Sambat, đi trước dương lịch khoảng 56 năm 8 tháng: cuối năm 2026 là năm 2083. Ngày nghỉ hằng tuần chính là thứ Bảy.' },
      },
      {
        slug: 'on-tap-cuoi-khoa',
        name: 'Ôn tập cuối khoá',
        scene: ['Bài cuối, không có từ mới. Từ của cả khoá quay lại một lần nữa.'],
        words: [],
        review: ['bujhe', 'bujhina', 'pheri', 'bistarai', 'aja', 'bholi', 'baithak', 'ekchin', 'hajur', 'dhanyavad', 'kati', 'pugyo', 'mitho', 'roknuhos', 'kaha', 'nam'],
        builds: [
          { line: ['आज बैठक छैन।', 'āja baiṭhak chaina.', 'Hôm nay không họp.'], tiles: [['आज', 'āja'], ['बैठक', 'baiṭhak'], ['छैन', 'chaina']], extra: [['छ', 'cha']] },
          { line: ['बुझिनँ, फेरि भन्नुहोस्।', 'bujhinã, pheri bhannuhos.', 'Tôi không hiểu, xin nói lại.'], tiles: [['बुझिनँ', 'bujhinã'], ['फेरि', 'pheri'], ['भन्नुहोस्', 'bhannuhos']], extra: [['बुझेँ', 'bujhẽ']] },
        ],
        dialogue: [
          ['लान!', 'Lān!', 'Lan!', 'Sếp', M],
          ['हजुर?', 'hajur?', 'Dạ?', 'Lan', F],
          ['भोलि बैठक छ।', 'bholi baiṭhak cha.', 'Mai có họp.', 'Sếp', M],
          ['बुझिनँ। बिस्तारै बोल्नुहोस्।', 'bujhinã. bistārai bolnuhos.', 'Em không hiểu. Anh nói chậm giúp em.', 'Lan', F],
          ['भोलि… बैठक… छ।', 'bholi… baiṭhak… cha.', 'Mai… có… họp.', 'Sếp', M],
          ['बुझेँ! धन्यवाद।', 'bujhẽ! dhanyavād.', 'Em hiểu rồi! Cảm ơn anh.', 'Lan', F],
        ],
        askLine: 2,
        culture: { title: 'Dashain và Tihar', text: 'Mùa thu có hai lễ lớn nhất là Dashain và Tihar; nhiều nơi nghỉ cả tuần, giống Tết ở Việt Nam. Ngày lễ đổi theo lịch Bikram Sambat mỗi năm.' },
      },
    ],
  },
];

// ─── Bộ dựng ──────────────────────────────────────────────────────────────────

export type AudioUrl = (say: string, voice: Voice) => string;

/** Mọi câu cần đọc trong khoá (để tts.ts tạo âm thanh). */
export function allUtterances(): { say: string; voice: Voice }[] {
  const out = new Map<string, { say: string; voice: Voice }>();
  const add = (say: string, voice: Voice) => out.set(`${voice}|${say}`, { say, voice });
  for (const w of Object.values(W)) add(w.say ?? w.ne, F);
  for (const level of LEVELS) {
    for (const l of level.lessons) {
      for (const b of l.builds) add(b.line[0], F);
      for (const d of l.dialogue) add(d[0], d[4] ?? F);
    }
  }
  return [...out.values()];
}

/** PRNG có hạt giống: cùng bài thì cùng kết quả mỗi lần seed. */
function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const BREAK: ContentBlock = { type: 'step-break' };

export interface BuiltLesson {
  slug: string;
  name: string;
  blocks: ContentBlock[];
}

export interface BuiltLevel {
  name: string;
  lessons: BuiltLesson[];
}

export function buildCourse(audio: AudioUrl): BuiltLevel[] {
  const known: string[] = [];
  return LEVELS.map((level) => ({
    name: level.name,
    lessons: level.lessons.map((spec) => {
      const blocks = buildLesson(spec, known, audio);
      known.push(...spec.words);
      return { slug: spec.slug, name: spec.name, blocks };
    }),
  }));
}

function buildLesson(spec: LessonSpec, known: string[], audio: AudioUrl): ContentBlock[] {
  const rand = rng(spec.slug);
  const blocks: ContentBlock[] = [];
  const step = (...b: ContentBlock[]) => {
    if (blocks.length) blocks.push(BREAK);
    blocks.push(...b);
  };
  let n = 0;
  const id = (p: string) => `${p}${++n}`;

  const wordClip = (key: string, cid = key): ListenClip => {
    const w = W[key];
    if (!w) throw new Error(`${spec.slug}: không có từ "${key}"`);
    return { id: cid, audio: audio(w.say ?? w.ne, F), text: w.ne, roman: w.roman, meaning: w.vi };
  };
  const lineClip = (line: Line, cid: string): ListenClip => ({
    id: cid,
    audio: audio(line[0], line[4] ?? F),
    text: line[0],
    roman: line[1],
    meaning: line[2],
    ...(line[3] ? { speaker: line[3] } : {}),
  });

  /** Đáp án nhiễu cho từ `key`: ưu tiên từ cùng bài/ôn tập, rồi tới từ đã học. */
  const distractors = (key: string, pool: string[], count: number): string[] => {
    const w = W[key];
    const banned = new Set([key, ...(w.avoid ?? [])]);
    const meanings = new Set([w.vi]);
    const out: string[] = [];
    // Thiếu từ đã học (bài đầu) thì lấy thêm từ khác trong khoá: nghĩa tiếng Việt
    // của chúng vẫn là đáp án nhiễu hợp lệ.
    const rest = Object.keys(W).filter((k) => !pool.includes(k));
    for (const k of [...shuffle(pool, rand), ...shuffle(rest, rand)]) {
      if (out.length >= count) break;
      if (banned.has(k) || meanings.has(W[k].vi) || (W[k].avoid ?? []).includes(key)) continue;
      out.push(k);
      meanings.add(W[k].vi);
    }
    return out;
  };

  const pickMeaning = (key: string, pool: string[]): ListenBlock => {
    const wrong = distractors(key, pool, 3);
    return {
      type: 'listen',
      mode: 'pick-meaning',
      clips: [wordClip(key, 'c')],
      options: [
        { id: 'o1', text: W[key].vi, isCorrect: true },
        ...wrong.map((k, i) => ({ id: `o${i + 2}`, text: W[k].vi, isCorrect: false })),
      ],
    };
  };

  const pickAudio = (key: string, pool: string[]): ListenBlock => {
    const others = distractors(key, pool, 2);
    return {
      type: 'listen',
      mode: 'pick-audio',
      clips: [key, ...others].map((k) => wordClip(k)),
      answerId: key,
    };
  };

  const match = (keys: string[]): ListenBlock => ({
    type: 'listen',
    mode: 'match',
    clips: keys.map((k) => wordClip(k)),
  });

  const build = (b: BuildSpec): ListenBlock => {
    const tiles = [...b.tiles, ...b.extra].map(([text, roman], i) => ({ id: `t${i + 1}`, text, roman }));
    return {
      type: 'listen',
      mode: 'build',
      clips: [lineClip(b.line, 'c')],
      tiles,
      order: b.tiles.map((_, i) => `t${i + 1}`),
    };
  };

  // 1. Tình huống
  step({ type: 'text', paragraphs: spec.scene });

  const lessonWords = spec.review ?? spec.words;
  const pool = [...new Set([...lessonWords, ...known])];

  if (!spec.review) {
    // 2. Từng từ: giới thiệu → nghe chọn nghĩa. Sau từ thứ 2: nối 2 từ mới + 2 từ cũ.
    spec.words.forEach((key, i) => {
      const intro: ListenBlock = { type: 'listen', mode: 'intro', clips: [wordClip(key, 'c')] };
      if (W[key].note) intro.prompt = W[key].note;
      step(intro);
      step(pickMeaning(key, pool));
      if (i === 1) {
        // Chỉ từ đã học thật (bài đầu tiên thì chưa có: nối 2 từ mới).
        const fresh = [spec.words[0], spec.words[1]];
        const old: string[] = [];
        for (const k of shuffle(known, rand)) {
          if (old.length >= 2) break;
          const clash = [...fresh, ...old].some((o) => W[o].vi === W[k].vi || (W[o].avoid ?? []).includes(k) || (W[k].avoid ?? []).includes(o));
          if (!clash) old.push(k);
        }
        step(match(shuffle([...fresh, ...old], rand)));
      }
    });
    // 3. Nghĩa → chọn đoạn nghe, 2 lần
    step(pickAudio(spec.words[2], spec.words));
    step(pickAudio(spec.words[0], spec.words));
    // 4. Nối cả 4-5 từ mới
    step(match(shuffle(spec.words.slice(0, 5), rand)));
  } else {
    // Ôn tập: nghe chọn nghĩa ×4, chọn đoạn ×3, nối 2 lượt
    const order = shuffle(lessonWords, rand);
    order.slice(0, 4).forEach((k) => step(pickMeaning(k, pool)));
    order.slice(4, 7).forEach((k) => step(pickAudio(k, lessonWords)));
    const rest = shuffle(lessonWords, rand);
    const pickDistinct = (from: string[], count: number) => {
      const out: string[] = [];
      for (const k of from) {
        if (out.length >= count) break;
        if (out.some((o) => W[o].vi === W[k].vi || (W[o].avoid ?? []).includes(k) || (W[k].avoid ?? []).includes(o))) continue;
        out.push(k);
      }
      return out;
    };
    step(match(pickDistinct(rest, 4)));
    step(match(pickDistinct(rest.slice(4).concat(rest.slice(0, 4)), 4)));
  }

  // 5. Ghép câu
  for (const b of spec.builds) step(build(b));

  // 6. Hội thoại
  const lines = spec.dialogue.map((d, i) => lineClip(d, `l${i + 1}`));
  step({ type: 'listen', mode: 'dialogue', clips: lines });

  // 7. Câu hỏi hiểu: nghe lại một câu, chọn nghĩa
  const asked = spec.dialogue[spec.askLine];
  const otherMeanings = shuffle(
    LEVELS.flatMap((lv) => lv.lessons.flatMap((l) => l.dialogue.map((d) => d[2]))).filter((m) => m !== asked[2]),
    rand
  );
  const wrongMeanings = [...new Set(otherMeanings)].slice(0, 3);
  step({
    type: 'listen',
    mode: 'pick-meaning',
    title: 'Câu này nghĩa là gì?',
    prompt: 'Nghe lại một câu trong hội thoại rồi chọn nghĩa đúng.',
    clips: [lineClip(asked, 'c')],
    options: [
      { id: id('q'), text: asked[2], isCorrect: true },
      ...wrongMeanings.map((m) => ({ id: id('q'), text: m, isCorrect: false })),
    ],
  });

  // 8-9. Văn hoá, tóm tắt
  step(
    { type: 'callout', variant: 'info', title: spec.culture.title, text: spec.culture.text },
    {
      type: 'callout',
      variant: 'success',
      title: spec.review ? 'Đã ôn xong' : 'Từ mới của bài',
      text: spec.review
        ? `Bạn vừa ôn ${lessonWords.length} từ. Nghe lại bài nào còn chưa chắc trước khi sang phần tiếp.`
        : spec.words.map((k) => `**${W[k].roman}** (${W[k].ne}) - ${W[k].vi}`).join('; ') + '.',
    }
  );

  return blocks;
}
