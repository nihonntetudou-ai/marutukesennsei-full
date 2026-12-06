// =====================================================================
// 自社AI ブラウザ内文字認識（OCR）エンジン
// 外部AI APIを使わず、アプリ内で画像から日本語・英語・数式を直接読み取ります
// =====================================================================

async function runWorker(langs: string | string[], imageDataUrl: string, onProgress?: (pct: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(langs, 1, {
    logger: (m: { status?: string; progress?: number }) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number' && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });
  try {
    const {
      data: { text },
    } = await worker.recognize(imageDataUrl);
    return String(text || '').trim();
  } finally {
    await worker.terminate();
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export async function recognizeImageText(
  imageDataUrl: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  if (!imageDataUrl) return '';

  // 1. まず軽量・高速な英数モデル（約2MB）で数式・数字・英語を即読み取り
  let engText = '';
  try {
    engText = await withTimeout(runWorker('eng', imageDataUrl, onProgress), 10000, '');
  } catch {
    engText = '';
  }

  // 2. 日本語・英語モデルも併用（12秒以内に取得できれば日本語を含めた結果を採用）
  try {
    const jpnText = await withTimeout(runWorker(['jpn', 'eng'], imageDataUrl), 12000, '');
    if (jpnText && /[\u3040-\u30ff\u4e00-\u9faf]/.test(jpnText)) {
      return jpnText;
    }
    if (!engText && jpnText) return jpnText;
  } catch {
    // 日本語データ未取得時は英数結果をそのまま使う
  }

  return engText;
}
