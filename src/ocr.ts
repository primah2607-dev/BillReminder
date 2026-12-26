import { createWorker, OEM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import languagePath from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url';
import { extractBill } from './extract';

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
    const result = await Promise.race([worker.recognize(image), failure.promise]);
    return extractBill(result.data.text);
  } finally {
    signal.removeEventListener('abort', cancel);
    void opening.then(worker => worker.terminate(), () => {});
  }
}
