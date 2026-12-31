import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Download,
  Eraser,
  Image as ImageIcon,
  Leaf,
  Moon,
  Pencil,
  ShieldCheck,
  Sun,
  Trash2,
  Type,
  UserRound,
} from 'lucide-react';
import { Modal } from '../components/UI';
import Avatar from '../components/Avatar';
import { readAvatarFile } from '../lib/avatar';
import { clearBackground, loadBackground, readBackgroundFile, setBackground } from '../lib/background';
import { QUOTIENTS } from '../lib/data';
import {
  currentStreak,
  dayKey,
  downloadJson,
  formatTime,
  latestQuotientRecords,
  quotientCoverage,
} from '../lib/helpers';
import { useApp } from '../lib/storage';
import type { QuotientResult, Settings } from '../lib/types';

const AVATAR_COLORS = ['#2a8a63', '#426fa9', '#b87328', '#7756b3', '#bb5d55', '#2e7f87'];

export default function Me() {
  const { state, updateProfile, updateSettings, clearRecords, resetAll, avatarPhoto, setAvatarPhoto } = useApp();
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState(state.profile.name);
  const [bio, setBio] = useState(state.profile.bio);
  const [color, setColor] = useState(state.profile.color);
  const [photoDraft, setPhotoDraft] = useState<string | null>(null);
  const [hasBg, setHasBg] = useState(() => !!loadBackground());
  const bgInput = useRef<HTMLInputElement>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const latest = latestQuotientRecords(state.records);
  const covered = quotientCoverage(state.records);
  const streak = currentStreak(state);

  const openEditor = () => {
    setName(state.profile.name);
    setBio(state.profile.bio);
    setColor(state.profile.color);
    setPhotoDraft(avatarPhoto);
    setEditOpen(true);
  };

  const saveProfile = () => {
    if (photoDraft !== avatarPhoto && !setAvatarPhoto(photoDraft)) {
      window.alert('这张图太大，本机存不下，换一张小一点的吧。');
      return;
    }
    updateProfile({ name: name.trim() || '小满', bio: bio.trim(), color });
    setEditOpen(false);
  };

  const pickAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhotoDraft(await readAvatarFile(file));
    } catch {
      window.alert('这张图读不出来，换一张试试。');
    }
  };

  const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) => updateSettings({ [key]: value } as Partial<Settings>);

  const pickBackground = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readBackgroundFile(file);
      if (setBackground(dataUrl)) setHasBg(true);
      else window.alert('这张图太大，本机存不下，换一张小一点的吧。');
    } catch {
      window.alert('这张图读不出来，换一张试试。');
    }
  };

  const useTheme = (theme: Settings['theme']) => {
    clearBackground();
    setHasBg(false);
    setSetting('theme', theme);
  };

  return (
    <div className="me-page page-enter">
      <header className="me-heading">
        <div>
          <p className="page-kicker">我的档案</p>
          <h1>我的</h1>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={openEditor}><Pencil size={15} /> 编辑资料</button>
      </header>

      <section className="profile-hero paper-card">
        <div className="profile-main">
          <Avatar name={state.profile.name} color={state.profile.color} size="lg" photo={avatarPhoto} />
          <div className="profile-copy">
            <h2>{state.profile.name || '小满'}</h2>
            <p>{state.profile.bio || '慢慢认识自己。'}</p>
          </div>
        </div>
        <div className="profile-stats">
          <div><strong>{state.records.length}</strong><span>次测评</span></div>
          <i />
          <div><strong>{covered}<small>/10</small></strong><span>商值覆盖</span></div>
          <i />
          <div><strong>{streak}</strong><span>连续练习</span></div>
        </div>
        <span className="profile-leaf leaf-one" aria-hidden="true"><Leaf size={65} strokeWidth={0.9} /></span>
        <span className="profile-leaf leaf-two" aria-hidden="true"><Leaf size={42} strokeWidth={0.9} /></span>
      </section>

      <section className="paper-card quotient-overview">
        <header className="card-head">
          <div><p className="section-kicker">商值地图</p><h2>已经点亮的部分</h2></div>
          <span className="coverage-count">{covered} / 10</span>
        </header>
        <div className="quotient-grid">
          {QUOTIENTS.map((q) => {
            const rec = latest[q.key];
            const result = rec?.result as QuotientResult | undefined;
            return (
              <Link
                to={`/assess/quotient/${q.key}`}
                key={q.key}
                className={`quotient-tile ${rec ? 'is-on' : ''}`}
              >
                <span className="quotient-tile-code">{q.code}</span>
                <span className="quotient-tile-name">{q.name}</span>
                {result ? (
                  <><span className="quotient-tile-score">{result.overall}</span><span className="quotient-tile-level">{result.level.label}</span></>
                ) : (
                  <span className="quotient-tile-empty">未测</span>
                )}
              </Link>
            );
          })}
        </div>
        {state.records.length > 0 && (
          <p className="last-activity"><Leaf size={14} /> 最近一条记录 · {formatTime(state.records[0].ts)}</p>
        )}
      </section>

      <div className="me-grid">
        <section className="paper-card settings-card">
          <header className="card-head"><div><p className="section-kicker"><Type size={15} /> 显示</p><h2>让眼睛舒服一点</h2></div></header>
          <div className="setting-row">
            <span>字号</span>
            <div className="segmented-control small">
              {([['standard', '标准'], ['large', '大'], ['xlarge', '特大']] as [Settings['fontScale'], string][]).map(([value, label]) => (
                <button key={value} className={state.settings.fontScale === value ? 'is-active' : ''} onClick={() => setSetting('fontScale', value)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <span>外观</span>
            <div className="segmented-control small icons">
              {([['light', Sun, '浅色'], ['dark', Moon, '深色']] as [Settings['theme'], typeof Sun, string][]).map(([value, Icon, label]) => (
                <button key={value} className={state.settings.theme === value && !hasBg ? 'is-active' : ''} onClick={() => useTheme(value)} aria-label={label} title={label}><Icon size={15} /></button>
              ))}
              <button className={hasBg ? 'is-active' : ''} onClick={() => bgInput.current?.click()} aria-label="自选背景" title="自选背景"><ImageIcon size={15} /></button>
            </div>
            <input ref={bgInput} type="file" accept="image/*" hidden onChange={pickBackground} />
          </div>
        </section>

        <section className="paper-card data-card">
          <header className="card-head"><div><p className="section-kicker"><ShieldCheck size={15} /> 数据</p><h2>只属于你的成长档案</h2></div></header>
          <div className="data-actions">
            <button onClick={() => downloadJson(`自画像-我的数据-${dayKey()}.json`, state)}>
              <span><Download size={17} /> 导出全部数据</span><ArrowRight size={15} />
            </button>
            <button onClick={() => { if (window.confirm('清空测评、训练与每日一题记录？个人资料会保留。')) clearRecords(); }} disabled={!state.records.length && !state.practice.length && !Object.keys(state.daily).length}>
              <span><Eraser size={17} /> 清空练习与测评记录</span><ArrowRight size={15} />
            </button>
            <button className="danger" onClick={() => { if (window.confirm('重置全部数据，包括个人资料和偏好设置？此操作不可恢复。')) resetAll(); }}>
              <span><Trash2 size={17} /> 重置全部</span><ArrowRight size={15} />
            </button>
          </div>
        </section>
      </div>

      <footer className="me-footer">
        <span className="brand-mark brand-mark-small">自</span>
        <span>自画像 · 成长手账</span>
        <i>·</i>
        <span>网页版 1.0</span>
      </footer>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="编辑资料">
        <div className="profile-edit">
          <div className="avatar-preview">
            <Avatar name={name} color={color} size="lg" photo={photoDraft} />
            <div>
              <strong>头像颜色</strong>
              <div className="color-swatches">{AVATAR_COLORS.map((c) => <button key={c} aria-label={`选择颜色 ${c}`} className={color === c && !photoDraft ? 'is-active' : ''} style={{ background: c }} onClick={() => { setColor(c); setPhotoDraft(null); }}>{color === c && !photoDraft && <Check size={14} />}</button>)}</div>
              <button className="btn btn-ghost btn-sm avatar-pick" onClick={() => avatarInput.current?.click()}><ImageIcon size={14} /> 选照片</button>
              <input ref={avatarInput} type="file" accept="image/*" hidden onChange={pickAvatar} />
            </div>
          </div>
          <label className="field-label">昵称 <span>{name.length}/12</span></label>
          <input className="text-input" value={name} maxLength={12} onChange={(e) => setName(e.target.value)} placeholder="怎么称呼你？" />
          <label className="field-label">一句话介绍 <span>{bio.length}/30</span></label>
          <textarea className="text-input" value={bio} maxLength={30} rows={2} onChange={(e) => setBio(e.target.value)} placeholder="此刻想对自己说的话" />
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setEditOpen(false)}>取消</button>
            <button className="btn btn-primary" onClick={saveProfile}>保存 <Check size={16} /></button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
