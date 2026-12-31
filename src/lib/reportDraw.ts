/**
 * 长图绘制器：移植自小程序 utils/share-report-draw.js（纯 canvas 2D）。
 * 布局原则与原版一致：每段文字按 measureText 量宽折行，y 由上一段实际行数推进。
 * 相比原版多了一个 sections 区块，用来完整排版训练结果这类长内容。
 * 长图固定采用原版的长版式：解读与行动建议按实际行数完整排版，不裁行。
 */

export interface ReportRadarItem {
  label: string;
  value: number;
  color?: string;
}

export interface ReportBarItem {
  label: string;
  value: number;
  color?: string;
}

export interface ReportInsight {
  title?: string;
  body: string;
}

export interface ReportAction {
  title?: string;
  body: string;
}

export interface ReportSectionItem {
  tag?: string;
  head?: string;
  body: string;
}

export interface ReportSection {
  title: string;
  items: ReportSectionItem[];
}

export interface ReportModel {
  accent: string;
  title: string;
  big: string;
  bigLabel?: string;
  headline?: string;
  radar?: { title?: string; items: ReportRadarItem[]; showLabels?: boolean; note?: string };
  gauge?: { title?: string; value: number; label?: string };
  bars?: { title?: string; items: ReportBarItem[] };
  histogram?: { title?: string; counts: number[]; maxOption: number };
  metrics?: { label: string; value: string }[];
  insights?: ReportInsight[];
  actions?: ReportAction[];
  sections?: ReportSection[];
  quote?: string;
}

// 闭合标点不落到下一行行首
const CLOSING_PUNCT = '，。！？；：、）》」』】…·%';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const chars = String(text == null ? '' : text).split('');
  const lines: string[] = [];
  let line = '';
  chars.forEach((ch) => {
    const test = line + ch;
    if (line && ctx.measureText(test).width > maxWidth && CLOSING_PUNCT.indexOf(ch) === -1) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  });
  if (line || !lines.length) lines.push(line);
  return lines;
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const value = String(text == null ? '' : text);
  if (ctx.measureText(value).width <= maxWidth) return value;
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    if (ctx.measureText(out + value.charAt(i) + '…').width > maxWidth) break;
    out += value.charAt(i);
  }
  return out + '…';
}

function hexToRgba(hex: string, alpha: number): string {
  const value = String(hex || '#2F9E6B').replace('#', '');
  const full = value.length === 3
    ? value.charAt(0) + value.charAt(0) + value.charAt(1) + value.charAt(1) + value.charAt(2) + value.charAt(2)
    : value;
  const r = parseInt(full.slice(0, 2), 16) || 47;
  const g = parseInt(full.slice(2, 4), 16) || 158;
  const b = parseInt(full.slice(4, 6), 16) || 107;
  return `rgba(${r},${g},${b},${alpha})`;
}

function clipLines(ctx: CanvasRenderingContext2D, lines: string[], maxLines: number, maxWidth: number): string[] {
  const arr = (lines || []).slice(0, maxLines || lines.length);
  if (lines && lines.length > arr.length && arr.length) {
    let last = arr[arr.length - 1];
    while (last && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
    arr[arr.length - 1] = last + '…';
  }
  return arr;
}

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
  color: string,
  font: string
): number {
  if (font) ctx.font = font;
  if (color) ctx.fillStyle = color;
  const lines = wrap(ctx, value, maxWidth);
  const arr = clipLines(ctx, lines, maxLines, maxWidth);
  arr.forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
  return y + arr.length * lineHeight;
}

function section(ctx: CanvasRenderingContext2D, label: string, y: number, right: number, accent: string, size = 9.5): number {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = accent;
  ctx.fillText(label, 28, y);
  const labelWidth = ctx.measureText(label).width;
  ctx.beginPath();
  ctx.moveTo(28 + labelWidth + 8, y + size / 2);
  ctx.lineTo(right, y + size / 2);
  ctx.strokeStyle = hexToRgba(accent, 0.18);
  ctx.lineWidth = 1;
  ctx.stroke();
  return y + size + 8;
}

