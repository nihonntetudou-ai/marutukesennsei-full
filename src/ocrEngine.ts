// =====================================================================
// 自社AI ブラウザ内文字認識（OCR）エンジン
// 外部AI APIを使わず、アプリ内で画像から日本語・英語・数式を直接読み取ります
// =====================================================================

export async function recognizeImageText(
  imageDataUrl: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  if (!imageDataUrl) return '';

  const runWithLang = async (lang: string): Promise<string> => {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker(lang, 1, {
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
  };

  const timeout = new Promise<string>((resolve) => setTimeout(() => resolve(''), 20000));
  const task = (async () => {
    try {
      const jpText = await runWithLang('jpn+eng');
      if (jpText) return jpText;
    } catch {
      // jpn言語データの取得がオフライン等で失敗した場合は英数OCRで試行
    }
    try {
      return await runWithLang('eng');
    } catch {
      return '';
    }
  })();

  return Promise.race([task, timeout]);
}
