import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  ClipboardList,
  Feather,
  Leaf,
  MessageCircleMore,
  PenLine,
  Sparkles,
} from 'lucide-react';
import { QUOTIENTS, getQuotient } from '../lib/data';
import {
  activityCounts,
  currentStreak,
  dailyQuestionFor,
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
}: {
  name: string;
  value: string;
  tested: boolean;
  index: number;
  total: number;
}) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / total;
  const left = 50 + Math.cos(angle) * 41;
  const top = 50 + Math.sin(angle) * 35.5;
  const score = Number(value);
  return (
    <Link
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

  return (
    <section className="paper-card atlas-card">
      <header className="atlas-head">
        <div>
          <p className="section-kicker"><span className="kicker-dot" /> 我的自画像</p>
          <h2>十商星图</h2>
        </div>
        <Link to="/me" className="soft-chip">已探索 {covered}/10 <ArrowUpRight size={14} /></Link>
      </header>
      <div className="orbit-wrap">
        <svg className="orbit-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <ellipse cx="50" cy="50" rx="41" ry="35.5" />
          <ellipse cx="50" cy="50" rx="26" ry="21.5" className="orbit-inner" />
        </svg>
        <div className="orbit-glow" aria-hidden="true" />
        {QUOTIENTS.map((q, i) => {
          const record = latest[q.key];
          const value = record && record.result.mode === 'quotient' ? String(record.result.overall) : '';
          return <OrbitBubble key={q.key} name={q.name} value={value} tested={!!record} index={i} total={QUOTIENTS.length} />;
        })}
        <Link to="/assess" className="orbit-center" aria-label="打开全部测评">
          <span>已探索</span>
          <strong>{covered}<small>/10</small></strong>
          <em>商值</em>
        </Link>
      </div>
      <div className="atlas-foot">
        <span className="atlas-note"><Feather size={15} /> 从最近的一次结果，看见下一步</span>
        <Link to="/assess" className="text-link">全部测评 <ArrowRight size={15} /></Link>
      </div>
    </section>
  );
}

function DailyCard() {
  const { state, saveDaily } = useApp();
  const date = dayKey();
  const entry = dailyQuestionFor(date);
  const answer = state.daily[date];
  const qmeta = getQuotient(entry.quotientKey)!;
  const sub = entry.question.sub || qmeta.subs[0]?.key;
  const effective = answer ? (entry.question.reverse ? 6 - answer.value : answer.value) : 0;
  const suggestion = answer ? qmeta.suggestions[sub]?.[effective >= 4 ? 'up' : 'low'] : '';

  const submit = (value: number) => {
    if (answer) return;
    saveDaily(date, {
      questionId: entry.question.id,
      quotientKey: entry.quotientKey,
      value,
      ts: Date.now(),
    });
  };

  return (
    <section className={`daily-card paper-card ${answer ? 'is-answered' : ''}`}>
      <div className="tape" aria-hidden="true" />
      <header className="daily-head">
        <div>
          <p className="section-kicker"><span className="kicker-dot is-terracotta" /> 每日一题</p>
          <h2>听听此刻的自己</h2>
        </div>
        <span className="daily-badge"><MessageCircleMore size={15} /> {qmeta.name} · {entry.subName}</span>
      </header>
      <blockquote className="daily-question">{entry.question.text}</blockquote>
      <div className="daily-scale" role="group" aria-label="选择符合程度">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className={`scale-dot ${answer?.value === n ? 'is-selected' : ''}`}
            onClick={() => submit(n)}
            disabled={!!answer}
            aria-label={`${n} 分`}
          >
            <span>{n}</span>
            {answer?.value === n && <Check size={14} />}
          </button>
        ))}
      </div>
      <div className="scale-ends"><span>不太像我</span><span>很像我</span></div>
      {answer ? (
        <div className="daily-feedback">
          <span className="done-check"><Check size={14} /></span>
          <p>{suggestion || '今天的选择已经记下了。'}</p>
        </div>
      ) : (
        <div className="daily-foot">
          <Link to="/daily" className="text-link">单独作答 <ArrowRight size={14} /></Link>
        </div>
      )}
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

function FeatureCards() {
  const { state } = useApp();
  const answered = !!state.daily[dayKey()];
  const items = [
    { to: '/trend', icon: ArrowUpRight, kicker: '成长趋势', title: '回看分数的变化', status: state.records.length ? `已有 ${state.records.length} 次测评记录` : '还没有测评记录', action: '查看趋势', tone: 'sky' },
    { to: '/daily', icon: Leaf, kicker: '每日一题', title: '每天认识自己一点点', status: answered ? '今天已经作答' : '今天还没作答', action: '去作答', tone: 'rose' },
  ];
  return (
    <div className="dash-feature-grid">
      {items.map(({ to, icon: Icon, kicker, title, status, action, tone }) => (
        <Link key={to} to={to} className={`paper-card dash-feature-card tone-${tone}`}>
          <header className="card-head">
            <div><p className="section-kicker"><Icon size={15} /> {kicker}</p><h2>{title}</h2></div>
            <span className="text-link">{action} <ArrowRight size={15} /></span>
          </header>
          <div className="dash-feature-body">
            <span className="dash-feature-icon"><Icon size={26} strokeWidth={1.7} /></span>
            <p>{status}</p>
          </div>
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
        <DailyCard />
      </div>

      <div className="dash-lower-grid">
        <ActivityCalendar />
        <RecentRecords />
      </div>

      <FeatureCards />
    </div>
  );
}
