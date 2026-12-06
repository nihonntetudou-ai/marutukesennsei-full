import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Sparkles, ArrowLeft, Award, HelpCircle } from 'lucide-react';
import {
  DRILL_BOOKS,
  DrillBook,
  SUBJECT_THEME,
  TEXTBOOK_PUBLISHERS,
} from '../drillCatalog';
import { GradeLevel, Subject } from '../types';

interface BookshelfTabProps {
  grade: GradeLevel;
  onNotify: (msg: string) => void;
}

const CLEARED_KEY = 'marutsuke_cleared_drills_v1';
const TEXTBOOK_KEY = 'marutsuke_textbook_prefs_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeAns(s: string): string {
  return s
    .trim()
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/\s+/g, '')
    .toLowerCase();
}

export const BookshelfTab: React.FC<BookshelfTabProps> = ({ grade, onNotify }) => {
  const isLowerElem = grade === '小1' || grade === '小2';
  const isJunior = grade.startsWith('中');

  const [subjectFilter, setSubjectFilter] = useState<'all' | Subject>('all');
  const [textbookPrefs, setTextbookPrefs] = useState<Partial<Record<Subject, string>>>(() =>
    loadJson(TEXTBOOK_KEY, {})
  );
  const [clearedMap, setClearedMap] = useState<Record<string, { score: number; total: number; date: string }>>(() =>
    loadJson(CLEARED_KEY, {})
  );
  const [activeBook, setActiveBook] = useState<DrillBook | null>(null);
  const [bookMode, setBookMode] = useState<'summary' | 'drill'>('summary');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [hintsOpen, setHintsOpen] = useState<Record<string, boolean>>({});
  const [graded, setGraded] = useState<Record<string, boolean> | null>(null);

  const booksForGrade = useMemo(() => {
    const list = DRILL_BOOKS.filter((b) => b.gradeRange.includes(grade));
    const filtered = subjectFilter === 'all' ? list : list.filter((b) => b.subject === subjectFilter);
    return filtered.sort((a, b) => {
      const pubA = textbookPrefs[a.subject] || TEXTBOOK_PUBLISHERS[a.subject][0];
      const pubB = textbookPrefs[b.subject] || TEXTBOOK_PUBLISHERS[b.subject][0];
      const ordA = a.publisherOrders?.[pubA] ?? a.unitOrder;
      const ordB = b.publisherOrders?.[pubB] ?? b.unitOrder;
      return ordA - ordB;
    });
  }, [grade, subjectFilter, textbookPrefs]);

  const clearedCount = booksForGrade.filter((b) => Boolean(clearedMap[b.id])).length;

  const setPublisher = (subj: Subject, pub: string) => {
    const next = { ...textbookPrefs, [subj]: pub };
    setTextbookPrefs(next);
    try {
      localStorage.setItem(TEXTBOOK_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const openBook = (book: DrillBook) => {
    setActiveBook(book);
    setBookMode('summary');
    setAnswers({});
    setHintsOpen({});
    setGraded(null);
  };

  const handleGradeBook = () => {
    if (!activeBook) return;
    const res: Record<string, boolean> = {};
    let ok = 0;
    for (const q of activeBook.questions) {
      const userNorm = normalizeAns(answers[q.id] || '');
      const candidates = [q.answer, ...(q.acceptedAnswers || [])].map(normalizeAns);
      const isOk = Boolean(userNorm) && candidates.includes(userNorm);
      res[q.id] = isOk;
      if (isOk) ok++;
    }
    setGraded(res);
    const total = activeBook.questions.length;
    if (ok >= Math.ceil(total * 0.66)) {
      const today = new Date().toISOString().slice(0, 10);
      const next = { ...clearedMap, [activeBook.id]: { score: ok, total, date: today } };
      setClearedMap(next);
      try {
        localStorage.setItem(CLEARED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      onNotify(
        isLowerElem
          ? `やったね！${ok}/${total}もん せいかい！「よくできました」シールを はったよ！`
          : `クリア！${ok}/${total}問 正解！表紙に完了シールが押されました！`
      );
    } else {
      onNotify(
        isLowerElem
          ? `${ok}/${total}もん せいかい！まちがえた ところを なおしてみよう！`
          : `${ok}/${total}問 正解。ヒントを見て全問クリアを目指そう！`
      );
    }
  };

  // ===== ドリル演習画面（AI消費0%） =====
  if (activeBook) {
    const theme = SUBJECT_THEME[activeBook.subject];
    const okCount = graded ? Object.values(graded).filter(Boolean).length : 0;
    const isCleared = graded ? okCount >= Math.ceil(activeBook.questions.length * 0.66) : false;

    return (
      <div className="space-y-5">
        <div
          className={`rounded-3xl border p-5 shadow-sm flex flex-wrap items-center justify-between gap-3 ${
            isLowerElem ? 'bg-amber-50/70 border-amber-200' : 'bg-white border-stone-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveBook(null)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {isLowerElem ? 'ほんだなに もどる' : '本棚に戻る'}
          </button>

          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${theme.badgeBg} ${theme.badgeText}`}>
              {theme.iconEmoji} {isLowerElem ? theme.hiraganaLabel : theme.label}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              ⚡ AI消費 0%（オフラインOK）
            </span>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm space-y-5 relative overflow-hidden">
          {isCleared && (
            <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 border-2 border-amber-300 p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#E63946] text-white flex items-center justify-center font-extrabold text-xs shrink-0 rotate-[-8deg] border-2 border-white shadow">
                よくでき
                <br />
                ました！
              </div>
              <div>
                <div className="font-extrabold text-stone-900 text-sm">
                  {isLowerElem ? 'すごい！この 1さつを クリアしたよ！' : '単元クリア！よくできましたシール獲得！'}
                </div>
                <div className="text-xs text-stone-600 mt-0.5">
                  {okCount} / {activeBook.questions.length} 問正解（AIゲージ消費 0%）
                </div>
              </div>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-stone-400">
                {textbookPrefs[activeBook.subject] || TEXTBOOK_PUBLISHERS[activeBook.subject][0]} 対応・{activeBook.term}・単元{' '}
                {activeBook.publisherOrders?.[textbookPrefs[activeBook.subject] || TEXTBOOK_PUBLISHERS[activeBook.subject][0]] ?? activeBook.unitOrder}
              </div>
              <div className="inline-flex rounded-xl bg-stone-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setBookMode('summary')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                    bookMode === 'summary' ? 'bg-white text-[#E63946] shadow-2xs' : 'text-stone-600'
                  }`}
                >
                  📘 {isLowerElem ? 'きょうかしょ' : '教科書まとめ'}
                </button>
                <button
                  type="button"
                  onClick={() => setBookMode('drill')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                    bookMode === 'drill' ? 'bg-white text-[#E63946] shadow-2xs' : 'text-stone-600'
                  }`}
                >
                  ✏️ {isLowerElem ? 'れんしゅうドリル' : '練習ドリル'}
                </button>
              </div>
            </div>
            <h2 className="text-xl font-extrabold text-stone-900 font-maru mt-1.5">
              {isLowerElem ? activeBook.hiraganaTitle || activeBook.title : activeBook.title}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {isLowerElem ? activeBook.hiraganaSubtitle || activeBook.subtitle : activeBook.subtitle}
            </p>
          </div>

          {bookMode === 'summary' ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-4 text-sm text-stone-800 leading-relaxed font-medium">
                {activeBook.summary.lead}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {activeBook.summary.points.map((pt, i) => (
                  <div key={i} className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-1.5">
                    <div className="text-xs font-extrabold text-[#E63946]">
                      {isLowerElem ? `ポイント ${i + 1}` : `重要ポイント ${i + 1}`}：{pt.title}
                    </div>
                    <p className="text-xs text-stone-700 leading-relaxed">{pt.body}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/60 p-4 space-y-2">
                <div className="text-xs font-extrabold text-amber-900">
                  📝 {isLowerElem ? 'れいだい（ときかたを みてみよう）' : '例題と解き方'}
                </div>
                <div className="font-bold text-sm text-stone-900">{activeBook.summary.example.question}</div>
                <div className="space-y-1 pl-1">
                  {activeBook.summary.example.steps.map((st, idx) => (
                    <div key={idx} className="text-xs text-stone-700">
                      {st}
                    </div>
                  ))}
                </div>
                <div className="text-xs font-extrabold text-[#E63946] pt-1">
                  {isLowerElem ? `こたえ：${activeBook.summary.example.answer}` : `【答え】${activeBook.summary.example.answer}`}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBookMode('drill')}
                className="w-full py-3.5 rounded-2xl bg-[#E63946] hover:bg-rose-700 text-white font-extrabold text-sm shadow-sm cursor-pointer"
              >
                {isLowerElem ? 'わかった！ドリルに ちょうせんする →' : '理解できたら練習ドリルへ進む（AI消費 0%）→'}
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {activeBook.questions.map((q, idx) => {
              const mark = graded ? graded[q.id] : undefined;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-3 ${
                    mark === true
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : mark === false
                      ? 'bg-rose-50/50 border-rose-200'
                      : 'bg-stone-50/60 border-stone-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-stone-900 text-sm leading-relaxed">
                      <span className="inline-block mr-2 px-2 py-0.5 rounded-lg bg-stone-800 text-white text-xs">
                        {isLowerElem ? `もん${idx + 1}` : `Q${idx + 1}`}
                      </span>
                      {q.question}
                    </div>
                    {mark !== undefined && (
                      <span
                        className={`text-lg font-black shrink-0 ${
                          mark ? 'text-[#E63946]' : 'text-stone-500'
                        }`}
                      >
                        {mark ? '○' : '×'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={isLowerElem ? 'ここに こたえを かいてね' : '答えを入力'}
                      className="flex-1 min-w-[180px] rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setHintsOpen((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold hover:bg-amber-100 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {isLowerElem ? 'ヒント' : 'ヒントを見る'}
                    </button>
                  </div>

                  {hintsOpen[q.id] && (
                    <div className="text-xs bg-amber-50 border border-amber-200 text-amber-950 rounded-xl px-3 py-2">
                      💡 {q.hint}
                    </div>
                  )}

                  {graded && (
                    <div className="text-xs bg-white border border-stone-200 rounded-xl px-3 py-2 space-y-1">
                      <div className="font-bold text-[#E63946]">
                        {isLowerElem ? `こたえ：${q.answer}` : `【正解】${q.answer}`}
                      </div>
                      <div className="text-stone-600">{q.explanation}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {graded && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-sm text-[#E63946]">
                採点結果：{okCount} / {activeBook.questions.length} 問正解！
                {isCleared ? ' 🎉 よくできましたシール獲得！' : '（各問の解説を確認してやり直そう！）'}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleGradeBook}
              className="flex-1 min-w-[200px] py-3 rounded-2xl bg-[#E63946] hover:bg-rose-700 text-white font-extrabold text-sm shadow-sm cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isLowerElem ? 'まるつけ する！（AIつかわないよ）' : '今すぐ丸つけ（AI消費 0%）'}
            </button>
          </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ===== 本棚一覧画面 =====
  const subjectsAvailable = Array.from(
    new Set(DRILL_BOOKS.filter((b) => b.gradeRange.includes(grade)).map((b) => b.subject))
  );

  return (
    <div className="space-y-6">
      {/* 上部：学年デザインに応じたヘッダー */}
      <div
        className={`rounded-3xl border p-6 shadow-sm space-y-4 ${
          isLowerElem
            ? 'bg-gradient-to-br from-amber-50 via-rose-50 to-sky-50 border-amber-200'
            : isJunior
            ? 'bg-gradient-to-br from-slate-900 to-stone-800 text-white border-stone-700'
            : 'bg-white border-stone-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div
              className={`text-xs font-extrabold flex items-center gap-1.5 ${
                isJunior ? 'text-amber-300' : 'text-[#E63946]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              {isLowerElem
                ? `${grade} の 公式ドリル ほんだな`
                : isJunior
                ? `${grade} 定期テスト・教科書単元別 公式ドリル`
                : `${grade} 教科書対応 公式ドリル本棚`}
            </div>
            <h2 className="text-xl font-extrabold font-maru mt-1">
              {isLowerElem
                ? 'すきな ドリルを えらんで シールを あつめよう！'
                : 'AI消費0%でサクサク解ける！単元クリアでシール獲得'}
            </h2>
          </div>

          <div
            className={`px-4 py-2 rounded-2xl border text-center ${
              isJunior ? 'bg-white/10 border-white/20 text-white' : 'bg-white border-stone-200 text-stone-900'
            }`}
          >
            <div className="text-[11px] opacity-80 font-bold">
              {isLowerElem ? 'よくできました シール' : 'クリアした冊数'}
            </div>
            <div className="text-lg font-extrabold flex items-center justify-center gap-1">
              <Award className="w-4 h-4 text-amber-500" />
              {clearedCount} / {booksForGrade.length}
            </div>
          </div>
        </div>

        {/* 教科フィルター */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubjectFilter('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
              subjectFilter === 'all'
                ? 'bg-[#E63946] text-white border-[#E63946]'
                : isJunior
                ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            {isLowerElem ? 'ぜんぶ' : '全教科'}
          </button>
          {subjectsAvailable.map((s) => {
            const theme = SUBJECT_THEME[s];
            const active = subjectFilter === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSubjectFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition ${
                  active
                    ? 'bg-stone-900 text-white border-stone-900'
                    : isJunior
                    ? 'bg-white/10 text-white border-white/20 hover:bg-white/20'
                    : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {theme.iconEmoji} {isLowerElem ? theme.hiraganaLabel : theme.label}
              </button>
            );
          })}
        </div>

        {/* 教科書会社メニュー */}
        {subjectFilter !== 'all' && (
          <div
            className={`rounded-2xl p-3 flex flex-wrap items-center gap-2 text-xs ${
              isJunior ? 'bg-white/10' : 'bg-stone-50 border border-stone-200'
            }`}
          >
            <span className="font-bold">
              {isLowerElem ? 'つかっている きょうかしょ：' : '学校で使っている教科書：'}
            </span>
            {TEXTBOOK_PUBLISHERS[subjectFilter].map((pub) => {
              const cur = textbookPrefs[subjectFilter] || TEXTBOOK_PUBLISHERS[subjectFilter][0];
              const active = cur === pub;
              return (
                <button
                  key={pub}
                  type="button"
                  onClick={() => setPublisher(subjectFilter, pub)}
                  className={`px-2.5 py-1 rounded-lg font-bold border cursor-pointer ${
                    active
                      ? 'bg-[#E63946] text-white border-[#E63946]'
                      : isJunior
                      ? 'bg-white/10 text-white border-white/20'
                      : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  {pub}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 本棚の棚板＋本の表紙グリッド */}
      <div className="bg-amber-50/40 rounded-3xl border border-amber-200/70 p-5 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {booksForGrade.map((book) => {
            const theme = SUBJECT_THEME[book.subject];
            const cleared = clearedMap[book.id];
            const publisher = textbookPrefs[book.subject] || TEXTBOOK_PUBLISHERS[book.subject][0];
            const gradient = isLowerElem ? theme.coverGradientSoft : theme.coverGradient;

            return (
              <button
                key={book.id}
                type="button"
                onClick={() => openBook(book)}
                className="group text-left relative flex rounded-2xl overflow-hidden shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer bg-white border border-stone-200"
              >
                {/* 背表紙 */}
                <div className={`w-3.5 shrink-0 ${theme.spineColor}`} />

                {/* 表紙本体 */}
                <div className="flex-1 flex flex-col justify-between">
                  <div className={`bg-gradient-to-br ${gradient} text-white p-4 relative min-h-[126px] flex flex-col justify-between`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-white/25 text-[10px] font-extrabold backdrop-blur-xs">
                        {isLowerElem ? theme.hiraganaLabel : theme.label} ・ {grade}
                      </span>
                      <span className="text-xl">{theme.iconEmoji}</span>
                    </div>

                    <div className="mt-2">
                      <div className="text-[10px] opacity-85 font-semibold">
                        {publisher} ・ 単元 {book.unitOrder}
                      </div>
                      <h3 className="font-extrabold text-base leading-snug mt-0.5 font-maru">
                        {isLowerElem ? book.hiraganaTitle || book.title : book.title}
                      </h3>
                    </div>

                    {/* クリアシール演出 */}
                    {cleared && (
                      <div
                        className="absolute right-3 bottom-2 w-14 h-14 rounded-full bg-[#E63946] text-white border-2 border-amber-200 shadow-lg flex flex-col items-center justify-center text-[9px] font-black leading-tight rotate-[-10deg]"
                        title={`クリア日: ${cleared.date}`}
                      >
                        <Sparkles className="w-3 h-3 text-amber-200 mb-0.5" />
                        <span>よくでき</span>
                        <span>ました！</span>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 bg-white flex items-center justify-between gap-2">
                    <span className="text-xs text-stone-600 line-clamp-1">
                      {isLowerElem ? book.hiraganaSubtitle || book.subtitle : book.subtitle}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#E63946] shrink-0 group-hover:underline">
                      {cleared
                        ? `${cleared.score}/${cleared.total}済`
                        : isLowerElem
                        ? 'ひらいてみる →'
                        : '解く（0%）→'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
