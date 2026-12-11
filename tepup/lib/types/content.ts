// Content types shared between data layer and UI
import type { CustomBlockInstance } from './custom-block';

export interface TextBlock {
  type: 'text';
  title?: string;
  paragraphs: string[];
  /** Rich inline HTML produced by the Notion-style editor. When present, learner
   *  rendering prefers this over `paragraphs` (which is kept for backward compat). */
  html?: string;
}

export interface ImageBlock {
  type: 'image';
  src: string;
  /** Mô tả ảnh cho trình đọc màn hình. Rỗng (và không `decorative`) = chưa viết:
   *  khi hiển thị sẽ dùng `caption`, không bao giờ dùng tên tệp. */
  alt: string;
  caption?: string;
  /** Tác giả chủ động đánh dấu ảnh trang trí: hiển thị `alt=""` và không cảnh báo. */
  decorative?: boolean;
}

export interface CalloutBlock {
  type: 'callout';
  icon?: string;
  title?: string;
  text: string;
  variant?: 'info' | 'warning' | 'success';
}

export interface QuestionBlock {
  type: 'question';
  question: string;
  /**
   * 'single' = one right answer (radio), 'multiple' = several (checkbox).
   * Optional, and absent means 'single', so every quiz authored before the mode
   * existed keeps behaving exactly as it did.
   */
  mode?: 'single' | 'multiple';
  options: {
    id: string;
    text: string;
    isCorrect: boolean;
  }[];
  explanation?: string;
}

export interface LibraryDocumentBlock {
  type: 'library-document';
  mode?: 'reference' | 'inline'; // Optional for backward compatibility
  // Reference mode fields
  documentId?: string;
  documentSlug?: string; // Used in static files, resolved to documentId during migration
  // Inline mode fields (all optional for reference mode)
  title?: string;
  description?: string;
  category?: string;
  estimatedReadTime?: string;
  documentContent?: {
    sections: {
      heading?: string;
      paragraphs: string[];
    }[];
    relatedConcepts?: string[];
    furtherReading?: string[];
  };
}

// === NHÓM A: Công cụ tính toán ===

export interface CalculatorBlock {
  type: 'calculator';
  title?: string;
  description?: string;
  calculatorType: 'tax' | 'compound-interest' | 'inflation' | 'custom';
  inputs: {
    id: string;
    label: string;
    type: 'number' | 'select';
    unit?: string;
    defaultValue: number;
    min?: number;
    max?: number;
    step?: number;
    options?: { value: number; label: string }[];
  }[];
  formula: string;
  outputs: {
    id: string;
    label: string;
    unit?: string;
    formula: string;
    highlight?: boolean;
  }[];
  presets?: {
    label: string;
    values: Record<string, number>;
  }[];
  insight?: string;
}

export interface SliderSimulatorBlock {
  type: 'slider-simulator';
  title?: string;
  description?: string;
  sliders: {
    id: string;
    label: string;
    min: number;
    max: number;
    step: number;
    defaultValue: number;
    unit?: string;
  }[];
  outputs: {
    id: string;
    label: string;
    formula: string;
    unit?: string;
    format?: 'number' | 'percent' | 'currency';
  }[];
  chart?: {
    type: 'bar';
    bars: {
      label: string;
      formula: string;
      color?: string;
    }[];
  };
  breakpoints?: {
    condition: string;
    message: string;
    variant: 'info' | 'warning' | 'success';
  }[];
}

export interface BudgetAllocatorBlock {
  type: 'budget-allocator';
  title?: string;
  description?: string;
  totalBudget: number;
  unit?: string;
  categories: {
    id: string;
    label: string;
    icon?: string;
    color: string;
    defaultValue: number;
    minValue?: number;
    description?: string;
  }[];
  outcomes: {
    condition: string;
    title: string;
    description: string;
    variant: 'good' | 'neutral' | 'bad';
  }[];
  comparison?: {
    label: string;
    values: Record<string, number>;
  };
}

// === NHÓM B: Tư duy phản biện ===

