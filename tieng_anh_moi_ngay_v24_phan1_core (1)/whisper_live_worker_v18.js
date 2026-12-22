/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v21.0 — ULTRA-FAST MOONSHINE LIVE STREAMING WORKER (<0.2s/từ)
 * Sử dụng mô hình biến thiên độ dài Moonshine Tiny ONNX (q8, 7.9MB, KHÔNG đệm 30 giây!)
 * chạy tách biệt 100% trên Web Worker giúp hiện chữ siêu tốc ngay khi vừa phát âm từng từ
 * trên Chrome Android/PC, Cốc Cốc, Brave, Opera, Firefox & dự phòng ngoại tuyến!
 * ========================================================================== */

let asrPipePromise = null;
let asrEngineKind = 'moonshine'; // 'moonshine' | 'whisper'
let asrReady = false;
let latestLiveSeq = 0;

async function ensurePipe() {
  if (asrPipePromise) return asrPipePromise;
  asrPipePromise = (async () => {
    try {
      // Ưu tiên số 1: Moonshine Tiny ONNX q8 (nhanh gấp ~10 lần Whisper vì không ép đệm 30 giây!)
      const mod = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3/dist/transformers.min.js');
      if (mod.env) {
        mod.env.allowLocalModels = false;
        mod.env.useBrowserCache = true;
      }
      const pipe = await mod.pipeline('automatic-speech-recognition', 'onnx-community/moonshine-tiny-ONNX', {
        dtype: 'q8',
        progress_callback: (p) => {
          if (p && typeof p.progress === 'number') {
            self.postMessage({ type: 'progress', pct: Math.min(99, Math.round(p.progress)) });
          }
        }
      });
      asrEngineKind = 'moonshine';
      // Biên dịch nóng WebAssembly ngay lập tức để từ đầu tiên ("hello") hiện chữ siêu tốc (~0.25s)
      try {
        await pipe(new Float32Array(3200));
      } catch {}
      asrReady = true;
      self.postMessage({ type: 'ready', engine: 'moonshine-tiny-q8' });
      return pipe;
    } catch (primaryErr) {
      // Dự phòng tự động sang Whisper Tiny Quantized nếu mạng chặn CDN v3
      const mod2 = await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js');
      if (mod2.env) {
        mod2.env.allowLocalModels = false;
        mod2.env.useBrowserCache = true;
      }
      const pipe2 = await mod2.pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
        quantized: true,
        progress_callback: (p) => {
          if (p && typeof p.progress === 'number') {
            self.postMessage({ type: 'progress', pct: Math.min(99, Math.round(p.progress)) });
          }
        }
      });
      asrEngineKind = 'whisper';
      try {
        await pipe2(new Float32Array(2400), { language: 'english', task: 'transcribe' });
      } catch {}
      asrReady = true;
      self.postMessage({ type: 'ready', engine: 'whisper-tiny-q8' });
      return pipe2;
    }
  })().catch((err) => {
    asrPipePromise = null;
    self.postMessage({ type: 'error', message: String((err && err.message) || err || 'Worker init error') });
    throw err;
  });
  return asrPipePromise;
}

self.onmessage = async (ev) => {
  const msg = ev.data || {};
  if (msg.type === 'init') {
    try {
      await ensurePipe();
    } catch {}
    return;
  }

  if (msg.type === 'transcribe') {
    const reqId = msg.id;
    const pcm = msg.pcm;
    const isFinalFlush = Boolean(msg.isFinalFlush);
    const mySeq = isFinalFlush ? latestLiveSeq : ++latestLiveSeq;

    if (!pcm || !pcm.length) {
      self.postMessage({ type: 'result', id: reqId, text: '', sessionEpoch: msg.sessionEpoch, isFinalFlush });
      return;
    }
    if (!isFinalFlush && mySeq < latestLiveSeq) {
      self.postMessage({ type: 'result', id: reqId, text: '', skipped: true, sessionEpoch: msg.sessionEpoch, isFinalFlush: false });
      return;
    }
    try {
      const pipe = await ensurePipe();
      if (!isFinalFlush && mySeq < latestLiveSeq) {
        self.postMessage({ type: 'result', id: reqId, text: '', skipped: true, sessionEpoch: msg.sessionEpoch, isFinalFlush: false });
        return;
      }
      const out = asrEngineKind === 'moonshine'
        ? await pipe(pcm)
        : await pipe(pcm, { language: 'english', task: 'transcribe', chunk_length_s: 15, stride_length_s: 2 });
      const text = typeof out === 'string' ? out : ((out && out.text) || '');
      self.postMessage({
        type: 'result',
        id: reqId,
        text: String(text || '').trim(),
        sessionEpoch: msg.sessionEpoch,
        isFinalFlush
      });
    } catch (err) {
      self.postMessage({
        type: 'result',
        id: reqId,
        text: '',
        error: String((err && err.message) || err || ''),
        sessionEpoch: msg.sessionEpoch,
        isFinalFlush
      });
    }
  }
};
