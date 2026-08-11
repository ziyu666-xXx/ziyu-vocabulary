"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

type Word = {
  序号: number;
  英文: string;
  中文释义: string;
  词性: string;
  音标: string;
  例句: string;
  标签: string;
  单词本: string;
};

type View = "home" | "words" | "review" | "stats" | "settings";
type StudyPhase = "table" | "quiz" | "new";

const sampleWords: Word[] = [
  { 序号: 1, 英文: "panorama", 中文释义: "n. 全景，全景图；全貌，概述", 词性: "n.", 音标: "/ˌpænəˈrɑːmə/", 例句: "", 标签: "考研;红宝书2027", 单词本: "考研红宝书2027" },
  { 序号: 2, 英文: "scenery", 中文释义: "n. 风景，景色；舞台布景", 词性: "n.", 音标: "/ˈsiːnəri/", 例句: "", 标签: "考研;红宝书2027", 单词本: "考研红宝书2027" },
  { 序号: 3, 英文: "lawsuit", 中文释义: "n. 诉讼，官司", 词性: "n.", 音标: "/ˈlɔːsuːt/", 例句: "", 标签: "考研;红宝书2027", 单词本: "考研红宝书2027" },
  { 序号: 4, 英文: "radical", 中文释义: "adj. 根本的，彻底的；激进的 n. 激进分子；游离基", 词性: "adj. / n.", 音标: "/ˈrædɪkl/", 例句: "", 标签: "考研;红宝书2027", 单词本: "考研红宝书2027" },
];

const dailyQuotes = [
  { en: "Well done is better than well said.", zh: "做得好，胜过说得好。", source: "Benjamin Franklin" },
  { en: "To thine own self be true.", zh: "忠于你自己。", source: "William Shakespeare" },
  { en: "The journey of a thousand miles begins with one step.", zh: "千里之行，始于足下。", source: "Lao Tzu" },
  { en: "Knowledge itself is power.", zh: "知识本身就是力量。", source: "Francis Bacon" },
  { en: "No wind favors the sailor who has no destined port.", zh: "没有目标的船，任何风都不是顺风。", source: "Seneca" },
  { en: "It always seems impossible until it is done.", zh: "事情完成以前，看起来总是不可能。", source: "Nelson Mandela" },
  { en: "The future depends on what you do today.", zh: "未来取决于你今天做了什么。", source: "Mahatma Gandhi" },
  { en: "Energy and persistence conquer all things.", zh: "精力与坚持能够战胜一切。", source: "Benjamin Franklin" },
  { en: "We become what we think about.", zh: "我们终将成为自己反复思考的样子。", source: "Earl Nightingale" },
  { en: "Difficulties strengthen the mind, as labor does the body.", zh: "困难磨炼心智，正如劳动锻炼身体。", source: "Seneca" },
  { en: "Great things are done by a series of small things.", zh: "伟大的成就，由一连串小事汇聚而成。", source: "Vincent van Gogh" },
  { en: "The secret of getting ahead is getting started.", zh: "前进的秘诀，就是立即开始。", source: "Mark Twain" },
  { en: "Nothing will work unless you do.", zh: "除非你行动，否则一切都不会奏效。", source: "Maya Angelou" },
  { en: "Success is the sum of small efforts, repeated daily.", zh: "成功，是日复一日微小努力的总和。", source: "Robert Collier" },
];

const navItems: { key: View; label: string; icon: string }[] = [
  { key: "home", label: "今日学习", icon: "⌂" },
  { key: "words", label: "单词本", icon: "▤" },
  { key: "review", label: "学习流程", icon: "✓" },
  { key: "stats", label: "学习统计", icon: "↗" },
  { key: "settings", label: "设置", icon: "⚙" },
];

function encodeProgress(ids: Set<number>) {
  const bytes = new Uint8Array(Math.ceil(6259 / 8));
  ids.forEach((id) => { if (id >= 1 && id <= 6259) bytes[(id - 1) >> 3] |= 1 << ((id - 1) & 7); });
  let binary = "";
  bytes.forEach((value) => { binary += String.fromCharCode(value); });
  return btoa(binary);
}

