import {
  Type, Image, Lightbulb, ListChecks, BookOpen,
  Calculator, SlidersHorizontal, PieChart, ScanSearch, Users, Thermometer,
  Puzzle, TrendingUp, BarChart3, Sliders, Brain, Zap, Milestone,
  Waypoints, SquareStack, Boxes, FlaskConical, Grid3x3, ImageIcon, GitBranch, Headphones, ChartColumnBig, Clapperboard,
} from 'lucide-react';
import type { ContentBlock, CalculatorBlock, SliderSimulatorBlock, BudgetAllocatorBlock, BiasDetectorBlock, ImageBiasDetectorBlock, BranchDiagnosisBlock, PerspectiveSwitchBlock, HotColdGuessBlock, RuleDiscoveryBlock, BaseRateCrowdBlock, ChartBlock, ExperimentBlock, PairMatchBlock, FlipCardBlock, SortBucketBlock, ListenBlock, CustomBlockTypeFull } from './types';
import type { CustomBlockInstance } from '@/lib/types/custom-block';

/**
 * - basic: nội dung thường (text, ảnh, callout, tài liệu).
 * - question: có đúng/sai — dùng làm checkpoint hoặc câu gợi mở.
 * - explainer: mô phỏng, thay một đoạn text để minh hoạ ý — không phải câu hỏi.
 */
export type BlockGroup = 'basic' | 'question' | 'explainer';

export const BLOCK_GROUP_LABEL: Record<BlockGroup, string> = {
  basic: 'Cơ bản',
  question: 'Câu hỏi · checkpoint',
  explainer: 'Giải thích · mô phỏng',
};

export const blockTypes: { type: string; label: string; icon: React.ElementType; group: BlockGroup }[] = [
  { type: 'text', label: 'Văn bản', icon: Type, group: 'basic' },
  { type: 'image', label: 'Hình ảnh', icon: Image, group: 'basic' },
  { type: 'callout', label: 'Callout', icon: Lightbulb, group: 'basic' },
  { type: 'library-document', label: 'Tài liệu thư viện', icon: BookOpen, group: 'basic' },
  { type: 'question', label: 'Trắc nghiệm', icon: ListChecks, group: 'question' },
  { type: 'pair-match', label: 'Nối cặp', icon: Waypoints, group: 'question' },
  { type: 'sort-bucket', label: 'Phân loại vào rổ', icon: Boxes, group: 'question' },
  { type: 'listen', label: 'Luyện nghe', icon: Headphones, group: 'question' },
  { type: 'bias-detector', label: 'Phát hiện thiên lệch', icon: ScanSearch, group: 'question' },
  { type: 'image-bias-detector', label: 'Soi thiên kiến trong hình', icon: ImageIcon, group: 'question' },
  { type: 'branch-diagnosis', label: 'Chẩn đoán theo nhánh', icon: GitBranch, group: 'question' },
  { type: 'perspective-switch', label: 'Đa góc nhìn', icon: Users, group: 'question' },
  { type: 'hot-cold-guess', label: 'Hot/Cold Guess', icon: Thermometer, group: 'question' },
  { type: 'rule-discovery', label: 'Tìm quy luật (2-4-6)', icon: FlaskConical, group: 'question' },
  { type: 'flip-card', label: 'Lật thẻ', icon: SquareStack, group: 'explainer' },
  { type: 'calculator', label: 'Máy tính', icon: Calculator, group: 'explainer' },
  { type: 'slider-simulator', label: 'Simulator', icon: SlidersHorizontal, group: 'explainer' },
  { type: 'base-rate-crowd', label: 'Đám đông tỉ lệ nền', icon: Grid3x3, group: 'explainer' },
  { type: 'chart', label: 'Biểu đồ', icon: ChartColumnBig, group: 'explainer' },
  { type: 'experiment', label: 'Thí nghiệm nhiều bước', icon: Clapperboard, group: 'explainer' },
  { type: 'budget-allocator', label: 'Phân bổ ngân sách', icon: PieChart, group: 'explainer' },
];

export const blockTypesInGroup = (group: BlockGroup) => blockTypes.filter((b) => b.group === group);

