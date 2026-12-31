import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Download,
  LayoutGrid,
  Leaf,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import AssessmentGlyph from '../components/AssessmentGlyph';
import { QuotientTrainingTrendBlock } from '../components/TrainingTrendBlock';
import { PageIntro } from '../components/Layout';
import { EmptyState } from '../components/UI';
import { ASSESSMENTS, QUOTIENTS, SECTIONS, SECTION_MAP } from '../lib/data';
import type { SectionMeta } from '../lib/data';
import {
  currentStreak,
  dayKey,
  displayRecordValue,
  downloadJson,
  recordAccent,
  recordKindLabel,
  sortedRecords,
} from '../lib/helpers';
import { useApp } from '../lib/storage';
import type { AnyRecord, AssessmentRecord } from '../lib/types';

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

interface SquareItem {
  kind: 'quotient' | 'assess';
  id: string;
  name: string;
  code: string;
  tag: string;
}

const SQUARE_GROUPS: { section: SectionMeta; items: SquareItem[] }[] = [
  {
    section: SECTION_MAP.quotient,
    items: QUOTIENTS.map((q) => ({ kind: 'quotient' as const, id: q.key, name: q.name, code: q.code, tag: q.tagline })),
  },
  ...SECTIONS.filter((s) => s.key !== 'quotient').map((section) => ({
    section,
    items: ASSESSMENTS.filter((a) => a.section === section.key).map((a) => ({
      kind: 'assess' as const,
      id: a.id,
      name: a.name,
      code: a.code,
      tag: a.tag,
    })),
  })),
];

/** 记录页 · 全部测评的正方形画像格子：测过显示最近结果，没测过写「未测评」但依旧是正方形 */
function AssessmentPortraitCard() {
  const { state } = useApp();
  const latest: Record<string, AssessmentRecord> = {};
  [...state.records]
    .filter((r) => r.type === 'assessment')
    .sort((a, b) => b.ts - a.ts)
    .forEach((r) => {
      if (!latest[r.assessmentId]) latest[r.assessmentId] = r;
    });
  const total = SQUARE_GROUPS.reduce((n, group) => n + group.items.length, 0);
  const testedTotal = SQUARE_GROUPS.reduce((n, group) => n + group.items.filter((it) => latest[it.id]).length, 0);

  return (
    <section className="paper-card record-portrait-card record-squares-card">
      <header className="record-portrait-head">
        <div><p className="section-kicker"><LayoutGrid size={14} /> 测评画像</p><h2>每一格，都是一次探索</h2></div>
        <span className="soft-chip">已测 {testedTotal}/{total}</span>
      </header>
      {SQUARE_GROUPS.map(({ section, items }) => {
        const done = items.filter((it) => latest[it.id]).length;
        return (
          <div className="record-square-group" key={section.key}>
            <div className="record-square-group-head" style={{ '--sec': section.color } as CSSProperties}>
              <strong>{section.name}</strong>
              <span>{section.sub}</span>
              <em>{done}/{items.length}</em>
            </div>
            <div className="record-square-grid">
              {items.map((it) => {
                const record = latest[it.id];
                return (
                  <Link
                    key={`${it.kind}-${it.id}`}
                    to={record ? `/result/${record.id}` : `/assess/${it.kind}/${it.id}`}
                    data-assessment={it.id}
                    data-kind={it.kind}
                    className={`assess-card record-square ${record ? 'is-tested' : 'is-untested'}`}
                    style={{ '--sec': section.color, '--sec-soft': section.soft, '--sec-ring': section.ring } as CSSProperties}
                    aria-label={record ? `${it.name}，最近结果 ${displayRecordValue(record)}，点击查看完整结果` : `${it.name}，未测评，点击去测评`}
                  >
                    <div className="assess-card-head">
                      <span className="assess-emoji"><AssessmentGlyph id={it.id} kind={it.kind} size={22} /></span>
                    </div>
                    <span className="assess-code">{it.code}</span>
                    <div className="assess-card-copy">
                      <h3>{it.name}</h3>
                      <p>{it.tag}</p>
                    </div>
                    <div className="assess-card-foot">
                      {record ? (
                        <span className="assess-done"><Check size={12} /> {displayRecordValue(record)}</span>
                      ) : (
                        <span className="record-square-untested">未测评</span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** 记录页 · 十商训练走势：右上角下拉选商 + 按日期 / 按次数切换的组合图（与看板同一套可视化） */
function TrainingTrendCard() {
  const { state } = useApp();
  const [selectedKey, setSelectedKey] = useState(QUOTIENTS[0].key);
  const quotientKeys = new Set(QUOTIENTS.map((q) => q.key));
  const records = state.practice.filter((p) => quotientKeys.has(p.dim));

  return (
    <section className="paper-card record-portrait-card record-trend-card">
      <header className="record-portrait-head">
        <div><p className="section-kicker"><TrendingUp size={14} /> 训练走势</p><h2>十商训练分数</h2></div>
        <label className="quotient-select">
          <select value={selectedKey} onChange={(e) => setSelectedKey(e.target.value)} aria-label="选择查看哪个商的训练走势">
            {QUOTIENTS.map((q) => <option key={q.key} value={q.key}>{q.code} · {q.name}</option>)}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
      </header>
      <QuotientTrainingTrendBlock selectedKey={selectedKey} />
      {!records.length && (
        <div className="record-trend-empty">
          <span>还没有十商训练记录，完成一次情境训练就能看到分数柱和趋势线。</span>
          <Link to="/train" className="btn btn-soft btn-sm">去练一练 <ArrowRight size={15} /></Link>
        </div>
      )}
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
        <AssessmentPortraitCard />
        <TrainingTrendCard />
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