export interface BiasDetectorBlock {
  type: 'bias-detector';
  title?: string;
  instruction: string;
  /**
   * 'marked' (mặc định, như block cũ): các cụm trong `segments` được tô sẵn, người học
   * phân loại từng cụm. 'find': không tô gì; đoạn văn được tách thành câu
   * (`splitSentences`), người học tự bấm vào câu mình cho là có lỗi. Câu chứa một cụm
   * trong `segments` là câu có lỗi; câu khác bị chọn là "bắt nhầm".
   */
  mode?: 'marked' | 'find';
  article: {
    /** Xuống dòng (`\n`) được giữ khi hiển thị. */
    text: string;
    source?: string;
  };
  segments: {
    id: string;
    text: string;
    startIndex: number;
    /** id trong `biasOptions`, hoặc `'none'` (NO_BIAS) cho cụm nhiễu không có lỗi (chế độ 'marked'). */
    biasType: string;
    explanation: string;
  }[];
  biasOptions: { id: string; label: string }[];
}

/**
 * Soi thiên kiến trên một hình: tác giả khoanh các vùng ứng viên (toạ độ % của ảnh),
 * gồm cả vùng không có lỗi (`biasType: 'none'`). Người học chạm vào vùng rồi chọn loại
 * thiên kiến. 'marked': vùng hiện viền đánh số, phải xét hết; 'find': vùng ẩn, người học
 * tự tìm (bàn phím vẫn Tab qua mọi vùng, kể cả vùng nhiễu, nên không lộ đáp án).
 */
export interface ImageBiasDetectorBlock {
  type: 'image-bias-detector';
  title?: string;
  instruction: string;
  mode?: 'marked' | 'find';
  image: {
    src: string;
    /** Mô tả cả hình cho trình đọc màn hình. */
    alt: string;
    caption?: string;
  };
  regions: {
    id: string;
    /** Tên ngắn của phần hình, là tên đọc lên của vùng (VD "Giá gạch 890.000đ"). */
    label: string;
    /** Toạ độ góc trên trái và kích thước, tính bằng % chiều rộng/cao của ảnh (0-100). */
    x: number;
    y: number;
    w: number;
    h: number;
    biasType: string;
    explanation: string;
  }[];
  biasOptions: { id: string; label: string }[];
}

/**
 * Chẩn đoán theo nhánh: mỗi tình huống, người học đi từ gốc của một cây quyết định
 * (`nodes`, bắt đầu ở `rootId`) xuống tới lá, rồi (tuỳ chọn) chọn đáp án cuối
 * (`final`, VD cách tự vệ). Chọn sai ở bước nào thì thử lại ở bước đó. Cây do tác giả
 * định nghĩa, nên mỗi chương dùng Bước 0 của mình.
 */
export interface BranchDiagnosisBlock {
  type: 'branch-diagnosis';
  title?: string;
  instruction?: string;
  rootId: string;
  nodes: {
    id: string;
    question: string;
    /** `next`: id của nút tiếp theo; bỏ trống = lá (hết cây). */
    choices: { id: string; label: string; next?: string }[];
  }[];
  /** Bước cuối sau khi tới lá, dùng chung cho mọi tình huống. */
  final?: {
    question: string;
    options: { id: string; label: string }[];
  };
  cases: {
    id: string;
    /** Tình huống, markdown inline. */
    text: string;
    /** Đường đúng từ gốc: mỗi bước là một lựa chọn của nút đang đứng, kèm giải thích. */
    steps: { choiceId: string; explanation: string }[];
    /** Bắt buộc khi block có `final`. */
    finalAnswer?: { optionId: string; explanation: string };
  }[];
}

export interface PerspectiveSwitchBlock {
  type: 'perspective-switch';
  title?: string;
  event: string;
  perspectives: {
    id: string;
    role: string;
    icon?: string;
    narrative: string;
  }[];
  question: {
    text: string;
    options: { id: string; text: string; isCorrect: boolean }[];
    explanation: string;
  };
}

// === NHÓM C: Mini-game / Puzzle ===

export interface HotColdGuessBlock {
  type: 'hot-cold-guess';
  title?: string;
  question: string;
  answer: number;
  unit: string;
  tolerance: number;
  hints: string[];
  context: string;
}

/**
 * Tìm quy luật bí mật của một bộ ba số (kiểu thí nghiệm 2-4-6 của Wason).
 * Người học tự nhập bộ ba, block trả lời "Đúng"/"Không đúng" theo `rule`, rồi
 * người học chọn quy luật trong `options` (đúng 1 lựa chọn đúng).
 */
export interface RuleDiscoveryBlock {
  type: 'rule-discovery';
  title?: string;
  /** Luật chơi, markdown inline; bỏ trống thì dùng lời mặc định. */
  instruction?: string;
  /** Bộ ba mẫu, hiện sẵn là "Đúng". Phải thoả `rule`. */
  example: [number, number, number];
  /** Điều kiện theo biến `a`, `b`, `c`, chạy qua `lib/security/safe-expr.ts`. Vd. `a < b && b < c`. */
  rule: string;
  /** Câu hỏi khi người học chốt quy luật. */
  question: string;
  options: { id: string; text: string; isCorrect: boolean }[];
  /** Lời giải, hiện sau khi chốt. */
  explanation: string;
}

