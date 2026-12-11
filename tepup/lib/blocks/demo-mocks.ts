/** Block mẫu cho /dev/blocks và /contributor-guide/block-demo (dùng chung, khỏi chép hai nơi). */
import type { ChartBlock, ExperimentBlock, BiasDetectorBlock, BranchDiagnosisBlock, ImageBiasDetectorBlock } from '@/lib/types/content';

const findText =
  'Lướt TikTok cả tuần, mình thấy toàn các bạn trẻ khoe lãi từ crypto. Chắc phải đến một nửa người chơi là có lãi. Mình đã đọc kỹ điều khoản của sàn trước khi mở tài khoản. Một người bạn bảo rủi ro lắm, nhưng bạn ấy chưa chơi bao giờ thì biết gì.';

export const mockBiasDetectorFind: BiasDetectorBlock = {
  type: 'bias-detector',
  mode: 'find',
  title: 'Tự tìm câu có lỗi',
  instruction: 'Không câu nào được tô sẵn. Bấm vào câu bạn cho là có thiên kiến và chọn loại.',
  article: { text: findText, source: 'Tình huống mẫu' },
  biasOptions: [
    { id: 'availability', label: 'Thiên kiến sẵn có' },
    { id: 'naive-realism', label: 'Hiện thực ngây thơ' },
  ],
  segments: [
    {
      id: 's1',
      text: 'Chắc phải đến một nửa người chơi là có lãi.',
      startIndex: findText.indexOf('Chắc phải'),
      biasType: 'availability',
      explanation: 'Người lỗ hiếm khi đăng video, nên những gì dễ thấy trên mạng không cho biết tỉ lệ thật.',
    },
    {
      id: 's2',
      text: 'bạn ấy chưa chơi bao giờ thì biết gì',
      startIndex: findText.indexOf('bạn ấy chưa'),
      biasType: 'naive-realism',
      explanation: 'Gạt ý kiến khác vì cho rằng người kia thiếu hiểu biết, thay vì hỏi họ thấy gì.',
    },
  ],
};

export const mockImageBiasDetector: ImageBiasDetectorBlock = {
  type: 'image-bias-detector',
  title: 'Soi một banner khuyến mãi',
  instruction: 'Chạm vào từng vùng được đánh số rồi chọn loại thiên kiến, hoặc "Không có lỗi".',
  mode: 'marked',
  image: {
    src: '/blocks-demo/banner-sale.svg',
    alt: 'Banner "Siêu sale 11.11": áo khoác gió, giá gạch 890.000đ, giá bán 450.000đ, nhãn -49%, đồng hồ đếm ngược, dòng chất liệu và nút Mua ngay.',
  },
  biasOptions: [{ id: 'anchoring', label: 'Mỏ neo' }],
  regions: [
    { id: 'r1', label: 'Giá gạch 890.000đ', x: 45, y: 36, w: 20, h: 11, biasType: 'anchoring', explanation: 'Con số gạch đi là mỏ neo: nó làm 450.000đ trông rẻ, dù bạn chưa biết chiếc áo đáng bao nhiêu.' },
    { id: 'r2', label: 'Nhãn -49%', x: 75, y: 48, w: 14, h: 12, biasType: 'anchoring', explanation: '"-49%" chỉ có nghĩa khi so với con số neo 890.000đ.' },
    { id: 'r3', label: 'Dòng chất liệu', x: 45, y: 64, w: 50, h: 9, biasType: 'none', explanation: 'Thông tin mô tả sản phẩm, không kéo lệch phán đoán về giá.' },
  ],
};

export const mockBranchDiagnosis: BranchDiagnosisBlock = {
  type: 'branch-diagnosis',
  title: 'Mình đang lệch ở nhánh nào?',
  instruction: 'Đọc tình huống, đi từng bước trên cây, rồi chọn cách tự vệ.',
  rootId: 'n0',
  nodes: [
    { id: 'n0', question: 'Bước 0: lúc này mình đang…', choices: [{ id: 'doan', label: 'Đoán nhanh' }, { id: 'giu', label: 'Giữ niềm tin cũ', next: 'n1' }] },
    {
      id: 'n1',
      question: 'Niềm tin cũ đang bị thách thức thế nào?',
      choices: [
        { id: 'tin-moi', label: 'Gặp tin mới' },
        { id: 'bi-bac', label: 'Căn cứ cũ bị bác' },
        { id: 'khac-y', label: 'Gặp người khác ý' },
      ],
    },
  ],
  final: {
    question: 'Cách tự vệ hợp nhất?',
    options: [
      { id: 'outside', label: 'Hỏi: trường hợp như thế này thường ra sao?' },
      { id: 'popper', label: 'Tìm phép thử có thể cho thấy mình sai' },
      { id: 'opposite', label: 'Tự giải thích vì sao điều ngược lại có thể đúng' },
      { id: 'humility', label: 'Hỏi: họ thấy gì mà mình không thấy?' },
    ],
  },
  cases: [
    {
      id: 'case1',
      text: 'HR nói "ngân sách vị trí này khoảng 8 triệu", rồi hỏi bạn mong muốn bao nhiêu. Bạn chưa từng tìm hiểu lương ngành này.',
      steps: [{ choiceId: 'doan', explanation: 'Bạn chưa có sẵn ý kiến về mức lương, nên đang đoán nhanh.' }],
      finalAnswer: { optionId: 'outside', explanation: 'Tìm mức lương của những vị trí tương tự trước khi trả lời, thay vì chỉnh quanh con số 8 triệu.' },
    },
    {
      id: 'case2',
      text: 'Bạn tin chắc MBTI mô tả đúng mình. Một người bạn gửi bài báo nói kết quả MBTI của cùng một người hay đổi sau vài tuần. Bạn lướt qua và nghĩ "chắc người viết không hiểu MBTI".',
      steps: [
        { choiceId: 'giu', explanation: 'Bạn đã tin từ trước.' },
        { choiceId: 'tin-moi', explanation: 'Một thông tin mới trái ý xuất hiện, và bạn tìm cách gạt nó đi.' },
      ],
      finalAnswer: { optionId: 'popper', explanation: 'Hỏi: nếu MBTI sai, mình sẽ thấy gì? Rồi tự làm lại bài sau vài tuần để xem.' },
    },
  ],
};