function decodeProgress(value?: string) {
  const ids = new Set<number>();
  if (!value) return ids;
  try {
    const binary = atob(value);
    for (let index = 0; index < binary.length; index++) {
      const byte = binary.charCodeAt(index);
      for (let bit = 0; bit < 8; bit++) if (byte & (1 << bit)) ids.add(index * 8 + bit + 1);
    }
  } catch { return new Set<number>(); }
  return ids;
}

export default function Home() {
  const [view, setView] = useState<View>("home");
  const [studyPhase, setStudyPhase] = useState<StudyPhase>("table");
  const [words, setWords] = useState<Word[]>(sampleWords);
  const [query, setQuery] = useState("");
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewAnswer, setReviewAnswer] = useState<string | null>(null);
  const [newWordCount, setNewWordCount] = useState(20);
  const [masteredIds, setMasteredIds] = useState<Set<number>>(new Set());
  const [studyDays, setStudyDays] = useState<Set<string>>(new Set());
  const [user, setUser] = useState<User | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const base = `${import.meta.env.BASE_URL}data/redbook_chunks/`;
    fetch(`${base}index.json`)
      .then((response) => response.json())
      .then(async (index: { files: string[] }) => Promise.all(
        index.files.map((file) => fetch(`${base}${file}`).then((response) => response.json() as Promise<[string, string, string, string, string][]>)),
      ))
      .then((chunks) => chunks.flat().map(([英文, 中文释义, 词性, 音标, 例句], index): Word => ({
        序号: index + 1,
        英文,
        中文释义,
        词性,
        音标,
        例句,
        标签: "考研;红宝书2027",
        单词本: "考研红宝书2027",
      })))
      .then(setWords)
      .catch(() => setWords(sampleWords));
  }, []);

  useEffect(() => {
    async function mergeProgress(currentUser: User) {
      let localIds = new Set<number>();
      try { localIds = new Set(JSON.parse(localStorage.getItem("ziyu-mastered-words") || "[]") as number[]); } catch { /* keep empty */ }
      const cloudIds = decodeProgress(currentUser.user_metadata?.vocab_progress as string | undefined);
      const merged = new Set([...localIds, ...cloudIds]);
      setMasteredIds(merged);
      localStorage.setItem("ziyu-mastered-words", JSON.stringify([...merged]));
      if (merged.size !== cloudIds.size) await supabase.auth.updateUser({ data: { vocab_progress: encodeProgress(merged) } });
    }
    supabase.auth.getSession().then(({ data }) => {
      const currentUser = data.session?.user || null;
      setUser(currentUser);
      if (currentUser) void mergeProgress(currentUser);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);
      if (currentUser) window.setTimeout(() => void mergeProgress(currentUser), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("ziyu-mastered-words") || "[]") as number[];
      setMasteredIds(new Set(saved));
    } catch { setMasteredIds(new Set()); }
    try {
      const savedDays = JSON.parse(localStorage.getItem("ziyu-study-days") || "[]") as string[];
      setStudyDays(new Set(savedDays));
    } catch { setStudyDays(new Set()); }
  }, []);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return words;
    return words.filter((word) => word.英文.toLowerCase().includes(value) || word.中文释义.includes(value));
  }, [query, words]);

  const pageSize = 12;
  const shownWords = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentReview = words[reviewIndex % Math.max(words.length, 1)] || sampleWords[0];
  const reviewWords = words.slice(0, Math.min(42, words.length));
  const newWords = words.slice(reviewWords.length, reviewWords.length + newWordCount);
  const options = useMemo(() => {
    const distractors = words.filter((item) => item.序号 !== currentReview.序号).slice(reviewIndex + 1, reviewIndex + 4).map((item) => item.中文释义);
    return [currentReview.中文释义, ...distractors].sort((a, b) => (a.length + reviewIndex * 7) % 11 - (b.length + reviewIndex * 5) % 11);
  }, [currentReview, reviewIndex, words]);

  function toggleMeaning(id: number) {
    setRevealed((old) => {
      const next = new Set(old);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function speak(word: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  }

  function importProgress(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(String(reader.result)) as { app?: string; version?: number; masteredIds?: number[] };
        if (backup.app !== "ziyu-vocabulary" || !Array.isArray(backup.masteredIds)) throw new Error("文件不是本网站导出的进度备份");
        const imported = new Set(backup.masteredIds.filter((id) => Number.isInteger(id) && id >= 1 && id <= 6259));
        let next: Set<number>;
        if (window.confirm(`备份中有 ${imported.size} 个已背单词。\n\n点击“确定”合并进度；点击“取消”可选择覆盖。`)) next = new Set([...masteredIds, ...imported]);
        else if (window.confirm("是否用备份完全覆盖当前进度？此操作不会删除备份文件。")) next = imported;
        else return;
        setMasteredIds(next);
        localStorage.setItem("ziyu-mastered-words", JSON.stringify([...next]));
        if (user) void supabase.auth.updateUser({ data: { vocab_progress: encodeProgress(next), progress_updated_at: new Date().toISOString() } });
        setNotice(`进度导入成功，当前已背 ${next.size} 个单词。`);
      } catch (error) { setNotice(`导入失败：${error instanceof Error ? error.message : "文件格式错误"}`); }
    };
    reader.readAsText(file, "utf-8");
    event.target.value = "";
  }

  function exportProgress() {
    const backup = {
      app: "ziyu-vocabulary",
      version: 1,
      exportedAt: new Date().toISOString(),
      wordbook: "考研红宝书2027",
      totalWords: words.length || 6259,
      masteredIds: [...masteredIds].sort((a, b) => a - b),
      statistics: { mastered: masteredIds.size, remaining: Math.max(0, (words.length || 6259) - masteredIds.size) },
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `子豫背单词进度_${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice("进度备份已导出，请妥善保存文件。 ");
  }

  function nextReview(level: string) {
    markStudyDay();
    setNotice(level === "忘记" ? "已加入本轮重练，并缩短复习间隔" : level === "模糊" ? "已稍微缩短下次复习间隔" : "记得真棒，下次复习间隔已延长");
    setMasteredIds((old) => {
      const next = new Set(old);
      if (level === "记得") next.add(currentReview.序号);
      if (level === "忘记") next.delete(currentReview.序号);
      localStorage.setItem("ziyu-mastered-words", JSON.stringify([...next]));
      if (user) void supabase.auth.updateUser({ data: { vocab_progress: encodeProgress(next), progress_updated_at: new Date().toISOString() } });
      return next;
    });
    setReviewAnswer(null);
    if (reviewIndex >= reviewWords.length - 1) {
      setStudyPhase("new");
      setReviewIndex(0);
      setNotice("选择题复习完成，现在开始学习今日新单词。");
    } else {
      setReviewIndex((value) => value + 1);
    }
  }

  function markStudyDay() {
    const today = new Date().toLocaleDateString("en-CA");
    setStudyDays((old) => {
      const next = new Set(old);
      next.add(today);
      localStorage.setItem("ziyu-study-days", JSON.stringify([...next]));
      return next;
    });
  }

  function beginStudy() {
    setStudyPhase("table");
    setReviewIndex(0);
    setReviewAnswer(null);
    setNewWordCount(20);
    setRevealed(new Set());
    setView("review");
  }

  function openView(nextView: View) {
    if (nextView === "review") beginStudy();
    else setView(nextView);
  }

  async function authenticate() {
    if (!email.trim() || password.length < 6) return;
    setAuthLoading(true);
    const result = authMode === "login"
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password });
    setAuthLoading(false);
    if (result.error) setNotice(`${authMode === "login" ? "登录" : "注册"}失败：${result.error.message}`);
    else if (authMode === "register" && !result.data.session) setNotice("账号已创建，但 Supabase 仍要求邮件确认。请关闭 Confirm email 后重新注册。 ");
    else {
      setLoginOpen(false);
      setPassword("");
      setNotice(authMode === "login" ? "登录成功，学习进度已同步。" : "注册成功，当前进度已保存到账号。 ");
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setNotice("已退出登录。本机学习记录仍然保留。 ");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand" onClick={() => setView("home")}>
          <span className="brand-mark">子</span>
          <span><strong>子豫快快</strong><small>背单词!!</small></span>
        </div>
        <nav>
          <p className="nav-label">学习空间</p>
          {navItems.map((item) => (
            <button key={item.key} className={view === item.key ? "nav-item active" : "nav-item"} onClick={() => openView(item.key)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
              {item.key === "home" && <em>42</em>}
            </button>
          ))}
        </nav>
        <div className="book-card">
          <span className="book-dot" />
          <div><small>当前单词本</small><strong>考研红宝书 2027</strong><span>6,259 个词</span></div>
        </div>
        <button className="sidebar-foot" onClick={() => user ? void signOut() : setLoginOpen(true)}><span className="avatar">{user ? user.email?.slice(0, 1).toUpperCase() : "豫"}</span><div><strong>{user ? "已登录" : "子豫"}</strong><small>{user ? "进度已开启云端同步" : "点击登录并同步"}</small></div></button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark">子</span><strong>子豫快快背单词!!</strong></div>
          <label className="search"><span>⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="搜索英文或中文释义" /></label>
          <div className="top-actions">
            <button className="icon-button" aria-label="今日通知">♢<span className="ping" /></button>
            {user ? <button className="account-button" onClick={signOut}><span>{user.email?.slice(0, 1).toUpperCase()}</span><b>{user.email}</b><small>退出</small></button> : <button className="login-button" onClick={() => setLoginOpen(true)}>登录 / 同步</button>}
            <button className="backup-button" onClick={exportProgress}>导出进度</button>
            <label className="import-button">导入进度<input type="file" accept=".json,application/json" onChange={importProgress} /></label>
          </div>
        </header>

        {notice && <div className="toast" onClick={() => setNotice("")}>{notice}<span>×</span></div>}

        <div className="content">
          {view === "home" && <Dashboard words={words} mastered={masteredIds.size} studyDays={studyDays} revealed={revealed} toggleMeaning={toggleMeaning} speak={speak} start={beginStudy} openWords={() => setView("words")} />}
          {view === "words" && <WordTable words={shownWords} total={filtered.length} page={page} totalPages={totalPages} setPage={setPage} revealed={revealed} toggleMeaning={toggleMeaning} speak={speak} />}
          {view === "review" && <div className="study-flow">
            <StudySteps phase={studyPhase} />
            {studyPhase === "table" && <TableReview words={reviewWords} revealed={revealed} toggleMeaning={toggleMeaning} speak={speak} ready={() => { setStudyPhase("quiz"); setReviewIndex(0); setReviewAnswer(null); }} />}
            {studyPhase === "quiz" && <Review word={currentReview} options={options} answer={reviewAnswer} setAnswer={setReviewAnswer} next={nextReview} speak={speak} progress={reviewIndex + 1} total={reviewWords.length} />}
            {studyPhase === "new" && <NewWordStudy words={newWords} revealed={revealed} toggleMeaning={toggleMeaning} speak={speak} more={() => setNewWordCount((count) => Math.min(count + 20, Math.max(20, words.length - reviewWords.length)))} hasMore={reviewWords.length + newWords.length < words.length} finish={() => { markStudyDay(); setNotice(`今日学习完成，共学习了 ${newWords.length} 个新单词！`); setView("home"); }} />}
          </div>}
          {view === "stats" && <Stats mastered={masteredIds.size} total={words.length} />}
          {view === "settings" && <Settings />}
        </div>

        <nav className="mobile-nav">
          {navItems.slice(0, 4).map((item) => <button key={item.key} className={view === item.key ? "active" : ""} onClick={() => openView(item.key)}><span>{item.icon}</span>{item.label}</button>)}
        </nav>
        {loginOpen && <div className="modal-backdrop" onClick={() => setLoginOpen(false)}><section className="login-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setLoginOpen(false)}>×</button><span className="login-logo">子</span><h2>{authMode === "login" ? "登录并同步学习进度" : "创建学习账号"}</h2><p>{authMode === "login" ? "直接使用邮箱和密码登录，不再发送邮件链接。" : "注册后即可在电脑和手机之间同步学习进度。"}</p><div className="auth-tabs"><button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>登录</button><button className={authMode === "register" ? "active" : ""} onClick={() => setAuthMode("register")}>注册</button></div><label className="email-field"><span>邮箱地址</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" /></label><label className="email-field"><span>密码</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void authenticate(); }} placeholder="至少 6 位" /></label><button className="primary-wide" disabled={authLoading || !email.trim() || password.length < 6} onClick={authenticate}>{authLoading ? "请稍候…" : authMode === "login" ? "登录" : "创建账号"}</button><small className="privacy-note">同一台电脑会保持登录。建议定期使用“导出进度”备份学习记录。</small></section></div>}
      </section>
    </main>
  );
}

function Dashboard({ words, mastered, studyDays, revealed, toggleMeaning, speak, start, openWords }: { words: Word[]; mastered: number; studyDays: Set<string>; revealed: Set<number>; toggleMeaning: (id: number) => void; speak: (word: string) => void; start: () => void; openWords: () => void }) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const preview = words.slice(0, 5);
  const total = words.length || 6259;
  const remaining = Math.max(0, total - mastered);
  const progressPercent = total ? (mastered / total) * 100 : 0;
  const quote = dailyQuotes[Math.floor(Date.now() / 86400000) % dailyQuotes.length];
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingDays = new Date(year, month, 1).getDay();
  const calendarCells = [...Array(leadingDays).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  let streak = 0;
  const cursor = new Date(now);
  while (studyDays.has(cursor.toLocaleDateString("en-CA"))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return <>
    <div className="eyebrow">7月23日 · 星期四</div>
    <div className="welcome-row"><div><h1>早上好，子豫 <span>👋</span></h1><p>今天也和单词见个面吧。稳稳地记，比匆匆地背更重要。</p></div><button className="ghost-button" onClick={() => setCalendarOpen(true)}>学习日历 <span>›</span></button></div>
    <section className="daily-quote"><span>DAILY WORDS</span><blockquote>“{quote.en}”</blockquote><p>{quote.zh}</p><cite>— {quote.source}</cite></section>
    <section className="hero-card">
      <div className="hero-copy"><span className="hero-tag">今日复习</span><h2><b>42</b> 个单词等你复习</h2><p>预计用时 12 分钟 · 完成后解锁今日 20 个新词</p><div className="progress"><i style={{ width: "38%" }} /></div><small>今日进度 18 / 62</small><button className="primary-button" onClick={start}>开始今日复习 <span>→</span></button></div>
      <div className="memory-curve" aria-label="记忆曲线装饰"><span>记忆</span><div className="curve-line"><i /><i /><i /><i /></div><div className="curve-labels"><b>现在</b><b>1天</b><b>4天</b><b>15天</b></div></div>
    </section>
    <div className="stat-grid">
      <article><span className="stat-icon green">↻</span><div><small>待复习</small><strong>42</strong><em>个</em></div><p>比昨天少 8 个</p></article>
      <article><span className="stat-icon amber">＋</span><div><small>今日新词</small><strong>20</strong><em>个</em></div><p>每日目标 20 个</p></article>
      <article><span className="stat-icon blue">✓</span><div><small>已经背会</small><strong>{mastered.toLocaleString()}</strong><em>个</em></div><p>词库进度 {progressPercent.toFixed(1)}%</p></article>
      <article><span className="stat-icon violet">⌛</span><div><small>剩余单词</small><strong>{remaining.toLocaleString()}</strong><em>个</em></div><p>总词汇 {total.toLocaleString()} 个</p></article>
    </div>
    <section className="panel words-preview">
      <div className="panel-head"><div><h3>快速复习</h3><p>点击中文区域即可显示或重新遮住释义</p></div><button className="text-button" onClick={openWords}>查看全部 6,259 词 <span>→</span></button></div>
      <div className="table-wrap"><table><thead><tr><th>英文</th><th>音标</th><th>词性</th><th>中文释义</th><th>复习状态</th><th /></tr></thead><tbody>{preview.map((word, index) => <tr key={word.序号}><td><button className="sound" onClick={() => speak(word.英文)}>◉</button><strong>{word.英文}</strong></td><td className="phonetic">{word.音标 || "点击发音"}</td><td><span className="pos">{word.词性}</span></td><td><button className={revealed.has(word.序号) ? "meaning revealed" : "meaning"} onClick={() => toggleMeaning(word.序号)}>{revealed.has(word.序号) ? word.中文释义 : <><span>••••••••••</span><small>点击查看</small></>}</button></td><td><span className={index < 2 ? "status due" : index === 2 ? "status fuzzy" : "status new"}>{index < 2 ? "今日复习" : index === 2 ? "记忆模糊" : "新词"}</span></td><td>⋯</td></tr>)}</tbody></table></div>
    </section>
    {calendarOpen && <div className="modal-backdrop" onClick={() => setCalendarOpen(false)}><section className="calendar-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setCalendarOpen(false)}>×</button><div className="calendar-head"><div><span className="eyebrow">学习日历</span><h2>{year}年{month + 1}月</h2></div><div><strong>{studyDays.size}</strong><small>累计学习天数</small></div><div><strong>{streak}</strong><small>连续学习天数</small></div></div><div className="calendar-week">{["日","一","二","三","四","五","六"].map((day) => <span key={day}>{day}</span>)}</div><div className="calendar-grid">{calendarCells.map((day, index) => { const dateKey = day ? `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const learned = day ? studyDays.has(dateKey) : false; const today = day === now.getDate(); return <span key={`${day}-${index}`} className={`${learned ? "learned" : ""} ${today ? "today" : ""}`}>{day}{learned && <i>✓</i>}</span>; })}</div><p className="calendar-note"><i /> 完成一次复习或新词学习后，当天会自动点亮。</p></section></div>}
  </>;
}