/**
 * Đám đông tỉ lệ nền: một lưới 1.000 hình nhỏ chia theo tỉ lệ dân số thật của các nhóm
 * (`population`). Người học chỉnh "% mỗi nhóm khớp mô tả" và bật lọc "Chỉ giữ người khớp
 * mô tả" để thấy trong những người khớp, nhóm nào thật sự đông hơn (thiên kiến đại diện,
 * tỉ lệ nền). Số người khớp và khả năng thuộc `targetGroupId` tính từ `population` thật,
 * không tính từ số chấm.
 */
export interface BaseRateCrowdBlock {
  type: 'base-rate-crowd';
  title?: string;
  /** Hướng dẫn, markdown inline; bỏ trống thì dùng lời mặc định. */
  instruction?: string;
  /** Người được mô tả, dùng trong câu kết quả ("Khả năng anh Nam là …"). Bỏ trống: "người được mô tả". */
  subject?: string;
  /** Mô tả "giống khuôn mẫu", markdown inline. */
  description: string;
  /** 2-4 nhóm. `population`: số người thật; `matchPercent`: % mặc định của nhóm khớp mô tả (0-100). */
  groups: { id: string; label: string; population: number; matchPercent: number; color?: BaseRateCrowdColor }[];
  /** Nhóm mà mô tả "giống" (thường là nhóm nhỏ). Phải là id của một nhóm. */
  targetGroupId: string;
  /** Lời chốt, markdown inline; hiện sau khi bật lọc. */
  insight?: string;
}

export type BaseRateCrowdColor = 'sky' | 'amber' | 'emerald' | 'violet';

// === NHÓM D: Ghép nối / Ghi nhớ / Phân loại ===

/** Nối mỗi mục cột trái với đúng một mục cột phải. Luôn cân 1-1. */
export interface PairMatchBlock {
  type: 'pair-match';
  title?: string;
  instruction?: string;
  pairs: { id: string; left: string; right: string }[];
}

/** Một mặt thẻ: text hoặc ảnh, loại trừ nhau. */
export type FlipCardFace =
  | { kind: 'text'; text: string }
  | { kind: 'image'; src: string; alt?: string };

export interface FlipCardBlock {
  type: 'flip-card';
  title?: string;
  instruction?: string;
  cards: { id: string; front: FlipCardFace; back: FlipCardFace }[];
}

/** Xếp mỗi item vào đúng rổ của nó. `bucketId` phải trỏ tới một bucket đang tồn tại. */
export interface SortBucketBlock {
  type: 'sort-bucket';
  title?: string;
  instruction?: string;
  buckets: { id: string; label: string }[];
  items: { id: string; text: string; bucketId: string }[];
}

// === NHÓM E: Luyện nghe (ngoại ngữ) ===

/** Một đoạn âm thanh và chữ của nó. `audio` phải qua `isAllowedMediaUrl`. */
export interface ListenClip {
  id: string;
  /** URL tệp âm thanh (mp3), cùng allowlist với ảnh. */
  audio: string;
  /** Chữ gốc (vd. Devanagari). Chỉ hiện sau khi trả lời, hoặc khi người học bấm "Hiện chữ". */
  text: string;
  /** Phiên âm La-tinh. */
  roman?: string;
  /** Nghĩa tiếng Việt. Bắt buộc với `match` và với clip đáp án của `pick-audio`. */
  meaning?: string;
  /** Tên người nói (chế độ `dialogue`). */
  speaker?: string;
}

export type ListenMode = 'intro' | 'pick-meaning' | 'pick-audio' | 'match' | 'build' | 'dialogue';

/**
 * Luyện nghe kiểu Duolingo, một block nhiều chế độ:
 * - `intro`: giới thiệu một từ (1 clip). Xong khi đã nghe.
 * - `pick-meaning`: nghe 1 clip, chọn nghĩa trong `options` (đúng 1 lựa chọn đúng).
 * - `pick-audio`: thấy nghĩa của clip `answerId`, nghe 2-4 clip, chọn clip đúng.
 * - `match`: nối 2-6 clip với nghĩa của chúng.
 * - `build`: nghe 1 clip, bấm các ô `tiles` theo thứ tự `order` (ô thừa là ô nhiễu).
 * - `dialogue`: nghe lần lượt các clip; chữ và nghĩa ẩn sau nút.
 * Mọi chế độ có nút nghe chậm, và nút "Hiện chữ" cho người không nghe được.
 */
