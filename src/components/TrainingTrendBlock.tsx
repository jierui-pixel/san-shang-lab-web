import { useState } from 'react';
import { Clock3 } from 'lucide-react';
import { BarLineComboChart } from './Charts';
import type { ComboDatum } from './Charts';
import { QUOTIENTS, TRAINING_ITEMS } from '../lib/data';
import { dayKey } from '../lib/helpers';
import { useApp } from '../lib/storage';

export const QUOTIENT_TRAINING = QUOTIENTS.map((q) => ({
  quotient: q,
  item: TRAINING_ITEMS.find((it) => it.kind === 'quotient' && it.key === q.key),
})).filter((entry): entry is { quotient: (typeof QUOTIENTS)[number]; item: (typeof TRAINING_ITEMS)[number] } => !!entry.item);

const CHART_DAYS = 10;

/** 十商训练分数组合图（柱：当日均分 / 单次得分；线：累计均分），首页与记录页共用 */
export function QuotientTrainingTrendBlock({ selectedKey }: { selectedKey: string }) {
  const { state } = useApp();
  const [chartMode, setChartMode] = useState<'date' | 'count'>('date');
  const entry = QUOTIENT_TRAINING.find((e) => e.quotient.key === selectedKey) || QUOTIENT_TRAINING[0];
  const { quotient: meta, item } = entry;
  const records = state.practice.filter((p) => p.dim === item.key);
  const minutesOf = (sceneKey: string) => item.scenes.find((s) => s.key === sceneKey)?.question?.minutes || 5;

  const byDate = new Map<string, { scores: number[]; minutes: number }>();
  records.forEach((p) => {
    const key = dayKey(p.ts);
    const agg = byDate.get(key) || { scores: [], minutes: 0 };
    agg.scores.push(p.evaluation.score);
    agg.minutes += minutesOf(p.sceneKey);
    byDate.set(key, agg);
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const datePoints: ComboDatum[] = [];
  let cumSum = 0;
  let cumCount = 0;
  for (let i = CHART_DAYS - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = dayKey(d.getTime());
    const agg = byDate.get(key);
    const score = agg ? Math.round(agg.scores.reduce((a, b) => a + b, 0) / agg.scores.length) : null;
    if (agg) agg.scores.forEach((s) => { cumSum += s; cumCount += 1; });
    datePoints.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      fullDate: key,
      score,
      cumulative: cumCount ? Math.round(cumSum / cumCount) : null,
      minutes: agg?.minutes || 0,
      count: agg?.scores.length || 0,
    });
  }

  // 按训练次数：同一天练很多次时，每次单独一个点
  const asc = [...records].sort((a, b) => a.ts - b.ts);
  const runningAvg: number[] = [];
  let runningSum = 0;
  asc.forEach((p, i) => {
    runningSum += p.evaluation.score;
    runningAvg.push(Math.round(runningSum / (i + 1)));
  });
  const startIdx = Math.max(0, asc.length - 12);
  const countPoints: ComboDatum[] = asc.slice(startIdx).map((p, i) => {
    const idx = startIdx + i;
    const d = new Date(p.ts);
    const minutes = minutesOf(p.sceneKey);
    const fullDate = `第 ${idx + 1} 次 · ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return {
      label: String(idx + 1),
      fullDate,
      score: p.evaluation.score,
      cumulative: runningAvg[idx],
      minutes,
      count: 1,
      tip: `${fullDate}：得分 ${p.evaluation.score} 分，时长 ${minutes} 分钟`,
    };
  });

  const points = chartMode === 'date' ? datePoints : countPoints;
  const totalMinutes = records.reduce((sum, p) => sum + minutesOf(p.sceneKey), 0);
  const avgScore = records.length ? Math.round(records.reduce((sum, p) => sum + p.evaluation.score, 0) / records.length) : 0;

  return (
    <div className="training-chart-block">
      <div className="training-chart-head">
        <div>
          <p className="section-kicker">训练分数 · {chartMode === 'date' ? '按日期' : '按次数'}</p>
          <h3>{meta.name}表现<span className="training-duration"><Clock3 size={12} /> {totalMinutes} 分钟</span></h3>
        </div>
        <div className="chart-mode-toggle" role="group" aria-label="切换图表横轴">
          <button type="button" className={chartMode === 'date' ? 'is-active' : ''} onClick={() => setChartMode('date')} aria-pressed={chartMode === 'date'}>日期</button>
          <button type="button" className={chartMode === 'count' ? 'is-active' : ''} onClick={() => setChartMode('count')} aria-pressed={chartMode === 'count'}>次数</button>
        </div>
      </div>
      <div className="training-chart-canvas">
        <BarLineComboChart data={points} color="var(--brand)" height={186} />
        {!records.length && <p className="training-chart-empty">完成一次{meta.name}训练，这里会出现分数柱和趋势线</p>}
      </div>
      <div className="training-chart-foot">
        <span><i className="combo-legend-bar" /> {chartMode === 'date' ? '当日均分' : '单次得分'}</span>
        <span><i className="combo-legend-line" /> 累计均分</span>
        <span className="training-chart-stat">{records.length ? `${records.length} 次 · 均分 ${avgScore}` : '暂无训练分数'}</span>
      </div>
    </div>
  );
}