function WordTable({ words, total, page, totalPages, setPage, revealed, toggleMeaning, speak }: { words: Word[]; total: number; page: number; totalPages: number; setPage: (n: number) => void; revealed: Set<number>; toggleMeaning: (id: number) => void; speak: (word: string) => void }) {
  return <><div className="page-title"><div><span className="eyebrow">考研红宝书 2027</span><h1>我的单词本</h1><p>共 {total.toLocaleString()} 个词 · 点击释义切换遮挡</p></div><div className="filter-row"><button>全部标签⌄</button><button>掌握程度⌄</button></div></div><section className="panel full-table"><div className="table-wrap"><table><thead><tr><th>#</th><th>英文</th><th>词性</th><th>中文释义</th><th>标签</th><th>下次复习</th></tr></thead><tbody>{words.map((word) => <tr key={word.序号}><td className="number">{word.序号}</td><td><button className="sound" onClick={() => speak(word.英文)}>◉</button><strong>{word.英文}</strong></td><td><span className="pos">{word.词性 || "—"}</span></td><td><button className={revealed.has(word.序号) ? "meaning revealed" : "meaning"} onClick={() => toggleMeaning(word.序号)}>{revealed.has(word.序号) ? word.中文释义 : <><span>••••••••••••</span><small>点击查看</small></>}</button></td><td><span className="tag">红宝书2027</span></td><td className="muted">今天</td></tr>)}</tbody></table></div><div className="pagination"><span>第 {page} / {totalPages} 页</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button><button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>›</button></div></div></section></>;
}

