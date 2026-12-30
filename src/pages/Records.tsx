import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  BookOpenText,
  BrainCircuit,
  CalendarDays,
  ClipboardList,
  Clock3,
  Compass,
  Download,
  Leaf,
  MessagesSquare,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ForecastLineChart } from '../components/Charts';
import { PageIntro } from '../components/Layout';
import { EmptyState } from '../components/UI';
import { ASSESSMENTS, QUOTIENTS, SECTIONS, TRAINING_ITEMS, mbtiTypeOf } from '../lib/data';
import {
  currentStreak,
  dayKey,
  displayRecordValue,
  downloadJson,
  latestAssessmentRecords,
  latestQuotientRecords,
  recordAccent,
  recordKindLabel,
  sortedRecords,
} from '../lib/helpers';
import { useApp } from '../lib/storage';
import type { AnyRecord, MbtiResult } from '../lib/types';

function dayLabel(key: string): string {
  if (key === dayKey()) return '今天';
  if (key === dayKey(Date.now() - 24 * 3600 * 1000)) return '昨天';
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${m}月${d}日 · ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()]}`;
}

function RecordRow({ record, onDelete }: { record: AnyRecord; onDelete: (id: string) => void }) {
  const target = record.type === 'practice' ? `/practice-result/${record.id}` : record.type === 'paper' ? `/paper-result/${record.id}` : `/result/${record.id}`;
  const accent = recordAccent(record);
  const time = new Date(record.ts);
  const title = record.type === 'practice' ? record.questionTitle : record.type === 'paper' ? record.title : record.name;
  const subtitle = record.type === 'practice'
    ? `${record.sceneName} · 情境训练`
    : record.type === 'paper'
    ? `自主出题 · ${record.count} 道题`
    : `${recordKindLabel(record)} · ${record.tier === 'detail' ? '详尽版' : '精简版'}`;
  return (
    <div className="record-row">
      <Link to={target} className="record-link">
        <span className="record-icon" style={{ background: `color-mix(in srgb, ${accent} 11%, var(--card))`, color: `color-mix(in srgb, ${accent} 58%, var(--ink))` }}>
          {record.type === 'practice' ? <Sparkles size={19} /> : <BookOpenCheck size={19} />}
        </span>
        <span className="record-copy">
          <strong>{title}</strong>
          <small>{subtitle}</small>
        </span>
        <span className="record-time">{`${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`}</span>
        <span className="record-value" style={{ color: `color-mix(in srgb, ${accent} 58%, var(--ink))`, background: `color-mix(in srgb, ${accent} 10%, var(--card))` }}>{displayRecordValue(record)}</span>
        <ArrowRight size={16} className="record-arrow" />
      </Link>
      <button
        className="record-delete"
        aria-label={`删除记录：${title}`}
        title="删除这条记录"
        onClick={() => {
          if (window.confirm(`删除「${title}」这条记录？`)) onDelete(record.id);
        }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

function UntestedBox({ to, title, hint, action }: { to: string; title: string; hint: string; action: string }) {
  return (
    <Link to={to} className="untested-box">
      <span className="untested-stamp">未测试</span>
      <strong>{title}</strong>
      <small>{hint}</small>
      <span className="untested-action">{action} <ArrowRight size={14} /></span>
    </Link>
  );
}

function MbtiPortraitCard() {
  const { state } = useApp();
  const record = [...state.records].filter((r) => r.result.mode === 'mbti').sort((a, b) => b.ts - a.ts)[0];
  if (!record) {
    return (
      <section className="paper-card record-portrait-card mbti-portrait-card mbti-hei">
        <header className="record-portrait-head">
          <div><p className="section-kicker"><BrainCircuit size={14} /> 人格画像</p><h2>MBTI 类型</h2></div>
        </header>
        <UntestedBox to="/assess/assess/mbti" title="MBTI 人格画像" hint="20 道题，找到你的四字母类型与四轴倾向。" action="去测 MBTI" />
      </section>
    );
  }
  const result = record.result as MbtiResult;
  const type = mbtiTypeOf(result.type);
  return (
    <section
      className="paper-card record-portrait-card mbti-portrait-card mbti-hei"
      style={{ '--sec': type?.color || '#2a9d8f', '--sec-soft': type?.soft || '#e9f4f0' } as CSSProperties}
    >
      <header className="record-portrait-head">
        <div><p className="section-kicker"><BrainCircuit size={14} /> 人格画像</p><h2>MBTI 类型</h2></div>
        <Link to={`/result/${record.id}`} className="text-link">完整结果 <ArrowRight size={14} /></Link>
      </header>
      <div className="mbti-portrait-body">
        {type?.img && <img src={type.img} alt="" className="mbti-portrait-img" />}
        <div className="mbti-portrait-id">
          <span className="mbti-portrait-group">{type?.groupName || '人格类型'} · {type?.cn || ''}</span>
          <strong>{result.type}</strong>
          <p>{type?.tagline || ''}</p>
        </div>
      </div>
      <div className="mbti-portrait-axes">
        {(result.axes || []).map((axis) => (
          <div className="mbti-portrait-axis" key={axis.axis}>
            <span className={axis.picked === axis.left ? 'is-on' : ''}>{axis.leftName}</span>
            <div className="mbti-axis-track" title={`${axis.leftName} ${axis.percentLeft}% / ${axis.rightName} ${100 - axis.percentLeft}%`}>
              <i style={{ width: `${axis.percentLeft}%` }} />
            </div>
            <span className={axis.picked === axis.right ? 'is-on' : ''}>{axis.rightName}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function QuotientPortraitCard() {
  const { state } = useApp();
  const latest = latestQuotientRecords(state.records);
  const covered = QUOTIENTS.filter((q) => latest[q.key]).length;
  return (
    <section className="paper-card record-portrait-card quotient-portrait-card">
      <header className="record-portrait-head">
        <div><p className="section-kicker"><Sparkles size={14} /> 十商画像</p><h2>十商探索</h2></div>
        <span className="soft-chip">已探索 {covered}/10</span>
      </header>
      {covered === 0 ? (
        <UntestedBox to="/assess" title="十商画像" hint="完成任意一项商值测评，这里会点亮你的十商画像。" action="去测评" />
      ) : (
        <div className="quotient-portrait-grid">
          {QUOTIENTS.map((q) => {
            const rec = latest[q.key];
            const overall = rec && rec.result.mode === 'quotient' ? rec.result.overall : null;
            return (
              <Link
                key={q.key}
                to={rec ? `/result/${rec.id}` : `/assess/quotient/${q.key}`}
                className={`quotient-pill ${overall !== null ? 'is-tested' : 'is-untested'}`}
                aria-label={overall !== null ? `${q.name}，最近 ${overall} 分` : `${q.name}，未测试，点击去测评`}
              >
                <span className="quotient-pill-top"><b>{q.code}</b><small>{q.name}</small></span>
                {overall !== null ? (
                  <>
                    <strong>{overall}</strong>
                    <span className="quotient-pill-bar"><i style={{ width: `${overall}%` }} /></span>
                  </>
                ) : (
                  <span className="quotient-pill-untested">未测试</span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function TrainingForecastCard() {
  const { state } = useApp();
  const quotientKeys = new Set(QUOTIENTS.map((q) => q.key));
  const records = state.practice.filter((p) => quotientKeys.has(p.dim)).sort((a, b) => a.ts - b.ts);
  if (!records.length) {
    return (
      <section className="paper-card record-portrait-card training-forecast-card">
        <header className="record-portrait-head">
          <div><p className="section-kicker"><TrendingUp size={14} /> 训练走势与未来趋势</p><h2>十商训练分数走向</h2></div>
        </header>
        <UntestedBox to="/train" title="还没有十商训练记录" hint="完成一次商值成长训练，这里会出现分数走向与未来 3 天趋势预测。" action="去训练" />
      </section>
    );
  }
  const minutesOf = (dim: string, sceneKey: string) => {
    const item = TRAINING_ITEMS.find((it) => it.key === dim);
    return item?.scenes.find((s) => s.key === sceneKey)?.question?.minutes || 5;
  };
  const dayMap = new Map<string, { sum: number; count: number }>();
  records.forEach((p) => {
    const key = dayKey(p.ts);
    const agg = dayMap.get(key) || { sum: 0, count: 0 };
    agg.sum += p.evaluation.score;
    agg.count += 1;
    dayMap.set(key, agg);
  });
  const dayKeys = Array.from(dayMap.keys()).sort();
  const actual = dayKeys.map((key) => {
    const agg = dayMap.get(key)!;
    const [, m, d] = key.split('-').map(Number);
    return { label: `${m}/${d}`, value: Math.round(agg.sum / agg.count) };
  });
  const forecast: { label: string; value: number }[] = [];
  if (dayKeys.length >= 2) {
    const firstDate = new Date(`${dayKeys[0]}T00:00:00`);
    const xs = dayKeys.map((k) => Math.round((new Date(`${k}T00:00:00`).getTime() - firstDate.getTime()) / 86400000));
    const ys = actual.map((a) => a.value);
    const n = xs.length;
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    xs.forEach((x, i) => {
      num += (x - meanX) * (ys[i] - meanY);
      den += (x - meanX) ** 2;
    });
    const slope = den ? num / den : 0;
    const intercept = meanY - slope * meanX;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIdx = Math.round((today.getTime() - firstDate.getTime()) / 86400000);
    for (let k = 1; k <= 3; k += 1) {
      const raw = intercept + slope * (todayIdx + k);
      const d = new Date(today);
      d.setDate(d.getDate() + k);
      forecast.push({
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        value: Math.round(Math.max(0, Math.min(100, raw))),
      });
    }
  }
  const totalMinutes = records.reduce((sum, p) => sum + minutesOf(p.dim, p.sceneKey), 0);
  const avgScore = Math.round(records.reduce((sum, p) => sum + p.evaluation.score, 0) / records.length);
  const latestScore = actual[actual.length - 1].value;
  const forecastEnd = forecast[forecast.length - 1];

  return (
    <section className="paper-card record-portrait-card training-forecast-card">
      <header className="record-portrait-head">
        <div>
          <p className="section-kicker"><TrendingUp size={14} /> 训练走势与未来趋势</p>
          <h2>十商训练分数走向</h2>
        </div>
        <div className="forecast-badges">
          <span className="forecast-chip"><Clock3 size={13} /> 累计 {totalMinutes} 分钟</span>
          <span className="forecast-chip">{records.length} 次 · 均分 {avgScore}</span>
        </div>
      </header>
      <div className="forecast-chart-wrap">
        <ForecastLineChart actual={actual} forecast={forecast} color="var(--brand)" height={238} />
      </div>
      <div className="forecast-foot">
        <span><i className="forecast-legend-solid" /> 已训练日均分</span>
        {forecast.length > 0 && <span><i className="forecast-legend-dash" /> 未来 3 天预测</span>}
        <span className="forecast-note">
          {forecastEnd
            ? `按历史分数线性推测，3 天后约 ${forecastEnd.value} 分${forecastEnd.value >= latestScore ? '，保持练习还有上升空间' : '，坚持练习稳住节奏'}。`
            : '再记录一天训练分数，就能生成未来趋势预测。'}
        </span>
      </div>
    </section>
  );
}

const OTHER_SECTION_ICONS = {
  career: Compass,
  study: BookOpenText,
  social: MessagesSquare,
} as const;

function OtherPortraitCard() {
  const { state } = useApp();
  const latest = latestAssessmentRecords(state.records);
  const rows = SECTIONS.filter((s) => s.key !== 'quotient').map((section) => {
    const records = ASSESSMENTS
      .filter((a) => a.section === section.key)
      .map((a) => latest[a.id])
      .filter(Boolean)
      .sort((a, b) => b.ts - a.ts);
    return { section, record: records[0] };
  });

  return (
    <section className="paper-card record-portrait-card other-portrait-card">
      <header className="record-portrait-head">
        <div><p className="section-kicker"><Leaf size={14} /> 拓展画像</p><h2>性格、学习与人际</h2></div>
        <Link to="/assess" className="text-link">全部测评 <ArrowRight size={14} /></Link>
      </header>
      <div className="other-portrait-grid">
        {rows.map(({ section, record }) => {
          const Icon = OTHER_SECTION_ICONS[section.key as keyof typeof OTHER_SECTION_ICONS];
          const style = { '--sec': section.color, '--sec-soft': section.soft } as CSSProperties;
          return record ? (
            <Link key={section.key} to={`/result/${record.id}`} className="other-portrait-item" style={style}>
              <span className="other-portrait-icon"><Icon size={19} /></span>
              <span className="other-portrait-copy">
                <small>{section.name}</small>
                <strong>{record.name}</strong>
                <em>{displayRecordValue(record)}</em>
              </span>
              <ArrowRight size={15} className="other-portrait-arrow" />
            </Link>
          ) : (
            <Link key={section.key} to="/assess" className="other-portrait-item is-untested" style={style}>
              <span className="other-portrait-icon"><Icon size={19} /></span>
              <span className="other-portrait-copy">
                <small>{section.name}</small>
                <strong>未测试</strong>
                <em>点击去测评 <ArrowRight size={11} /></em>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default function Records() {
  const { state, deleteRecord } = useApp();
  const [filter, setFilter] = useState<'all' | 'assessment' | 'practice' | 'paper'>('all');
  const allRecords = sortedRecords(state);
  const filtered = allRecords.filter((r) => filter === 'all' || r.type === filter);
  const groups = useMemo(() => {
    const map = new Map<string, AnyRecord[]>();
    filtered.forEach((r) => {
      const key = dayKey(r.ts);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const assessmentCount = state.records.length;
  const practiceCount = state.practice.length;
  const paperCount = state.papers.length;
  const streak = currentStreak(state);

  return (
    <div className="records-page page-enter">
      <PageIntro
        kicker="只保存在这台设备"
        title="记录"
        description="回看每一次认真作答的时刻。"
        action={
          <button className="btn btn-ghost btn-sm" onClick={() => downloadJson(`自画像-全部数据-${dayKey()}.json`, state)} disabled={!allRecords.length}>
            <Download size={16} /> 导出数据
          </button>
        }
      />

      <div className="record-stats">
        <div className="record-stat"><span><ClipboardList size={18} /> 测评</span><strong>{assessmentCount}<small> 次</small></strong></div>
        <div className="record-stat"><span><Sparkles size={18} /> 训练</span><strong>{practiceCount}<small> 次</small></strong></div>
        <div className="record-stat"><span><BookOpenCheck size={18} /> 自主出题</span><strong>{paperCount}<small> 份</small></strong></div>
        <div className="record-stat"><span><Leaf size={18} /> 连续练习</span><strong>{streak}<small> 天</small></strong></div>
      </div>

      <div className="record-visual-grid">
        <MbtiPortraitCard />
        <QuotientPortraitCard />
        <TrainingForecastCard />
        <OtherPortraitCard />
      </div>

      <div className="record-toolbar">
        <div className="segmented-control" role="group" aria-label="记录筛选">
          <button className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>全部 <span>{allRecords.length}</span></button>
          <button className={filter === 'assessment' ? 'is-active' : ''} onClick={() => setFilter('assessment')}>测评 <span>{assessmentCount}</span></button>
          <button className={filter === 'practice' ? 'is-active' : ''} onClick={() => setFilter('practice')}>训练 <span>{practiceCount}</span></button>
          <button className={filter === 'paper' ? 'is-active' : ''} onClick={() => setFilter('paper')}>自主出题 <span>{paperCount}</span></button>
        </div>
      </div>

      {filtered.length ? (
        <div className="record-groups">
          {groups.map(([date, list]) => (
            <section className="record-group" key={date}>
              <header className="record-group-head">
                <h2>{dayLabel(date)}</h2>
                <span>{list.length} 条</span>
              </header>
              <div className="paper-card record-list">
                {list.map((record) => <RecordRow key={record.id} record={record} onDelete={deleteRecord} />)}
              </div>
            </section>
          ))}
        </div>
      ) : allRecords.length === 0 ? (
        <div className="paper-card">
          <EmptyState
            icon={<CalendarDays size={34} strokeWidth={1.4} />}
            title="还没有留下记录"
            text="做完一项测评或完成一次情境练习，它会出现在这里。"
            action={<Link to="/assess" className="btn btn-primary">开始第一次探索 <ArrowRight size={16} /></Link>}
          />
        </div>
      ) : (
        <div className="paper-card">
          <EmptyState icon={<ClipboardList size={32} strokeWidth={1.4} />} title="这个筛选下还没有记录" text="换个分类看看。" compact />
        </div>
      )}
    </div>
  );
}
