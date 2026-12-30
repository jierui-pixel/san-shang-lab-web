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

/** 按比例混合两个十六进制色，用于夜间模式保留用户色相的同时调暗或提亮 */
export function mixHex(a: string, b: string, ratio: number): string {
  const ca = rgbOf(a);
  const cb = rgbOf(b);
  if (!ca || !cb) return a;
  const t = Math.min(Math.max(ratio, 0), 1);
  const to = (x: number, y: number) => Math.round(x * (1 - t) + y * t).toString(16).padStart(2, '0');
  return '#' + to(ca.r, cb.r) + to(ca.g, cb.g) + to(ca.b, cb.b);
}

/** 夜间字色：保留用户所选色相，暗色提亮到可读、亮色压低刺眼感 */
function adaptInkForNight(hex: string): string {
  const lum = luminance(hex);
  return mixHex(hex, lum < 0.5 ? '#DCD8CE' : '#C6C8C2', lum < 0.5 ? 0.76 : 0.28);
}

/** 夜间强调色：过暗则提亮、过亮则压暗，保持同一色相且不刺眼 */
function adaptAccentForNight(hex: string): string {
  const lum = luminance(hex);
  if (lum < 0.22) return mixHex(hex, '#C8CCC6', 0.30);
  if (lum > 0.68) return mixHex(hex, '#1A1F1B', 0.22);
  return hex;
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

export interface PhotoPalette {
  /** 照片主色 */
  dominant: string;
  /** 主色相（无明显彩色时为 null） */
  hue: number | null;
  sat: number;
  tone: 'light' | 'dark';
  /** 按照片自动推荐的字体色 / 框线色 / 标签色 / 背景透明度 */
  ink: string;
  frame: string;
  accent: string;
  bgOpacity: number;
}

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

/**
 * 采样照片主色并给出一整套推荐色（仅推荐，用户随时可手动改）：
 * 平均亮度判明暗；按饱和度加权的色相环均值取主色相（与小程序 analyzeTone 一致），
 * 再由色相派生高对比字色、柔和框线色、协调标签色，必要时降低背景透明度保证可读。
 */
export function recommendFromImage(img: HTMLImageElement): PhotoPalette {
  const SIZE = 24;
  const sample = document.createElement('canvas');
  sample.width = SIZE;
  sample.height = SIZE;
  const ctx = sample.getContext('2d');
  let sum = 0;
  let n = 0;
  let sx = 0;
  let sy = 0;
  let satSum = 0;
  let weightSum = 0;
  if (ctx) {
    ctx.drawImage(img, 0, 0, SIZE, SIZE);
    const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      n += 1;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      const sat = max ? d / max : 0;
      const w = sat * max;
      if (w > 0.02 && d > 0) {
        let h = 0;
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
        if (h < 0) h += 360;
        const rad = (h * Math.PI) / 180;
        sx += Math.cos(rad) * w;
        sy += Math.sin(rad) * w;
        satSum += sat * w;
        weightSum += w;
      }
    }
  }
  const avgLum = n ? sum / n / 255 : 1;
  const tone: 'light' | 'dark' = avgLum < 0.52 ? 'dark' : 'light';
  const hue = weightSum > 0.02 ? Math.round(((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360) : null;
  const sat = weightSum > 0.02 ? clamp(satSum / weightSum, 0.12, 0.85) : 0;

  const dominant = hue === null
    ? (tone === 'dark' ? '#C9B596' : '#8A6D4B')
    : hsvToHex(hue, clamp(sat, 0.35, 0.72), tone === 'dark' ? 0.84 : 0.66);
  const ink = hue === null
    ? (tone === 'dark' ? '#F2F4F2' : '#1B2420')
    : hsvToHex(hue, clamp(sat * 0.42, 0.10, 0.36), tone === 'dark' ? 0.95 : 0.22);
  const frame = hue === null
    ? (tone === 'dark' ? '#62788A' : '#C9D6CF')
    : hsvToHex(hue, clamp(sat * 0.55, 0.18, 0.42), tone === 'dark' ? 0.56 : 0.72);
  const accent = hue === null
    ? (tone === 'dark' ? '#8FD8B6' : '#2F9E6B')
    : hsvToHex(hue, clamp(sat * 0.95, 0.42, 0.70), tone === 'dark' ? 0.88 : 0.62);

  // 字色与照片平均亮度太接近时把照片压淡，保证文字始终可读
  const gap = Math.abs(luminance(ink) - avgLum);
  const bgOpacity = gap < 0.42 ? 80 : 100;

  return { dominant, hue, sat, tone, ink, frame, accent, bgOpacity };
}

/** 从已保存的背景 data URL 重新提取主色（用于「按照片重新推荐」） */
export function recommendFromDataUrl(src: string): Promise<PhotoPalette> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('背景图片读取失败'));
    img.onload = () => resolve(recommendFromImage(img));
    img.src = src;
  });
}

