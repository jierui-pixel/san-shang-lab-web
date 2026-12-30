import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Clock3,
  Feather,
  Leaf,
  PenLine,
  Sparkles,
} from 'lucide-react';
import { BarLineComboChart } from '../components/Charts';
import type { ComboDatum } from '../components/Charts';
import { QUOTIENTS, TRAINING_ITEMS, getQuotient } from '../lib/data';
import {
  activityCounts,
  currentStreak,
  dayKey,
  displayRecordValue,
  greetingOf,
  latestQuotientRecords,
  localDateLabel,
  recordAccent,
  relativeTime,
  sortedRecords,
} from '../lib/helpers';
import { useApp } from '../lib/storage';

function OrbitBubble({
  name,
  value,
  tested,
  index,
  total,
  bubbleRef,
}: {
  name: string;
  value: string;
  tested: boolean;
  index: number;
  total: number;
  bubbleRef: (el: HTMLAnchorElement | null) => void;
}) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / total;
  const left = 50 + Math.cos(angle) * 41;
  const top = 50 + Math.sin(angle) * 35.5;
  const score = Number(value);
  return (
    <Link
      ref={bubbleRef}
      draggable={false}
      to={`/assess/quotient/${QUOTIENTS[index].key}`}
      className={`orbit-bubble ${tested ? 'is-tested' : 'is-blank'} ${tested && score >= 80 ? 'is-high' : ''}`}
      style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${index * 0.22}s` }}
      aria-label={`${name}${tested ? `，最近 ${value} 分` : '，还没有测评'}`}
    >
      <span className="orbit-bubble-name">{name}</span>
      <strong>{tested ? value : '未测'}</strong>
    </Link>
  );
}

function OrbitMap() {
  const { state } = useApp();
  const latest = latestQuotientRecords(state.records);
  const covered = QUOTIENTS.filter((q) => latest[q.key]).length;
  const wrapRef = useRef<HTMLDivElement>(null);
  const bubbleRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let pressed = false;
    let dragging = false;
    let suppressClick = false;
    let downX = 0;
    let downY = 0;
    let lastAngle: number | null = null;
    const targetRot = { value: 0 };
    const currentRot = { value: 0 };

    const angleAt = (clientX: number, clientY: number) => {
      const rect = wrap.getBoundingClientRect();
      return Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pressed = true;
      dragging = false;
      suppressClick = false;
      downX = e.clientX;
      downY = e.clientY;
      lastAngle = angleAt(e.clientX, e.clientY);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pressed) return;
      if (!dragging) {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) return;
        dragging = true;
        wrap.classList.add('is-dragging');
        try { wrap.setPointerCapture(e.pointerId); } catch { /* 忽略捕获失败 */ }
        lastAngle = angleAt(e.clientX, e.clientY);
        return;
      }
      const angle = angleAt(e.clientX, e.clientY);
      if (lastAngle !== null) {
        let delta = angle - lastAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        // 按住拖动时以更慢的阻尼跟随，避免转太快和难点击
        targetRot.value += delta * 0.42;
      }
      lastAngle = angle;
      e.preventDefault();
    };

    const onPointerUp = () => {
      if (!pressed) return;
      if (dragging) {
        suppressClick = true;
        dragging = false;
        wrap.classList.remove('is-dragging');
      }
      pressed = false;
      lastAngle = null;
    };

    const onClickCapture = (e: MouseEvent) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    };

    const tick = () => {
      currentRot.value += (targetRot.value - currentRot.value) * 0.11;
      const total = QUOTIENTS.length;
      bubbleRefs.current.forEach((el, i) => {
        if (!el) return;
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / total + currentRot.value;
        el.style.left = `${(50 + Math.cos(angle) * 41).toFixed(3)}%`;
        el.style.top = `${(50 + Math.sin(angle) * 35.5).toFixed(3)}%`;
      });
      raf = requestAnimationFrame(tick);
    };

    wrap.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    wrap.addEventListener('click', onClickCapture, true);
    raf = requestAnimationFrame(tick);
    return () => {
      wrap.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      wrap.removeEventListener('click', onClickCapture, true);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className="paper-card atlas-card">
      <header className="atlas-head">
        <div>
          <p className="section-kicker"><span className="kicker-dot" /> 我的自画像</p>
          <h2>十商星图</h2>
        </div>
        <Link to="/me" className="soft-chip">已探索 {covered}/10 <ArrowUpRight size={14} /></Link>
      </header>
      <div className="orbit-wrap" ref={wrapRef} onDragStart={(e) => e.preventDefault()} title="按住鼠标左键拖动可旋转星图，点击气泡进入对应测评">
        <svg className="orbit-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="41" ry="35.5" />
          <ellipse cx="50" cy="50" rx="26" ry="21.5" className="orbit-inner" />
        </svg>
        <div className="orbit-glow" aria-hidden="true" />
        {QUOTIENTS.map((q, i) => {
          const record = latest[q.key];
          const value = record && record.result.mode === 'quotient' ? String(record.result.overall) : '';
          return (
            <OrbitBubble
              key={q.key}
              name={q.name}
              value={value}
              tested={!!record}
              index={i}
              total={QUOTIENTS.length}
              bubbleRef={(el) => { bubbleRefs.current[i] = el; }}
            />
          );
        })}
        <Link to="/assess" draggable={false} className="orbit-center" aria-label="打开全部测评">
          <span>已探索</span>
          <strong>{covered}<small>/10</small></strong>
          <em>商值</em>
        </Link>
      </div>
      <div className="atlas-foot">
        <span className="atlas-note"><Feather size={15} /> 按住鼠标拖动旋转，点气泡看对应测评</span>
        <Link to="/assess" className="text-link">全部测评 <ArrowRight size={15} /></Link>
      </div>
    </section>
  );
}

const QUOTIENT_TRAINING = QUOTIENTS.map((q) => ({
  quotient: q,
  item: TRAINING_ITEMS.find((it) => it.kind === 'quotient' && it.key === q.key),
})).filter((entry): entry is { quotient: (typeof QUOTIENTS)[number]; item: (typeof TRAINING_ITEMS)[number] } => !!entry.item);

const MODE_LABEL: Record<string, string> = { talk: '说一说', think: '想一想', act: '做一做' };
const CHART_DAYS = 10;

function TrainingRecommendCard() {
  const { state } = useApp();
  const [selectedKey, setSelectedKey] = useState<string>(QUOTIENTS[0].key);
  const [chartMode, setChartMode] = useState<'date' | 'count'>('date');
  const entry = QUOTIENT_TRAINING.find((e) => e.quotient.key === selectedKey) || QUOTIENT_TRAINING[0];
  const { quotient: meta, item } = entry;
  const records = state.practice.filter((p) => p.dim === item.key);
  const practicedScenes = new Set(records.map((r) => r.sceneKey));
  const scene = item.scenes.find((s) => s.question && !practicedScenes.has(s.key))
    || item.scenes.find((s) => s.question)
    || item.scenes[0];
  const question = scene?.question;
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
    <section className="paper-card training-recommend-card">
      <header className="training-head">
        <div>
          <p className="section-kicker"><span className="kicker-dot is-terracotta" /> 推荐训练</p>
          <h2>推荐训练做题</h2>
        </div>
        <label className="quotient-select">
          <select value={meta.key} onChange={(e) => setSelectedKey(e.target.value)} aria-label="选择查看哪个商">
            {QUOTIENTS.map((q) => <option key={q.key} value={q.key}>{q.code} · {q.name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
      </header>

      <div className="recommend-body">
        <div className="recommend-meta">
          <span className="recommend-code">{meta.code} · {meta.name}</span>
          {question && <span className="recommend-time"><Clock3 size={13} /> 约 {question.minutes} 分钟</span>}
        </div>
        <h3>{question?.title || `${meta.name}训练`}</h3>
        <p>{question?.scene || '选一个情境，写下你的判断与做法。'}</p>
        <div className="recommend-foot">
          <span>{scene?.name} · {MODE_LABEL[item.mode] || '练一练'}</span>
          {question && (
            <Link to={`/train/${item.key}/${scene.key}`} className="btn btn-primary btn-sm">
              开始做题 <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </div>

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
    </section>
  );
}

function ActivityCalendar() {
  const { state } = useApp();
  const cells = activityCounts(state, 30);
  const first = cells[0].date.split('-').map(Number);
  const blanks = (new Date(first[0], first[1] - 1, first[2]).getDay() + 6) % 7;
  const active = cells.filter((c) => c.count > 0).length;
  const streak = currentStreak(state);

  return (
    <section className="paper-card activity-card">
      <header className="card-head">
        <div>
          <p className="section-kicker"><CalendarDays size={15} /> 练习日历</p>
          <h2>近 30 天</h2>
        </div>
        <div className="calendar-stat"><strong>{active}</strong><span>天有记录</span></div>
      </header>
      <div className="calendar-months">
        <span>{first[1]}月</span>
        <span>今天</span>
      </div>
      <div className="calendar-weekdays" aria-hidden="true">
        {['一', '二', '三', '四', '五', '六', '日'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="calendar-grid" aria-label={`近 30 天有 ${active} 天留下记录`}>
        {Array.from({ length: blanks }).map((_, i) => <span key={`blank-${i}`} className="calendar-cell is-blank" />)}
        {cells.map((c) => (
          <span
            key={c.date}
            className={`calendar-cell ${c.count > 0 ? 'is-active' : ''} ${c.count > 1 ? 'is-strong' : ''} ${c.today ? 'is-today' : ''}`}
            title={`${c.date} · ${c.count ? `${c.count} 条记录` : '暂无记录'}`}
          >
            {c.day}
          </span>
        ))}
      </div>
      <div className="calendar-legend">
        <span><i className="legend-dot is-soft" /> 有练习</span>
        <span><i className="legend-dot is-strong" /> 2 条以上</span>
        <span className="calendar-streak"><Leaf size={14} /> 连续 {streak} 天</span>
      </div>
    </section>
  );
}

function RecentRecords() {
  const { state } = useApp();
  const records = sortedRecords(state).slice(0, 3);

  return (
    <section className="paper-card recent-card">
      <header className="card-head">
        <div>
          <p className="section-kicker"><ClipboardList size={15} /> 最近记录</p>
          <h2>成长的脚印</h2>
        </div>
        <Link to="/records" className="text-link">全部 <ArrowRight size={15} /></Link>
      </header>
      {records.length ? (
        <div className="recent-list">
          {records.map((r) => {
            const title = r.type === 'practice' ? r.questionTitle : r.type === 'paper' ? r.title : r.name;
            const target = r.type === 'practice' ? `/practice-result/${r.id}` : r.type === 'paper' ? `/paper-result/${r.id}` : `/result/${r.id}`;
            return (
              <Link key={r.id} to={target} className="recent-item">
                <span className="recent-icon" style={{ background: `color-mix(in srgb, ${recordAccent(r)} 11%, var(--card))`, color: `color-mix(in srgb, ${recordAccent(r)} 58%, var(--ink))` }}>
                  {r.type === 'practice' ? <Sparkles size={18} /> : <PenLine size={18} />}
                </span>
                <span className="recent-copy">
                  <strong>{title}</strong>
                  <small>{relativeTime(r.ts)}</small>
                </span>
                <span className="recent-value" style={{ color: `color-mix(in srgb, ${recordAccent(r)} 58%, var(--ink))` }}>{displayRecordValue(r)}</span>
                <ArrowRight size={15} className="recent-arrow" />
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="recent-empty">
          <div className="empty-illustration"><BookOpenCheck size={34} strokeWidth={1.4} /></div>
          <p>这里会留下你的每一次探索</p>
          <Link to="/assess" className="btn btn-soft">选一项测评开始 <ArrowRight size={16} /></Link>
        </div>
      )}
    </section>
  );
}

function QuickEntries() {
  const items = [
    { to: '/train', icon: Sparkles, title: '情境训练', desc: '在真实场景里练一练', tone: 'sage' },
    { to: '/builder', icon: PenLine, title: '自主出题', desc: '按自己的范围组一张卷', tone: 'butter' },
    { to: '/trend', icon: ArrowUpRight, title: '成长趋势', desc: '回看分数的变化', tone: 'sky' },
    { to: '/daily', icon: Leaf, title: '每日一题', desc: '每天认识自己一点点', tone: 'rose' },
  ];
  return (
    <div className="quick-grid">
      {items.map(({ to, icon: Icon, title, desc, tone }) => (
        <Link key={to} to={to} className={`quick-card tone-${tone}`}>
          <span className="quick-icon"><Icon size={21} strokeWidth={1.8} /></span>
          <span className="quick-copy"><strong>{title}</strong><small>{desc}</small></span>
          <ArrowRight size={16} className="quick-arrow" />
        </Link>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { state } = useApp();
  return (
    <div className="dashboard page-enter">
      <header className="dash-heading">
        <div>
          <p className="page-kicker">{localDateLabel()}</p>
          <h1>{greetingOf()}，{state.profile.name || '朋友'}<span className="title-dot">。</span></h1>
        </div>
        <Link to="/assess" className="btn btn-primary dash-cta">开始一项测评 <ArrowRight size={17} /></Link>
      </header>

      <div className="dash-hero-grid">
        <OrbitMap />
        <TrainingRecommendCard />
      </div>

      <div className="dash-lower-grid">
        <ActivityCalendar />
        <RecentRecords />
      </div>

      <QuickEntries />
    </div>
  );
}
