import { createWorker, OEM, PSM, type Block, type Rectangle } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import languagePath from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';
import { extractBill } from './extract';

function logoRegion(blocks: Block[] | null): Rectangle | undefined {
  const lines = blocks?.flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines)) ?? [];
  const heading = lines.find(line => /original for recipient|tax invoice/i.test(line.text));
  if (!heading) return;
  const split = heading.words.findIndex(word => /^(original|tax)$/i.test(word.text));
  if (split < 1) return;
  const words = heading.words.slice(0, split);
  if (!words.some(word => /[@[\]]/.test(word.text))) return;
  const left = Math.max(0, Math.min(...words.map(word => word.bbox.x0)) - 8);
  const top = Math.max(0, Math.min(...words.map(word => word.bbox.y0)) - 6);
  const right = Math.max(...words.map(word => word.bbox.x1)) + 8;
  const bottom = Math.max(...words.map(word => word.bbox.y1)) + 6;
  return { left, top, width: right - left, height: bottom - top };
}

export async function readImage(image: Blob, signal: AbortSignal) {
  signal.throwIfAborted();
  // Language loading errors reach errorHandler even when createWorker stays pending.
  const failure = Promise.withResolvers<never>();
  const cancel = () => failure.reject(signal.reason);
  signal.addEventListener('abort', cancel);
  const opening = createWorker('eng', OEM.LSTM_ONLY, {
    workerPath,
    corePath,
    langPath: new URL('.', new URL(languagePath, document.baseURI)).href,
    workerBlobURL: false,
    cacheMethod: 'write',
    errorHandler: failure.reject,
  });
  try {
    const worker = await Promise.race([opening, failure.promise]);
    const result = await Promise.race([worker.recognize(image, {}, { text: true, blocks: true }), failure.promise]);
    const fields = extractBill(result.data.text);
    const rectangle = !fields.shop && logoRegion(result.data.blocks);
    if (rectangle) {
      // A stylized logo can be read as punctuation in a full-page scan.
      // A separate word pass should never discard the other fields.
      try {
        await Promise.race([worker.setParameters({
          tessedit_pageseg_mode: PSM.SINGLE_WORD,
          tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
        }), failure.promise]);
        const logo = await Promise.race([worker.recognize(image, { rectangle }), failure.promise]);
        const name = logo.data.text.trim();
        if (/^[A-Z]{2,24}$/.test(name)) fields.shop = name;
      } catch {
        signal.throwIfAborted();
      }
    }
    return fields;
  } finally {
    signal.removeEventListener('abort', cancel);
    void opening.then(worker => worker.terminate(), () => {});
  }
}