/**
 * Signature colour of each block type, as a Tailwind hue. Colours are Tailwind classes (not
 * hex values) so they follow the reader dark theme, which re-points the palette variables.
 */
type BlockHue =
  | 'blue' | 'purple' | 'amber' | 'emerald' | 'indigo' | 'sky' | 'pink' | 'green' | 'orange'
  | 'cyan' | 'rose' | 'red' | 'violet' | 'teal' | 'gray';

const BLOCK_HUE: Record<string, BlockHue> = {
  'text':               'blue',
  'image':              'purple',
  'callout':            'amber',
  'question':           'emerald',
  'library-document':   'indigo',
  'pair-match':         'sky',
  'flip-card':          'pink',
  'sort-bucket':        'green',
  'listen':             'teal',
  'calculator':         'orange',
  'slider-simulator':   'cyan',
  'budget-allocator':   'rose',
  'bias-detector':      'red',
  'image-bias-detector': 'red',
  'branch-diagnosis':   'indigo',
  'perspective-switch': 'violet',
  'hot-cold-guess':     'teal',
  'rule-discovery':     'indigo',
  'base-rate-crowd':    'sky',
  'chart':              'indigo',
  'experiment':         'violet',
  'custom':             'violet',
  'step-break':         'sky',
};

export interface BlockColorClasses {
  /** Tinted chip behind a block icon (slash menu). */
  chip: string;
  /** Left accent bar of a block card. */
  bar: string;
  /** Icon colour on white. */
  icon: string;
}

// Full class strings, written out so Tailwind's scanner sees every one of them.
const HUE_CLASSES: Record<BlockHue, BlockColorClasses> = {
  blue:    { chip: 'bg-blue-100 text-blue-700 ring-1 ring-inset ring-blue-300',          bar: 'border-l-blue-400',    icon: 'text-blue-600' },
  purple:  { chip: 'bg-purple-100 text-purple-700 ring-1 ring-inset ring-purple-300',    bar: 'border-l-purple-400',  icon: 'text-purple-600' },
  amber:   { chip: 'bg-amber-100 text-amber-700 ring-1 ring-inset ring-amber-300',       bar: 'border-l-amber-400',   icon: 'text-amber-700' },
  emerald: { chip: 'bg-emerald-100 text-emerald-700 ring-1 ring-inset ring-emerald-300', bar: 'border-l-emerald-400', icon: 'text-emerald-700' },
  indigo:  { chip: 'bg-indigo-100 text-indigo-700 ring-1 ring-inset ring-indigo-300',    bar: 'border-l-indigo-400',  icon: 'text-indigo-600' },
  sky:     { chip: 'bg-sky-100 text-sky-700 ring-1 ring-inset ring-sky-300',             bar: 'border-l-sky-400',     icon: 'text-sky-700' },
  pink:    { chip: 'bg-pink-100 text-pink-700 ring-1 ring-inset ring-pink-300',          bar: 'border-l-pink-400',    icon: 'text-pink-600' },
  green:   { chip: 'bg-green-100 text-green-700 ring-1 ring-inset ring-green-300',       bar: 'border-l-green-400',   icon: 'text-green-700' },
  orange:  { chip: 'bg-orange-100 text-orange-700 ring-1 ring-inset ring-orange-300',    bar: 'border-l-orange-400',  icon: 'text-orange-700' },
  cyan:    { chip: 'bg-cyan-100 text-cyan-700 ring-1 ring-inset ring-cyan-300',          bar: 'border-l-cyan-400',    icon: 'text-cyan-700' },
  rose:    { chip: 'bg-rose-100 text-rose-700 ring-1 ring-inset ring-rose-300',          bar: 'border-l-rose-400',    icon: 'text-rose-600' },
  red:     { chip: 'bg-red-100 text-red-700 ring-1 ring-inset ring-red-300',             bar: 'border-l-red-400',     icon: 'text-red-600' },
  violet:  { chip: 'bg-violet-100 text-violet-700 ring-1 ring-inset ring-violet-300',    bar: 'border-l-violet-400',  icon: 'text-violet-600' },
  teal:    { chip: 'bg-teal-100 text-teal-700 ring-1 ring-inset ring-teal-300',          bar: 'border-l-teal-400',    icon: 'text-teal-700' },
  gray:    { chip: 'bg-gray-100 text-gray-700 ring-1 ring-inset ring-gray-300',          bar: 'border-l-gray-400',    icon: 'text-gray-600' },
};