/**
 * 上传背景图：压缩到 1600px 内，并采样主色给出整套推荐色。
 */
export function prepareBackground(file: File): Promise<{ dataUrl: string; tone: 'light' | 'dark'; palette: PhotoPalette }> {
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
        const palette = recommendFromImage(img);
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
        resolve({ dataUrl, tone: palette.tone, palette });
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
      ? (custom ? '#0F1713' : '#211C17')
      : (custom ? '#F2FBF6' : '#FBF6EE');
    meta.setAttribute('content', color);
  }

  // 手账便签固定原配色，与小程序一致：自定义项只在自定义模式下生效。
  // 夜间模式不覆盖风格与自定义项，只把当前选择整体调暗、降低刺眼感。
  if (custom) {
    if (s.background) {
      // 夜间不隐藏照片，改为加一层暗色纱，保留用户背景同时压低亮度
      const alpha = dark
        ? Math.round((0.48 + ((100 - s.bgOpacity) / 100) * 0.44) * 100) / 100
        : Math.round(((100 - s.bgOpacity) / 100) * 0.94 * 100) / 100;
      const shade = dark
        ? `rgba(10, 14, 12, ${alpha})`
        : s.bgTone === 'dark'
          ? `rgba(12, 16, 14, ${alpha})`
          : `rgba(255, 253, 247, ${alpha})`;
      root.style.setProperty('--bg-photo', `url("${s.background}")`);
      // background-image 只接受 <image>，遮罩须写成渐变层而不是纯 rgba 颜色
      root.style.setProperty('--bg-shade', `linear-gradient(${shade}, ${shade})`);
      root.dataset.photo = 'on';
    } else {
      root.dataset.photo = 'off';
    }

    // 自定义字体色：夜间按色相调和成柔和亮字，既保留用户选色又不刺眼
    const ink = normalizeHex(s.ink);
    if (ink) {
      const effective = dark ? adaptInkForNight(ink) : ink;
      const base = rgbOf(effective)!;
      const rgb = `${base.r}, ${base.g}, ${base.b}`;
      root.style.setProperty('--ink', effective);
      root.style.setProperty('--ink-2', `rgba(${rgb}, ${dark ? 0.78 : 0.82})`);
      root.style.setProperty('--ink-3', `rgba(${rgb}, ${dark ? 0.60 : 0.64})`);
      root.style.setProperty('--line', `rgba(${rgb}, ${dark ? 0.18 : 0.20})`);
      root.style.setProperty('--line-strong', `rgba(${rgb}, ${dark ? 0.32 : 0.34})`);
    }

    // 自定义框线色：所有卡片边框、分割线与控件外框统一换色
    const frame = normalizeHex(s.frame);
    if (frame) {
      root.style.setProperty('--frame', frame);
      root.style.setProperty('--line', rgba(frame, dark ? 0.34 : 0.28));
      root.style.setProperty('--line-strong', rgba(frame, dark ? 0.54 : 0.46));
    }

    // 标签 / 强调色：保留用户主色，夜间压低纯白与高亮，前景色按亮度自适应
    const rawAccent = normalizeHex(s.accent);
    if (rawAccent) {
      const accent = dark ? adaptAccentForNight(rawAccent) : rawAccent;
      const solid = dark ? mixHex(accent, '#18201B', 0.18) : accent;
      root.style.setProperty('--accent', accent);
      root.style.setProperty('--accent-deep', dark ? mixHex(accent, '#E6E4DC', 0.28) : accent);
      root.style.setProperty('--accent-soft', rgba(accent, dark ? 0.18 : 0.12));
      root.style.setProperty('--accent-line', rgba(accent, dark ? 0.36 : 0.28));
      root.style.setProperty('--accent-solid', solid);
      root.style.setProperty('--accent-solid-deep', darkenHex(solid));
      root.style.setProperty('--accent-fg', luminance(solid) > 0.58 ? '#1B241E' : '#F2F0E8');
    }
  } else {
    root.dataset.photo = 'off';
  }

  return dark;
}