function StudySteps({ phase }: { phase: StudyPhase }) {
  const active = phase === "table" ? 0 : phase === "quiz" ? 1 : 2;
  const steps = [
    ["1", "表格复习", "先回忆中文释义"],
    ["2", "选择题检测", "确认是否真正记住"],
    ["3", "学习新词", "完成今日新任务"],
  ];
  return <div className="study-steps">{steps.map((step, index) => <div key={step[0]} className={index === active ? "active" : index < active ? "done" : ""}><b>{index < active ? "✓" : step[0]}</b><span><strong>{step[1]}</strong><small>{step[2]}</small></span></div>)}</div>;
}

function StudyWordTable({ words, revealed, toggleMeaning, speak, mode }: { words: Word[]; revealed: Set<number>; toggleMeaning: (id: number) => void; speak: (word: string) => void; mode: "review" | "new" }) {
  return <div className="table-wrap"><table><thead><tr><th>#</th><th>英文</th><th>音标</th><th>词性</th><th>中文释义</th><th>状态</th></tr></thead><tbody>{words.map((word, index) => <tr key={word.序号}><td className="number">{index + 1}</td><td><button className="sound" onClick={() => speak(word.英文)}>●</button><strong>{word.英文}</strong></td><td className="phonetic">{word.音标 || "点击发音"}</td><td><span className="pos">{word.词性 || "—"}</span></td><td><button className={revealed.has(word.序号) ? "meaning revealed" : "meaning"} onClick={() => toggleMeaning(word.序号)}>{revealed.has(word.序号) ? word.中文释义 : <><span>••••••••••••</span><small>点击查看，再点可蒙住</small></>}</button></td><td><span className={mode === "review" ? "status due" : "status new"}>{mode === "review" ? "今日复习" : "今日新词"}</span></td></tr>)}</tbody></table></div>;
}

