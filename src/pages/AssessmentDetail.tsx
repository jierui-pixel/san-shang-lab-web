import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Clock3, History, ListChecks, LoaderCircle, RotateCcw, Sparkles } from 'lucide-react';
import { AiError, generateAiQuestions } from '../lib/ai';
import AssessmentGlyph from '../components/AssessmentGlyph';
import { getAssessment, getQuotient, nextSetIndex, pickQuestions, planCount, SECTION_MAP } from '../lib/data';
import { displayRecordValue, formatTime } from '../lib/helpers';
import { isModelReady, useModelConfig } from '../lib/modelConfig';
import { clearDraft, getDraft, saveDraft, useApp } from '../lib/storage';
import type { AssessmentRecord, QuizDraft, SectionKey, Tier } from '../lib/types';

function estimateMinutes(count: number): number {
  return Math.max(2, Math.ceil(count * 0.25));
}

export default function AssessmentDetail() {
  const { kind, id } = useParams<{ kind: 'quotient' | 'assess'; id: string }>();
  const navigate = useNavigate();
  const { state } = useApp();
  const draftKey = kind && id ? `${kind}:${id}` : '';
  const [tier, setTier] = useState<Tier>(() => (draftKey ? getDraft(draftKey)?.tier || 'basic' : 'basic'));
  const [draft, setDraft] = useState<QuizDraft | null>(() => (draftKey ? getDraft(draftKey) : null));
  const modelConfig = useModelConfig();
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState('');
  const quotient = kind === 'quotient' && id ? getQuotient(id) : undefined;
  const assess = kind === 'assess' && id ? getAssessment(id) : undefined;
  const meta = quotient || assess;
  if (!kind || !id || !meta) {
    return (
      <div className="not-found page-enter">
        <h1>没有找到这项测评</h1>
        <Link className="btn btn-primary" to="/assess">回到测评</Link>
      </div>
    );
  }

  const sectionKey: SectionKey = quotient ? 'quotient' : assess!.section;
  const section = SECTION_MAP[sectionKey];
  const name = quotient ? quotient.name : assess!.name;
  const code = quotient ? quotient.code : assess!.code;
  const tagline = quotient ? quotient.tagline : assess!.tag;
  const intro = quotient ? quotient.intro : assess!.intro;
  const plans = planCount(kind, id);
  const aiCount = tier === 'basic' ? plans.basic : plans.detail;
  const records = state.records
    .filter((r) => r.kind === kind && r.assessmentId === id)
    .sort((a, b) => b.ts - a.ts);
  const latest: AssessmentRecord | undefined = records[0];
  const relevantDraft = draft && draft.tier === tier ? draft : null;
  const dims = quotient ? quotient.subs.map((s) => ({ name: s.name })) : intro.dims;

  const style = {
    '--sec': section.color,
    '--sec-soft': section.soft,
    '--sec-ring': section.ring,
  } as CSSProperties;

  const startNew = () => {
    const setIndex = nextSetIndex(kind, id, 3);
    const picked = pickQuestions(kind, id, tier, setIndex);
    const next: QuizDraft = {
      key: draftKey,
      kind,
      id,
      tier,
      setIndex,
      questions: picked.questions,
      answers: {},
      index: 0,
      startedAt: Date.now(),
    };
    saveDraft(next);
    setDraft(next);
    navigate(`/quiz/${kind}/${id}`);
  };

  const resume = () => {
    if (!relevantDraft) return;
    navigate(`/quiz/${kind}/${id}`);
  };

  const startAiQuiz = async () => {
    if (aiGenerating) return;
    if (aiCount > 24) {
      setAiError('智能出题目前支持 24 题以内的档位，请切换为精简档。');
      return;
    }
    if (!isModelReady(modelConfig)) {
      navigate('/model');
      return;
    }
    setAiGenerating(true);
    setAiError('');
    try {
      const questions = await generateAiQuestions(kind, id, tier, modelConfig);
      const next: QuizDraft = {
        key: draftKey,
        kind,
        id,
        tier,
        setIndex: 0,
        questions,
        answers: {},
        index: 0,
        startedAt: Date.now(),
      };
      saveDraft(next);
      setDraft(next);
      navigate(`/quiz/${kind}/${id}`);
    } catch (err) {
      setAiError(err instanceof AiError ? err.message : err instanceof Error ? err.message : '智能出题失败，请稍后再试，或先使用本地题库。');
    } finally {
      setAiGenerating(false);
    }
  };

  const clearAndStart = () => {
    clearDraft(draftKey);
    setDraft(null);
    startNew();
  };

  return (
    <div className="detail-page page-enter" style={style}>
      <nav className="crumbs" aria-label="面包屑">
        <Link to="/assess"><ArrowLeft size={15} /> 测评</Link>
        <ChevronRight size={14} />
        <span>{section.short}</span>
      </nav>

      <section className="detail-hero">
        <div className="detail-hero-main">
          <span className="detail-emoji"><AssessmentGlyph id={id} kind={kind} size={42} /></span>
          <div>
            <div className="detail-eyebrow"><span>{section.short}</span><i /> <span>{code}</span></div>
            <h1>{name}</h1>
            <p>{tagline}</p>
          </div>
        </div>
        <span className="detail-watermark" aria-hidden="true">{code}</span>
      </section>

      <div className="detail-layout">
        <div className="detail-content">
          <section className="paper-card detail-intro-card">
            <p className="section-kicker"><Sparkles size={15} /> 测评介绍</p>
            <p className="lead-text">{intro.what}</p>
            {dims.length > 0 && (
              <div className="dim-chips">
                {dims.map((d, i) => <span key={`${d.name}-${i}`}>{d.name}</span>)}
              </div>
            )}
          </section>

          {meta.basis && (
            <details className="paper-card basis-card">
              <summary>
                <span className="section-kicker"><BookOpen size={15} /> 理论依据</span>
                <span className="basis-toggle">查看文献来源</span>
              </summary>
              <div className="basis-body">
                <p>{meta.basis.theory}</p>
                <ol className="basis-refs">
                  {meta.basis.references.map((ref, idx) => (
                    <li key={idx}>
                      {ref.authors} ({ref.year}). {ref.title}. <em>{ref.source}</em>.
                    </li>
                  ))}
                </ol>
                <p className="basis-caveat">说明：{meta.basis.caveat}</p>
              </div>
            </details>
          )}

          {latest && (
            <Link to={`/result/${latest.id}`} className="paper-card last-result-card">
              <div>
                <p className="section-kicker"><History size={15} /> 上一次结果</p>
                <strong>{displayRecordValue(latest)}</strong>
                <span>{latestTierLabel(latest.tier)} · {formatTime(latest.ts)}</span>
              </div>
              <span className="last-result-arrow">查看结果 <ArrowRight size={16} /></span>
            </Link>
          )}

          {kind === 'assess' && id === 'mbti' && (
            <Link to="/types" className="paper-card types-entry">
              <div>
                <p className="section-kicker">16 型人格图鉴</p>
                <h2>看看不同的人如何感知与选择</h2>
              </div>
              <span className="text-link">浏览图鉴 <ArrowRight size={16} /></span>
            </Link>
          )}

          <p className="disclaimer-line">{assess?.disclaimer || intro.note}</p>
        </div>

        <aside className="detail-action-wrap">
          <section className="paper-card detail-action-card">
            <p className="section-kicker"><ListChecks size={15} /> 准备开始</p>
            <div className="tier-toggle" role="group" aria-label="选择题量档位">
              {(['basic', 'detail'] as Tier[]).map((t) => {
                const isDetail = t === 'detail';
                const count = isDetail ? plans.detail : plans.basic;
                return (
                  <button key={t} className={tier === t ? 'is-active' : ''} onClick={() => setTier(t)} aria-pressed={tier === t}>
                    <span>{isDetail ? '详尽' : '精简'}</span>
                    <strong>{count} 题</strong>
                  </button>
                );
              })}
            </div>
            <div className="action-meta">
              <span><Clock3 size={15} /> 约 {estimateMinutes(relevantDraft?.questions.length || (tier === 'basic' ? plans.basic : plans.detail))} 分钟</span>
              {relevantDraft && <span className="saved-hint"><Check size={13} /> 已答 {Object.keys(relevantDraft.answers).length}/{relevantDraft.questions.length}</span>}
            </div>
            {relevantDraft ? (
              <>
                <button className="btn btn-primary btn-wide" onClick={resume}>
                  继续上次 <ArrowRight size={17} />
                </button>
                <button className="text-button reset-draft" onClick={clearAndStart}><RotateCcw size={14} /> 重新开始</button>
              </>
            ) : (
              <>
                <button className="btn btn-primary btn-wide" onClick={startNew}>
                  本地题库 <ArrowRight size={17} />
                </button>
                <p className="ai-new-note local-set-note">含 3 套平行题，每次随机更换一套</p>
              </>
            )}
            {records.length > 0 && (
              <p className="times-note">已测 {records.length} 次，最近一次 {formatTime(latest!.ts)}</p>
            )}
            <div className="ai-new-block">
              <button type="button" className="btn btn-ai btn-wide" onClick={startAiQuiz} disabled={aiGenerating || aiCount > 24}>
                {aiGenerating ? <LoaderCircle size={17} className="spin" /> : <Sparkles size={17} />}
                {aiGenerating ? '正在生成新题…' : '智能新题'}
              </button>
              <p className="ai-new-note">智能新题模式测评结果更加准确</p>
              {aiCount > 24 && <p className="ai-new-note">当前档位超过 24 题，切到精简档可用智能新题。</p>}
              {!isModelReady(modelConfig) && <p className="ai-new-note">还没配置模型？<Link to="/model">去配置</Link></p>}
              {aiError && <p className="ai-new-note is-error"><AlertCircle size={14} /> {aiError}</p>}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function latestTierLabel(tier: Tier): string {
  return tier === 'detail' ? '详尽版' : '精简版';
}
