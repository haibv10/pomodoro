export const MINUTE = 60000;
export const STORAGE_KEY = 'pomo.v2';
export const LEGACY_STORAGE_KEY = 'pomo.v1';
export const HISTORY_LIMIT = 1000;

export const DEFAULT_SETTINGS = {
  focus: 25,
  short: 5,
  long: 15,
  every: 4,
  goal: 8,
  sound: 'bell',
  vol: 0.6,
  autoB: true,
  autoF: false,
  amb: 'none',
  ambVol: 0.4,
  ambFocus: true,
  notif: false,
};

export const STEPPERS = [
  { key: 'focus', label: 'Tập trung', min: 5, max: 180, step: 5, unit: '′' },
  { key: 'short', label: 'Nghỉ ngắn', min: 1, max: 30, step: 1, unit: '′' },
  { key: 'long', label: 'Nghỉ dài', min: 5, max: 60, step: 5, unit: '′' },
  { key: 'every', label: 'Nghỉ dài sau', min: 2, max: 8, step: 1, unit: ' phiên' },
  { key: 'goal', label: 'Mục tiêu / ngày', min: 1, max: 20, step: 1, unit: '' },
];

export const PRESETS = [
  { label: '25 / 5', values: { focus: 25, short: 5, long: 15, every: 4 } },
  { label: '50 / 10', values: { focus: 50, short: 10, long: 20, every: 3 } },
  { label: '90 / 20', values: { focus: 90, short: 20, long: 30, every: 2 } },
];

export const BELLS = [
  { key: 'bell', label: 'Chuông' },
  { key: 'soft', label: 'Nhẹ' },
  { key: 'digital', label: 'Điện tử' },
  { key: 'none', label: 'Tắt' },
];

export const AMBIENTS = [
  { key: 'none', label: 'Tắt' },
  { key: 'rain', label: 'Mưa' },
  { key: 'ocean', label: 'Sóng biển' },
  { key: 'fire', label: 'Lửa trại' },
  { key: 'brown', label: 'Ồn nâu' },
  { key: 'pink', label: 'Ồn hồng' },
  { key: 'white', label: 'Ồn trắng' },
  { key: 'tick', label: 'Tích tắc' },
  { key: 'file', label: 'File của bạn' },
];

export const MODE_NAME = { focus: 'Tập trung', short: 'Nghỉ ngắn', long: 'Nghỉ dài' };
export const MODE_COLOR = { focus: '#c63a23', short: '#18699c', long: '#4b45b8' };

export const DEFAULT_MUSIC = {
  queue: [],
  idx: -1,
  src: '',
  shuffle: false,
  repeat: 'off',
  vol: 80,
  lastVol: 80,
  lists: [],
  focusList: '',
  breakList: '',
  sync: true,
  breakMode: 'pause',
  syncV: 2,
  recent: [],
  key: '',
};

export const SHELVES = [
  { title: 'Lo-fi học bài', query: 'lofi hip hop study beats', color: '#7b5cff' },
  { title: 'Piano nhẹ nhàng', query: 'relaxing piano music for studying', color: '#2a9d8f' },
  { title: 'Jazz quán cà phê', query: 'coffee shop jazz music', color: '#c47a2c' },
  { title: 'Không lời tập trung', query: 'deep focus instrumental music', color: '#3a6ff7' },
  { title: 'Nhạc Việt chill', query: 'nhạc chill việt nhẹ nhàng', color: '#e04f6a' },
  { title: 'Mưa & thiên nhiên', query: 'rain sounds for studying', color: '#3f8f6b' },
  { title: 'K-drama OST', query: 'kdrama ost playlist', color: '#d65db1' },
  { title: 'Synthwave', query: 'synthwave mix', color: '#ff6b35' },
];