function TableReview({ words, revealed, toggleMeaning, speak, ready }: { words: Word[]; revealed: Set<number>; toggleMeaning: (id: number) => void; speak: (word: string) => void; ready: () => void }) {
  const viewed = words.filter((word) => revealed.has(word.序号)).length;
  return <section className="study-panel"><div className="study-page-head"><div><span className="eyebrow">第 1 步 · 自主回忆</span><h1>先用表格复习全部到期单词</h1><p>当天有多少到期词就复习多少，不再限制20个。中文释义可反复揭开、蒙住。</p></div><div className="study-count"><strong>{viewed}</strong><span>/ {words.length}<small>已查看</small></span></div></div><StudyWordTable words={words} revealed={revealed} toggleMeaning={toggleMeaning} speak={speak} mode="review" /><div className="study-action"><div><strong>觉得已经复习好了吗？</strong><p>准备好后，为刚刚复习的全部单词做选择题。</p></div><button className="primary-button" onClick={ready}>我复习好了，开始选择题 <span>→</span></button></div></section>;
}

function NewWordStudy({ words, revealed, toggleMeaning, speak, more, hasMore, finish }: { words: Word[]; revealed: Set<number>; toggleMeaning: (id: number) => void; speak: (word: string) => void; more: () => void; hasMore: boolean; finish: () => void }) {
  const viewed = words.filter((word) => revealed.has(word.序号)).length;
  return <section className="study-panel"><div className="study-page-head"><div><span className="eyebrow">第 3 步 · 今日新词</span><h1>选择题完成，开始背新单词</h1><p>先学习20个；背完后可以继续增加20个，不限制轮数，直到你想结束。</p></div><div className="study-count"><strong>{viewed}</strong><span>/ {words.length}<small>已查看</small></span></div></div><StudyWordTable words={words} revealed={revealed} toggleMeaning={toggleMeaning} speak={speak} mode="new" /><div className="study-action complete"><div><strong>本次已载入 {words.length} 个新词</strong><p>想继续就再加20个；今天学够了也可以直接完成。</p></div><div className="study-action-buttons">{hasMore && <button className="more-button" onClick={more}>继续背20个 ＋</button>}<button className="primary-button" onClick={finish}>完成今日学习 <span>✓</span></button></div></div></section>;
}

