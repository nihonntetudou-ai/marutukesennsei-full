import React, { useEffect, useState } from 'react';
import {
  Download,
  Smartphone,
  CheckCircle2,
  Camera,
  BarChart3,
  FileText,
  ArrowRight,
  Share,
  PlusSquare,
  QrCode,
  Copy,
  Check,
  X,
  ShieldCheck,
  Sparkles,
  Brain,
  Printer,
  Users,
  Lock,
  ChevronDown,
  Award,
  Heart,
  RefreshCw,
  Sliders,
  Ticket,
} from 'lucide-react';

interface DownloadLandingSiteProps {
  onOpenWebApp: () => void;
}

interface DownloadLinks {
  iosStoreUrl: string;
  androidApkUrl: string;
}

function detectMobileOS(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(ua) || isIPadOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

const FAQS = [
  {
    q: 'iPhone・Androidのどちらでもダウンロードできますか？',
    a: 'はい、両方に対応しています。Androidでは「スマホにアプリをダウンロード」を押すとそのままホーム画面へインストールされ、iPhone・iPadでは専用アプリ構成プロファイル（またはSafariの「ホーム画面に追加」）からフルスクリーンアプリとして追加できます。',
  },
  {
    q: '無料でどこまで使えますか？',
    a: 'スタンダード（無料 ¥0）のまま、毎日5問までの5教科プリント作成・A4/B5/B4印刷・1日2回までの基本丸つけ・理解度テスト（3問）・まちがい集の保存をずっと無料でご利用いただけます。',
  },
  {
    q: 'アドバンス（月額¥480）とプレミアム（月額¥780）の違いは何ですか？',
    a: 'アドバンスはスタンダードを少し強化した人気プランで、1日30問・丸つけ1日15回・AI画像採点・途中式診断（10問）・先生チャット・類題生成がすべて使えます。プレミアムは1日最大1,000問＆丸つけ回数無制限で、テスト前の集中演習にも最適です。',
  },
  {
    q: '問題が算数ばかりになったり、同じ問題が出たりしませんか？',
    a: '「5教科均等配分」や「計算・文章題バランス」を自由に設定でき、AIが作問したあとに検品AIが重複や解答ミスをチェックしてから出題するため、同じ問題が繰り返されません。',
  },
  {
    q: 'クレジットカード決済や学習データのセキュリティは安全ですか？',
    a: 'Web決済は国際基準 PCI-DSS 準拠の Stripe 公式暗号化決済を採用しており、カード番号は当サーバーを一切通過・保存しません。また、学習データやAPIキーは AES-256-GCM で暗号化保護されています。',
  },
  {
    q: '開発者コードを持っている場合はどこから入力しますか？',
    a: 'アプリ内の「アカウント・プラン」画面にある「開発者コード」欄に入力して適用ボタンを押すと、その場で月額プランが無料で有効になります。',
  },
];

export const DownloadLandingSite: React.FC<DownloadLandingSiteProps> = ({ onOpenWebApp }) => {
  const [os] = useState<'ios' | 'android' | 'desktop'>(() => detectMobileOS());
  const [installReady, setInstallReady] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean(window.__deferredInstallPrompt) : false
  );
  const [installed, setInstalled] = useState(false);
  const [links, setLinks] = useState<DownloadLinks>({ iosStoreUrl: '', androidApkUrl: '' });
  const [guideModal, setGuideModal] = useState<'ios' | 'android' | 'qr' | null>(null);
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const onReady = () => setInstallReady(Boolean(window.__deferredInstallPrompt));
    const onInstalled = () => {
      setInstalled(true);
      setInstallReady(false);
      setGuideModal(null);
    };
    window.addEventListener('marutsuke-install-ready', onReady);
    window.addEventListener('marutsuke-app-installed', onInstalled);

    fetch('/api/download/info')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setLinks(d);
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('marutsuke-install-ready', onReady);
      window.removeEventListener('marutsuke-app-installed', onInstalled);
    };
  }, []);

  const handleDownloadClick = async () => {
    if (os === 'ios' && links.iosStoreUrl) {
      window.location.href = links.iosStoreUrl;
      return;
    }
    if (os === 'android' && links.androidApkUrl) {
      window.location.href = links.androidApkUrl;
      return;
    }

    if (window.__deferredInstallPrompt && os !== 'ios') {
      const promptEvent = window.__deferredInstallPrompt;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        window.__deferredInstallPrompt = null;
        setInstalled(true);
      }
      return;
    }

    if (os === 'ios') {
      const a = document.createElement('a');
      a.href = '/api/download/marutsuke-sensei.mobileconfig';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setGuideModal('ios');
      return;
    }

    if (os === 'android') {
      setGuideModal('android');
      return;
    }

    setGuideModal('qr');
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const subButtonLabel =
    os === 'ios'
      ? 'iPhone / iPad 対応・無料ダウンロード'
      : os === 'android'
      ? 'Android 対応・無料ダウンロード'
      : 'iPhone / Android 対応（スマホ用QRコード表示）';

  return (
    <div className="min-h-screen flex flex-col text-stone-800 pb-20 sm:pb-0">
      {/* 固定ヘッダー */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="丸つけ先生"
              className="w-9 h-9 rounded-xl shadow-xs border border-stone-200"
            />
            <div>
              <div className="font-extrabold text-base text-stone-900 font-maru leading-tight">
                丸つけ先生
              </div>
              <div className="text-[11px] text-stone-500">AIプリント＆赤ペン採点アプリ</div>
            </div>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-stone-600">
            <a href="#reasons" className="hover:text-[#E63946] transition">選ばれる理由</a>
            <a href="#steps" className="hover:text-[#E63946] transition">3ステップの使い方</a>
            <a href="#ai-check" className="hover:text-[#E63946] transition">途中式・AI検品</a>
            <a href="#report" className="hover:text-[#E63946] transition">保護者グラフ共有</a>
            <a href="#pricing" className="hover:text-[#E63946] transition">料金プラン</a>
            <a href="#faq" className="hover:text-[#E63946] transition">よくある質問</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWebApp}
              className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-xs font-bold text-stone-800 cursor-pointer"
            >
              Web版を開く
            </button>
            <button
              type="button"
              onClick={handleDownloadClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E63946] hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              アプリをダウンロード
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* ==================== SCROLL 1: HERO ==================== */}
        <section className="max-w-6xl mx-auto px-4 pt-12 pb-20 sm:py-24 min-h-[88vh] flex flex-col justify-center">
          <div className="grid md:grid-cols-12 gap-10 items-center">
            <div className="md:col-span-7 space-y-6 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-[#E63946] text-xs font-extrabold">
                <Smartphone className="w-3.5 h-3.5" />
                小4〜中3・5教科・秋田県入試＆模試連動
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold text-stone-900 font-maru leading-[1.22] tracking-tight">
                毎日のプリント作成も、
                <br />
                <span className="text-[#E63946]">赤ペン丸つけ</span>も
                <br />
                スマホひとつで完結。
              </h1>

              <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-xl mx-auto md:mx-0">
                AIが考えて検品する5教科バランスプリント、写真からの赤ペン採点・途中式1行診断、間違えた問題の自動ストック、保護者へのグラフ成績表まで1つのアプリに凝縮しました。
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3.5">
                {installed ? (
                  <div className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-emerald-600 text-white font-extrabold text-base shadow-md">
                    <CheckCircle2 className="w-5 h-5" />
                    スマホにインストール済み
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleDownloadClick}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-[#E63946] hover:bg-rose-700 active:scale-[0.99] transition text-white font-extrabold text-base shadow-xl shadow-rose-500/25 cursor-pointer"
                  >
                    <Download className="w-5 h-5" />
                    <span>スマホにアプリをダウンロード</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenWebApp}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-6 py-4 rounded-2xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 font-bold text-sm cursor-pointer"
                >
                  <span>ブラウザで今すぐ使う</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-stone-500">
                <span>{subButtonLabel}</span>
                <span>・Apple / Google ログイン対応</span>
                {installReady && os !== 'ios' && (
                  <span className="text-emerald-700 font-bold">● ワンタップ即時インストール可能</span>
                )}
              </div>

              {/* 実績バッジ4つ */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
                {[
                  { num: '5教科', label: '国・数・英・理・社 均等対応' },
                  { num: '小4〜中3', label: '基礎・標準・応用3段階' },
                  { num: '重複 0', label: 'AI作問＋AI検品ダブル確認' },
                  { num: '¥0〜', label: '無料プランからすぐ開始' },
                ].map((stat) => (
                  <div
                    key={stat.num}
                    className="bg-white/90 rounded-2xl border border-stone-200/90 px-3.5 py-3 text-left shadow-2xs"
                  >
                    <div className="text-lg font-extrabold text-[#E63946] font-maru">{stat.num}</div>
                    <div className="text-[11px] text-stone-600 font-medium">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* スマホモックアップ */}
            <div className="md:col-span-5 flex justify-center">
              <div className="relative">
                <div className="w-76 sm:w-80 rounded-[2.6rem] bg-stone-900 p-3.5 shadow-2xl border-4 border-stone-800">
                  <div className="w-24 h-5 bg-stone-950 rounded-full mx-auto mb-2.5" />
                  <div className="bg-[#faf7f2] rounded-[2rem] p-4 space-y-3 border border-stone-200">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                      <div className="flex items-center gap-2">
                        <img src="/icons/icon-192.png" alt="" className="w-7 h-7 rounded-lg" />
                        <div>
                          <div className="font-bold text-xs text-stone-900 font-maru">丸つけ先生</div>
                          <div className="text-[10px] text-stone-500">中2・標準 ／ 今週 6/7日達成</div>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-[#E63946] text-[10px] font-extrabold">
                        はなまる 92点
                      </span>
                    </div>

                    <div className="bg-white rounded-xl p-3 border border-stone-200 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-stone-800">問1［数学］連立方程式</span>
                        <span className="font-extrabold text-[#E63946] text-sm">○</span>
                      </div>
                      <div className="text-[11px] font-mono text-stone-600 bg-stone-50 px-2 py-1 rounded">
                        2x + y = 9 / x = 3, y = 3
                      </div>
                      <div className="text-[11px] text-[#E63946] font-hand font-bold">
                        途中式の加減法も丁寧で完璧です！
                      </div>
                    </div>

                    <div className="bg-white rounded-xl p-3 border border-rose-200 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-stone-800">問2［理科］電流と電圧</span>
                        <span className="font-extrabold text-amber-600 text-sm">△</span>
                      </div>
                      <div className="text-[11px] text-[#E63946] font-hand font-bold">
                        数値「12」は正解！単位「V」を忘れずに書こう
                      </div>
                    </div>

                    <div className="bg-white rounded-xl p-3 border border-stone-200 space-y-1.5">
                      <div className="text-[10px] font-bold text-stone-500">5教科バランス正答率</div>
                      <div className="grid grid-cols-5 gap-1.5 pt-1 items-end h-14">
                        {[
                          { s: '国', h: 32, pct: '85%' },
                          { s: '数', h: 38, pct: '94%' },
                          { s: '英', h: 28, pct: '78%' },
                          { s: '理', h: 35, pct: '88%' },
                          { s: '社', h: 30, pct: '82%' },
                        ].map((b) => (
                          <div key={b.s} className="flex flex-col items-center gap-0.5">
                            <div
                              className="w-4 rounded-t-md bg-[#E63946]"
                              style={{ height: `${b.h}px` }}
                            />
                            <span className="text-[9px] font-bold text-stone-600">{b.s}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 2: 悩み解決（BEFORE / AFTER） ==================== */}
        <section id="reasons" className="bg-white/85 border-y border-stone-200/80 py-20 sm:py-28">
          <div className="max-w-6xl mx-auto px-4 space-y-12">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <span className="text-xs font-extrabold text-[#E63946] tracking-wider">WHY MARUTSUKE SENSEI</span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-stone-900 font-maru">
                家庭学習の「よくある3つの悩み」を解決
              </h2>
              <p className="text-sm text-stone-600">
                毎日の問題選び・丸つけ・苦手管理の手間をゼロにし、勉強そのものに集中できます。
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  bad: '問題集だと算数ばかり偏ったり、似た問題ばかりになる…',
                  good: '5教科均等＆AIダブル検品で毎日新鮮なプリント！',
                  desc: '「5教科均等」「苦手優先」「計算・文章題の比率」まで設定可能。AIが作問後に検品AIが重複・正誤を確認してから出題します。',
                  icon: <Sliders className="w-5 h-5" />,
                },
                {
                  bad: '答え合わせで「どこから計算を間違えたか」がわからない…',
                  good: '写真撮影＆途中式1行ごとの赤ペン診断で原因が即判明！',
                  desc: '最終的な答えだけでなく、移項の符号ミスや単位抜けなど「何行目でつまずいたか」を赤ペン先生が優しく指摘します。',
                  icon: <Camera className="w-5 h-5" />,
                },
                {
                  bad: 'やりっぱなしになってしまい、保護者も進み具合が見えない…',
                  good: 'まちがい集へ自動保存＆グラフ成績表をワンタップ共有！',
                  desc: '×や△の問題は自動で「まちがい集」と「ノート」へ蓄積。月間の伸びは5教科グラフ画像で保護者にすぐ渡せます。',
                  icon: <BarChart3 className="w-5 h-5" />,
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-3xl border border-stone-200 bg-[#faf7f2]/70 p-6 flex flex-col justify-between space-y-5 shadow-xs"
                >
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-stone-200/70 p-3.5 text-xs text-stone-600 font-medium">
                      <span className="font-extrabold text-stone-500 block mb-1">これまでのお悩み</span>
                      {item.bad}
                    </div>
                    <div className="flex items-center gap-2.5 text-[#E63946]">
                      <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <h3 className="font-extrabold text-base text-stone-900 leading-snug">{item.good}</h3>
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 3: 3ステップの使い方 ==================== */}
        <section id="steps" className="max-w-6xl mx-auto px-4 py-20 sm:py-28 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <span className="text-xs font-extrabold text-[#E63946] tracking-wider">HOW IT WORKS</span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-stone-900 font-maru">
              使い方はかんたん3ステップ
            </h2>
            <p className="text-sm text-stone-600">
              アプリを開いてから丸つけ・復習まで、迷わず毎日続けられるシンプル設計です。
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-stone-200 p-7 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-rose-50 text-[#E63946] font-extrabold text-xs">
                  STEP 01
                </span>
                <Printer className="w-6 h-6 text-[#E63946]" />
              </div>
              <h3 className="text-lg font-extrabold text-stone-900 font-maru">
                1週間分の5教科プリントを作成
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                学年（小4〜中3）・難易度・問題数を選ぶだけ。スマホ画面を見ながらノートに解くことも、自宅やコンビニでA4・B5・B4サイズにきれいに印刷することもできます。
              </p>
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-2 text-xs">
                <div className="font-bold text-stone-800">Day 1 〜 Day 7 自動編成</div>
                <div className="flex flex-wrap gap-1.5">
                  {['国語', '算数・数学', '英語', '理科', '社会'].map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded-md bg-white border border-stone-200 text-[11px] font-bold">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-7 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-rose-50 text-[#E63946] font-extrabold text-xs">
                  STEP 02
                </span>
                <Camera className="w-6 h-6 text-[#E63946]" />
              </div>
              <h3 className="text-lg font-extrabold text-stone-900 font-maru">
                スマホで撮影して赤ペン丸つけ
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                解き終わったプリントやノートをカメラで撮影すると、○・△・×の判定と赤ペンアドバイスが即座に表示されます。わからない問題はそのままAI先生に質問できます。
              </p>
              <div className="rounded-2xl bg-rose-50/60 border border-rose-200 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-[#E63946]">先生の性格も3タイプから選択可能</div>
                <div className="text-[11px] text-stone-600">優しい先生 ／ クール論理派 ／ 熱血応援先生</div>
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-7 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-rose-50 text-[#E63946] font-extrabold text-xs">
                  STEP 03
                </span>
                <RefreshCw className="w-6 h-6 text-[#E63946]" />
              </div>
              <h3 className="text-lg font-extrabold text-stone-900 font-maru">
                忘却曲線でまちがいを完全克服
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                間違えた問題は自動で「まちがい集」へ保存され、忘れかけたタイミングで再出題。その場で数字を変えた「そっくり類題」を作って解き直すこともできます。
              </p>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-emerald-800">間違い直し専用プリントも1タップ印刷</div>
                <div className="text-[11px] text-emerald-700">テスト直前の弱点つぶしに最適！</div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 4: 途中式ステップ診断 & AI検品 ==================== */}
        <section id="ai-check" className="bg-white/85 border-y border-stone-200/80 py-20 sm:py-28">
          <div className="max-w-6xl mx-auto px-4 grid md:grid-cols-12 gap-10 items-center">
            <div className="md:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold">
                <Brain className="w-3.5 h-3.5" />
                「自分は本当にわかってる？」を診断
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-stone-900 font-maru leading-tight">
                答えだけでなく、
                <br />
                「途中式の何行目で間違えたか」まで見抜く。
              </h2>
              <p className="text-sm text-stone-600 leading-relaxed">
                「理解度チェックテスト」では、計算の途中式を1行ずつ入力・確認可能。公式の思い違いなのか、移項の符号ミスなのか、通分ミスなのかを1行単位で特定し、勉強法タブへ自動でアドバイスを残します。
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm text-stone-700 font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E63946] shrink-0" />
                  <span>途中式の1行ごとに「○ 正しい変形」「× ここで符号ミス」を明示</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E63946] shrink-0" />
                  <span>AI作問 → AI検品の2段階チェックで問題の重複・計算ミスを防止</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#E63946] shrink-0" />
                  <span>画像が読めないときに勝手な別問題へすり替えない誠実な採点設計</span>
                </li>
              </ul>
            </div>

            <div className="md:col-span-6">
              <div className="rounded-3xl bg-[#faf7f2] border-2 border-stone-200 p-6 space-y-4 shadow-lg">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <span className="font-extrabold text-sm text-stone-900">
                    途中式ステップ診断プレビュー
                  </span>
                  <span className="text-xs font-bold text-[#E63946]">中1数学・一次方程式</span>
                </div>

                <div className="text-xs font-bold text-stone-700 bg-white rounded-xl p-3 border border-stone-200">
                  問題：次の方程式を解きなさい。　<span className="font-mono text-sm">4x - 7 = 9</span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                    <span className="font-mono font-bold text-stone-800">1行目： 4x - 7 = 9</span>
                    <span className="font-extrabold text-emerald-700">○ 式の書き出しOK</span>
                  </div>
                  <div className="flex items-center justify-between bg-rose-50 border-2 border-[#E63946] rounded-xl px-3.5 py-2.5">
                    <span className="font-mono font-bold text-stone-900">2行目： 4x = 9 - 7</span>
                    <span className="font-extrabold text-[#E63946]">× 移項の符号ミス！</span>
                  </div>
                  <div className="flex items-center justify-between bg-stone-100 border border-stone-200 rounded-xl px-3.5 py-2.5 text-stone-500">
                    <span className="font-mono">3行目： x = 0.5</span>
                    <span>（2行目の影響で不一致）</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-rose-200 p-4 text-xs space-y-1">
                  <div className="font-bold text-[#E63946] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    赤ペン先生のピンポイント解説
                  </div>
                  <p className="text-stone-700 leading-relaxed">
                    やり方は理解できています！2行目で「-7」を右辺に移項するときは「+7」に変わるので、<code className="font-bold">4x = 9 + 7 = 16</code> となり、正解は <code className="font-bold">x = 4</code> です。
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 5: 保護者連携 & 月間グラフ成績表 ==================== */}
        <section id="report" className="max-w-6xl mx-auto px-4 py-20 sm:py-28 grid md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-6 order-2 md:order-1">
            <div className="rounded-3xl bg-white border-2 border-stone-200 p-6 space-y-5 shadow-lg">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div>
                  <div className="text-[11px] font-bold text-[#E63946]">保護者共有用 成績レポート画像</div>
                  <div className="font-extrabold text-base text-stone-900 font-maru">
                    月間成績表＆5教科バランスグラフ
                  </div>
                </div>
                <Award className="w-7 h-7 text-amber-500" />
              </div>

              <div className="space-y-2.5">
                {[
                  { subj: '国語', pct: 84, color: 'bg-rose-500' },
                  { subj: '算数・数学', pct: 91, color: 'bg-sky-600' },
                  { subj: '英語', pct: 79, color: 'bg-indigo-500' },
                  { subj: '理科', pct: 88, color: 'bg-emerald-600' },
                  { subj: '社会', pct: 82, color: 'bg-amber-500' },
                ].map((r) => (
                  <div key={r.subj} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-stone-700">{r.subj}</span>
                      <span className="text-stone-900">{r.pct}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                      <div className={`h-full rounded-full ${r.color}`} style={{ width: `${r.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3 text-xs">
                  <div className="text-[10px] text-stone-500 font-bold">500点満点換算シミュレーション</div>
                  <div className="text-xl font-extrabold text-[#E63946] mt-0.5">424 / 500点</div>
                </div>
                <div className="rounded-2xl bg-rose-50/60 border border-rose-200 p-3 text-xs">
                  <div className="text-[10px] text-stone-500 font-bold">保護者からの応援メッセージ</div>
                  <div className="font-bold text-stone-800 mt-1 flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-[#E63946] shrink-0" />
                    <span>毎日続けてえらい！</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-6 order-1 md:order-2 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#E63946] text-xs font-extrabold">
              <Users className="w-3.5 h-3.5" />
              保護者も安心の見守り機能
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-stone-900 font-maru leading-tight">
              がんばりが一目で伝わる、
              <br />
              グラフつき成績表と親子連携。
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              数字だけでは伝わりにくい学習の成果を、5教科別の正答率グラフ・失点原因グラフ（計算ミス／読み落とし／単位ミス／知識不足）つきの高画質PNG画像として1タップで出力。LINEやメールでそのまま保護者に渡せます。
            </p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-1">
                <div className="font-bold text-xs text-stone-900">🔑 8桁の安全ペアリングコード</div>
                <p className="text-xs text-stone-600">
                  生徒が発行した8桁コードを入力するだけで、保護者のスマホから達成日数や苦手単元を確認できます。
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-1">
                <div className="font-bold text-xs text-stone-900">💌 応援メッセージ送信</div>
                <p className="text-xs text-stone-600">
                  保護者のスマホから送った一言スタンプ・応援コメントが、生徒のアプリ画面に届きます。
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 6: 料金プラン比較 & セキュリティ ==================== */}
        <section id="pricing" className="bg-white/85 border-y border-stone-200/80 py-20 sm:py-28">
          <div className="max-w-6xl mx-auto px-4 space-y-12">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <span className="text-xs font-extrabold text-[#E63946] tracking-wider">FREE DEMO OPEN</span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-stone-900 font-maru">
                いまなら全機能が完全無料（¥0）で使えます！
              </h2>
              <p className="text-sm text-stone-600">
                現在はデモ公開中のため、アドバンス・プレミアム相当の全機能（1日1,000問・丸つけ無制限・途中式診断・先生チャット・保護者グラフ共有）を登録なし・¥0で体験できます。
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {/* スタンダード */}
              <div className="rounded-3xl border border-stone-200 bg-white p-7 flex flex-col justify-between space-y-6 shadow-xs">
                <div className="space-y-3">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[11px] font-extrabold">
                    FREE
                  </span>
                  <h3 className="text-xl font-extrabold text-stone-900">スタンダード</h3>
                  <div className="text-3xl font-extrabold text-stone-900">¥0</div>
                  <p className="text-xs text-stone-500">毎日の習慣づくり・お試しに</p>
                  <ul className="space-y-2.5 pt-3 text-xs text-stone-700">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" />プリント作成：1日5問まで</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" />丸つけ採点：1日2回まで</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" />理解度テスト：1回3問まで</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" />A4 / B5 / B4 プリント印刷</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" />まちがい集・ノート保存</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  className="w-full py-3 rounded-xl border border-stone-300 font-bold text-xs text-stone-800 hover:bg-stone-50 cursor-pointer"
                >
                  無料でダウンロード
                </button>
              </div>

              {/* アドバンス */}
              <div className="rounded-3xl border-2 border-sky-500 bg-sky-50/30 p-7 flex flex-col justify-between space-y-6 shadow-md relative">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[11px] font-extrabold">
                      人気・おトク
                    </span>
                    <span className="text-xs font-bold text-sky-700">スタンダードを強化</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-stone-900">アドバンス</h3>
                  <div className="text-3xl font-extrabold text-sky-700">
                    ¥480 <span className="text-xs font-bold text-stone-500">/ 月</span>
                  </div>
                  <p className="text-xs text-stone-600">毎日の家庭学習・定期テスト対策に十分</p>
                  <ul className="space-y-2.5 pt-3 text-xs text-stone-800 font-medium">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-sky-600" />プリント作成：<strong>1日最大30問</strong></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-sky-600" />丸つけ採点：<strong>1日15回＋AI画像解読</strong></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-sky-600" />理解度テスト：<strong>10問＋途中式1行診断</strong></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-sky-600" />赤ペン先生チャット＆その場類題生成</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-sky-600" />保護者連携＆グラフ成績表出力</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={onOpenWebApp}
                  className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 font-bold text-xs text-white shadow-xs cursor-pointer"
                >
                  アプリを開いてアドバンスを選ぶ
                </button>
              </div>

              {/* プレミアム */}
              <div className="rounded-3xl border-2 border-[#E63946] bg-rose-50/30 p-7 flex flex-col justify-between space-y-6 shadow-md">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E63946] text-white text-[11px] font-extrabold">
                      PRO・無制限
                    </span>
                    <span className="text-xs font-bold text-[#E63946]">7日パス ¥250 あり</span>
                  </div>
                  <h3 className="text-xl font-extrabold text-stone-900">プレミアム</h3>
                  <div className="text-3xl font-extrabold text-[#E63946]">
                    ¥780 <span className="text-xs font-bold text-stone-500">/ 月（年額 ¥7,800）</span>
                  </div>
                  <p className="text-xs text-stone-600">高校入試・模試に向けた徹底演習に</p>
                  <ul className="space-y-2.5 pt-3 text-xs text-stone-800 font-medium">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E63946]" />プリント作成：<strong>1日最大1,000問</strong></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E63946]" />丸つけ採点：<strong>回数無制限＋AI解読</strong></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E63946]" />理解度テスト：<strong>最大20問＋途中式診断</strong></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-[#E63946]" />先生チャット・類題・全機能フル解放</li>
                    <li className="flex items-center gap-2"><Ticket className="w-4 h-4 text-amber-600" />開発者コードで月額無料解放に対応</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={onOpenWebApp}
                  className="w-full py-3 rounded-xl bg-[#E63946] hover:bg-rose-700 font-bold text-xs text-white shadow-xs cursor-pointer"
                >
                  アプリを開いてプレミアムを選ぶ
                </button>
              </div>
            </div>

            {/* セキュリティ3本柱 */}
            <div className="grid sm:grid-cols-3 gap-4 pt-2">
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-stone-900">Stripe公式決済（カード非保持）</div>
                  <p className="text-stone-600">PCI-DSS準拠。当サーバーにカード番号は一切保存・通過しません。</p>
                </div>
              </div>
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 flex items-start gap-3">
                <Lock className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-stone-900">AES-256-GCM 暗号化保存</div>
                  <p className="text-stone-600">学習履歴・アカウント・APIキーはすべて暗号化して保護されます。</p>
                </div>
              </div>
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-bold text-stone-900">Apple / Google ログイン対応</div>
                  <p className="text-stone-600">パスワード管理不要で、スマホからもPCからも安全に同期できます。</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 7: 利用者の声 & よくある質問 ==================== */}
        <section id="faq" className="max-w-5xl mx-auto px-4 py-20 sm:py-28 space-y-16">
          {/* 利用者の声 */}
          <div className="space-y-8">
            <div className="text-center space-y-2">
              <span className="text-xs font-extrabold text-[#E63946] tracking-wider">VOICES</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 font-maru">
                生徒・保護者の声
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-5 text-xs">
              {[
                {
                  who: '中学3年・受験生',
                  comment:
                    '以前は数学ばかり解いてしまっていましたが、5教科バランス設定にしてから理科や社会の記述ミスにも気づけるようになりました。',
                },
                {
                  who: '小学5年・保護者',
                  comment:
                    '写真を撮るだけで赤ペン先生が褒めながら丸つけしてくれるので、親が仕事で忙しい夕方でも子ども一人で机に向かえています。',
                },
                {
                  who: '中学1年・保護者',
                  comment:
                    '毎月の成績がグラフ画像で送られてくるので、どの教科が伸びていてどこでミスしているかが一目でわかって安心です。',
                },
              ].map((v, i) => (
                <div key={i} className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
                  <div className="text-amber-500 font-bold">★★★★★</div>
                  <p className="text-stone-700 leading-relaxed">「{v.comment}」</p>
                  <div className="font-bold text-stone-500 pt-1">— {v.who}</div>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ */}
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <span className="text-xs font-extrabold text-[#E63946] tracking-wider">FAQ</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 font-maru">
                よくある質問
              </h2>
            </div>

            <div className="space-y-3">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-stone-50/70"
                    >
                      <span className="font-bold text-sm text-stone-900">Q. {item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-stone-500 shrink-0 transition-transform ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-5 pb-4 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================== SCROLL 8: 下部ビッグダウンロードCTA & QR常設 ==================== */}
        <section className="px-4 pb-20">
          <div className="max-w-5xl mx-auto rounded-[2rem] bg-stone-900 text-white p-8 sm:p-12 shadow-2xl grid md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-8 space-y-5 text-center md:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-rose-300 text-xs font-bold">
                <Download className="w-3.5 h-3.5" />
                無料ですぐに始められます
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold font-maru leading-tight">
                今日から「丸つけ先生」を
                <br />
                あなたのスマホに入れよう。
              </h2>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-lg mx-auto md:mx-0">
                下のボタンを押すとスマホへのアプリダウンロードが始まります。パソコンで見ている方は右のQRコードをスマホカメラで読み取ってください。
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-[#E63946] hover:bg-rose-600 text-white font-extrabold text-base shadow-lg cursor-pointer"
                >
                  <Download className="w-5 h-5" />
                  <span>スマホにアプリをダウンロード</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenWebApp}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-6 py-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm cursor-pointer"
                >
                  <span>Web版をそのまま開く</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-4 flex flex-col items-center gap-2">
              <div className="w-40 h-40 rounded-2xl bg-white p-3 shadow-md">
                <img
                  src="/api/download/qr.svg"
                  alt="スマホダウンロード用QRコード"
                  className="w-full h-full"
                />
              </div>
              <span className="text-[11px] text-stone-400">スマホカメラで読み取ってダウンロード</span>
            </div>
          </div>
        </section>
      </main>

      {/* フッター */}
      <footer className="border-t border-stone-200/80 bg-white/80 py-6 px-4 text-center text-xs text-stone-500">
        © 2026 丸つけ先生 — 秋田県高校入試・模試対応 AI学習プリント＆自動採点アプリ
      </footer>

      {/* スマホ閲覧時の下部フローティングダウンロードバー */}
      {!installed && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleDownloadClick}
            className="w-full py-3.5 rounded-2xl bg-[#E63946] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>スマホにアプリをダウンロード（無料）</span>
          </button>
        </div>
      )}

      {/* スマホインストール案内 / QRモーダル */}
      {guideModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-stone-900 font-maru">
                {guideModal === 'ios'
                  ? 'iPhoneへのアプリ追加'
                  : guideModal === 'android'
                  ? 'Androidへのアプリ追加'
                  : 'スマホで読み取ってダウンロード'}
              </h3>
              <button
                type="button"
                onClick={() => setGuideModal(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {guideModal === 'ios' && (
              <div className="space-y-3 text-xs text-stone-700">
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 space-y-1.5">
                  <div className="font-bold text-[#E63946]">
                    方法① ダウンロードしたプロファイルから追加
                  </div>
                  <p className="leading-relaxed">
                    「許可」を押したあと、iPhoneの<strong>「設定」→「プロファイルがダウンロード済み」→「インストール」</strong>を押すとホーム画面にアプリが追加されます。
                  </p>
                  <a
                    href="/api/download/marutsuke-sensei.mobileconfig"
                    className="inline-flex items-center gap-1 text-[#E63946] font-bold underline pt-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    もう一度ダウンロードする
                  </a>
                </div>

                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-2">
                  <div className="font-bold text-stone-900">
                    方法② 設定不要・Safariから3秒で追加（おすすめ）
                  </div>
                  <div className="flex items-center gap-2">
                    <Share className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>
                      1. Safari画面下の<strong>共有ボタン（□に↑）</strong>をタップ
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PlusSquare className="w-4 h-4 text-stone-800 shrink-0" />
                    <span>
                      2. <strong>「ホーム画面に追加」</strong>をタップで完了！
                    </span>
                  </div>
                </div>
              </div>
            )}

            {guideModal === 'android' && (
              <div className="space-y-3 text-xs text-stone-700">
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-2 leading-relaxed">
                  <p>
                    1. Chrome右上のメニュー<strong>「⋮」</strong>をタップします。
                  </p>
                  <p>
                    2. <strong>「アプリをインストール」</strong>または<strong>「ホーム画面に追加」</strong>を押すとスマホにインストールされます。
                  </p>
                </div>
              </div>
            )}

            {guideModal === 'qr' && (
              <div className="space-y-4 text-center">
                <p className="text-xs text-stone-600">
                  スマホのカメラで下のQRコードを読み取り、「スマホにアプリをダウンロード」を押してください。
                </p>
                <div className="mx-auto w-48 h-48 p-3 rounded-2xl border border-stone-200 bg-white shadow-xs flex items-center justify-center">
                  <img
                    src="/api/download/qr.svg"
                    alt="スマホダウンロード用QRコード"
                    className="w-full h-full"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-stone-300 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'コピーしました' : 'URLをコピー'}</span>
                  </button>
                  {installReady && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.__deferredInstallPrompt) return;
                        await window.__deferredInstallPrompt.prompt();
                        setGuideModal(null);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>このPCに入れる</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
