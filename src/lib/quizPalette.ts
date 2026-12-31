/**
 * 答题页动态配色模块
 * ------------------------------------------------------------
 * 复刻原小程序答题页的「每 10 题换一组页面主色」功能：
 * - 题目按答题卡分为若干组，每组 10 题；
 * - 组色从 6 个柔和色里按组序循环；
 * - 页面背景渐变、卡片描边、进度条、选中项、答题卡已答格都由当前组色派生；
 * - 深色与浅色主题各用一套混色比例，保证深色下不刺眼、文字仍清楚。
 */

/** 每组题数：与原小程序一致，每 10 题切换一次颜色 */
export const GROUP_SIZE = 10;

/** 6 个分组主色：薄荷绿、丁香紫、蜜桃橙、雾霾蓝、奶油黄、藕粉 */
export const GROUP_COLORS = ['#B5EAD7', '#E2D5F8', '#FFD3B6', '#C7E7F3', '#FFF1A8', '#F8C8DC'];

/** 按组序号循环取组色 */
export function colorOfGroup(groupIndex: number): string {
  return GROUP_COLORS[((groupIndex % GROUP_COLORS.length) + GROUP_COLORS.length) % GROUP_COLORS.length];
}

/** 把 #RRGGBB 转成 [r, g, b]，异常值退回白色 */
function hexToRgb(hex: string): [number, number, number] {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return [255, 255, 255];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** 混色：ratio 是 base 的占比，0 = 原色，1 = 纯 base，返回大写 #RRGGBB */
function mixHex(color: string, base: string, ratio: number): string {
  const a = hexToRgb(color);
  const b = hexToRgb(base);
  const out = a.map((v, i) => Math.round(v * (1 - ratio) + b[i] * ratio));
  return '#' + out.map((v) => (v < 16 ? '0' : '') + v.toString(16)).join('').toUpperCase();
}

/** 由组色派生出的整页配色变量 */
export interface QuizPalette {
  groupColor: string;
  pageA: string;
  pageB: string;
  pageC: string;
  groupLine: string;
  groupSoft: string;
  groupTint: string;
  groupDeep: string;
  groupDeepInk: string;
}

/** 与原小程序 pagePalette 相同的派生算法，dark 控制深浅色主题 */
export function pagePalette(color: string, dark: boolean): QuizPalette {
  const base = dark ? '#0E1612' : '#FFFFFF';
  return {
    groupColor: color,
    pageA: mixHex(color, base, dark ? 0.92 : 0.88),
    pageB: mixHex(color, base, dark ? 0.84 : 0.50),
    pageC: mixHex(color, base, dark ? 0.94 : 0.84),
    groupLine: mixHex(color, base, dark ? 0.55 : 0.22),
    groupSoft: mixHex(color, base, dark ? 0.88 : 0.72),
    // 选中项底色：浅色下比页面底更沉一档，深色下用压暗的组色
    groupTint: dark ? mixHex(color, base, 0.62) : mixHex(color, '#FFFFFF', 0.24),
    // 强调色：浅色下把组色压深承托白字，深色下提亮组色承托深字
    groupDeep: dark ? mixHex(color, '#FFFFFF', 0.18) : mixHex(color, '#1F2328', 0.68),
    groupDeepInk: dark ? '#10201A' : '#FFFFFF',
  };
}

/** 根据当前题目序号和深浅色主题，拿到这一题的整页配色 */
export function quizPaletteAt(index: number, dark: boolean): QuizPalette {
  const groupColor = colorOfGroup(Math.floor(index / GROUP_SIZE));
  return pagePalette(groupColor, dark);
}

/** 把配色转成可挂到元素上的 CSS 变量对象 */
export function paletteStyle(palette: QuizPalette): Record<string, string> {
  return {
    '--group-color': palette.groupColor,
    '--page-a': palette.pageA,
    '--page-b': palette.pageB,
    '--page-c': palette.pageC,
    '--group-line': palette.groupLine,
    '--group-soft': palette.groupSoft,
    '--group-tint': palette.groupTint,
    '--group-deep': palette.groupDeep,
    '--group-deep-ink': palette.groupDeepInk,
  };
}