function Review({ word, options, answer, setAnswer, next, speak, progress, total }: { word: Word; options: string[]; answer: string | null; setAnswer: (a: string) => void; next: (level: string) => void; speak: (w: string) => void; progress: number; total: number }) {
  return <div className="review-page"><div className="review-top"><div><span className="eyebrow">选择题复习</span><h1>检测刚刚复习的全部单词</h1></div><strong>{progress}<small> / {total}</small></strong></div><div className="review-progress"><i style={{ width: `${progress / Math.max(total, 1) * 100}%` }} /></div><section className="quiz-card"><button className="big-sound" onClick={() => speak(word.英文)}>◉</button><h2>{word.英文}</h2><p>{word.词性 || "考研词汇"}</p><div className="option-grid">{options.map((option, index) => { const chosen = answer === option; const correct = option === word.中文释义; return <button key={option} className={answer ? (correct ? "correct" : chosen ? "wrong" : "") : ""} onClick={() => setAnswer(option)}><b>{String.fromCharCode(65 + index)}</b><span>{option}</span>{answer && correct && <em>✓</em>}</button>; })}</div>{answer && <div className="rating"><span>这次记得怎么样？</span><button onClick={() => next("忘记")}>忘记</button><button onClick={() => next("模糊")}>模糊</button><button className="remember" onClick={() => next("记得")}>记得</button></div>}</section><p className="shortcut">快捷键：数字键选择答案 · 空格播放发音</p></div>;
}

