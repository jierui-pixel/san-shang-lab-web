/**
 * 页面外观：与小程序「显示设置」保持一致的两套视觉风格与自定义能力。
 * 手账便签固定原配色；自定义模式才启用背景、字体色、框线色与标签色。
 * 所有自定义值只写到 documentElement 的 CSS 变量上，切换风格或恢复默认时统一清空。
 */
import type { Settings, VisualStyle } from './types';

export const STYLES: { key: VisualStyle; name: string; desc: string }[] = [
  { key: 'journal', name: '手账便签', desc: '方格纸 · 便签卡 · 楷体标题' },
  { key: 'custom', name: '自定义模式', desc: '背景照片 · 字色 / 框色 / 标签色' },
];

/** 与小程序 lib/ui.js 的 INK_PRESETS 对齐 */
export const INK_PRESETS = [
  { name: '墨黑', color: '#14201B' },
  { name: '纯白', color: '#FFFFFF' },
  { name: '米白', color: '#F5EFE3' },
  { name: '品牌绿', color: '#1F7A50' },
  { name: '暖棕', color: '#6B4F3A' },
  { name: '天蓝', color: '#2F6F8F' },
];

/** 框线颜色预设：沿用便签纸、牛皮纸、绿描边等既有色系 */
export const FRAME_PRESETS = [
  { name: '牛皮纸', color: '#D9C4A6' },
  { name: '描边绿', color: '#2F9E6B' },
  { name: '天蓝', color: '#3B7DD8' },
  { name: '暖橙', color: '#D98A2B' },
  { name: '紫罗兰', color: '#8A6FD1' },
  { name: '墨灰', color: '#3A3F45' },
];

/** 与小程序 lib/ui.js 的 ACCENTS 对齐 */
export const ACCENT_PRESETS = [
  { name: '品牌绿', color: '#2F9E6B' },
  { name: '天蓝', color: '#3B7DD8' },
  { name: '暖橙', color: '#D98A2B' },
  { name: '紫', color: '#8A6FD1' },
  { name: '玫红', color: '#D4517A' },
  { name: '墨黑', color: '#3A3F45' },
];

const HEX6 = /^#([0-9a-f]{6})$/i;
const HEX3 = /^#([0-9a-f]{3})$/i;

export function normalizeHex(value: unknown): string {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  const six = HEX6.exec(raw);
  if (six) return '#' + six[1].toUpperCase();
  const three = HEX3.exec(raw);
  if (three) {
    return '#' + three[1].split('').map((c) => c + c).join('').toUpperCase();
  }
  return '';
}

export function rgbOf(hex: string): { r: number; g: number; b: number } | null {
  const clean = normalizeHex(hex);
  if (!clean) return null;
  const n = parseInt(clean.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex: string, alpha: number): string {
  const c = rgbOf(hex);
  if (!c) return '';
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
}

/** 相对亮度，用于判断强调色上该放深色字还是浅色字 */
export function luminance(hex: string): number {
  const c = rgbOf(hex);
  if (!c) return 0;
  return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
}

export function darkenHex(hex: string, ratio = 0.84): string {
  const c = rgbOf(hex);
  if (!c) return hex;
  const to = (n: number) => Math.round(n * ratio).toString(16).padStart(2, '0');
  return '#' + to(c.r) + to(c.g) + to(c.b);
}

/** HSV → #RRGGBB，供调色盘实时取色 */
export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(Math.max(s, 0), 1);
  const val = Math.min(Math.max(v, 0), 1);
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const to = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return ('#' + to(r) + to(g) + to(b)).toUpperCase();
}

/** #RRGGBB → { h, s, v }，打开调色盘时定位当前色 */
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const c = rgbOf(hex);
  if (!c) return { h: 152, s: 0.6, v: 0.45 };
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h: Math.round(h), s: max ? d / max : 0, v: max };
}

/** 兼容旧版本本机存档，避免缺省字段造成外观失效 */
export function normalizeSettings(raw: Partial<Settings> | undefined): Settings {
  const s = raw || {};
  const clampOpacity = Number(s.bgOpacity);
  return {
    fontScale: s.fontScale === 'large' || s.fontScale === 'xlarge' ? s.fontScale : 'standard',
    theme: s.theme === 'dark' || s.theme === 'system' ? s.theme : 'light',
    style: s.style === 'custom' ? 'custom' : 'journal',
    background: typeof s.background === 'string' && s.background.startsWith('data:image/') ? s.background : '',
    bgTone: s.bgTone === 'dark' ? 'dark' : 'light',
    bgOpacity: Number.isFinite(clampOpacity) ? Math.min(Math.max(Math.round(clampOpacity), 0), 100) : 100,
    ink: normalizeHex(s.ink),
    frame: normalizeHex(s.frame),
    accent: normalizeHex(s.accent),
  };
}

