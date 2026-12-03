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

export const DownloadLandingSite: React.FC<DownloadLandingSiteProps> = ({ onOpenWebApp }) => {
  const [os] = useState<'ios' | 'android' | 'desktop'>(() => detectMobileOS());
  const [installReady, setInstallReady] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean(window.__deferredInstallPrompt) : false
  );
  const [installed, setInstalled] = useState(false);
  const [links, setLinks] = useState<DownloadLinks>({ iosStoreUrl: '', androidApkUrl: '' });
  const [guideModal, setGuideModal] = useState<'ios' | 'android' | 'qr' | null>(null);
  const [copied, setCopied] = useState(false);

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
    // 1. App Store / Android APK の直接配信URLが設定されている場合はそちらへ誘導
    if (os === 'ios' && links.iosStoreUrl) {
      window.location.href = links.iosStoreUrl;
      return;
    }
    if (os === 'android' && links.androidApkUrl) {
      window.location.href = links.androidApkUrl;
      return;
    }

    // 2. Android / Chrome ネイティブ 1タップインストール（beforeinstallprompt）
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

    // 3. iPhone / iPad：iOS用アプリ構成プロファイルを即時ダウンロード開始＋案内表示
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

    // 4. Android アプリ内ブラウザ等
    if (os === 'android') {
      setGuideModal('android');
      return;
    }

    // 5. PC / Mac：スマホ読み取り用QRコード表示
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
      ? 'iPhone / iPad 対応・無料'
      : os === 'android'
      ? 'Android 対応・無料'
      : 'iPhone / Android 対応（QRコード表示）';

  return (
    <div className="min-h-screen flex flex-col text-stone-800">
      {/* ナビゲーションバー */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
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
          </div>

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
              ダウンロード
            </button>
          </div>
        </div>
      </header>

      {/* メインヒーロー（アプリダウンロード） */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-10 sm:py-14 space-y-14">
        <section className="grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-[#E63946] text-xs font-bold">
              <Smartphone className="w-3.5 h-3.5" />
              小4〜中3・5教科対応スマホアプリ
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 font-maru leading-tight tracking-tight">
              毎日のプリント作成も、
              <br />
              赤ペン丸つけもスマホひとつで。
            </h1>

            <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-xl mx-auto md:mx-0">
              5教科バランスの問題作成・AI検品、写真からの赤ペン採点・途中式チェック、保護者へのグラフ成績表共有までこれ1つで完結します。
            </p>

            {/* ダウンロードボタン群 */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3">
              {installed ? (
                <div className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-emerald-600 text-white font-extrabold text-base shadow-md">
                  <CheckCircle2 className="w-5 h-5" />
                  スマホにインストール完了！
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl bg-[#E63946] hover:bg-rose-700 active:scale-[0.99] transition text-white font-extrabold text-base shadow-lg shadow-rose-500/25 cursor-pointer"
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
                <span>ブラウザでそのまま使う</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-stone-500">
              <span>{subButtonLabel}</span>
              {installReady && os !== 'ios' && (
                <span className="text-emerald-700 font-bold">● ワンタップ即時インストール対応</span>
              )}
            </div>
          </div>

          {/* スマホ画面プレビューカード */}
          <div className="md:col-span-5 flex justify-center">
            <div className="w-72 rounded-[2.2rem] bg-stone-900 p-3 shadow-2xl border-4 border-stone-800">
              <div className="bg-[#faf7f2] rounded-[1.7rem] p-4 space-y-3 border border-stone-200">
                <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                  <div className="flex items-center gap-2">
                    <img src="/icons/icon-192.png" alt="" className="w-7 h-7 rounded-lg" />
                    <span className="font-bold text-xs text-stone-900 font-maru">丸つけ先生</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-[#E63946] text-[10px] font-extrabold">
                    花丸 92点
                  </span>
                </div>

                <div className="bg-white rounded-xl p-3 border border-stone-200 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-stone-800">【数学】一次方程式</span>
                    <span className="font-extrabold text-[#E63946]">○ 正解</span>
                  </div>
                  <div className="text-xs font-mono text-stone-600">3x - 5 = 10 → x = 5</div>
                  <div className="text-[11px] text-[#E63946] font-hand font-bold">
                    移項の符号もバッチリです！
                  </div>
                </div>

                <div className="bg-white rounded-xl p-3 border border-rose-200 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-stone-800">【理科】オームの法則</span>
                    <span className="font-extrabold text-amber-600">△ 惜しい</span>
                  </div>
                  <div className="text-[11px] text-[#E63946] font-hand font-bold">
                    計算は正解！単位「V」を忘れずに書こう
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1 pt-1">
                  {['国', '数', '英', '理', '社'].map((s, idx) => (
                    <div key={s} className="bg-white rounded-lg p-1.5 text-center border border-stone-200">
                      <div className="text-[10px] font-bold text-stone-600">{s}</div>
                      <div
                        className="mt-1 mx-auto w-2.5 rounded-full bg-[#E63946]"
                        style={{ height: `${[22, 28, 20, 25, 24][idx]}px` }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3つの特徴 */}
        <section className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#E63946] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <h2 className="font-bold text-sm text-stone-900">5教科バランス作問＆AI検品</h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              小4〜中3の単元に合わせ、AIが作問と重複チェックを実行。A4・B5・B4印刷にもそのまま対応。
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#E63946] flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <h2 className="font-bold text-sm text-stone-900">写真で赤ペン採点＆途中式診断</h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              解いたノートをスマホで撮るだけで採点。間違えた問題はまちがい集とノートへ自動保存されます。
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-2 shadow-xs">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#E63946] flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h2 className="font-bold text-sm text-stone-900">保護者へグラフ成績表を共有</h2>
            <p className="text-xs text-stone-600 leading-relaxed">
              5教科バランスと失点原因をグラフ化した月間レポート画像をワンタップで保護者に共有できます。
            </p>
          </div>
        </section>

        {/* シンプル料金表 */}
        <section className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-lg text-stone-900 font-maru">選べる料金プラン</h2>
            <div className="flex items-center gap-1 text-xs text-stone-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Stripe公式暗号化決済・開発者コード対応</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl border border-stone-200 p-4 space-y-1.5">
              <div className="font-bold text-stone-900 text-sm">スタンダード</div>
              <div className="text-xl font-extrabold text-stone-900">¥0</div>
              <div className="text-stone-600">1日5問 ／ 丸つけ1日2回 ／ 理解度テスト3問</div>
            </div>

            <div className="rounded-2xl border-2 border-sky-500 bg-sky-50/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-900 text-sm">アドバンス</span>
                <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-extrabold">
                  おトク
                </span>
              </div>
              <div className="text-xl font-extrabold text-sky-700">月額 ¥480</div>
              <div className="text-stone-700">1日30問 ／ 丸つけ1日15回 ／ AI採点・途中式診断</div>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/30 p-4 space-y-1.5">
              <div className="font-bold text-stone-900 text-sm">プレミアム</div>
              <div className="text-xl font-extrabold text-[#E63946]">月額 ¥780</div>
              <div className="text-stone-700">1日1,000問 ／ 丸つけ無制限 ／ 7日パス ¥250・年額あり</div>
            </div>
          </div>
        </section>
      </main>

      {/* フッター */}
      <footer className="border-t border-stone-200/80 bg-white/70 py-5 px-4 text-center text-xs text-stone-500">
        © 2026 丸つけ先生
      </footer>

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
                    <span>1. Safari画面下の<strong>共有ボタン（□に↑）</strong>をタップ</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PlusSquare className="w-4 h-4 text-stone-800 shrink-0" />
                    <span>2. <strong>「ホーム画面に追加」</strong>をタップで完了！</span>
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