function radar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  items: ReportRadarItem[],
  accent: string,
  showLabels?: boolean
) {
  const list = items || [];
  const count = list.length;
  if (count < 3) return;
  const start = -Math.PI / 2;
  const rings = 4;

  const point = (index: number, ratio: number) => {
    const angle = start + (Math.PI * 2 * index) / count;
    return { x: cx + Math.cos(angle) * radius * ratio, y: cy + Math.sin(angle) * radius * ratio, angle };
  };

  for (let ring = 1; ring <= rings; ring += 1) {
    const ratio = ring / rings;
    ctx.beginPath();
    for (let i = 0; i < count; i += 1) {
      const p = point(i, ratio);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = ring === rings ? hexToRgba(accent, 0.34) : hexToRgba(accent, 0.13);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (let i = 0; i < count; i += 1) {
    const p = point(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = hexToRgba(accent, 0.12);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const value = Math.max(0, Math.min(100, Number(list[i].value) || 0)) / 100;
    const p = point(i, Math.max(value, 0.03));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = hexToRgba(accent, 0.18);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 0; i < count; i += 1) {
    const value = Math.max(0, Math.min(100, Number(list[i].value) || 0)) / 100;
    const p = point(i, Math.max(value, 0.03));
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = list[i].color || accent;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  if (!showLabels) return;
  ctx.font = '8px sans-serif';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i += 1) {
    const angle = start + (Math.PI * 2 * i) / count;
    const lx = cx + Math.cos(angle) * (radius + 11);
    const ly = cy + Math.sin(angle) * (radius + 11);
    const label = fit(ctx, list[i].label || '', 40);
    const cos = Math.cos(angle);
    if (cos > 0.25) ctx.textAlign = 'left';
    else if (cos < -0.25) ctx.textAlign = 'right';
    else ctx.textAlign = 'center';
    ctx.fillStyle = '#5A6A60';
    ctx.fillText(label, lx, ly);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
}

function bars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  items: ReportBarItem[],
  accent: string,
  limit: number,
  rowHeight: number
): number {
  const list = (items || []).slice(0, limit || items.length);
  const rowH = rowHeight || 16;
  const labelW = 56;
  const valueW = 26;
  const trackX = x + labelW;
  const trackW = Math.max(24, width - labelW - valueW - 4);
  list.forEach((item, index) => {
    const top = y + index * rowH;
    ctx.font = '9px sans-serif';
    ctx.fillStyle = '#3E4A42';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fit(ctx, item.label, labelW - 4), x, top + 2);
    const value = Math.max(0, Math.min(100, Number(item.value) || 0));
    roundRect(ctx, trackX, top + 4, trackW, 5, 2.5);
    ctx.fillStyle = 'rgba(47, 158, 107, 0.10)';
    ctx.fill();
    if (value > 0) {
      roundRect(ctx, trackX, top + 4, Math.max(2, (trackW * value) / 100), 5, 2.5);
      ctx.fillStyle = item.color || accent;
      ctx.fill();
    }
    ctx.font = 'bold 9px sans-serif';
    ctx.fillStyle = '#1F2937';
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(value)), trackX + trackW + 4, top + 1);
    ctx.textAlign = 'left';
  });
  return y + list.length * rowH;
}

function gauge(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, value: number, accent: string, label?: string) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2);
  ctx.strokeStyle = 'rgba(47, 158, 107, 0.12)';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, Math.PI * (1 + v / 100));
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#1F2937';
  ctx.fillText(String(Math.round(v)), cx, cy - 30);
  ctx.font = '8px sans-serif';
  ctx.fillStyle = '#7B8B80';
  ctx.fillText(label || '总分', cx, cy - 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.font = '7.5px sans-serif';
  ctx.fillStyle = '#9AA79F';
  ctx.fillText('0', cx - radius - 4, cy + 4);
  ctx.fillText('100', cx + radius - 10, cy + 4);
}

function histogram(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  counts: number[],
  maxOption: number,
  accent: string,
  height: number
): number {
  const arr = counts || [];
  const max = Math.max(1, Number(maxOption) || arr.length - 1 || 5);
  const cols = max;
  const gap = 4;
  const colW = (width - gap * (cols - 1)) / cols;
  let peak = 1;
  for (let i = 1; i <= max; i += 1) peak = Math.max(peak, arr[i] || 0);
  const h = height || 46;
  const topPad = 10;
  const barArea = Math.max(10, h - topPad - 12);
  for (let i = 1; i <= max; i += 1) {
    const count = arr[i] || 0;
    const bh = Math.max(count ? 4 : 1, (count / peak) * barArea);
    const bx = x + (i - 1) * (colW + gap);
    const by = y + topPad + (barArea - bh);
    roundRect(ctx, bx, by, colW, bh, 3);
    ctx.fillStyle = count ? accent : 'rgba(47, 158, 107, 0.12)';
    ctx.fill();
    ctx.font = '7.5px sans-serif';
    ctx.fillStyle = '#7B8B80';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), bx + colW / 2, by - 9);
    ctx.fillText(String(i), bx + colW / 2, y + h - 8);
  }
  ctx.textAlign = 'left';
  return y + h;
}

/**
 * 核心排版：按给定画布高度绘制，返回内容底部 y。
 * @param dry 只排版不输出背景（用于量高；文字与分隔线仍会画到传入的 ctx 上，量高请用独立的 ctx）
 */