/** Icon for the "Ngắt bước" separator — not a ContentBlock, so it lives outside blockTypes. */
export const STEP_BREAK_ICON = Milestone;

/** Custom block types store accentColor as a Tailwind colour name. */
const ACCENT_HUE: Record<string, BlockHue> = {
  cyan: 'cyan',
  blue: 'blue',
  emerald: 'emerald',
  amber: 'amber',
  rose: 'rose',
  violet: 'violet',
  orange: 'orange',
};

export function getAccentColorClasses(accentColor?: string): BlockColorClasses {
  return HUE_CLASSES[ACCENT_HUE[accentColor ?? ''] ?? BLOCK_HUE.custom];
}

const CUSTOM_ICON_MAP: Record<string, React.ElementType> = {
  'trending-up': TrendingUp,
  'calculator': Calculator,
  'bar-chart-3': BarChart3,
  'sliders': Sliders,
  'brain': Brain,
  'zap': Zap,
  'puzzle': Puzzle,
};

export function getCustomIcon(iconName: string): React.ElementType {
  return CUSTOM_ICON_MAP[iconName] ?? Puzzle;
}

export function getBlockColorClasses(type: string): BlockColorClasses {
  return HUE_CLASSES[BLOCK_HUE[type] ?? 'gray'];
}

export function getBlockIcon(type: string) {
  return blockTypes.find((b) => b.type === type)?.icon || Type;
}

export function getBlockLabel(type: string): string {
  if (type === 'custom') return 'Block tùy chỉnh';
  return blockTypes.find((b) => b.type === type)?.label || type;
}

export function getBlockPreview(block: ContentBlock): string {
  switch (block.type) {
    case 'text':
      return block.title || block.paragraphs[0]?.slice(0, 60) || '(chưa có nội dung)';
    case 'image':
      return block.alt || block.src || '(chưa có hình)';
    case 'callout':
      return block.title || block.text?.slice(0, 60) || '(chưa có nội dung)';
    case 'question':
      return block.question?.slice(0, 60) || '(chưa có câu hỏi)';
    case 'library-document':
      return block.title || '(chưa có tiêu đề)';
    case 'calculator':
      return block.title || `Máy tính: ${block.calculatorType}`;
    case 'slider-simulator':
      return block.title || '(Simulator)';
    case 'budget-allocator':
      return block.title || '(Phân bổ ngân sách)';
    case 'bias-detector':
      return block.title || block.instruction?.slice(0, 60) || '(Bias detector)';
    case 'image-bias-detector':
      return block.title || block.instruction?.slice(0, 60) || '(Soi thiên kiến trong hình)';
    case 'branch-diagnosis':
      return block.title || `Chẩn đoán theo nhánh: ${block.cases?.length ?? 0} tình huống`;
    case 'perspective-switch':
      return block.title || block.event?.slice(0, 60) || '(Đa góc nhìn)';
    case 'hot-cold-guess':
      return block.title || block.question?.slice(0, 60) || '(Hot/Cold Guess)';
    case 'rule-discovery':
      return block.title || block.question?.slice(0, 60) || '(Tìm quy luật)';
    case 'base-rate-crowd':
      return block.title || block.description?.slice(0, 60) || '(Đám đông tỉ lệ nền)';
    case 'chart':
      return block.title || `Biểu đồ: ${block.series?.length ?? block.pies?.length ?? 0} dãy`;
    case 'experiment':
      return block.title || `Thí nghiệm: ${block.steps?.length ?? 0} bước`;
    case 'pair-match':
      return block.title || `Nối cặp: ${block.pairs?.length ?? 0} cặp`;
    case 'flip-card':
      return block.title || `Lật thẻ: ${block.cards?.length ?? 0} thẻ`;
    case 'sort-bucket':
      return block.title || `Phân loại: ${block.items?.length ?? 0} thẻ / ${block.buckets?.length ?? 0} rổ`;
    case 'listen':
      return block.title || `Luyện nghe (${block.mode}): ${block.clips?.length ?? 0} đoạn`;
    case 'custom':
      return block.configSnapshot?.name || '(Custom block)';
    default:
      return '(block)';
  }
}