export interface ListenBlock {
  type: 'listen';
  mode: ListenMode;
  title?: string;
  /** Lời dẫn, markdown inline; bỏ trống thì dùng lời mặc định của chế độ. */
  prompt?: string;
  clips: ListenClip[];
  /** `pick-meaning`. */
  options?: { id: string; text: string; isCorrect: boolean }[];
  /** `pick-audio`: id của clip đúng. */
  answerId?: string;
  /** `build`: các ô chữ. */
  tiles?: { id: string; text: string; roman?: string }[];
  /** `build`: id các ô theo thứ tự đúng. */
  order?: string[];
}

// === Native rich-text blocks (backed by BlockNote in the editor) ===

export interface HeadingBlock {
  type: 'heading';
  level: 1 | 2 | 3;
  /** Rich inline HTML */
  html: string;
}

export interface QuoteBlock {
  type: 'quote';
  /** Rich inline HTML */
  html: string;
}

export interface CodeBlock {
  type: 'code';
  language?: string;
  code: string;
}

/** A single list item; `children` allows nested lists (Notion-style). */
export interface ListItem {
  /** Rich inline HTML for the item */
  html: string;
  children?: ListItem[];
}

export interface BulletListBlock {
  type: 'bullet-list';
  items: ListItem[];
}

export interface NumberedListBlock {
  type: 'numbered-list';
  items: ListItem[];
}

export interface CheckListItem {
  html: string;
  checked: boolean;
  children?: CheckListItem[];
}

export interface CheckListBlock {
  type: 'check-list';
  items: CheckListItem[];
}

export interface ToggleBlock {
  type: 'toggle';
  /** Rich inline HTML for the toggle summary/title */
  html: string;
  /** Nested content revealed when the toggle is open */
  children: ContentBlock[];
}

export interface TableBlock {
  type: 'table';
  /** Rows of cells; each cell is rich inline HTML. First row may be a header. */
  rows: string[][];
  headerRow?: boolean;
}

export interface VideoBlock {
  type: 'video';
  url: string;
  caption?: string;
  /** Phụ đề WebVTT (.vtt), cùng allowlist với `url`. */
  captionsUrl?: string;
  /** Bản ghi lời (văn bản thuần), hiện dưới trình phát. */
  transcript?: string;
}

export interface AudioBlock {
  type: 'audio';
  url: string;
  caption?: string;
  /** Phụ đề WebVTT (.vtt), cùng allowlist với `url`. */
  captionsUrl?: string;
  /** Bản ghi lời (văn bản thuần), hiện dưới trình phát. */
  transcript?: string;
}

export interface FileBlock {
  type: 'file';
  url: string;
  name?: string;
  caption?: string;
}

/** Reveal-group boundary. Blocks between two step-breaks are revealed together
 *  on the learner side. A lesson with zero step-breaks falls back to the legacy
 *  one-block-per-click reveal. */
export interface StepBreakBlock {
  type: 'step-break';
  label?: string;
}

/**
 * Màu dùng trong biểu đồ và sân khấu thí nghiệm. Là tên dải màu Tailwind; component vẽ bằng
 * `var(--color-<tên>-600)` nên chế độ tối tự đổi (app/reader.css). Không có các sắc mà
 * BlockShell dùng làm màu nhấn (indigo, violet, purple, sky, cyan, fuchsia, pink): trong trang
 * học giấy, những sắc đó bị trỏ về màu đỏ của thiết kế.
 */
export const CHART_COLORS = ['blue', 'amber', 'emerald', 'rose', 'orange', 'teal', 'red', 'lime', 'yellow', 'slate'] as const;
export type ChartColor = (typeof CHART_COLORS)[number];

export interface ChartAxis {
  label?: string;
  min?: number;
  max?: number;
  /** Đơn vị ghi sau số, vd. "%", "ly". */
  unit?: string;
}

export interface ChartSeries {
  name: string;
  kind: 'bar' | 'line' | 'area' | 'scatter';
  /** bar/line/area: một số cho mỗi `categories[i]` (null = thiếu). scatter: các điểm (x, y). */
  data: (number | null)[] | { x: number; y: number }[];
  color: ChartColor;
  /** Trục bên phải (trục phụ). Mặc định trục trái. */
  axis?: 'left' | 'right';
  /** Các dãy cột cùng `stack` thì chồng lên nhau. */
  stack?: string;
}