/**
 * 上传背景图：压缩到 1600px 内并采样明暗，避免 localStorage 超出配额。
 * 与小程序 analyzeTone 一致：平均亮度 < 0.52 判为暗底（自动配浅色字）。
 */
export function prepareBackground(file: File): Promise<{ dataUrl: string; tone: 'light' | 'dark' }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择图片文件'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('图片解析失败'));
      img.onload = () => {
        const SIZE = 24;
        const sample = document.createElement('canvas');
        sample.width = SIZE;
        sample.height = SIZE;
        const sctx = sample.getContext('2d');
        let tone: 'light' | 'dark' = 'light';
        if (sctx) {
          sctx.drawImage(img, 0, 0, SIZE, SIZE);
          const data = sctx.getImageData(0, 0, SIZE, SIZE).data;
          let sum = 0;
          let n = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            n += 1;
          }
          if (n && sum / n / 255 < 0.52) tone = 'dark';
        }
        const MAX = 1600;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('当前浏览器不支持图片处理'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve({ dataUrl, tone });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

const OVERRIDES = [
  '--ink', '--ink-2', '--ink-3',
  '--line', '--line-strong',
  '--frame',
  '--accent', '--accent-deep', '--accent-soft', '--accent-line',
  '--accent-solid', '--accent-solid-deep', '--accent-fg',
  '--bg-photo', '--bg-shade',
];

/** 将当前设置落到 <html> 上；返回实际是否处于深色 */
export function applyAppearance(root: HTMLElement, settings: Settings, dark: boolean): boolean {
  const s = normalizeSettings(settings);
  const custom = s.style === 'custom';

  for (const key of OVERRIDES) root.style.removeProperty(key);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.font = s.fontScale;
  root.dataset.style = s.style;
  root.dataset.custom = custom ? 'on' : 'off';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const color = dark
      ? (custom ? '#0C1512' : '#1C1815')
      : (custom ? '#F2FBF6' : '#FBF6EE');
    meta.setAttribute('content', color);
  }

  // 手账便签固定原配色，与小程序一致：自定义项只在自定义模式下生效
  if (custom) {
    if (s.background && !dark) {
      const alpha = Math.round(((100 - s.bgOpacity) / 100) * 0.94 * 100) / 100;
      const shade = s.bgTone === 'dark'
        ? `rgba(12, 16, 14, ${alpha})`
        : `rgba(255, 253, 247, ${alpha})`;
      root.style.setProperty('--bg-photo', `url("${s.background}")`);
      // background-image 只接受 <image>，遮罩须写成渐变层而不是纯 rgba 颜色
      root.style.setProperty('--bg-shade', `linear-gradient(${shade}, ${shade})`);
      root.dataset.photo = 'on';
    } else {
      root.dataset.photo = 'off';
    }

    // 自定义字体色：覆盖正文与次级文字，同时给框线一个默认色（显式框色优先）
    const ink = normalizeHex(s.ink);
    if (ink && !dark) {
      const base = rgbOf(ink)!;
      const rgb = `${base.r}, ${base.g}, ${base.b}`;
      root.style.setProperty('--ink', ink);
      root.style.setProperty('--ink-2', `rgba(${rgb}, 0.82)`);
      root.style.setProperty('--ink-3', `rgba(${rgb}, 0.64)`);
      root.style.setProperty('--line', `rgba(${rgb}, 0.20)`);
      root.style.setProperty('--line-strong', `rgba(${rgb}, 0.34)`);
    }

    // 自定义框线色：所有卡片边框、分割线与控件外框统一换色
    const frame = normalizeHex(s.frame);
    if (frame) {
      root.style.setProperty('--frame', frame);
      root.style.setProperty('--line', rgba(frame, dark ? 0.30 : 0.28));
      root.style.setProperty('--line-strong', rgba(frame, dark ? 0.52 : 0.46));
    }

    // 标签 / 强调色：标签、按钮、选中态与主导航一起换色，前景色按亮度自适应
    const accent = normalizeHex(s.accent);
    if (accent) {
      root.style.setProperty('--accent', accent);
      root.style.setProperty('--accent-deep', accent);
      root.style.setProperty('--accent-soft', rgba(accent, dark ? 0.20 : 0.12));
      root.style.setProperty('--accent-line', rgba(accent, dark ? 0.40 : 0.28));
      root.style.setProperty('--accent-solid', accent);
      root.style.setProperty('--accent-solid-deep', darkenHex(accent));
      root.style.setProperty('--accent-fg', luminance(accent) > 0.58 ? '#1B241E' : '#FFFDF8');
    }
  } else {
    root.dataset.photo = 'off';
  }

  return dark;
}
