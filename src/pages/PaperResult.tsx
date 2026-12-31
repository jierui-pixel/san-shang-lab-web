import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpenCheck, ChevronRight, PenLine, RotateCcw, Sparkles } from 'lucide-react';
import ExportButtons from '../components/ExportButtons';
import { SectionMeta, SECTION_MAP } from '../lib/data';
import { formatTime } from '../lib/helpers';
import { buildReportModel, reportFileName } from '../lib/reportModel';
import { useApp } from '../lib/storage';

export default function PaperResult() {
  const { id } = useParams<{ id: string }>();
  const { state } = useApp();
  const record = state.papers.find((p) => p.id === id);
  if (!record) {
    return (
      <div className="not-found page-enter">
        <div className="not-found-art"><PenLine size={36} /></div>
        <h1>这张自主练习卷已经不在本机</h1>
        <Link className="btn btn-primary" to="/builder">再组一张卷</Link>
      </div>
    );
  }

  return (
    <div className="paper-result-page page-enter">
      <nav className="crumbs" aria-label="面包屑">
        <Link to="/records"><ArrowLeft size={15} /> 记录</Link>
        <ChevronRight size={14} />
        <span>自主出题</span>
      </nav>

      <header className="result-title-row">
        <div>
          <p className="page-kicker">自主出题 · {record.count} 道题</p>
          <h1>{record.title}</h1>
          <p className="result-date">{formatTime(record.ts)}</p>
        </div>
        <div className="result-head-actions">
          <Link to="/builder" className="btn btn-primary btn-sm"><RotateCcw size={15} /> 再组一张</Link>
          <ExportButtons model={buildReportModel(record)} fileName={reportFileName(record)} />
        </div>
      </header>

      <section className="paper-card paper-result-hero">
        <span className="paper-result-icon"><Sparkles size={27} strokeWidth={1.5} /></span>
        <div>
          <p className="section-kicker">综合画像</p>
          <h2>这是这张卷留下的线索</h2>
          <p>{record.summary}</p>
        </div>
        <div className="paper-result-number"><strong>{record.count}</strong><span>道题</span></div>
      </section>

      <section className="paper-highlights-section">
        <div className="scenes-heading">
          <div><p className="page-kicker">亮点</p><h2>从不同侧面看见自己</h2></div>
        </div>
        <div className="paper-highlights-grid">
          {record.highlights.map((h) => {
            const meta: SectionMeta = SECTION_MAP[h.section];
            return (
              <article key={`${h.title}-${h.badge}`} className="paper-highlight-card paper-card" style={{ '--sec': meta.color, '--sec-soft': meta.soft } as CSSProperties}>
                <span className="highlight-dot" />
                <div className="highlight-head"><span>{meta.short}</span><strong>{h.badge}</strong></div>
                <h2>{h.title}</h2>
                <p>{h.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      <div className="result-footer-nav">
        <Link to="/builder" className="btn btn-primary"><PenLine size={17} /> 再组一张卷</Link>
        <Link to="/assess" className="btn btn-ghost"><BookOpenCheck size={17} /> 去看看完整测评</Link>
        <Link to="/records" className="btn btn-ghost">全部记录 <ArrowRight size={17} /></Link>
      </div>
    </div>
  );
}