function Stats({ mastered, total }: { mastered: number; total: number }) { const remaining = Math.max(0, total - mastered); const percent = total ? mastered / total * 100 : 0; return <><div className="page-title"><div><span className="eyebrow">学习统计</span><h1>稳稳积累，每天都算数</h1><p>每次选择“记得”，都会计入你的掌握进度。</p></div></div><div className="stats-layout"><section className="panel chart-card"><div className="panel-head"><div><h3>近 7 天学习量</h3><p>新学与复习单词数量</p></div><span className="tag">本周</span></div><div className="bars">{[42, 70, 48, 86, 64, 92, 58].map((h, i) => <div key={i}><span><i style={{ height: `${h}%` }} /></span><small>{["一","二","三","四","五","六","日"][i]}</small></div>)}</div></section><section className="panel mastery"><h3>掌握情况</h3><div className="ring" style={{ background: `conic-gradient(var(--green) 0 ${percent}%, #e7ebe9 ${percent}% 100%)` }}><span><b>{percent.toFixed(1)}%</b><small>已掌握</small></span></div><ul><li><i className="green-dot" />已经背会 <b>{mastered.toLocaleString()}</b></li><li><i className="gray-dot" />剩余单词 <b>{remaining.toLocaleString()}</b></li><li><i className="amber-dot" />总词汇量 <b>{total.toLocaleString()}</b></li></ul></section></div></> }

function Settings() { return <><div className="page-title"><div><span className="eyebrow">学习偏好</span><h1>设置</h1><p>按照自己的节奏安排每天的学习。</p></div></div><section className="panel settings-card"><div><h3>每日新词数量</h3><p>完成到期复习后，继续学习的新词数量。</p><select defaultValue="20"><option>10</option><option>20</option><option>30</option><option>50</option></select></div><div><h3>每日复习上限</h3><p>超过上限的单词会自动顺延，不会丢失。</p><select defaultValue="100"><option>50</option><option>100</option><option>200</option></select></div><div><h3>浏览器学习提醒</h3><p>每天提醒你查看到期复习任务。</p><label className="switch"><input type="checkbox" defaultChecked /><span /></label></div><div><h3>默认遮挡内容</h3><p>进入表格复习时默认蒙住中文释义。</p><label className="switch"><input type="checkbox" defaultChecked /><span /></label></div></section></> }