function paintContent(ctx: CanvasRenderingContext2D, W: number, H: number, model: ReportModel, dry: boolean): number {
  const accent = model.accent || '#2F9E6B';
  const left = 28;
  const right = W - 28;
  const width = right - left;
  const contentBottom = H - 34;

  if (!dry) {
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#F7FCF9');
    bg.addColorStop(0.5, '#E9F6EF');
    bg.addColorStop(1, '#FBFDFB');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = hexToRgba(accent, 0.08);
    ctx.beginPath();
    ctx.arc(W - 18, 30, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(22, H - 40, 56, 0, Math.PI * 2);
    ctx.fill();

    roundRect(ctx, 12, 12, W - 24, H - 24, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 0.10);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  let y = 34;
  ctx.font = 'bold 9px sans-serif';
  ctx.fillStyle = accent;
  if (!dry) ctx.fillText('自画像  SELF PORTRAIT', left, y);
  y += 18;
  const titleFont = 'bold 24px sans-serif';
  y = text(ctx, model.title || '', left, y, width, 28, 2, '#1F2937', titleFont) + 10;

  // 分数区：左侧大数字，右侧档位，底部一句画像
  const heroH = 94;
  if (!dry) {
    roundRect(ctx, left, y, width, heroH, 14);
    ctx.fillStyle = hexToRgba(accent, 0.07);
    ctx.fill();
    roundRect(ctx, left, y, 4, heroH, 2);
    ctx.fillStyle = accent;
    ctx.fill();
  }

  const bigFont = /^[A-Z]{3,4}$/.test(String(model.big || '')) ? 30 : 44;
  ctx.font = `bold ${bigFont}px sans-serif`;
  ctx.fillStyle = '#1F2937';
  if (!dry) ctx.fillText(model.big || '—', left + 14, y + 7);
  const bigW = ctx.measureText(model.big || '—').width;

  const label = model.bigLabel || '';
  if (label) {
    ctx.font = 'bold 9.5px sans-serif';
    const pillX = left + 14 + bigW + 12;
    const labelW = Math.max(24, Math.min(right - pillX - 6, ctx.measureText(label).width + 14));
    if (labelW > 20 && !dry) {
      roundRect(ctx, pillX, y + 14, labelW, 17, 9);
      ctx.fillStyle = hexToRgba(accent, 0.14);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.fillText(fit(ctx, label, labelW - 10), pillX + labelW / 2, y + 18);
      ctx.textAlign = 'left';
    }
  }

  const headlineY = y + heroH - 28;
  if (!dry) text(ctx, model.headline || '', left + 14, headlineY, width - 24, 13, 2, '#3E4A42', '9.5px sans-serif');
  y += heroH + 12;

  if (model.radar && (model.radar.items || []).length >= 3) {
    y = section(ctx, model.radar.title || '结构雷达', y, right, accent);
    const size = 176;
    const radarPad = 8;
    if (!dry) radar(ctx, left + width / 2, y + size / 2 + radarPad, size / 2 - 10, model.radar.items, accent, model.radar.showLabels);
    y += size + radarPad + 12;
    if (model.radar.note) {
      ctx.font = '8px sans-serif';
      ctx.fillStyle = '#8C9A90';
      ctx.textAlign = 'center';
      if (!dry) ctx.fillText(fit(ctx, model.radar.note, width), left + width / 2, y);
      ctx.textAlign = 'left';
      y += 12;
    }
    y += 6;
  }

  if (model.gauge) {
    y = section(ctx, model.gauge.title || '总分刻度', y, right, accent);
    const radius = 58;
    if (!dry) gauge(ctx, left + width / 2, y + radius + 6, radius, model.gauge.value, accent, model.gauge.label);
    y += radius + 18;
  }

  if (model.bars && (model.bars.items || []).length) {
    y = section(ctx, model.bars.title || '分布', y, right, accent);
    const limit = Math.min(10, model.bars.items.length);
    if (!dry) y = bars(ctx, left, y, width, model.bars.items, accent, limit, 17) + 6;
    else y += limit * 17 + 6;
  }

  if (model.histogram) {
    y = section(ctx, model.histogram.title || '作答分布', y, right, accent);
    if (!dry) y = histogram(ctx, left, y, width, model.histogram.counts, model.histogram.maxOption, accent, 52) + 8;
    else y += 52 + 8;
  }

  if (model.metrics && model.metrics.length) {
    const top = y;
    const colW = width / model.metrics.length;
    if (!dry) {
      model.metrics.forEach((metric, index) => {
        const cx = left + index * colW;
        if (index > 0) {
          ctx.beginPath();
          ctx.moveTo(cx - 4, top + 3);
          ctx.lineTo(cx - 4, top + 34);
          ctx.strokeStyle = 'rgba(31, 41, 55, 0.08)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.font = 'bold 14px sans-serif';
        ctx.fillStyle = '#1F2937';
        ctx.textAlign = 'center';
        ctx.fillText(metric.value || '—', cx + colW / 2, top + 4);
        ctx.font = '8px sans-serif';
        ctx.fillStyle = '#8C9A90';
        ctx.fillText(metric.label || '', cx + colW / 2, top + 24);
        ctx.textAlign = 'left';
      });
    }
    y += 40;
  }

  const insights = model.insights || [];
  if (insights.length && y + 28 <= contentBottom) {
    y = section(ctx, '这次读起来', y, right, accent);
    insights.forEach((item) => {
      if (y + 14 > contentBottom) return;
      if (item.title) {
        ctx.font = 'bold 9.5px sans-serif';
        ctx.fillStyle = accent;
        if (!dry) ctx.fillText(fit(ctx, item.title, 54), left, y);
        ctx.font = '9.5px sans-serif';
        ctx.fillStyle = '#3E4A42';
        const bodyX = left + 58;
        const lines = wrap(ctx, item.body || '', width - 58);
        if (!dry) {
          lines.forEach((line, index) => {
            if (y + index * 14 + 13 > contentBottom) return;
            ctx.fillText(line, bodyX, y + index * 14);
          });
        }
        y += lines.length * 14 + 7;
      } else {
        y = text(ctx, item.body || '', left, y, width, 14, 0, '#3E4A42', '9.5px sans-serif') + 6;
      }
    });
    y += 2;
  }

  if (model.actions && model.actions.length && y + 22 <= contentBottom) {
    y = section(ctx, '下一步', y, right, accent);
    model.actions.forEach((item) => {
      if (y + 14 > contentBottom) return;
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = accent;
      if (!dry) ctx.fillText('·', left, y);
      ctx.font = '9.5px sans-serif';
      ctx.fillStyle = '#3E4A42';
      const lines = wrap(ctx, (item.title ? `${item.title}：` : '') + (item.body || ''), width - 12);
      if (!dry) {
        lines.forEach((line, index) => {
          if (y + index * 14 + 13 > contentBottom) return;
          ctx.fillText(line, left + 10, y + index * 14);
        });
      }
      y += lines.length * 14 + 5;
    });
  }

  // 附加区块：逐条完整排版、不裁行
  for (const sec of model.sections || []) {
    if (!sec.items.length || y + 26 > contentBottom) continue;
    y = section(ctx, sec.title, y, right, accent);
    for (const item of sec.items) {
      if (y + 14 > contentBottom) break;
      if (item.tag) {
        ctx.font = 'bold 9px sans-serif';
        const tagW = Math.min(72, ctx.measureText(item.tag).width + 14);
        if (!dry) {
          roundRect(ctx, left, y, tagW, 15, 7);
          ctx.fillStyle = hexToRgba(accent, 0.10);
          ctx.fill();
          ctx.fillStyle = accent;
          ctx.fillText(fit(ctx, item.tag, tagW - 10), left + 7, y + 3);
        }
        y += 19;
      }
      if (item.head) {
        ctx.font = 'bold 9.5px sans-serif';
        ctx.fillStyle = '#1F2937';
        if (!dry) ctx.fillText(fit(ctx, item.head, width), left, y);
        y += 14;
      }
      ctx.font = '9.5px sans-serif';
      ctx.fillStyle = '#3E4A42';
      const paragraphs = String(item.body || '').split(/\n+/).map((p) => p.trim()).filter(Boolean);
      paragraphs.forEach((para, pIndex) => {
        const lines = wrap(ctx, para, width - 2);
        if (!dry) {
          lines.forEach((line, index) => {
            if (y + index * 14 + 13 > contentBottom) return;
            ctx.fillText(line, left + 2, y + index * 14);
          });
        }
        y += lines.length * 14 + (pIndex < paragraphs.length - 1 ? 4 : 0);
      });
      y += 8;
    }
    y += 2;
  }

  if (model.quote && y < contentBottom - 18) {
    if (!dry) {
      ctx.beginPath();
      ctx.moveTo(left, y + 3);
      ctx.lineTo(right, y + 3);
      ctx.strokeStyle = hexToRgba(accent, 0.12);
      ctx.lineWidth = 1;
      ctx.stroke();
      y += 10;
      text(ctx, model.quote, left, y, width, 13, 1, '#8C9A90', '9px sans-serif');
    } else {
      y += 10 + 13;
    }
  }

  return y;
}

/** 只量高不绘制：返回当前内容下的内容底部 y（请传入独立的 ctx，避免量高时画上去的文字混入正式画布）。 */
export function measureHeight(ctx: CanvasRenderingContext2D, W: number, model: ReportModel): number {
  return Math.ceil(paintContent(ctx, W, 100000, model, true));
}

export function drawReport(ctx: CanvasRenderingContext2D, W: number, H: number, model: ReportModel): void {
  paintContent(ctx, W, H, model, false);
}