// ---------- Biểu đồ và thí nghiệm nhiều bước (trang /dev/blocks và /block-demo) ----------

export const mockChartCombo: ChartBlock = {
  type: 'chart',
  title: 'Cột nhóm + đường, trục phụ bên phải',
  variant: 'cartesian',
  categories: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
  series: [
    { name: 'Đồng hồ', kind: 'bar', data: [80, 70, 75, 90, 120, 115], color: 'amber' },
    { name: 'Trang sức', kind: 'bar', data: [50, 55, 50, 60, 65, 70], color: 'orange' },
    { name: 'Rượu', kind: 'bar', data: [150, 130, 125, 135, 130, 135], color: 'rose' },
    { name: 'Doanh thu', kind: 'line', data: [35000, 33000, 29000, 31500, 38500, 36500], color: 'slate', axis: 'right' },
  ],
  axes: { left: { label: 'Số lượng', min: 0 }, right: { label: 'Doanh thu', min: 0 } },
  source: 'Số liệu minh hoạ',
};

export const mockChartPie: ChartBlock = {
  type: 'chart',
  title: 'Vành khuyên, ba hình cạnh nhau',
  variant: 'pie',
  donut: true,
  pies: [
    { label: 'Có bạn đứng xem', slices: [{ label: 'Có', value: 88, color: 'blue' }, { label: 'Không', value: 12, color: 'slate' }] },
    { label: 'Có bạn lên tiếng', slices: [{ label: 'Có', value: 19, color: 'blue' }, { label: 'Không', value: 81, color: 'slate' }] },
    { label: 'Can thì dừng', slices: [{ label: 'Có', value: 57, color: 'blue' }, { label: 'Không', value: 43, color: 'slate' }] },
  ],
  source: 'Hawkins, Pepler & Craig (2001)',
};

const asker = (id: string, x: number, flip = false) => ({ id, kind: 'stick' as const, x, y: 360, scale: 0.9, pose: 'stand' as const, flip });

export const mockExperiment: ExperimentBlock = {
  type: 'experiment',
  title: 'Thử nghiệm: đường nào dài bằng đường mẫu?',
  stage: { width: 800, height: 450 },
  actors: [
    { id: 'mau', kind: 'line', x: 120, y: 60, x2: 120, y2: 180, color: 'ink', size: 8 },
    { id: 'a', kind: 'line', x: 240, y: 60, x2: 240, y2: 180, color: 'ink', size: 8 },
    { id: 'b', kind: 'line', x: 300, y: 40, x2: 300, y2: 180, color: 'ink', size: 8 },
    { id: 'c', kind: 'line', x: 360, y: 100, x2: 360, y2: 180, color: 'ink', size: 8 },
    { id: 'lbl', kind: 'text', x: 240, y: 215, text: 'Mẫu    A    B    C', size: 22 },
    asker('p1', 470),
    asker('p2', 560),
    asker('p3', 650),
    { ...asker('me', 740), color: 'blue' },
    { id: 's1', kind: 'bubble', x: 500, y: 150, text: 'B', opacity: 0 },
    { id: 's2', kind: 'bubble', x: 590, y: 150, text: 'B', opacity: 0 },
    { id: 's3', kind: 'bubble', x: 680, y: 150, text: 'B', opacity: 0 },
    { id: 'sme', kind: 'bubble', x: 700, y: 60, text: 'Ơ… A mà?', opacity: 0, color: 'blue' },
  ],
  steps: [
    { caption: 'Bốn người cùng nhìn một đường mẫu và ba đường A, B, C. Người áo xanh là người tham gia thật.', alt: 'Một đường mẫu, ba đường A, B, C và bốn người que đứng bên phải.' },
    {
      caption: 'Ba người đầu lần lượt nói to: **B**.',
      alt: 'Ba người que lần lượt nói B.',
      changes: [
        { actor: 'p1', dur: 300, to: { pose: 'talk' } },
        { actor: 's1', dur: 300, to: { opacity: 1 } },
        { actor: 'p2', delay: 700, dur: 300, to: { pose: 'talk' } },
        { actor: 's2', delay: 700, dur: 300, to: { opacity: 1 } },
        { actor: 'p3', delay: 1400, dur: 300, to: { pose: 'talk' } },
        { actor: 's3', delay: 1400, dur: 300, to: { opacity: 1 } },
      ],
    },
    {
      caption: 'Người áo xanh thấy rõ là A, nhưng bắt đầu ngập ngừng.',
      alt: 'Người áo xanh gãi đầu, bong bóng nghĩ: A mà?',
      changes: [
        { actor: 'me', dur: 500, to: { pose: 'think', mood: 'awkward' } },
        { actor: 'sme', delay: 300, dur: 400, to: { opacity: 1 } },
      ],
    },
    {
      caption: 'Kết quả (minh hoạ):',
      alt: 'Biểu đồ kết quả.',
      chart: {
        variant: 'cartesian',
        categories: ['Trả lời một mình', 'Trả lời sau cả nhóm'],
        series: [{ name: 'Câu trả lời sai', kind: 'bar', data: [1, 33], color: 'rose' }],
        axes: { left: { min: 0, max: 100, unit: '%' } },
        source: 'Số liệu minh hoạ',
      },
    },
  ],
};
