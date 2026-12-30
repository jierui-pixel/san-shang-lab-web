import { useId } from 'react';

export interface ChartDatum {
  label: string;
  value: number;
}

function polar(cx: number, cy: number, radius: number, angle: number): [number, number] {
  return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
}

export function RadarChart({
  data,
  color = '#287e5d',
  soft = '#e7f1e8',
  compact = false,
}: {
  data: ChartDatum[];
  color?: string;
  soft?: string;
  compact?: boolean;
}) {
  const w = 360;
  const h = compact ? 270 : 310;
  const cx = 180;
  const cy = compact ? 134 : 148;
  const radius = compact ? 80 : 94;
  const n = Math.max(data.length, 3);
  const angles = data.map((_, i) => -Math.PI / 2 + (i * Math.PI * 2) / n);
  const ringValues = [0.25, 0.5, 0.75, 1];
  const outline = angles.map((a) => polar(cx, cy, radius, a));
  const dataPoints = data.map((d, i) => polar(cx, cy, (Math.max(0, Math.min(100, d.value)) / 100) * radius, angles[i]));
  const outlinePoints = outline.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const dataPointsStr = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <svg className="radar-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${data.map((d) => `${d.label} ${d.value}`).join('，')}`}>
      {ringValues.map((ratio) => (
        <polygon
          key={ratio}
          points={angles.map((a) => polar(cx, cy, radius * ratio, a).map((v) => v.toFixed(1)).join(',')).join(' ')}
          fill={ratio === 1 ? soft : 'none'}
          fillOpacity={ratio === 1 ? 0.35 : 1}
          stroke="var(--chart-grid, rgba(42,71,54,.14))"
          strokeWidth="1"
        />
      ))}
      {angles.map((a, i) => {
        const [x, y] = polar(cx, cy, radius, a);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--chart-grid, rgba(42,71,54,.14))" strokeWidth="1" />;
      })}
      <polygon points={dataPointsStr} fill={color} fillOpacity="0.17" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      {dataPoints.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="4.5" fill="var(--card)" stroke={color} strokeWidth="2.5" />
        </g>
      ))}
      {data.map((d, i) => {
        const [x, y] = polar(cx, cy, radius + (compact ? 22 : 26), angles[i]);
        const anchor = x > cx + 8 ? 'start' : x < cx - 8 ? 'end' : 'middle';
        const dy = y < cy - 12 ? -7 : y > cy + 12 ? 12 : 3;
        return (
          <g key={d.label}>
            <text x={x} y={y + dy} textAnchor={anchor} className="radar-label">{d.label}</text>
            <text x={x} y={y + dy + 16} textAnchor={anchor} className="radar-value" style={{ fill: color }}>{d.value}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function ScoreRing({
  value,
  label,
  size = 152,
  color = '#287e5d',
  suffix = '',
}: {
  value: number;
  label?: string;
  size?: number;
  color?: string;
  suffix?: string;
}) {
  const r = 58;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 152 152" width={size} height={size} aria-hidden="true">
        <circle cx="76" cy="76" r={r} fill="none" stroke="var(--ring-track, #e9eee6)" strokeWidth="9" />
        <circle
          cx="76"
          cy="76"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform="rotate(-90 76 76)"
          className="ring-progress"
        />
        <circle cx="76" cy="76" r="48" fill="none" stroke={color} strokeOpacity=".12" strokeWidth="1" strokeDasharray="2 5" />
      </svg>
      <div className="score-ring-copy">
        <strong style={{ color }}>{value}<small>{suffix}</small></strong>
        {label && <span>{label}</span>}
      </div>
    </div>
  );
}

export function LineChart({
  data,
  color = '#287e5d',
  height = 220,
  showDots = true,
}: {
  data: ChartDatum[];
  color?: string;
  height?: number;
  showDots?: boolean;
}) {
  const gradientId = useId().replace(/:/g, '');
  const w = 520;
  const h = height;
  const pad = { l: 34, r: 18, t: 18, b: 32 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const yFor = (v: number) => pad.t + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const xFor = (i: number) => {
    if (data.length <= 1) return pad.l + innerW / 2;
    return pad.l + (i / (data.length - 1)) * innerW;
  };
  const points = data.map((d, i) => [xFor(i), yFor(d.value)] as [number, number]);
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = points.length
    ? `${line} L ${points[points.length - 1][0].toFixed(1)} ${pad.t + innerH} L ${points[0][0].toFixed(1)} ${pad.t + innerH} Z`
    : '';

  return (
    <svg className="line-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="历史趋势折线图">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".24" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line x1={pad.l} x2={w - pad.r} y1={yFor(tick)} y2={yFor(tick)} stroke="var(--chart-grid, rgba(42,71,54,.12))" strokeDasharray="3 6" />
          <text x={pad.l - 8} y={yFor(tick) + 4} textAnchor="end" className="chart-tick">{tick}</text>
        </g>
      ))}
      {area && <path d={area} fill={`url(#${gradientId})`} />}
      {points.length > 1 && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
      {potentiallyShow(points, showDots, data, color, pad, yFor, w)}
      {data.map((d, i) => {
        const shouldShow = data.length <= 5 || i === 0 || i === data.length - 1 || i === Math.floor(data.length / 2);
        if (!shouldShow) return null;
        return (
          <text key={`${d.label}-${i}`} x={xFor(i)} y={h - 8} textAnchor="middle" className="chart-tick">{d.label}</text>
        );
      })}
    </svg>
  );
}

function potentiallyShow(
  points: [number, number][],
  showDots: boolean,
  data: ChartDatum[],
  color: string,
  pad: { l: number; r: number; t: number; b: number },
  yFor: (v: number) => number,
  w: number
) {
  if (!showDots) return null;
  return points.map(([x, y], i) => (
    <g key={i}>
      <circle cx={x} cy={y} r="5" fill="var(--card)" stroke={color} strokeWidth="2.5" />
      {data.length <= 7 && (
        <text x={x} y={Math.max(12, y - 12)} textAnchor="middle" className="chart-point-label" style={{ fill: color }}>{data[i].value}</text>
      )}
    </g>
  ));
}

export interface ComboDatum {
  label: string;
  fullDate: string;
  /** 当日平均分（0-100），无记录为 null */
  score: number | null;
  /** 累计平均分（0-100），无记录为 null */
  cumulative: number | null;
  minutes: number;
  count: number;
  /** 自定义悬停提示（按次数视图使用） */
  tip?: string;
}

/** 直方图（当日均分）+ 折线图（累计均分）组合图，X 轴日期、Y 轴分数 */
export function BarLineComboChart({
  data,
  color = '#287e5d',
  height = 200,
}: {
  data: ComboDatum[];
  color?: string;
  height?: number;
}) {
  const w = 400;
  const h = height;
  const pad = { l: 30, r: 12, t: 14, b: 28 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const slot = innerW / Math.max(data.length, 1);
  const barW = Math.min(20, Math.max(6, slot * 0.54));
  const yFor = (v: number) => pad.t + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const xFor = (i: number) => pad.l + slot * (i + 0.5);
  const linePoints = data
    .map((d, i) => (d.cumulative === null ? null : ([xFor(i), yFor(d.cumulative)] as [number, number])))
    .filter((p): p is [number, number] => p !== null);
  const line = linePoints.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const labelStep = data.length > 7 ? 2 : 1;

  return (
    <svg className="combo-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="训练分数按日期的直方图与折线组合图">
      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line x1={pad.l} x2={w - pad.r} y1={yFor(tick)} y2={yFor(tick)} stroke="var(--chart-grid, rgba(42,71,54,.12))" strokeDasharray="3 6" />
          <text x={pad.l - 7} y={yFor(tick) + 4} textAnchor="end" className="chart-tick">{tick}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const x = xFor(i);
        const hasScore = d.score !== null;
        return (
          <g key={d.fullDate}>
            {hasScore && (
              <rect
                x={x - barW / 2}
                y={yFor(d.score!)}
                width={barW}
                height={Math.max(2, pad.t + innerH - yFor(d.score!))}
                rx="3"
                fill={color}
                fillOpacity="0.28"
                stroke={color}
                strokeOpacity="0.55"
                strokeWidth="1"
              >
                <title>{d.tip || `${d.fullDate}：${d.count} 次训练，当日均分 ${d.score} 分，时长 ${d.minutes} 分钟`}</title>
              </rect>
            )}
            {(i % labelStep === 0 || i === data.length - 1) && (
              <text x={x} y={h - 8} textAnchor="middle" className="chart-tick">{d.label}</text>
            )}
          </g>
        );
      })}
      {linePoints.length > 1 && (
        <path d={line} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {data.map((d, i) =>
        d.cumulative === null ? null : (
          <circle key={`dot-${d.fullDate}`} cx={xFor(i)} cy={yFor(d.cumulative)} r="3.8" fill="var(--card)" stroke={color} strokeWidth="2.2">
            <title>{`${d.fullDate}：累计均分 ${d.cumulative} 分`}</title>
          </circle>
        )
      )}
    </svg>
  );
}

export interface ForecastDatum {
  label: string;
  value: number;
}

/** 训练走势 + 未来趋势：实线为已有分数，虚线为线性回归预测 */
export function ForecastLineChart({
  actual,
  forecast = [],
  color = '#287e5d',
  height = 232,
}: {
  actual: ForecastDatum[];
  forecast?: ForecastDatum[];
  color?: string;
  height?: number;
}) {
  const gradientId = useId().replace(/:/g, '');
  const w = 640;
  const h = height;
  const pad = { l: 36, r: 22, t: 22, b: 34 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const total = Math.max(actual.length + forecast.length, 1);
  const yFor = (v: number) => pad.t + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;
  const xFor = (i: number) => pad.l + (total === 1 ? innerW / 2 : (i / (total - 1)) * innerW);
  const actualPts = actual.map((d, i) => [xFor(i), yFor(d.value)] as [number, number]);
  const forecastPts = forecast.map((d, i) => [xFor(actual.length + i), yFor(d.value)] as [number, number]);
  const toPath = (pts: [number, number][]) => pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const actualPath = toPath(actualPts);
  const area = actualPts.length
    ? `${actualPath} L ${actualPts[actualPts.length - 1][0].toFixed(1)} ${pad.t + innerH} L ${actualPts[0][0].toFixed(1)} ${pad.t + innerH} Z`
    : '';
  const forecastPtsWithAnchor = actualPts.length && forecastPts.length ? [actualPts[actualPts.length - 1], ...forecastPts] : forecastPts;
  const forecastPath = toPath(forecastPtsWithAnchor);
  const dividerX = actual.length ? xFor(actual.length - 1) : pad.l;
  const labelEvery = Math.max(1, Math.ceil(total / 7));
  const allData = [...actual, ...forecast];
  const lastActual = actual[actual.length - 1];
  const lastForecast = forecast[forecast.length - 1];

  return (
    <svg className="forecast-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`训练分数走势与未来趋势：${allData.map((d) => `${d.label} ${d.value} 分`).join('，')}`}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {forecast.length > 0 && (
        <rect
          x={dividerX}
          y={pad.t}
          width={Math.max(0, w - pad.r - dividerX)}
          height={innerH}
          fill={color}
          fillOpacity="0.05"
        />
      )}
      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line x1={pad.l} x2={w - pad.r} y1={yFor(tick)} y2={yFor(tick)} stroke="var(--chart-grid, rgba(42,71,54,.12))" strokeDasharray="3 6" />
          <text x={pad.l - 8} y={yFor(tick) + 4} textAnchor="end" className="chart-tick">{tick}</text>
        </g>
      ))}
      {area && <path d={area} fill={`url(#${gradientId})`} />}
      {actualPts.length > 1 && <path d={actualPath} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
      {forecastPts.length > 0 && <path d={forecastPath} fill="none" stroke={color} strokeWidth="2.2" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />}
      {forecast.length > 0 && (
        <>
          <line x1={dividerX} x2={dividerX} y1={pad.t} y2={pad.t + innerH} stroke="var(--chart-grid, rgba(42,71,54,.18))" strokeDasharray="2 4" />
          <text x={dividerX + 6} y={pad.t + 11} className="chart-predict-tag">预测</text>
        </>
      )}
      {actualPts.map(([x, y], i) => (
        <circle key={`a-${i}`} cx={x} cy={y} r="4.6" fill="var(--card)" stroke={color} strokeWidth="2.4">
          <title>{`${actual[i].label}：${actual[i].value} 分`}</title>
        </circle>
      ))}
      {forecastPts.map(([x, y], i) => (
        <circle key={`f-${i}`} cx={x} cy={y} r="4.2" fill="var(--card)" stroke={color} strokeWidth="2" strokeDasharray="2.5 2.5" opacity="0.85">
          <title>{`预测 ${forecast[i].label}：${forecast[i].value} 分`}</title>
        </circle>
      ))}
      {lastActual && (
        <text x={xFor(actual.length - 1)} y={Math.max(12, yFor(lastActual.value) - 11)} textAnchor="middle" className="chart-point-label" style={{ fill: color }}>{lastActual.value}</text>
      )}
      {lastForecast && (
        <text x={xFor(actual.length + forecast.length - 1)} y={Math.max(12, yFor(lastForecast.value) - 11)} textAnchor="middle" className="chart-point-label is-forecast">{lastForecast.value}</text>
      )}
      {allData.map((d, i) => {
        const isForecast = i >= actual.length;
        if (!(i === 0 || i === total - 1 || i === actual.length - 1 || (i % labelEvery === 0 && !isForecast))) return null;
        return (
          <text key={`${d.label}-${i}`} x={xFor(i)} y={h - 9} textAnchor="middle" className={`chart-tick ${isForecast ? 'is-forecast' : ''}`}>{d.label}</text>
        );
      })}
    </svg>
  );
}

export function SparkBars({ data, color = '#287e5d' }: { data: ChartDatum[]; color?: string }) {
  const max = Math.max(100, ...data.map((d) => d.value));
  return (
    <div className="spark-bars" aria-hidden="true">
      {data.map((d, i) => (
        <span key={i} className="spark-bar" title={`${d.label} ${d.value}`}>
          <i style={{ height: `${Math.max(4, (d.value / max) * 100)}%`, background: color }} />
        </span>
      ))}
    </div>
  );
}