/**
 * Biểu đồ dữ liệu (Recharts). `cartesian`: cột/đường/miền/phân tán, kết hợp được, có trục phụ.
 * `pie`: tròn hoặc vành khuyên (`donut`). Chữ là markdown inline.
 */
export interface ChartBlock {
  type: 'chart';
  title?: string;
  caption?: string;
  variant: 'cartesian' | 'pie';
  /** Cột ngang. Chỉ cho cartesian. */
  orientation?: 'vertical' | 'horizontal';
  categories?: string[];
  series?: ChartSeries[];
  axes?: { left?: ChartAxis; right?: ChartAxis; x?: { label?: string; unit?: string } };
  /** pie: 1-4 hình tròn đặt cạnh nhau (vd. ba tỉ lệ khác gốc). Vành khuyên thì giữa hình ghi % của lát đầu. */
  pies?: { label?: string; slices: { label: string; value: number; color: ChartColor }[] }[];
  donut?: boolean;
  /** Dòng nguồn dưới biểu đồ, markdown inline (cho phép /tv/). */
  source?: string;
}

export const STICK_POSES = ['stand', 'raise-hand', 'point', 'talk', 'think', 'shrug', 'head-down', 'sit', 'write', 'wave'] as const;
export type StickPose = (typeof STICK_POSES)[number];
export const STICK_MOODS = ['neutral', 'happy', 'worried', 'surprised', 'awkward', 'sad'] as const;
export type StickMood = (typeof STICK_MOODS)[number];

/** Thuộc tính một diễn viên có thể đổi giữa các bước (mọi số theo hệ toạ độ của sân khấu). */
export interface ExperimentActorProps {
  x?: number;
  y?: number;
  scale?: number;
  rotate?: number;
  opacity?: number;
  /** Màu nét/chữ; 'ink' = màu chữ chính. */
  color?: ChartColor | 'ink';
  /** Màu nền (rect, circle, bubble); 'paper' = nền thẻ, 'none' = không tô. */
  fill?: ChartColor | 'ink' | 'paper' | 'none';
  w?: number;
  h?: number;
  r?: number;
  /** line/arrow: điểm cuối. */
  x2?: number;
  y2?: number;
  /** text, bubble: chữ thường (không markdown). */
  text?: string;
  /** Cỡ chữ theo đơn vị sân khấu. */
  size?: number;
  pose?: StickPose;
  mood?: StickMood;
  /** stick: quay mặt sang trái. */
  flip?: boolean;
  /** path: chỉ lệnh path SVG (M, L, Q, C, A, Z… và số). */
  d?: string;
  /** image: URL trong allowlist media. */
  src?: string;
}

export interface ExperimentActor extends ExperimentActorProps {
  id: string;
  kind: 'stick' | 'rect' | 'circle' | 'line' | 'arrow' | 'text' | 'bubble' | 'path' | 'image';
  /** image: chữ thay thế. */
  alt?: string;
}

export interface ExperimentChange {
  actor: string;
  /** ms tính từ lúc bước bắt đầu. */
  delay?: number;
  /** ms chuyển động; 0 = đổi ngay. */
  dur?: number;
  to: ExperimentActorProps;
}

export interface ExperimentStep {
  /** Lời dẫn dưới sân khấu, markdown inline. */
  caption: string;
  /** Mô tả khung hình cuối bước cho trình đọc màn hình. */
  alt: string;
  changes?: ExperimentChange[];
  /** Bước kết quả: biểu đồ thay cho sân khấu. */
  chart?: Omit<ChartBlock, 'type'>;
}

/**
 * Thí nghiệm nhiều bước: một sân khấu vector, người học bấm Tiếp/Lùi ngay trong block.
 * Mỗi bước có thể kèm một đoạn chuyển động ngắn rồi dừng. Hoàn toàn là dữ liệu, không có code.
 * Trạng thái của bước N = trạng thái ban đầu của `actors` cộng dồn `changes` của bước 1..N.
 */
export interface ExperimentBlock {
  type: 'experiment';
  title: string;
  stage: { width: number; height: number };
  actors: ExperimentActor[];
  steps: ExperimentStep[];
}

