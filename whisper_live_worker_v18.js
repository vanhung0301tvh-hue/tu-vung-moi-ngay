/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v18.0 — DEDICATED WEB WORKER CHO LIVE MIC WORD-BY-WORD
 * Chạy mô hình Neural Whisper Quantized tách biệt 100% khỏi luồng giao diện chính,
 * giúp nhận diện trực tiếp từng từ ("hello" -> "Hippo") ngay trong lúc đang nói
 * trên Cốc Cốc Android/PC, Brave, Opera, Firefox & dự phòng ngoại tuyến!
 * ========================================================================== */

let asrPipePromise = null;
let asrReady = false;

async function ensurePipe() {
  if (asrPipePromise) return asrPipePromise;
  asrPipePromise = import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js')
    .then(async (mod) => {
      if (mod.env) {
        mod.env.allowLocalModels = false;
        mod.env.useBrowserCache = true;
      }
      const pipe = await mod.pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
        quantized: true,
        progress_callback: (p) => {
          if (p && typeof p.progress === 'number') {
            self.postMessage({ type: 'progress', pct: Math.min(99, Math.round(p.progress)) });
          }
        }
      });
      // Biên dịch nóng WebAssembly để từ đầu tiên ("hello") hiện chữ cực nhanh (~0.25s)
      try {
        await pipe(new Float32Array(2400), { language: 'english', task: 'transcribe' });
      } catch {}
      asrReady = true;
      self.postMessage({ type: 'ready' });
      return pipe;
    })
    .catch((err) => {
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
    if (!pcm || !pcm.length) {
      self.postMessage({ type: 'result', id: reqId, text: '', sessionEpoch: msg.sessionEpoch });
      return;
    }
    try {
      const pipe = await ensurePipe();
      const out = await pipe(pcm, {
        language: 'english',
        task: 'transcribe',
        chunk_length_s: 15,
        stride_length_s: 2
      });
      const text = typeof out === 'string' ? out : ((out && out.text) || '');
      self.postMessage({
        type: 'result',
        id: reqId,
        text: String(text || '').trim(),
        sessionEpoch: msg.sessionEpoch,
        isFinalFlush: Boolean(msg.isFinalFlush)
      });
    } catch (err) {
      self.postMessage({
        type: 'result',
        id: reqId,
        text: '',
        error: String((err && err.message) || err || ''),
        sessionEpoch: msg.sessionEpoch,
        isFinalFlush: Boolean(msg.isFinalFlush)
      });
    }
  }
};