export function createEmptyBlock(type: string): ContentBlock {
  switch (type) {
    case 'text':
      return { type: 'text', paragraphs: [''] };
    case 'image':
      return { type: 'image', src: '', alt: '' };
    case 'callout':
      return { type: 'callout', text: '', variant: 'info' };
    case 'question':
      return {
        type: 'question',
        question: '',
        mode: 'single',
        options: [
          { id: '1', text: '', isCorrect: true },
          { id: '2', text: '', isCorrect: false },
        ],
      };
    case 'library-document':
      return {
        type: 'library-document',
        title: '',
        description: '',
        documentContent: { sections: [{ paragraphs: [''] }] },
      };
    case 'calculator':
      return {
        type: 'calculator',
        title: '',
        calculatorType: 'custom',
        inputs: [{ id: 'x', label: '', type: 'number', defaultValue: 0, min: 0, max: 100, step: 1 }],
        formula: 'x',
        outputs: [{ id: 'result', label: 'Kết quả', formula: 'x' }],
      } as CalculatorBlock;
    case 'slider-simulator':
      return {
        type: 'slider-simulator',
        title: '',
        sliders: [{ id: 'value', label: '', min: 0, max: 100, step: 1, defaultValue: 50 }],
        outputs: [{ id: 'result', label: 'Kết quả', formula: 'value', format: 'number' }],
      } as SliderSimulatorBlock;
    case 'budget-allocator':
      return {
        type: 'budget-allocator',
        title: '',
        totalBudget: 100,
        categories: [
          { id: 'cat1', label: '', color: 'blue', defaultValue: 50, minValue: 0 },
          { id: 'cat2', label: '', color: 'green', defaultValue: 50, minValue: 0 },
        ],
        outcomes: [],
      } as BudgetAllocatorBlock;
    case 'bias-detector':
      return {
        type: 'bias-detector',
        instruction: '',
        article: { text: '' },
        segments: [],
        biasOptions: [{ id: 'emotional', label: 'Ngôn ngữ cảm xúc' }],
      } as BiasDetectorBlock;
    case 'image-bias-detector':
      return {
        type: 'image-bias-detector',
        title: '',
        instruction: 'Chạm vào từng vùng được đánh số rồi chọn loại thiên kiến.',
        mode: 'marked',
        image: { src: '', alt: '' },
        regions: [],
        biasOptions: [{ id: 'anchoring', label: 'Mỏ neo' }],
      } as ImageBiasDetectorBlock;
    case 'branch-diagnosis':
      return {
        type: 'branch-diagnosis',
        title: 'Chẩn đoán theo nhánh',
        instruction: '',
        rootId: 'n1',
        nodes: [
          {
            id: 'n1',
            question: 'Bước 0: lúc này mình đang…',
            choices: [
              { id: 'c1', label: 'Lựa chọn A' },
              { id: 'c2', label: 'Lựa chọn B' },
            ],
          },
        ],
        cases: [{ id: 'case1', text: '', steps: [{ choiceId: 'c1', explanation: '' }] }],
      } as BranchDiagnosisBlock;
    case 'perspective-switch':
      return {
        type: 'perspective-switch',
        title: '',
        event: '',
        perspectives: [
          { id: 'p1', role: '', icon: '👤', narrative: '' },
          { id: 'p2', role: '', icon: '👤', narrative: '' },
        ],
        question: {
          text: '',
          options: [
            { id: 'a', text: '', isCorrect: true },
            { id: 'b', text: '', isCorrect: false },
          ],
          explanation: '',
        },
      } as PerspectiveSwitchBlock;
    case 'hot-cold-guess':
      return {
        type: 'hot-cold-guess',
        title: '',
        question: '',
        answer: 0,
        unit: '',
        tolerance: 10,
        hints: [],
      } as HotColdGuessBlock;
    case 'rule-discovery':
      return {
        type: 'rule-discovery',
        title: 'Tìm quy luật bí mật',
        example: [2, 4, 6],
        rule: 'a < b && b < c',
        question: 'Theo bạn, quy luật bí mật là gì?',
        options: [
          { id: '1', text: '', isCorrect: true },
          { id: '2', text: '', isCorrect: false },
          { id: '3', text: '', isCorrect: false },
          { id: '4', text: '', isCorrect: false },
        ],
        explanation: '',
      } as RuleDiscoveryBlock;
    case 'base-rate-crowd':
      return {
        type: 'base-rate-crowd',
        title: 'Đám đông theo tỉ lệ thật',
        subject: '',
        description: '',
        groups: [
          { id: 'g1', label: '', population: 1000, matchPercent: 50, color: 'sky' },
          { id: 'g2', label: '', population: 100000, matchPercent: 5, color: 'amber' },
        ],
        targetGroupId: 'g1',
        insight: '',
      } as BaseRateCrowdBlock;
    case 'chart':
      return {
        type: 'chart',
        title: '',
        variant: 'cartesian',
        categories: ['Nhóm A', 'Nhóm B', 'Nhóm C'],
        series: [{ name: 'Dãy 1', kind: 'bar', data: [30, 50, 70], color: 'blue' }],
        axes: { left: { min: 0, unit: '%' } },
        source: '',
      } as ChartBlock;
    case 'experiment':
      return {
        type: 'experiment',
        title: 'Thí nghiệm',
        stage: { width: 800, height: 450 },
        actors: [
          { id: 'nguoi', kind: 'stick', x: 400, y: 330, pose: 'stand' },
          { id: 'loi', kind: 'bubble', x: 470, y: 120, text: 'Xin chào', opacity: 0 },
        ],
        steps: [
          { caption: 'Bước 1: giới thiệu.', alt: 'Một người que đứng giữa sân khấu.' },
          {
            caption: 'Bước 2: người que lên tiếng.',
            alt: 'Người que giơ tay và nói "Xin chào".',
            changes: [
              { actor: 'nguoi', dur: 500, to: { pose: 'wave', mood: 'happy' } },
              { actor: 'loi', delay: 300, dur: 400, to: { opacity: 1 } },
            ],
          },
        ],
      } as ExperimentBlock;
    case 'pair-match':
      return {
        type: 'pair-match',
        pairs: [
          { id: 'p1', left: '', right: '' },
          { id: 'p2', left: '', right: '' },
        ],
      } as PairMatchBlock;
    case 'flip-card':
      return {
        type: 'flip-card',
        cards: [
          { id: 'c1', front: { kind: 'text', text: '' }, back: { kind: 'text', text: '' } },
          { id: 'c2', front: { kind: 'text', text: '' }, back: { kind: 'text', text: '' } },
        ],
      } as FlipCardBlock;
    case 'sort-bucket':
      return {
        type: 'sort-bucket',
        buckets: [
          { id: 'b1', label: '' },
          { id: 'b2', label: '' },
        ],
        items: [
          { id: 'i1', text: '', bucketId: 'b1' },
          { id: 'i2', text: '', bucketId: 'b2' },
        ],
      } as SortBucketBlock;
    case 'listen':
      return {
        type: 'listen',
        mode: 'intro',
        clips: [{ id: 'c1', audio: '', text: '', roman: '', meaning: '' }],
      } as ListenBlock;
    default:
      return { type: 'text', paragraphs: [''] };
  }
}

export function createCustomBlockInstance(bt: CustomBlockTypeFull): CustomBlockInstance {
  return {
    type: 'custom',
    customBlockTypeId: bt.id,
    fields: Object.fromEntries(
      (bt.config.editorSchema ?? []).map((f) => [f.key, f.defaultValue ?? ''])
    ),
    configSnapshot: bt.config,
  };
}