type ContentBlockUnion =
  | TextBlock
  | ImageBlock
  | CalloutBlock
  | QuestionBlock
  | LibraryDocumentBlock
  | CalculatorBlock
  | SliderSimulatorBlock
  | BudgetAllocatorBlock
  | BiasDetectorBlock
  | ImageBiasDetectorBlock
  | BranchDiagnosisBlock
  | PerspectiveSwitchBlock
  | HotColdGuessBlock
  | RuleDiscoveryBlock
  | BaseRateCrowdBlock
  | ChartBlock
  | ExperimentBlock
  | PairMatchBlock
  | FlipCardBlock
  | SortBucketBlock
  | ListenBlock
  | HeadingBlock
  | QuoteBlock
  | CodeBlock
  | BulletListBlock
  | NumberedListBlock
  | CheckListBlock
  | ToggleBlock
  | TableBlock
  | VideoBlock
  | AudioBlock
  | FileBlock
  | StepBreakBlock
  | CustomBlockInstance;

/** A content block. `id` is an optional stable identifier used by the editor to
 *  map blocks to BlockNote nodes and drive selection; legacy blocks may lack it. */
export type ContentBlock = ContentBlockUnion & { id?: string };

// Lesson types for UI consumption
export interface LessonDisplay {
  id: string;
  slug: string;
  name: string;
  isCompleted: boolean;
  isLocked: boolean;
}

export interface LevelDisplay {
  id: string;
  name: string;
  lessons: LessonDisplay[];
}

export interface CourseDisplay {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  lessonsCount: number;
  isNew: boolean;
  /** Ảnh bìa thẻ ở /courses (220×280). */
  imageUrl: string | null;
  levels: LevelDisplay[];
  /** Chỉ trang chi tiết khoá (getCourseBySlug): tên + màu danh mục cho giao diện giấy. */
  categoryName?: string;
  categoryColor?: string;
}

export interface CategoryDisplay {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  /** Khoá màu preset (lib/paper/category-colors.ts); giá trị lạ hiển thị thành xanh dương. */
  color: string;
  courses: CourseDisplay[];
}

export interface ExerciseDisplay {
  id: string;
  lessonId: string;
  type: 'multiple-choice' | 'visual-select';
  title: string;
  instruction: string;
  options?: {
    id: string;
    text: string;
    isCorrect: boolean;
  }[];
  visualData?: {
    question: string;
    correctAnswer: string;
  };
}

export interface LessonContentDisplay {
  lessonId: string;
  title: string;
  blocks: ContentBlock[];
}

// Character and Story types
export interface CharacterDisplay {
  id: string;
  slug: string;
  name: string;
  role: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
  /** Avatar vuông, hiển thị cắt tròn ở /courses. */
  avatarUrl: string | null;
  /** Ảnh nhân vật lớn, nền trong suốt, ở /courses. */
  imageUrl: string | null;
  stories: string[]; // story slugs
}

export interface ChapterDisplay {
  id: string;
  slug: string;
  title: string;
  isCompleted: boolean;
  isLocked: boolean;
}

export interface StoryPartDisplay {
  id: string;
  name: string;
  chapters: ChapterDisplay[];
}

export interface StoryDisplay {
  id: string;
  slug: string;
  characterId: string;
  title: string;
  teaser: string;
  icon: string;
  estimatedTime: string;
  chaptersCount: number;
  parts: StoryPartDisplay[];
}

/** Một câu chuyện rút gọn cho thẻ giấy ở /story/[characterId] (getStoryTeasers). */
export interface StoryTeaserDisplay {
  slug: string;
  characterSlug: string;
  title: string;
  teaser: string;
  estimatedTime: string;
}

export interface ChapterContentDisplay {
  chapterId: string;
  title: string;
  blocks: ContentBlock[];
}

// Context types for lesson/chapter retrieval
export interface LessonWithContext {
  lesson: LessonDisplay;
  course: CourseDisplay;
  level: LevelDisplay;
}

export interface ChapterWithContext {
  chapter: ChapterDisplay;
  story: StoryDisplay;
  part: StoryPartDisplay;
}

/**
 * Everything the player route needs for a lesson, fetched in one query.
 *
 * Không có `exercises`: trường này từng được truy vấn, ánh xạ rồi vứt đi — trang
 * player chỉ dùng `content.blocks`. Bài tập của admin đọc qua route riêng.
 */
export interface LessonPage extends LessonWithContext {
  content: LessonContentDisplay | null;
}

/** Everything the player route needs for a chapter, fetched in one query. */
export interface ChapterPage extends ChapterWithContext {
  content: ChapterContentDisplay | null;
}
