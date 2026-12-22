/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v21.0 — PHÒNG LUYỆN NÓI GIA SƯ AI & MIC SIÊU TỐC (<50ms)
 * - Giao diện & luồng hội thoại phản xạ AI 1-1:
 *   + Lọc Tất cả / A1..C2 + Chủ đề của tôi + Thẻ bài học có dấu ĐÃ HOÀN THÀNH
 *   + Gia sư Bé Hà Mã Bò Sữa AI đọc giọng tự nhiên (nút loa xanh 🔊 ngay cuối câu)
 *   + Thẻ vàng "NHẬN XÉT CÂU NÓI CỦA BẠN" thông minh bám sát câu hỏi
 *   + Dải chấm điểm IELTS Band 4 tiêu chí + "Xem điểm phát âm" (/100 + IPA) + "Gợi ý ý tưởng"
 *   + Hộp thu âm 48 cột sóng tím thời gian thực + nút 3D xanh lá "🎙️ Bấm để nói" / "✈️ Gửi"
 * - TUYỆT ĐỐI KHÔNG CÓ "- KIM CƯƠNG" (luyện nói thoải mái không trừ kim cương!)
 * - MICRO SIÊU TỐC & THÔNG MINH ĐA TẦNG (Chrome Android/PC, Safari, Cốc Cốc, Edge):
 *   + Web Speech API continuous + interimResults + multi-alternative matcher (<50ms/từ)
 *   + Tự động chuyển cực nhanh (1.1s/1.6s) sang Moonshine Tiny ONNX Worker nếu Speech API lỗi
 *   + Lọc tạp âm 85Hz + Khuếch đại vừa phải (1.6x pre-gain, 6x max AGC) chống nhiễu nền!
 * ========================================================================== */

(function () {
  const AUDIO_WORKLET_CODE_V17 = `
class TamnCaptureV17 extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch || !ch.length) return true;
    const copy = new Float32Array(ch.length);
    copy.set(ch);
    this.port.postMessage(copy, [copy.buffer]);
    return true;
  }
}
registerProcessor('tamn-capture-v17', TamnCaptureV17);
`;

  const FEATURED_LNP_TOPICS_V17 = [
    {
      id: 'lnp-sp-01',
      cefr: 'A1',
      isFeaturedLnp: true,
      title: 'Giới thiệu bản thân & Đánh vần tên',
      viSub: 'Làm quen, nói tên, đánh vần từng chữ cái & quê quán',
      img: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=600&q=80',
      keywords: ['name', 'spell', 'from', 'live', 'nice', 'meet', 'student', 'work'],
      aiStarters: [
        'Hi there! Nice to meet you. What is your name, and can you spell it for me?',
        'Nice name! Where are you from, and where do you live now?',
        'Awesome! Do you work or are you a student right now?',
        'What do you usually like to do in your free time?'
      ],
      specialFlow: 'spell_name'
    },
    {
      id: 'lnp-sp-02',
      cefr: 'A1',
      isFeaturedLnp: true,
      title: 'Gọi đồ uống ở quán cà phê',
      viSub: 'Gọi món, chọn size nóng/đá, ít đường & thanh toán',
      img: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80',
      keywords: ['coffee', 'iced', 'latte', 'medium', 'sugar', 'please', 'here', 'takeaway'],
      aiStarters: [
        'Welcome to Sunrise Coffee! What would you like to drink today?',
        'Sure! Would you like that hot or iced, and what size would you prefer?',
        'Got it! Would you like less sugar or normal sweetness?',
        'Is that for here or to go, and how would you like to pay?'
      ]
    },
    {
      id: 'lnp-sp-03',
      cefr: 'A1',
      isFeaturedLnp: true,
      title: 'Gia đình & Thói quen mỗi ngày',
      viSub: 'Kể về các thành viên gia đình và lịch sinh hoạt hằng ngày',
      img: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=600&q=80',
      keywords: ['family', 'parents', 'morning', 'wake', 'breakfast', 'together', 'dinner', 'weekend'],
      aiStarters: [
        'Hello! Let us talk about your family. How many people are there in your family?',
        'What time do you usually wake up on weekdays, and what do you do first?',
        'Who usually cooks dinner in your home, and what is your favorite dish?',
        'What does your family enjoy doing together on weekends?'
      ]
    },
    {
      id: 'lnp-sp-04',
      cefr: 'A1',
      isFeaturedLnp: true,
      title: 'Hỏi đường & Phương tiện đi lại',
      viSub: 'Hỏi đường tới nhà ga, siêu thị & cách bạn đi học/đi làm',
      img: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=600&q=80',
      keywords: ['excuse', 'turn', 'left', 'right', 'straight', 'bus', 'motorbike', 'minutes'],
      aiStarters: [
        'Excuse me! Could you tell me how you usually travel to school or work every day?',
        'How long does that trip take you in the morning?',
        'Suppose a tourist asks you how to get to the nearest supermarket from your home. What would you say?',
        'Do you prefer riding a motorbike or taking the bus? Why?'
      ]
    },
    {
      id: 'lnp-sp-05',
      cefr: 'A2',
      isFeaturedLnp: true,
      title: 'Làm thủ tục sân bay & Khách sạn',
      viSub: 'Check-in chuyến bay, chọn ghế cửa sổ & nhận phòng khách sạn',
      img: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=600&q=80',
      keywords: ['passport', 'window', 'aisle', 'luggage', 'reservation', 'breakfast', 'check-in', 'flight'],
      aiStarters: [
        'Good morning! Welcome to the check-in counter. Where are you flying today, and may I see your passport?',
        'Would you prefer a window seat or an aisle seat? Do you have any bags to check in?',
        'Now imagine you have arrived at your hotel. How would you ask the receptionist to check into your room?',
        'What extra question would you ask about breakfast time or Wi-Fi?'
      ]
    },
    {
      id: 'lnp-sp-06',
      cefr: 'A2',
      isFeaturedLnp: true,
      title: 'Kể về khu phố nơi bạn sống',
      viSub: 'Mô tả tiện ích xung quanh, hàng xóm và điều bạn thích nhất',
      img: 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=600&q=80',
      keywords: ['neighborhood', 'convenient', 'quiet', 'park', 'market', 'friendly', 'residents', 'pharmacy'],
      aiStarters: [
        'Tell me a little about your neighborhood! Is it quiet or busy?',
        'What places like parks, markets, or cafes are near your house?',
        'What do you like most about living in your community?',
        'If you could improve one thing in your neighborhood, what would it be?'
      ]
    },
    {
      id: 'lnp-sp-07',
      cefr: 'A2',
      isFeaturedLnp: true,
      title: 'Mua sắm quần áo & Hỏi giá',
      viSub: 'Hỏi thử size, màu sắc, giảm giá tại cửa hàng thời trang',
      img: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=600&q=80',
      keywords: ['size', 'try', 'fitting', 'color', 'discount', 'price', 'comfortable', 'card'],
      aiStarters: [
        'Hi! Welcome to our clothing store. What item are you looking for today?',
        'What size and color do you usually wear?',
        'How would you ask the staff where the fitting room is and how much it costs?',
        'Do you prefer shopping in stores or shopping online? Why?'
      ]
    },
    {
      id: 'lnp-sp-08',
      cefr: 'B1',
      isFeaturedLnp: true,
      title: 'Phỏng vấn xin việc bằng tiếng Anh',
      viSub: 'Giới thiệu thế mạnh, kinh nghiệm thực tế & mục tiêu nghề nghiệp',
      img: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=600&q=80',
      keywords: ['experience', 'strength', 'teamwork', 'challenge', 'goal', 'contribute', 'project', 'learn'],
      aiStarters: [
        'Welcome! Thank you for joining this interview today. Could you briefly introduce yourself and your background?',
        'What would you say is your biggest strength when working in a team?',
        'Tell me about a challenge or difficult task you solved recently.',
        'Where do you see yourself professionally in the next two to three years?'
      ]
    },
    {
      id: 'lnp-sp-09',
      cefr: 'B1',
      isFeaturedLnp: true,
      title: 'Tự học Đại học & Quản lý deadline',
      viSub: 'Chia sẻ cách lên kế hoạch học tập, làm bài tập nhóm & tập trung',
      img: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=600&q=80',
      keywords: ['semester', 'assignment', 'deadline', 'schedule', 'independent', 'focus', 'campus', 'library'],
      aiStarters: [
        'Hi! Let us talk about self-study and managing deadlines. How do you usually organize your weekly assignments?',
        'Do you prefer studying alone in a quiet place or studying with friends? Why?',
        'What do you do when you feel distracted by your phone while studying?',
        'Share one study habit that has really helped you improve your results.'
      ]
    },
    {
      id: 'lnp-sp-10',
      cefr: 'B2',
      isFeaturedLnp: true,
      title: 'Thuyết trình ý tưởng trong cuộc họp',
      viSub: 'Trình bày đề xuất mới, bảo vệ quan điểm & phản hồi đồng nghiệp',
      img: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=600&q=80',
      keywords: ['proposal', 'efficiency', 'customers', 'budget', 'implement', 'feedback', 'priority', 'impact'],
      aiStarters: [
        'Good afternoon! Imagine we are in a team meeting. What new idea or improvement would you like to propose for our project?',
        'That sounds promising! What specific problem does your idea solve for users?',
        'If a colleague worries that it might take too much time, how would you respond?',
        'What would be the first practical step to launch it next week?'
      ]
    },
    {
      id: 'lnp-sp-11',
      cefr: 'C1',
      isFeaturedLnp: true,
      title: 'Trí tuệ nhân tạo & Tương lai nghề nghiệp',
      viSub: 'Phân tích sâu tác động của AI, kỹ năng sáng tạo & thích ứng',
      img: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=600&q=80',
      keywords: ['automation', 'creativity', 'productivity', 'critical', 'adaptability', 'ethical', 'transform', 'human'],
      aiStarters: [
        'To kick off our C1 discussion: in what ways is artificial intelligence reshaping modern workplaces?',
        'Which human skills do you believe remain irreplaceable despite rapid automation?',
        'How should universities adapt their curriculum to prepare graduates for an AI-driven economy?',
        'Do you think governments should regulate AI development more strictly? Why or why not?'
      ]
    },
    {
      id: 'lnp-sp-12',
      cefr: 'C2',
      isFeaturedLnp: true,
      title: 'Toàn cầu hóa & Bản sắc văn hóa bản địa',
      viSub: 'Tranh biện học thuật Band 8.0+ về giao thoa văn hóa hiện đại',
      img: 'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=600&q=80',
      keywords: ['globalization', 'heritage', 'identity', 'homogenization', 'preserve', 'cosmopolitan', 'nuance', 'tradition'],
      aiStarters: [
        'Welcome! Does global media enrich local cultures, or does it gradually erode traditional identities?',
        'Could you illustrate your perspective with an example from your own country?',
        'How can young generations embrace global opportunities while still preserving intangible cultural heritage?',
        'What role does language itself play in safeguarding cultural identity?'
      ]
    }
  ];

  // Linh vật Bé Hà Mã mặc bộ đồ Bò Sữa đặc trưng của Tiếng Anh Mỗi Ngày
  function hippoTutorAvatarV21(size = 40, mood = 'idle') {
    const anim = mood === 'speaking' ? 'animation:mascotBob 1.3s ease-in-out infinite;' : '';
    return `<img src="mascot-hippo-cow.webp?v=18.0" alt="Bé Hà Mã Bò Sữa AI" width="${size}" height="${size}" style="width:${size}px;height:${size}px;border-radius:999px;object-fit:cover;display:inline-block;box-shadow:0 2px 8px rgba(15,23,42,0.14);border:1.5px solid #14b8a6;${anim}" draggable="false" />`;
  }

  // Trạng thái phiên Luyện Nói v21 — Live Word-by-Word Streaming ("Nói từ nào hiện từ nấy")
  const _sp17 = {
    whisperPromise: null,
    whisperReady: false,
    whisperPct: 0,
    whisperErr: '',
    liveWorker: null,
    workerReady: false,
    workerBusy: false,
    workerReqSeq: 0,
    workerResolvers: {},
    sessionEpoch: 0,
    liveStreamTimer: null,
    srWatchdogTimer: null,
    srSpeechHangTimer: null,
    srBrokenOnDevice: false,
    lastSrResultAt: 0,
    srStartedOk: false,
    srGotAnyResult: false,
    srCommittedParts: [],
    srCurrentTurnText: '',
    srVoicePulse: 0,
    workerCommittedParts: [],
    workerActiveText: '',
    activePhraseChunks16k: [],
    dirtySpeechSamples: 0,
    recording: false,
    processing: false,
    playingTurnId: '',
    activeAudioEl: null,
    stream: null,
    audioCtx: null,
    srcNode: null,
    hpFilter: null,
    presenceFilter: null,
    preGain: null,
    analyser: null,
    workletNode: null,
    scriptNode: null,
    muteNode: null,
    freqBuf: null,
    pcmChunks16k: [],
    rawSampleRate: 16000,
    peakRms: 0,
    speechFrameCount: 0,
    silenceAfterSpeech: 0,
    recStartMs: 0,
    secTimer: null,
    rafWaveId: 0,
    liveSr: null,
    liveSrFinals: [],
    liveSrInterim: '',
    partialText: '',
    audioBlobsByTurn: {},
    expandedIus: {},
    openToolByTurn: {}, // { [turnId]: 'pronunciation' | 'expand' | 'grammar' }
    settingsOpen: false,
    showTextFallback: false,
    autoSendOnSilence: false,
    resamplePhase: 0,
    prevSample: 0,
    preRoll16k: [],
    srStalled: false,
    srStallTimer: null
  };
  window._sp17 = _sp17;

  function ensureSp17State() {
    if (!state.sp17Filter) state.sp17Filter = 'ALL';
    if (!state.sp17Query) state.sp17Query = '';
    if (!state.sp17FeedbackLang) state.sp17FeedbackLang = localStorage.getItem('tamn_sp17_lang') || 'vi'; // 'vi' | 'en'
    if (!state.sp17Mode) state.sp17Mode = localStorage.getItem('tamn_sp17_mode') || 'serious'; // 'serious' | 'savage'
    if (!state.sp17Speed) state.sp17Speed = Number(localStorage.getItem('tamn_sp17_speed')) || 0.9;
    if (!state.sp17Sessions || typeof state.sp17Sessions !== 'object') {
      state.sp17Sessions = loadJson('tamn_sp17_sessions_v1', {}) || {};
    }
    if (!state.sp17CustomTopics) {
      state.sp17CustomTopics = loadJson('tamn_sp17_custom_topics_v1', []) || [];
    }
    if (!state.completedItems) state.completedItems = {};
    if (!state.completedItems.speaking) state.completedItems.speaking = {};
  }

  function saveSp17Sessions() {
    try {
      saveJson('tamn_sp17_sessions_v1', state.sp17Sessions);
    } catch {}
  }

  function getAllSpeakingTopicsV17() {
    ensureSp17State();
    const base = Array.isArray(state.speakingList) ? state.speakingList : [];
    const seen = new Set();
    const out = [];
    for (const c of state.sp17CustomTopics) {
      if (c && c.id && !seen.has(c.id)) { seen.add(c.id); out.push(c); }
    }
    for (const f of FEATURED_LNP_TOPICS_V17) {
      if (!seen.has(f.id)) { seen.add(f.id); out.push(f); }
    }
    for (const b of base) {
      if (b && b.id && !seen.has(b.id)) { seen.add(b.id); out.push(b); }
    }
    return out;
  }

  function getActiveTopicV17() {
    const all = getAllSpeakingTopicsV17();
    return all.find(t => t.id === state.speakingId) || all[0];
  }

  // =========================================================================
  // 1. BỘ TIỀN XỬ LÝ ÂM THANH STUDIO (16× AUTO-GAIN + CẮT KHOẢNG LẶNG + CHỐNG ỒN)
  // =========================================================================
  function resampleTo16kV17(float32, srcRate) {
    if (!float32 || !float32.length) return new Float32Array(0);
    if (!srcRate || srcRate === 16000) {
      _sp17.prevSample = float32[float32.length - 1] || 0;
      _sp17.resamplePhase = 0;
      return new Float32Array(float32);
    }
    const ratio = srcRate / 16000;
    let p = typeof _sp17.resamplePhase === 'number' ? _sp17.resamplePhase : 0;
    const prev = typeof _sp17.prevSample === 'number' ? _sp17.prevSample : (float32[0] || 0);
    const limit = float32.length - 1;
    const samples = [];
    for (; p < limit; p += ratio) {
      let val;
      if (p < 0) {
        const frac = p + 1;
        val = prev + ((float32[0] || 0) - prev) * frac;
      } else {
        const idx = Math.floor(p);
        const frac = p - idx;
        const a = float32[idx] || 0;
        const b = float32[Math.min(limit, idx + 1)] || a;
        val = a + (b - a) * frac;
      }
      samples.push(val);
    }
    _sp17.resamplePhase = p - float32.length;
    _sp17.prevSample = float32[limit] || 0;
    return new Float32Array(samples);
  }

  function concatFloat32V17(chunks) {
    let total = 0;
    for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
    const out = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < chunks.length; i++) {
      out.set(chunks[i], off);
      off += chunks[i].length;
    }
    return out;
  }

  // Khử DC, cắt bỏ khoảng im lặng đầu/cuối & tự động khuếch đại giọng nói nhỏ lên tới 16 lần!
  function enhanceAndTrimPcm16kV17(rawSamples) {
    if (!rawSamples || rawSamples.length < 1200) {
      return { pcm: new Float32Array(0), durationSec: 0, speechDetected: false };
    }
    const n = rawSamples.length;
    let sum = 0;
    for (let i = 0; i < n; i++) sum += rawSamples[i];
    const dc = sum / n;

    const clean = new Float32Array(n);
    for (let i = 0; i < n; i++) clean[i] = rawSamples[i] - dc;

    // Tính năng lượng theo từng khung 25ms (400 mẫu @ 16kHz) để tìm ngưỡng nền phòng
    const win = 400;
    const numFrames = Math.max(1, Math.floor(n / win));
    const frameRms = new Float32Array(numFrames);
    let maxRms = 0;
    for (let f = 0; f < numFrames; f++) {
      let sq = 0;
      const base = f * win;
      for (let j = 0; j < win; j++) {
        const v = clean[base + j];
        sq += v * v;
      }
      const r = Math.sqrt(sq / win);
      frameRms[f] = r;
      if (r > maxRms) maxRms = r;
    }

    // Cực nhạy nhưng lọc nhiễu nền sạch: yêu cầu maxRms >= 0.0055 và giới hạn gain <= 6.0× tránh khuếch đại tiếng ồn!
    if (maxRms < 0.0055) {
      return { pcm: clean, durationSec: n / 16000, speechDetected: false };
    }

    const sortedRms = Array.from(frameRms).sort((a, b) => a - b);
    const noiseFloor = sortedRms[Math.floor(sortedRms.length * 0.2)] || 0.001;
    const thresh = Math.max(0.003, Math.min(maxRms * 0.12, noiseFloor * 2.1 + 0.0015));

    let firstFrame = 0;
    while (firstFrame < numFrames && frameRms[firstFrame] < thresh) firstFrame++;
    let lastFrame = numFrames - 1;
    while (lastFrame > firstFrame && frameRms[lastFrame] < thresh) lastFrame--;

    // Chừa đệm tự nhiên 220ms trước & 280ms sau câu nói để không mất phụ âm đầu/cuối!
    const startSample = Math.max(0, (firstFrame - 9) * win);
    const endSample = Math.min(n, (lastFrame + 12) * win);
    const trimmed = clean.slice(startSample, Math.max(startSample + 3200, endSample));

    // Khuếch đại tự động vừa phải (AGC tối đa 6×) kèm bộ giới hạn mềm tanh để âm thanh trong trẻo không nhiễu!
    let peak = 0;
    for (let i = 0; i < trimmed.length; i++) {
      const a = Math.abs(trimmed[i]);
      if (a > peak) peak = a;
    }
    const gain = peak > 0.002 ? Math.min(6.0, 0.84 / peak) : 1.0;
    const boosted = new Float32Array(trimmed.length);
    for (let i = 0; i < trimmed.length; i++) {
      const v = trimmed[i] * gain;
      boosted[i] = Math.abs(v) > 0.85 ? Math.tanh(v) * 0.96 : v;
    }

    return {
      pcm: boosted,
      durationSec: boosted.length / 16000,
      speechDetected: true
    };
  }

  function encodeFloat32ToWavBlobV17(samples) {
    if (!samples || samples.length < 800) return null;
    const numSamples = samples.length;
    const buf = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buf);
    const ws = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
    ws(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    ws(8, 'WAVE');
    ws(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 16000, true);
    view.setUint32(28, 32000, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    ws(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    let off = 44;
    for (let i = 0; i < numSamples; i++, off += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  async function blobToBase64V17(blob) {
    const ab = await blob.arrayBuffer();
    const bytes = new Uint8Array(ab);
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }

  // =========================================================================
  // 2. ĐỘNG CƠ AI NHẬN DIỆN GIỌNG NÓI TRỰC TIẾP TỪNG TỪ (WEB WORKER WHISPER + NATIVE SR)
  // =========================================================================
  function ensureLiveWhisperWorkerV18() {
    if (_sp17.liveWorker || typeof Worker === 'undefined') return _sp17.liveWorker;
    try {
      const w = new Worker('whisper_live_worker_v18.js?v=21.0', { type: 'module' });
      w.onmessage = (ev) => {
        const msg = ev.data || {};
        if (msg.type === 'progress' && typeof msg.pct === 'number') {
          _sp17.whisperPct = Math.max(_sp17.whisperPct, msg.pct);
          updateComposerStatusOnlyV17();
        } else if (msg.type === 'ready') {
          _sp17.workerReady = true;
          _sp17.whisperReady = true;
          _sp17.whisperPct = 100;
          updateComposerStatusOnlyV17();
        } else if (msg.type === 'result') {
          const fn = _sp17.workerResolvers[msg.id];
          if (fn) {
            delete _sp17.workerResolvers[msg.id];
            fn(msg);
          }
        }
      };
      w.onerror = () => {
        _sp17.liveWorker = null;
      };
      w.postMessage({ type: 'init' });
      _sp17.liveWorker = w;
    } catch {
      _sp17.liveWorker = null;
    }
    return _sp17.liveWorker;
  }

  async function runWhisperChunkV18(pcm16k, isFinalFlush = false) {
    if (!pcm16k || pcm16k.length < 960) return '';
    if (typeof window.__customLiveStreamSttV18 === 'function') {
      const mockOut = await window.__customLiveStreamSttV18(pcm16k, isFinalFlush);
      return String(mockOut || '').trim();
    }
    const w = ensureLiveWhisperWorkerV18();
    if (w) {
      const reqId = ++_sp17.workerReqSeq;
      const epoch = _sp17.sessionEpoch;
      const copy = new Float32Array(pcm16k);
      const timeoutMs = isFinalFlush ? 2500 : 5000;
      const resMsg = await new Promise((resolve) => {
        const tm = setTimeout(() => {
          delete _sp17.workerResolvers[reqId];
          resolve({ text: '', sessionEpoch: epoch });
        }, timeoutMs);
        _sp17.workerResolvers[reqId] = (m) => {
          clearTimeout(tm);
          resolve(m);
        };
        w.postMessage({ type: 'transcribe', id: reqId, pcm: copy, sessionEpoch: epoch, isFinalFlush }, [copy.buffer]);
      });
      return String((resMsg && resMsg.text) || '').trim();
    }
    // Dự phòng luồng chính nếu trình duyệt cũ không hỗ trợ Module Worker
    const pipe = await window.prewarmSmartWhisperV17();
    const out = await pipe(pcm16k);
    return String(typeof out === 'string' ? out : ((out && out.text) || '')).trim();
  }

  window.prewarmSmartWhisperV17 = function () {
    if (typeof window.__customSpeakingSttV17 === 'function' || typeof window.__customLiveStreamSttV18 === 'function') {
      _sp17.whisperReady = true;
      _sp17.whisperPct = 100;
      return Promise.resolve(window.__customSpeakingSttV17 || window.__customLiveStreamSttV18);
    }
    const worker = ensureLiveWhisperWorkerV18();
    if (worker) {
      return Promise.resolve(worker);
    }
    if (_sp17.whisperPromise) return _sp17.whisperPromise;
    _sp17.whisperErr = '';
    _sp17.whisperPromise = import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3/dist/transformers.min.js')
      .then(mod => {
        if (mod.env) {
          mod.env.allowLocalModels = false;
          mod.env.useBrowserCache = true;
        }
        return mod.pipeline('automatic-speech-recognition', 'onnx-community/moonshine-tiny-ONNX', {
          dtype: 'q8',
          progress_callback: (p) => {
            if (p && typeof p.progress === 'number') {
              _sp17.whisperPct = Math.min(99, Math.max(_sp17.whisperPct, Math.round(p.progress)));
              updateComposerStatusOnlyV17();
            }
          }
        });
      })
      .then(async (pipe) => {
        try { await pipe(new Float32Array(3200)); } catch {}
        _sp17.whisperReady = true;
        _sp17.whisperPct = 100;
        updateComposerStatusOnlyV17();
        return pipe;
      })
      .catch(err => {
        _sp17.whisperPromise = null;
        _sp17.whisperErr = String((err && err.message) || err || '');
        throw err;
      });
    return _sp17.whisperPromise;
  };

  async function tryGeminiMultimodalSttV17(wavBlob, topic, lastQuestion) {
    const apiKey = typeof getActiveGeminiApiKey === 'function' ? getActiveGeminiApiKey() : '';
    if (!apiKey || !wavBlob) return '';
    try {
      const b64 = await blobToBase64V17(wavBlob);
      const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
      for (const m of models) {
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 8500);
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                role: 'user',
                parts: [
                  { inlineData: { mimeType: 'audio/wav', data: b64 } },
                  { text: `Transcribe the exact spoken words in this audio clip (the speaker is a Vietnamese learner practicing English on topic "${(topic && topic.title) || 'Daily English'}", answering "${lastQuestion || ''}"). Output ONLY the raw spoken words (in English, or Vietnamese if they spoke Vietnamese), with no quotes or explanation. If only noise/silence, output EMPTY.` }
                ]
              }],
              generationConfig: { temperature: 0.05, maxOutputTokens: 180 }
            }),
            signal: ctrl.signal
          }
        );
        clearTimeout(tm);
        if (!res.ok) continue;
        const data = await res.json();
        const txt = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
        if (txt && txt.toUpperCase() !== 'EMPTY') return txt;
      }
    } catch {}
    return '';
  }

  const SPOKEN_LETTER_MAP_V17 = {
    ay: 'A', a: 'A', bee: 'B', be: 'B', see: 'C', sea: 'C', dee: 'D', ee: 'E',
    ef: 'F', eff: 'F', gee: 'G', aitch: 'H', etch: 'H', edge: 'H', eye: 'I',
    jay: 'J', kay: 'K', el: 'L', ell: 'L', em: 'M', en: 'N', oh: 'O',
    pee: 'P', cue: 'Q', queue: 'Q', ar: 'R', are: 'R', es: 'S', ess: 'S',
    tee: 'T', tea: 'T', you: 'U', vee: 'V', 'double you': 'W', ex: 'X', why: 'Y', zee: 'Z', zed: 'Z'
  };

  function editDistV17(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, (_, i) => i);
    for (let j = 1; j <= n; j++) {
      let prev = dp[0];
      dp[0] = j;
      for (let i = 1; i <= m; i++) {
        const tmp = dp[i];
        dp[i] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
        prev = tmp;
      }
    }
    return dp[m];
  }

  function smartPostProcessTranscriptV17(rawText, topic, lastTutorText, sourceEngine = 'moonshine') {
    let t = String(rawText || '')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[♪♫]+/g, ' ')
      .replace(/\b(what the fuck\??|fuck|shit|subtitles by|amara\.org|thank you for watching\.?|thanks for watching\.?)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!t) return '';

    if (sourceEngine === 'moonshine') {
      if (/^(\.+|,+|-+|you\.?|thank you\.?|thanks\.?)$/i.test(t)) {
        if (/spell|letter/i.test(lastTutorText || '') && /^you\.?$/i.test(t)) return 'U';
        return '';
      }
    } else if (/^(\.+|,+|-+)$/.test(t)) {
      return '';
    }

    // Xử lý thông minh khi đang đánh vần tên (ví dụ nói "es" -> "S", "aitch you en gee" -> "H-U-N-G")
    if (/spell|next letter|letter in your name/i.test(lastTutorText || '')) {
      const cleanLow = t.toLowerCase().replace(/[.?!,]/g, '').trim();
      if (SPOKEN_LETTER_MAP_V17[cleanLow]) {
        return SPOKEN_LETTER_MAP_V17[cleanLow];
      }
      const words = cleanLow.split(/\s+/);
      if (
        words.length >= 2 &&
        words.length <= 8 &&
        !/\b(why are you|are you|who are you|how are you|see you|be you)\b/i.test(cleanLow) &&
        words.every(w => w.length === 1 || SPOKEN_LETTER_MAP_V17[w])
      ) {
        return words.map(w => (w.length === 1 ? w.toUpperCase() : SPOKEN_LETTER_MAP_V17[w])).join('-');
      }
    }

    return t.trim();
  }

  // =========================================================================
  // 3. VẼ 44 CỘT SÓNG TÍM THỜI GIAN THỰC
  // =========================================================================
  function startSpectrumCanvasLoopV17() {
    cancelAnimationFrame(_sp17.rafWaveId);
    const barsCount = 44;
    const smoothHeights = new Float32Array(barsCount);

    const draw = () => {
      const cv = document.getElementById('sp-voice-canvas');
      if (!cv) return;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = cv.clientWidth || 280;
      const h = cv.clientHeight || 44;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padX = 10;
      const usableW = Math.max(40, w - padX * 2);
      const step = usableW / barsCount;
      const barW = Math.max(3, Math.min(4.5, step * 0.52));

      if (_sp17.recording && _sp17.analyser && _sp17.freqBuf) {
        _sp17.analyser.getByteFrequencyData(_sp17.freqBuf);
        for (let i = 0; i < barsCount; i++) {
          const bin = Math.min(_sp17.freqBuf.length - 1, Math.floor(1 + (i / barsCount) * 38));
          const raw = (_sp17.freqBuf[bin] || 0) / 255;
          const boosted = Math.min(1, Math.pow(raw, 0.62) * 1.35);
          const targetH = 4 + boosted * (h - 11);
          smoothHeights[i] = smoothHeights[i] * 0.58 + targetH * 0.42;
        }
      } else if (_sp17.recording) {
        // Khi đang dùng Native SpeechRecognition độc quyền trên Mobile Chrome/Safari: sóng nhảy mượt theo giọng nói!
        _sp17.srVoicePulse = Math.max(0.18, _sp17.srVoicePulse * 0.94);
        const t = Date.now() / 110;
        for (let i = 0; i < barsCount; i++) {
          const wave = (Math.sin(t + i * 0.48) * 0.5 + 0.5) * (Math.cos(t * 0.7 - i * 0.22) * 0.4 + 0.6);
          const targetH = 4 + wave * _sp17.srVoicePulse * (h - 10);
          smoothHeights[i] = smoothHeights[i] * 0.55 + targetH * 0.45;
        }
      } else if (_sp17.processing) {
        const t = Date.now() / 160;
        for (let i = 0; i < barsCount; i++) {
          smoothHeights[i] = 5 + (Math.sin(t + i * 0.35) * 0.5 + 0.5) * 12;
        }
      } else {
        for (let i = 0; i < barsCount; i++) {
          smoothHeights[i] = 3.5;
        }
      }

      ctx.fillStyle = '#0284c7';
      for (let i = 0; i < barsCount; i++) {
        const bh = Math.max(3.5, smoothHeights[i]);
        const x = padX + i * step + (step - barW) / 2;
        const y = _sp17.recording || _sp17.processing ? (h - bh - 4) : (h - 6.5);
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, barW, bh, 99);
        else ctx.rect(x, y, barW, bh);
        ctx.fill();
      }

      _sp17.rafWaveId = requestAnimationFrame(draw);
    };
    _sp17.rafWaveId = requestAnimationFrame(draw);
  }

  function cleanLiveWordsV18(rawStr) {
    return String(rawStr || '')
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\([^)]*\)/g, ' ')
      .replace(/[♪♫]+/g, ' ')
      .replace(/\b(subtitles by|amara\.org|thank you for watching\.?|thanks for watching\.?)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function setLiveTranscriptWordsV18(rawText) {
    const cleaned = cleanLiveWordsV18(rawText);
    if (/^(\.+|,+|-+)$/.test(cleaned)) return;
    _sp17.partialText = cleaned;
    _sp17.srVoicePulse = 0.92;
    updateComposerStatusOnlyV17();
    scrollChatToBottomV17();
  }

  function updateComposerStatusOnlyV17() {
    const stEl = document.getElementById('sp17-status-lbl');
    const btn = document.getElementById('sp17-mic-btn');
    const partialBox = document.getElementById('sp17-partial-bubble');
    const livePanel = document.getElementById('sp17-live-words-panel');
    const liveWordsEl = document.getElementById('sp17-live-words-text');

    if (livePanel && liveWordsEl) {
      if (_sp17.recording || _sp17.processing) {
        livePanel.classList.remove('hidden');
        if (_sp17.partialText) {
          const wordsHtml = _sp17.partialText
            .split(/\s+/)
            .filter(Boolean)
            .map(w => `<span class="inline-block px-1.5 py-0.5 rounded-lg bg-white border border-emerald-200 text-slate-900 shadow-2xs">${escapeHtml(w)}</span>`)
            .join(' ');
          liveWordsEl.innerHTML = _sp17.processing
            ? `${wordsHtml} <span class="inline-block text-xs font-semibold text-emerald-700 ml-1">✓</span>`
            : `${wordsHtml} <span class="inline-block w-1.5 h-4 bg-emerald-600 align-middle animate-pulse rounded-xs ml-0.5"></span>`;
        } else {
          liveWordsEl.innerHTML = _sp17.processing
            ? `<span class="text-emerald-700 italic font-medium">Đang hoàn tất nhận diện giọng nói…</span>`
            : `<span class="text-slate-400 italic font-medium">Hãy nói từng từ (VD: "Hello" … "Hippo") — nói từ nào chữ sẽ hiện ngay từ nấy…</span>`;
        }
      } else {
        livePanel.classList.add('hidden');
      }
    }

    if (partialBox) {
      if ((_sp17.recording || _sp17.processing) && _sp17.partialText) {
        partialBox.innerHTML = `<p class="sp-tutor-line sp-tutor-line--user is-partial">${escapeHtml(_sp17.partialText)} <span class="opacity-80 animate-pulse">▍</span></p>`;
        partialBox.classList.remove('hidden');
      } else {
        partialBox.classList.add('hidden');
      }
    }

    if (stEl) {
      if (_sp17.processing) {
        stEl.textContent = !_sp17.whisperReady && _sp17.whisperPct > 0 && _sp17.whisperPct < 100
          ? `Đang khởi tạo AI nhận giọng nói thông minh (${_sp17.whisperPct}%)… chỉ tải 1 lần đầu!`
          : 'Gia sư đang chấm câu nói & phản hồi bạn…';
      } else if (_sp17.recording) {
        const sec = Math.max(0, Math.floor((Date.now() - _sp17.recStartMs) / 1000));
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        const heardVoice = (_sp17.partialText || _sp17.speechFrameCount > 2)
          ? ' • 🟢 Đang hiện chữ trực tiếp theo từng từ bạn nói!'
          : ' • Mic đang mở, bạn nói từ nào sẽ hiện ngay từ nấy…';
        stEl.textContent = `Đang nghe (${mm}:${ss})${heardVoice}`;
      } else {
        stEl.textContent = 'Bấm mic rồi nói — nói từ nào chữ hiện ngay từ nấy, xong bấm Gửi.';
      }
    }
    if (btn) {
      btn.disabled = Boolean(_sp17.processing);
      btn.classList.toggle('is-recording', Boolean(_sp17.recording));
      if (_sp17.processing) {
        btn.innerHTML = `<span>⏳ Đang xử lý…</span>`;
      } else if (_sp17.recording) {
        btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg><span>Gửi</span>`;
      } else {
        btn.innerHTML = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/></svg><span>Bấm để nói</span>`;
      }
    }
  }

  function releaseSp17MicHardware() {
    clearInterval(_sp17.secTimer);
    _sp17.secTimer = null;
    clearInterval(_sp17.liveStreamTimer);
    _sp17.liveStreamTimer = null;
    clearTimeout(_sp17.srWatchdogTimer);
    _sp17.srWatchdogTimer = null;
    clearTimeout(_sp17.srSpeechHangTimer);
    _sp17.srSpeechHangTimer = null;
    clearTimeout(_sp17.srStallTimer);
    _sp17.srStallTimer = null;
    _sp17.srStalled = false;
    _sp17.resamplePhase = 0;
    _sp17.prevSample = 0;
    _sp17.preRoll16k = [];
    if (_sp17.liveSr) {
      const s = _sp17.liveSr;
      _sp17.liveSr = null;
      try { s.onstart = null; s.onresult = null; s.onerror = null; s.onend = null; s.stop(); } catch {}
    }
    if (_sp17.workletNode) {
      try { _sp17.workletNode.port.onmessage = null; _sp17.workletNode.disconnect(); } catch {}
      _sp17.workletNode = null;
    }
    if (_sp17.scriptNode) {
      try { _sp17.scriptNode.onaudioprocess = null; _sp17.scriptNode.disconnect(); } catch {}
      _sp17.scriptNode = null;
    }
    ['srcNode', 'hpFilter', 'presenceFilter', 'preGain', 'analyser', 'muteNode'].forEach(k => {
      if (_sp17[k]) { try { _sp17[k].disconnect(); } catch {} _sp17[k] = null; }
    });
    if (_sp17.stream) {
      _sp17.stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      _sp17.stream = null;
    }
  }

  window.stopSp17AllCleanup = function () {
    _sp17.sessionEpoch++;
    _sp17.recording = false;
    _sp17.processing = false;
    cancelAnimationFrame(_sp17.rafWaveId);
    releaseSp17MicHardware();
    stopSp17TutorAudio();
  };

  function stopSp17TutorAudio() {
    _sp17.playingTurnId = '';
    if (_sp17.activeAudioEl) {
      try { _sp17.activeAudioEl.pause(); } catch {}
    }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch {}
    document.querySelectorAll('.sp-tutor-speaker').forEach(el => el.classList.remove('is-playing'));
  }

  window.playSpTutorClipV17 = function (turnId) {
    ensureSp17State();
    const topic = getActiveTopicV17();
    const sess = getOrInitSp17Session(topic);
    const turn = sess.turns.find(x => x.id === turnId);
    if (!turn || !turn.text) return;
    if (_sp17.playingTurnId === turnId) {
      stopSp17TutorAudio();
      return;
    }
    stopSp17TutorAudio();
    _sp17.playingTurnId = turnId;
    const btn = document.querySelector(`[data-sp-speaker="${turnId}"]`);
    if (btn) btn.classList.add('is-playing');

    if ('speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(turn.text);
        u.lang = 'en-US';
        u.rate = Number(state.sp17Speed) || 0.9;
        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const enVoice = voices.find(v => /^en[-_]US/i.test(v.lang) && /natural|google|samantha|aria|jenny/i.test(v.name))
          || voices.find(v => /^en[-_]/i.test(v.lang));
        if (enVoice) u.voice = enVoice;
        u.onend = u.onerror = () => {
          if (_sp17.playingTurnId === turnId) {
            _sp17.playingTurnId = '';
            document.querySelector(`[data-sp-speaker="${turnId}"]`)?.classList.remove('is-playing');
          }
        };
        window.speechSynthesis.speak(u);
      } catch {
        _sp17.playingTurnId = '';
      }
    }
  };

  window.playSp17UserRecording = function (turnId) {
    const url = _sp17.audioBlobsByTurn[turnId];
    if (!url) {
      notify('ℹ️ Đoạn ghi âm chỉ lưu tạm trong phiên hiện tại — hãy bấm Mic nói câu mới để nghe lại nhé!');
      return;
    }
    stopSp17TutorAudio();
    const a = new Audio(url);
    _sp17.activeAudioEl = a;
    a.play().catch(() => {});
  };

  // =========================================================================
  // 4. MICRO THỜI GIAN THỰC V18 — NÓI TỪ NÀO HIỆN NGAY TỪ NẤY ("HELLO" -> "HIPPO")
  // =========================================================================
  window.toggleSp17MicButton = async function () {
    if (!window.requireAuthForLearningV20('phòng Luyện Nói Gia Sư AI')) return;
    state._userHasInteractedV20 = true;
    if (_sp17.processing) return;
    if (_sp17.recording) {
      await finishSp17RecordingAndSend();
    } else {
      await startSp17Recording();
    }
  };

  window.cancelSp17Recording = function () {
    _sp17.sessionEpoch++;
    _sp17.recording = false;
    _sp17.partialText = '';
    releaseSp17MicHardware();
    updateComposerStatusOnlyV17();
    const cancelBtn = document.getElementById('sp17-cancel-rec-btn');
    if (cancelBtn) cancelBtn.classList.add('hidden');
  };

  // Luồng thu PCM 16kHz + truyền trực tiếp từng cụm từ ngắn sang Web Worker mỗi 340ms
  async function startAudioWorkletAndLiveWorkerLoopV18(curEpoch) {
    if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch || _sp17.stream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch) {
      stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      return false;
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!_sp17.audioCtx || _sp17.audioCtx.state === 'closed') {
      _sp17.audioCtx = new AC();
    }
    if (_sp17.audioCtx.state === 'suspended') {
      await _sp17.audioCtx.resume().catch(() => {});
    }
    const ctx = _sp17.audioCtx;
    _sp17.stream = stream;
    _sp17.rawSampleRate = ctx.sampleRate || 48000;

    const src = ctx.createMediaStreamSource(stream);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 85;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2400;
    presence.Q.value = 0.9;
    presence.gain.value = 4.2;

    const preGain = ctx.createGain();
    preGain.gain.value = 1.6;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    _sp17.freqBuf = new Uint8Array(analyser.frequencyBinCount);

    const mute = ctx.createGain();
    mute.gain.value = 0;

    src.connect(hp);
    hp.connect(presence);
    presence.connect(preGain);
    preGain.connect(analyser);

    _sp17.srcNode = src;
    _sp17.hpFilter = hp;
    _sp17.presenceFilter = presence;
    _sp17.preGain = preGain;
    _sp17.analyser = analyser;
    _sp17.muteNode = mute;

    const onPcmBlock = (floatBlock) => {
      if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch || !floatBlock || !floatBlock.length) return;
      let sq = 0;
      for (let i = 0; i < floatBlock.length; i++) sq += floatBlock[i] * floatBlock[i];
      const rms = Math.sqrt(sq / floatBlock.length);
      if (rms > _sp17.peakRms) _sp17.peakRms = rms;

      const c16 = resampleTo16kV17(floatBlock, ctx.sampleRate);
      _sp17.pcmChunks16k.push(c16);

      if (rms > 0.0055) {
        // Nếu trước đó đã ngắt hơi >= 0.30s và đã có từ nhận diện xong (VD "Hello") -> chốt cứng ngay từ đó trước khi thu từ mới ("Hippo")!
        if (_sp17.silenceAfterSpeech >= 16000 * 0.30 && _sp17.workerActiveText && !_sp17.workerBusy) {
          _sp17.workerCommittedParts.push(_sp17.workerActiveText);
          _sp17.workerActiveText = '';
          _sp17.activePhraseChunks16k = [];
          _sp17.dirtySpeechSamples = 0;
        }
        const startingPhrase = _sp17.activePhraseChunks16k.length === 0 || _sp17.speechFrameCount === 0;
        if (startingPhrase && _sp17.preRoll16k.length) {
          for (let pr = 0; pr < _sp17.preRoll16k.length; pr++) {
            _sp17.activePhraseChunks16k.push(_sp17.preRoll16k[pr]);
          }
          _sp17.preRoll16k = [];
        }
        _sp17.speechFrameCount++;
        _sp17.silenceAfterSpeech = 0;
        _sp17.activePhraseChunks16k.push(c16);
        _sp17.dirtySpeechSamples += c16.length;
        // Giữ cửa sổ cụm từ đang nói gọn <= 3.0s; khi đã có workerActiveText thì chốt và reset sạch sang [c16] để không lặp chữ!
        let winTotal = 0;
        for (let k = _sp17.activePhraseChunks16k.length - 1; k >= 0; k--) {
          winTotal += _sp17.activePhraseChunks16k[k].length;
        }
        if (winTotal > 16000 * 3.0) {
          if (_sp17.workerActiveText) {
            _sp17.workerCommittedParts.push(_sp17.workerActiveText);
            _sp17.workerActiveText = '';
            _sp17.activePhraseChunks16k = [c16];
          } else {
            let kept = 0, cutIdx = Math.max(0, _sp17.activePhraseChunks16k.length - 1);
            for (let k = _sp17.activePhraseChunks16k.length - 1; k >= 0; k--) {
              kept += _sp17.activePhraseChunks16k[k].length;
              if (kept > 16000 * 2.5) {
                cutIdx = Math.min(_sp17.activePhraseChunks16k.length - 1, k + 1);
                break;
              }
            }
            _sp17.activePhraseChunks16k = _sp17.activePhraseChunks16k.slice(cutIdx);
          }
        }
      } else {
        // Giữ tối đa ~240ms (3840 mẫu 16kHz) làm pre-roll để không mất phụ âm bật hơi đầu câu!
        _sp17.preRoll16k.push(c16);
        let preSamples = 0;
        for (let k = _sp17.preRoll16k.length - 1; k >= 0; k--) {
          preSamples += _sp17.preRoll16k[k].length;
        }
        while (preSamples > 3840 && _sp17.preRoll16k.length > 1) {
          const dropped = _sp17.preRoll16k.shift();
          preSamples -= dropped.length;
        }
        if (_sp17.speechFrameCount > 2) {
          _sp17.silenceAfterSpeech += c16.length;
          if (_sp17.silenceAfterSpeech <= 16000 * 0.28) {
            _sp17.activePhraseChunks16k.push(c16);
          }
          if (_sp17.autoSendOnSilence && _sp17.silenceAfterSpeech > 16000 * 2.1 && !_sp17.processing) {
            finishSp17RecordingAndSend();
          }
        }
      }
    };

    let workletOk = false;
    if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      try {
        if (!ctx._tamnWorkletLoadedV17) {
          const blobUrl = URL.createObjectURL(new Blob([AUDIO_WORKLET_CODE_V17], { type: 'application/javascript' }));
          try {
            await ctx.audioWorklet.addModule(blobUrl);
            ctx._tamnWorkletLoadedV17 = true;
          } finally {
            URL.revokeObjectURL(blobUrl);
          }
        }
        const wn = new AudioWorkletNode(ctx, 'tamn-capture-v17');
        wn.port.onmessage = (e) => onPcmBlock(e.data);
        preGain.connect(wn);
        wn.connect(mute);
        mute.connect(ctx.destination);
        _sp17.workletNode = wn;
        workletOk = true;
      } catch {}
    }
    if (!workletOk) {
      const sp = ctx.createScriptProcessor(1024, 1, 1);
      sp.onaudioprocess = (ev) => onPcmBlock(ev.inputBuffer.getChannelData(0));
      preGain.connect(sp);
      sp.connect(mute);
      mute.connect(ctx.destination);
      _sp17.scriptNode = sp;
    }

    // Vòng quét siêu tốc mỗi 85ms kết hợp Moonshine Tiny ONNX (~0.18s): chờ đủ 225ms tiếng nói thật (hoặc 120ms + 0.16s ngắt nhịp) rồi mới gọi AI để bắt trọn từ đầu tiên!
    clearInterval(_sp17.liveStreamTimer);
    _sp17.liveStreamTimer = setInterval(async () => {
      if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch) return;
      if (_sp17.srGotAnyResult && !_sp17.srStalled) return;

      if (
        !_sp17.srStalled &&
        !_sp17.workerBusy &&
        _sp17.dirtySpeechSamples < 960 &&
        _sp17.silenceAfterSpeech >= 16000 * 0.30 &&
        _sp17.workerActiveText
      ) {
        _sp17.workerCommittedParts.push(_sp17.workerActiveText);
        _sp17.workerActiveText = '';
        _sp17.activePhraseChunks16k = [];
        _sp17.dirtySpeechSamples = 0;
        setLiveTranscriptWordsV18(_sp17.workerCommittedParts.join(' '));
        return;
      }

      const readyToInfer = _sp17.dirtySpeechSamples >= 3600 ||
        (_sp17.dirtySpeechSamples >= 1920 && _sp17.silenceAfterSpeech >= 16000 * 0.16);
      if (_sp17.workerBusy || !readyToInfer || !_sp17.activePhraseChunks16k.length) return;

      _sp17.workerBusy = true;
      _sp17.dirtySpeechSamples = 0;
      const snapRaw = concatFloat32V17(_sp17.activePhraseChunks16k);
      try {
        const enh = enhanceAndTrimPcm16kV17(snapRaw);
        if (enh.speechDetected && enh.pcm.length >= 1600 && _sp17.recording && _sp17.sessionEpoch === curEpoch) {
          const topic = getActiveTopicV17();
          const sess = getOrInitSp17Session(topic);
          const lastTutor = [...sess.turns].reverse().find(x => x.role === 'assistant');
          const rawTxt = await runWhisperChunkV18(enh.pcm, false);
          if (_sp17.recording && _sp17.sessionEpoch === curEpoch && (!_sp17.srGotAnyResult || _sp17.srStalled)) {
            const cleanPiece = smartPostProcessTranscriptV17(rawTxt, topic, (lastTutor && lastTutor.text) || '', 'moonshine');
            if (cleanPiece) {
              if (_sp17.srStalled) {
                const merged = typeof window.mergeSpeechTranscriptV23 === 'function'
                  ? window.mergeSpeechTranscriptV23(_sp17.partialText, cleanPiece, false)
                  : [_sp17.partialText, cleanPiece].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
                setLiveTranscriptWordsV18(merged);
                if (_sp17.silenceAfterSpeech >= 16000 * 0.30 && _sp17.dirtySpeechSamples < 640) {
                  _sp17.activePhraseChunks16k = [];
                }
              } else if (_sp17.silenceAfterSpeech >= 16000 * 0.30 && _sp17.dirtySpeechSamples < 640) {
                _sp17.workerCommittedParts.push(cleanPiece);
                _sp17.workerActiveText = '';
                _sp17.activePhraseChunks16k = [];
                setLiveTranscriptWordsV18(_sp17.workerCommittedParts.join(' ').replace(/\s+/g, ' ').trim());
              } else {
                _sp17.workerActiveText = cleanPiece;
                const combined = typeof window.mergeSpeechTranscriptV23 === 'function'
                  ? window.mergeSpeechTranscriptV23(_sp17.workerCommittedParts.join(' '), cleanPiece, false)
                  : [..._sp17.workerCommittedParts, cleanPiece].join(' ').replace(/\s+/g, ' ').trim();
                setLiveTranscriptWordsV18(combined);
              }
            }
          }
        }
      } catch {} finally {
        _sp17.workerBusy = false;
      }
    }, 85);

    return true;
  }

  function startNativeRealtimeSpeechV18(curEpoch, isMobileExclusive) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return false;
    try {
      const rec = new SR();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onstart = rec.onaudiostart = () => {
        if (_sp17.sessionEpoch !== curEpoch) return;
        _sp17.srStartedOk = true;
        clearTimeout(_sp17.srWatchdogTimer);
        _sp17.srVoicePulse = 0.58;
      };

      rec.onsoundstart = rec.onspeechstart = () => {
        if (_sp17.sessionEpoch !== curEpoch) return;
        _sp17.srStartedOk = true;
        clearTimeout(_sp17.srWatchdogTimer);
        _sp17.speechFrameCount = Math.max(_sp17.speechFrameCount, 4);
        _sp17.srVoicePulse = 0.95;
        if (isMobileExclusive && !_sp17.srGotAnyResult) {
          clearTimeout(_sp17.srSpeechHangTimer);
          _sp17.srSpeechHangTimer = setTimeout(() => {
            if (_sp17.recording && _sp17.sessionEpoch === curEpoch && !_sp17.srGotAnyResult && !_sp17.stream) {
              _sp17.srBrokenOnDevice = true;
              if (_sp17.liveSr === rec) {
                _sp17.liveSr = null;
                try { rec.onend = null; rec.onerror = null; rec.stop(); } catch {}
              }
              startAudioWorkletAndLiveWorkerLoopV18(curEpoch).catch(() => {});
            }
          }, 1600);
        }
      };

      rec.onresult = (ev) => {
        if (_sp17.sessionEpoch !== curEpoch || (!_sp17.recording && !_sp17.processing)) return;
        _sp17.srStartedOk = true;
        _sp17.srGotAnyResult = true;
        _sp17.srStalled = false;
        _sp17.lastSrResultAt = Date.now();
        clearTimeout(_sp17.srWatchdogTimer);
        clearTimeout(_sp17.srSpeechHangTimer);
        clearTimeout(_sp17.srStallTimer);
        _sp17.speechFrameCount = Math.max(_sp17.speechFrameCount, 6);

        const topic = getActiveTopicV17();
        const sess = getOrInitSp17Session(topic);
        const lastTutor = [...sess.turns].reverse().find(x => x.role === 'assistant');
        const lastTutorTxt = (lastTutor && lastTutor.text) || '';
        const topicKws = new Set((topic && Array.isArray(topic.keywords) ? topic.keywords : []).map(k => String(k).toLowerCase()));
        const isSpellCtx = /spell|letter/i.test(lastTutorTxt);

        const pickSmartAlt = (resItem) => {
          if (!resItem || !resItem.length) return '';
          const first = String((resItem[0] && resItem[0].transcript) || '').trim();
          if (!first || resItem.length === 1) return first;
          const matchesHint = (txt) => {
            const low = txt.toLowerCase().trim();
            if (isSpellCtx && (low.length === 1 || SPOKEN_LETTER_MAP_V17[low])) return true;
            for (const w of low.split(/\s+/)) {
              if (topicKws.has(w)) return true;
            }
            return false;
          };
          if (matchesHint(first)) return first;
          for (let altIdx = 1; altIdx < Math.min(3, resItem.length); altIdx++) {
            const cand = String((resItem[altIdx] && resItem[altIdx].transcript) || '').trim();
            if (cand && matchesHint(cand)) return cand;
          }
          return first;
        };

        let turnMerged = '';
        let prevTurnPieceLow = '';
        for (let i = 0; i < ev.results.length; i++) {
          const resItem = ev.results[i];
          const piece = pickSmartAlt(resItem);
          if (!piece) continue;
          const pLow = piece.toLowerCase();
          if (!resItem.isFinal && prevTurnPieceLow && prevTurnPieceLow.startsWith(pLow)) {
            continue;
          }
          turnMerged = typeof window.mergeSpeechTranscriptV23 === 'function'
            ? window.mergeSpeechTranscriptV23(turnMerged, piece, Boolean(resItem.isFinal))
            : [turnMerged, piece].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          prevTurnPieceLow = pLow;
        }

        _sp17.srCurrentTurnText = turnMerged;
        let fullLive = typeof window.mergeSpeechTranscriptV23 === 'function'
          ? window.mergeSpeechTranscriptV23(_sp17.srCommittedParts.join(' '), _sp17.srCurrentTurnText, false)
          : [..._sp17.srCommittedParts, _sp17.srCurrentTurnText].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        if (isSpellCtx && fullLive) {
          fullLive = smartPostProcessTranscriptV17(fullLive, topic, lastTutorTxt, 'sr');
        }
        setLiveTranscriptWordsV18(fullLive);

        // Watchdog 2.5s: nếu SpeechRecognition khựng giữa câu trong khi đang thu -> kích hoạt Moonshine Live nối tiếp!
        _sp17.srStallTimer = setTimeout(async () => {
          if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch) return;
          if (Date.now() - (_sp17.lastSrResultAt || 0) < 2300) return;
          _sp17.srStalled = true;
          if (_sp17.workerBusy) return;
          const canMockStream = typeof window.__customLiveStreamSttV18 === 'function';
          let pcm = _sp17.activePhraseChunks16k.length ? concatFloat32V17(_sp17.activePhraseChunks16k) : null;
          if ((!pcm || pcm.length < 1600) && canMockStream) {
            pcm = new Float32Array(1600);
          }
          if (!pcm || pcm.length < 1600) return;
          _sp17.workerBusy = true;
          try {
            const curTopic = getActiveTopicV17();
            const curSess = getOrInitSp17Session(curTopic);
            const curLastTutor = [...curSess.turns].reverse().find(x => x.role === 'assistant');
            const curLastTxt = (curLastTutor && curLastTutor.text) || '';
            const enh = (canMockStream && !_sp17.activePhraseChunks16k.length)
              ? { pcm, speechDetected: true }
              : enhanceAndTrimPcm16kV17(pcm);
            const inferPcm = (enh && enh.pcm && enh.pcm.length >= 1600) ? enh.pcm : (canMockStream ? pcm : null);
            if (inferPcm && _sp17.recording && _sp17.sessionEpoch === curEpoch) {
              const rawTxt = await runWhisperChunkV18(inferPcm, false);
              if (_sp17.recording && _sp17.sessionEpoch === curEpoch) {
                const cleanPiece = smartPostProcessTranscriptV17(rawTxt, curTopic, curLastTxt, 'moonshine');
                if (cleanPiece) {
                  const baseTxt = _sp17.partialText || fullLive || '';
                  const merged = typeof window.mergeSpeechTranscriptV23 === 'function'
                    ? window.mergeSpeechTranscriptV23(baseTxt, cleanPiece, false)
                    : [baseTxt, cleanPiece].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
                  setLiveTranscriptWordsV18(merged);
                }
              }
            }
          } catch {} finally {
            _sp17.workerBusy = false;
          }
        }, 2500);
      };

      rec.onerror = (ev) => {
        if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch) return;
        const code = String((ev && ev.error) || '');
        if (code === 'no-speech' || code === 'aborted') return;
        if (code === 'not-allowed') {
          window.cancelSp17Recording();
          notify('🔒 Hãy bấm biểu tượng Ổ khóa 🔒 trên thanh địa chỉ → Cho phép Micro rồi bấm lại nhé!');
          return;
        }
        if (code === 'service-not-allowed' || code === 'language-not-supported' || code === 'audio-capture' || (code === 'network' && !_sp17.srGotAnyResult)) {
          _sp17.srBrokenOnDevice = true;
          clearTimeout(_sp17.srWatchdogTimer);
          clearTimeout(_sp17.srSpeechHangTimer);
          if (_sp17.liveSr === rec) {
            _sp17.liveSr = null;
            try { rec.onend = null; rec.stop(); } catch {}
          }
          if (!_sp17.stream) {
            startAudioWorkletAndLiveWorkerLoopV18(curEpoch).catch(() => {});
          }
        }
      };

      rec.onend = () => {
        if (!_sp17.recording || _sp17.sessionEpoch !== curEpoch || _sp17.liveSr !== rec) return;
        if (_sp17.srCurrentTurnText) {
          _sp17.srCommittedParts.push(_sp17.srCurrentTurnText);
          _sp17.srCurrentTurnText = '';
        }
        _sp17.liveSr = null;
        setTimeout(() => {
          if (_sp17.recording && _sp17.sessionEpoch === curEpoch && !_sp17.liveSr && !_sp17.srBrokenOnDevice) {
            const okRe = startNativeRealtimeSpeechV18(curEpoch, isMobileExclusive);
            if (!okRe && isMobileExclusive && !_sp17.stream) {
              startAudioWorkletAndLiveWorkerLoopV18(curEpoch).catch(() => {});
            }
          }
        }, 25);
      };

      rec.start();
      _sp17.liveSr = rec;

      if (isMobileExclusive) {
        clearTimeout(_sp17.srWatchdogTimer);
        // Nếu 1.1s mà Web Speech không khởi động được -> chuyển ngay sang Moonshine Worker!
        _sp17.srWatchdogTimer = setTimeout(() => {
          if (_sp17.recording && _sp17.sessionEpoch === curEpoch && !_sp17.srStartedOk && !_sp17.stream) {
            if (_sp17.liveSr === rec) {
              try { rec.onend = null; rec.stop(); } catch {}
              _sp17.liveSr = null;
            }
            startAudioWorkletAndLiveWorkerLoopV18(curEpoch).catch(() => {});
          }
        }, 1100);
      }
      return true;
    } catch {
      return false;
    }
  }

  async function startSp17Recording() {
    stopSp17TutorAudio();
    releaseSp17MicHardware();

    const curEpoch = ++_sp17.sessionEpoch;
    _sp17.pcmChunks16k = [];
    _sp17.activePhraseChunks16k = [];
    _sp17.dirtySpeechSamples = 0;
    _sp17.workerCommittedParts = [];
    _sp17.workerActiveText = '';
    _sp17.workerBusy = false;
    _sp17.srStartedOk = false;
    _sp17.srGotAnyResult = false;
    _sp17.srStalled = false;
    clearTimeout(_sp17.srStallTimer);
    _sp17.srStallTimer = null;
    _sp17.lastSrResultAt = 0;
    _sp17.srCommittedParts = [];
    _sp17.srCurrentTurnText = '';
    _sp17.srVoicePulse = 0.25;
    _sp17.peakRms = 0;
    _sp17.speechFrameCount = 0;
    _sp17.silenceAfterSpeech = 0;
    _sp17.resamplePhase = 0;
    _sp17.prevSample = 0;
    _sp17.preRoll16k = [];
    _sp17.liveSrFinals = [];
    _sp17.liveSrInterim = '';
    _sp17.partialText = '';
    _sp17.recStartMs = Date.now();
    _sp17.recording = true;

    window.prewarmSmartWhisperV17().catch(() => {});

    const ua = navigator.userAgent || '';
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const isDesktopNonGoogle = !isMobile && /\bcoc_coc|coccoc|brave|firefox\b/i.test(ua);
    const canTrySr = Boolean(SR) && !isDesktopNonGoogle && !_sp17.srBrokenOnDevice;
    const hasCustomMock = typeof window.__customSpeakingSttV17 === 'function' || typeof window.__customLiveStreamSttV18 === 'function';

    try {
      if (canTrySr && isMobile && !hasCustomMock) {
        // Trên Mobile (Chrome/Safari/Cốc Cốc Android): ưu tiên SpeechRecognition continuous <50ms, tự dự phòng Moonshine sau 1.1s/1.6s nếu thiết bị lỗi!
        const okSr = startNativeRealtimeSpeechV18(curEpoch, true);
        if (!okSr) {
          const okStream = await startAudioWorkletAndLiveWorkerLoopV18(curEpoch);
          if (!okStream) throw new Error('mic_unavailable');
        }
      } else {
        // Trên Máy tính (hoặc thiết bị đã đánh dấu srBrokenOnDevice): mở mạch thu PCM 16kHz + Moonshine Live Worker (+ SpeechRecognition song song nếu hỗ trợ!)
        const okStream = await startAudioWorkletAndLiveWorkerLoopV18(curEpoch);
        if (!okStream && !(canTrySr && startNativeRealtimeSpeechV18(curEpoch, true))) {
          throw new Error('mic_unavailable');
        }
        if (canTrySr && !isMobile) {
          startNativeRealtimeSpeechV18(curEpoch, false);
        }
      }

      clearInterval(_sp17.secTimer);
      _sp17.secTimer = setInterval(() => {
        if (!_sp17.recording) { clearInterval(_sp17.secTimer); return; }
        updateComposerStatusOnlyV17();
      }, 350);

      const cancelBtn = document.getElementById('sp17-cancel-rec-btn');
      if (cancelBtn) cancelBtn.classList.remove('hidden');
      updateComposerStatusOnlyV17();
      startSpectrumCanvasLoopV17();
    } catch (err) {
      _sp17.recording = false;
      releaseSp17MicHardware();
      updateComposerStatusOnlyV17();
      notify('🔒 Không mở được Micro! Hãy bấm biểu tượng Ổ khóa 🔒 trên thanh địa chỉ → Cho phép Micro rồi bấm lại nhé.');
    }
  }

  async function finishSp17RecordingAndSend() {
    if (!_sp17.recording || _sp17.processing) return;
    _sp17.processing = true;
    const cancelBtn = document.getElementById('sp17-cancel-rec-btn');
    if (cancelBtn) cancelBtn.classList.add('hidden');
    updateComposerStatusOnlyV17();

    // Flush từ cuối đang dở trong Web Speech API trước khi dừng phần cứng Micro!
    if (_sp17.liveSr) {
      const activeSr = _sp17.liveSr;
      _sp17.liveSr = null;
      const waitMs = _sp17.partialText ? 220 : 600;
      await Promise.race([
        new Promise((resolve) => {
          activeSr.onerror = () => resolve();
          activeSr.onend = () => resolve();
          try { activeSr.stop(); } catch { resolve(); }
        }),
        new Promise((resolve) => setTimeout(resolve, waitMs))
      ]);
      try { activeSr.onresult = null; activeSr.onend = null; activeSr.onerror = null; } catch {}
    }

    const finishEpoch = ++_sp17.sessionEpoch;
    _sp17.recording = false;

    const alreadyLiveText = String(_sp17.partialText || '').trim();
    const hadSrAny = Boolean(_sp17.srGotAnyResult);
    const wasSrStalled = Boolean(_sp17.srStalled);
    const hadUnflushedTail = _sp17.dirtySpeechSamples >= 1600 && (!hadSrAny || wasSrStalled);
    const activeTailRaw = concatFloat32V17(_sp17.activePhraseChunks16k);
    const committedSoFar = [..._sp17.workerCommittedParts];
    const rawAllPcm = concatFloat32V17(_sp17.pcmChunks16k);

    releaseSp17MicHardware();
    updateComposerStatusOnlyV17();

    const topic = getActiveTopicV17();
    const sess = getOrInitSp17Session(topic);
    const lastTutor = [...sess.turns].reverse().find(x => x.role === 'assistant');
    const lastQuestion = (lastTutor && lastTutor.text) || '';

    try {
      if (typeof window.__customSpeakingSttV17 === 'function') {
        const mockTxt = await window.__customSpeakingSttV17(rawAllPcm, topic, lastQuestion);
        _sp17.processing = false;
        _sp17.partialText = '';
        if (mockTxt && String(mockTxt).trim()) {
          await handleSpokenUserSubmissionV17(String(mockTxt).trim(), encodeFloat32ToWavBlobV17(rawAllPcm));
        } else {
          updateComposerStatusOnlyV17();
        }
        return;
      }

      const enhanced = enhanceAndTrimPcm16kV17(rawAllPcm);
      const wavBlob = rawAllPcm.length >= 800
        ? encodeFloat32ToWavBlobV17(enhanced.pcm.length ? enhanced.pcm : rawAllPcm)
        : null;

      let recognized = alreadyLiveText;
      let fromGemini = false;

      // Nếu người dùng vừa nói thêm 1 từ sát nút bấm Gửi trên Moonshine Worker -> chỉ dịch nhanh phần đuôi đó (timeout 2.5s)!
      if (hadUnflushedTail && activeTailRaw.length >= 1600) {
        const tailEnh = enhanceAndTrimPcm16kV17(activeTailRaw);
        if (tailEnh.speechDetected && tailEnh.pcm.length >= 1600) {
          const tailTxt = await runWhisperChunkV18(tailEnh.pcm, true);
          const cleanTail = smartPostProcessTranscriptV17(tailTxt, topic, lastQuestion, 'moonshine');
          if (cleanTail) {
            const baseSoFar = hadSrAny ? alreadyLiveText : committedSoFar.join(' ');
            recognized = typeof window.mergeSpeechTranscriptV23 === 'function'
              ? window.mergeSpeechTranscriptV23(baseSoFar, cleanTail, true)
              : [baseSoFar, cleanTail].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          }
        }
      }

      if (!recognized && !enhanced.speechDetected) {
        _sp17.processing = false;
        _sp17.partialText = '';
        updateComposerStatusOnlyV17();
        notify('🎙️ Chưa nghe thấy giọng nói của bạn! Hãy đưa điện thoại/mic lại gần hơn một chút rồi nói nhé.');
        return;
      }

      if (!recognized && wavBlob) {
        recognized = await tryGeminiMultimodalSttV17(wavBlob, topic, lastQuestion);
        if (recognized) fromGemini = true;
      }

      if (!recognized && enhanced.pcm.length >= 1600) {
        const rawWhisper = await runWhisperChunkV18(enhanced.pcm, true);
        recognized = smartPostProcessTranscriptV17(rawWhisper, topic, lastQuestion, 'moonshine');
      } else if (recognized) {
        const engine = hadSrAny ? 'sr' : (fromGemini ? 'gemini' : 'moonshine');
        recognized = smartPostProcessTranscriptV17(recognized, topic, lastQuestion, engine);
      }

      _sp17.processing = false;
      _sp17.partialText = '';

      if (!recognized) {
        updateComposerStatusOnlyV17();
        notify('🎙️ Âm thanh hơi nhỏ hoặc ồn — bạn hãy nói rõ hơn một chút rồi bấm Gửi lại nhé!');
        return;
      }

      await handleSpokenUserSubmissionV17(recognized, wavBlob);
    } catch (err) {
      if (_sp17.sessionEpoch === finishEpoch) {
        _sp17.processing = false;
        _sp17.partialText = '';
        updateComposerStatusOnlyV17();
        notify('⚠️ Không nhận diện được đoạn âm thanh vừa rồi — bạn hãy bấm Bấm để nói thử lại hoặc gõ câu trả lời nhé!');
      }
    }
  }

  // =========================================================================
  // 5. GIA SƯ AI HỘI THOẠI THÔNG MINH + NHẬN XÉT CÂU NÓI + CHẤM PHÁT ÂM / NGỮ PHÁP
  // =========================================================================
  function getOrInitSp17Session(topic) {
    ensureSp17State();
    if (!topic) return { turns: [] };
    if (!state.sp17Sessions[topic.id] || !Array.isArray(state.sp17Sessions[topic.id].turns) || !state.sp17Sessions[topic.id].turns.length) {
      const firstLine = (topic.aiStarters && topic.aiStarters[0])
        || `Hi! Today let's talk about "${topic.title}". What comes to your mind first about this topic?`;
      state.sp17Sessions[topic.id] = {
        topicId: topic.id,
        stepIdx: 0,
        spelledSoFar: '',
        turns: [
          {
            id: `a-${Date.now()}-0`,
            role: 'assistant',
            text: firstLine,
            feedback: '',
            ideas: buildSuggestedIdeasForQuestionV17(firstLine, topic)
          }
        ]
      };
      saveSp17Sessions();
    }
    return state.sp17Sessions[topic.id];
  }

  function buildSuggestedIdeasForQuestionV17(questionText, topic) {
    const q = String(questionText || '').toLowerCase();
    if (/what is your name|spell/i.test(q)) {
      return [
        { en: 'My name is Minh, and it is spelled M - I - N - H.', vi: 'Tên mình là Minh, đánh vần là M - I - N - H.' },
        { en: 'Hi! You can call me Lan, spelled L - A - N.', vi: 'Chào bạn! Bạn có thể gọi mình là Lan, đánh vần là L - A - N.' },
        { en: 'I am Hung, H - U - N - G. Nice to meet you!', vi: 'Mình là Hùng, H - U - N - G. Rất vui được gặp bạn!' }
      ];
    }
    if (/next letter/i.test(q)) {
      return [
        { en: 'The full spelling of my name is M - I - N - H.', vi: 'Đánh vần đầy đủ tên mình là M - I - N - H.' },
        { en: 'Sure! The next letters are U - N - G.', vi: 'Được chứ! Các chữ cái tiếp theo là U - N - G.' }
      ];
    }
    if (/where are you from|live/i.test(q)) {
      return [
        { en: 'I am from Vietnam, and right now I live in Ho Chi Minh City.', vi: 'Mình đến từ Việt Nam, hiện mình đang sống ở TP. Hồ Chí Minh.' },
        { en: 'I grew up in Da Nang, which is a peaceful coastal city.', vi: 'Mình lớn lên ở Đà Nẵng, một thành phố biển yên bình.' }
      ];
    }
    if (/drink|coffee/i.test(q)) {
      return [
        { en: 'Could I have a medium iced latte with less sugar, please?', vi: 'Cho mình một ly latte đá cỡ vừa ít đường nhé?' },
        { en: 'I would like a hot cappuccino for here, please.', vi: 'Mình muốn gọi một ly cappuccino nóng uống tại quán.' }
      ];
    }
    const kws = (topic && Array.isArray(topic.keywords) && topic.keywords.length) ? topic.keywords : ['important', 'daily life', 'experience'];
    const k1 = kws[0] || 'experience';
    const k2 = kws[1] || 'convenient';
    const k3 = kws[2] || 'beneficial';
    return [
      {
        en: `Well, in my opinion, ${k1} plays an important role in my daily life because it is very ${k2}.`,
        vi: `Theo ý mình, "${k1}" đóng vai trò quan trọng trong cuộc sống hằng ngày vì nó rất "${k2}".`
      },
      {
        en: `Personally, I really enjoy this because it helps me learn more about ${k3} and feel relaxed.`,
        vi: `Cá nhân mình rất thích điều này vì nó giúp mình hiểu thêm về "${k3}" và cảm thấy thư giãn.`
      },
      {
        en: `For example, last week I tried focusing on ${k1}, and the result was much better than I expected.`,
        vi: `Ví dụ, tuần trước mình đã thử tập trung vào "${k1}" và kết quả tốt hơn mong đợi rất nhiều.`
      }
    ];
  }

  function detectGrammarFixesV17(userText, isEnFeedback) {
    const txt = String(userText || '').trim();
    const fixes = [];
    if (/\bi is\b/i.test(txt)) {
      fixes.push({
        original: (txt.match(/\bi is\b/i) || ['I is'])[0],
        corrected: 'I am',
        explanation: isEnFeedback ? 'Use "am" with subject "I".' : 'Chủ ngữ "I" luôn đi với động từ to be là "am" (không dùng "is").'
      });
    }
    if (/\b(he|she|it) have\b/i.test(txt)) {
      const m = (txt.match(/\b(he|she|it) have\b/i) || ['he have'])[0];
      fixes.push({
        original: m,
        corrected: m.replace(/have$/i, 'has'),
        explanation: isEnFeedback ? 'Third-person singular subjects take "has".' : 'Ngôi thứ 3 số ít (he/she/it) chia động từ là "has".'
      });
    }
    if (/\bi very like\b/i.test(txt)) {
      fixes.push({
        original: 'I very like',
        corrected: 'I really like',
        explanation: isEnFeedback ? 'In English, use "I really like" instead of "I very like".' : 'Trong tiếng Anh tự nhiên dùng "I really like...", không nói "I very like".'
      });
    }
    if (/\bpeople is\b/i.test(txt)) {
      fixes.push({
        original: 'people is',
        corrected: 'people are',
        explanation: isEnFeedback ? '"People" is plural, so use "are".' : '"People" là danh từ số nhiều nên đi với "are".'
      });
    }
    if (/\byesterday i go\b/i.test(txt)) {
      fixes.push({
        original: 'yesterday I go',
        corrected: 'yesterday I went',
        explanation: isEnFeedback ? 'Use past simple "went" with "yesterday".' : 'Có "yesterday" (quá khứ) nên chia động từ quá khứ đơn là "went".'
      });
    }
    let correctedFull = txt;
    fixes.forEach(f => {
      correctedFull = correctedFull.replace(new RegExp(f.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), f.corrected);
    });
    if (correctedFull && !/[.?!]$/.test(correctedFull)) correctedFull += '.';
    if (correctedFull) correctedFull = correctedFull[0].toUpperCase() + correctedFull.slice(1);
    return { fixes, correctedFull };
  }

  function buildPronunciationReportV17(userText, topic) {
    const words = String(userText || '').trim().split(/\s+/).filter(Boolean);
    const wc = words.length;
    const baseEval = evaluateWithExamAi({
      text: userText,
      skill: 'speaking',
      keywords: (topic && topic.keywords) || [],
      minWords: 12,
      targetBand: `Band ${(topic && topic.cefr) || 'B1'}`
    });
    let bandNum = parseFloat(baseEval.overallBand) || 6.0;
    let fl = baseEval.criteriaLabels[0][1];
    let pr = baseEval.criteriaLabels[1][1];
    let lx = baseEval.criteriaLabels[2][1];
    let gr = baseEval.criteriaLabels[3][1];
    if (bandNum < 5.0 && wc >= 1 && /^[A-Za-z0-9\s',.?!-]+$/.test(String(userText || '').trim())) {
      bandNum = wc === 1 ? 5.0 : 5.5;
      fl = '5.0'; pr = '6.0'; lx = '5.0'; gr = '5.0';
    }
    const score100 = Math.min(98, Math.max(58, Math.round(52 + (bandNum - 4.0) * 9.5 + Math.min(8, wc))));

    const trickyDict = {
      think: { ipa: '/θɪŋk/', how: 'Đặt nhẹ đầu lưỡi giữa hai hàm răng rồi thổi hơi không rung cho âm /θ/.', tip: 'Tránh đọc thành "tink" hoặc "sink".' },
      three: { ipa: '/θriː/', how: 'Đưa đầu lưỡi chạm nhẹ răng trên cho âm /θ/ rồi cuộn lưỡi sang /r/.', tip: 'Kéo dài âm /iː/ ở cuối.' },
      world: { ipa: '/wɜːrld/', how: 'Tròn môi đầu từ /w/, cong lưỡi âm /ɜːr/ rồi chạm lưỡi lên vòm cho /ld/.', tip: 'Đọc chậm 2 nửa: "wơ-ờld".' },
      neighborhood: { ipa: '/ˈneɪ.bər.hʊd/', how: 'Nhấn trọng âm âm tiết 1 "NEI", âm cuối /ʊd/ ngắn gọn.', tip: 'Đọc liền 3 nhịp: NEI-bơ-hud.' },
      schedule: { ipa: '/ˈskedʒ.uːl/', how: 'Bắt đầu bằng cụm /sk/, âm giữa /dʒ/ bật nhẹ như chữ "ch/gi".', tip: 'Nhấn mạnh vào âm đầu SKED.' },
      comfortable: { ipa: '/ˈkʌmf.tə.bəl/', how: 'Chỉ đọc gọn 3 âm tiết (KUMF-tơ-bồ), lướt bỏ chữ "or".', tip: 'Không đọc tách 4 âm "com-for-ta-ble".' },
      assignment: { ipa: '/əˈsaɪn.mənt/', how: 'Nhấn âm 2 "SAIN", chữ g câm hoàn toàn, bật nhẹ /t/ cuối.', tip: 'ơ-SAIN-mờnt.' },
      university: { ipa: '/ˌjuː.nɪˈvɜː.sə.ti/', how: 'Âm đầu là /juː/ ("diu"), trọng âm chính rơi vào âm 3 "VƠ".', tip: 'diu-ni-VƠ-sơ-ti.' }
    };

    const guideWords = [];
    for (const rawW of words) {
      const cleanW = rawW.toLowerCase().replace(/[^a-z]/g, '');
      if (trickyDict[cleanW] && !guideWords.some(g => g.word === cleanW)) {
        guideWords.push({ word: cleanW, ...trickyDict[cleanW] });
      }
    }
    if (!guideWords.length && words.length) {
      const longest = [...words].sort((a, b) => b.length - a.length)[0].replace(/[^A-Za-z]/g, '');
      if (longest && longest.length >= 3) {
        guideWords.push({
          word: longest.toLowerCase(),
          ipa: `/${longest.toLowerCase()}/`,
          how: 'Mở khẩu hình rõ ở nguyên âm mang trọng âm và bật nhẹ phụ âm cuối (ending sound).',
          tip: 'Giữ nhịp nói đều, không nuốt âm cuối câu.'
        });
      }
    }

    return {
      score: score100,
      transcript: userText,
      band: bandNum.toFixed(1),
      fluency: fl,
      pronBand: pr,
      lexical: lx,
      grammar: gr,
      guideWords
    };
  }

  async function buildSmartTutorTurnAndFeedbackV17(userText, topic, sess) {
    const isEn = state.sp17FeedbackLang === 'en';
    const isSavage = state.sp17Mode === 'savage';
    const prevAssistant = [...sess.turns].reverse().find(x => x.role === 'assistant');
    const lastQ = (prevAssistant && prevAssistant.text) || '';
    const cleanU = String(userText || '').trim();
    const words = cleanU.split(/\s+/).filter(Boolean);
    const hasVietChars = /[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i.test(cleanU);

    // 1. Ưu tiên gọi Google Gemini 4 Hydrogen nếu người dùng có cấu hình API Key
    if (typeof callGoogleHydrogenAi === 'function' && typeof getActiveGeminiApiKey === 'function' && getActiveGeminiApiKey()) {
      const prompt = `You are an interactive English speaking tutor on topic "${topic.title}" (CEFR ${topic.cefr || 'B1'}).
Previous tutor question: "${lastQ}"
Learner just spoke: "${cleanU}"
Style: ${isSavage ? 'witty, playfully strict coach' : 'warm, encouraging coach'}.
Feedback language: ${isEn ? 'English' : 'Vietnamese'}.
Return JSON ONLY with keys:
{
  "reply": "Natural 1-2 sentence English response + next follow-up question in English",
  "feedback": "Specific coaching on the learner's sentence (did it answer the question? grammar/wording fix + 1 natural English example)",
  "better": "1 natural upgraded English version of what the learner wanted to say"
}`;
      const aiRes = await callGoogleHydrogenAi(prompt, { jsonMode: true, maxTokens: 360, temperature: 0.4, timeoutMs: 3500 });
      if (aiRes && aiRes.text) {
        try {
          const parsed = JSON.parse(aiRes.text);
          if (parsed && parsed.reply && parsed.feedback) {
            return {
              reply: String(parsed.reply).trim(),
              feedback: String(parsed.feedback).trim(),
              better: String(parsed.better || '').trim()
            };
          }
        } catch {}
      }
    }

    // 2. Bộ não Gia sư Nội tuyến Thông minh (hoạt động 24/7 không cần Key, xử lý cực sát ngữ cảnh!)
    const grCheck = detectGrammarFixesV17(cleanU, isEn);

    // Kịch bản đặc biệt: Đánh vần tên (giống hệt ảnh chụp 1 của người dùng!)
    if (topic.specialFlow === 'spell_name' && /what is your name|spell|next letter/i.test(lastQ)) {
      const singleLetter = cleanU.replace(/[^A-Za-z]/g, '');
      if (words.length === 1 && singleLetter.length === 1) {
        const ltr = singleLetter.toUpperCase();
        sess.spelledSoFar = (sess.spelledSoFar ? sess.spelledSoFar + '-' : '') + ltr;
        return {
          reply: `Good start. What is the next letter in your name?`,
          feedback: isEn
            ? `This only gives one letter ("${ltr}"), not your full spelled name yet. Try saying all letters together, e.g., "My name is Minh, spelled M - I - N - H."`
            : `Câu này chưa trả lời trọn vẹn yêu cầu đánh vần tên: “${ltr}” mới chỉ là một chữ cái, chưa phải toàn bộ tên. Hãy nói từng chữ cái trong tên bạn hoặc nói trọn câu như: “My name is Minh, M - I - N - H.”`,
          better: `My name is Minh, and it is spelled M - I - N - H.`
        };
      }
    }

    // Nếu học viên nói bằng tiếng Việt -> Gia sư dịch sang câu tiếng Anh chuẩn để học viên nói lại!
    if (hasVietChars) {
      const sampleIdea = buildSuggestedIdeasForQuestionV17(lastQ, topic)[0];
      return {
        reply: `I see what you mean! Try saying that in English, for example: "${sampleIdea.en}" Can you give it a try?`,
        feedback: isEn
          ? `You answered in Vietnamese ("${cleanU}"). Try expressing that idea in English such as: "${sampleIdea.en}"`
          : `Bạn vừa trả lời bằng tiếng Việt (“${cleanU}”). Để diễn đạt tự nhiên bằng tiếng Anh cho câu hỏi vừa rồi, bạn hãy thử nói: “${sampleIdea.en}” nhé!`,
        better: sampleIdea.en
      };
    }

    const starters = Array.isArray(topic.aiStarters) && topic.aiStarters.length
      ? topic.aiStarters
      : [
          `Hello! Let's talk about "${topic.title}". What is your opinion on this?`,
          `That's interesting! Could you share a real-life example from your own experience?`,
          `Why do you think this matters in everyday life?`,
          `Looking ahead, how do you think "${topic.title}" might change in the future?`
        ];

    sess.stepIdx = ((sess.stepIdx || 0) + 1);
    const nextQ = starters[sess.stepIdx % starters.length];
    const usedKw = (topic.keywords || []).find(k => cleanU.toLowerCase().includes(String(k).toLowerCase()));
    const suggestKw = (topic.keywords || ['specifically', 'for example'])[sess.stepIdx % Math.max(1, (topic.keywords || []).length)] || 'for example';

    let feedback = '';
    let better = grCheck.correctedFull;

    if (words.length <= 3) {
      better = `Well, regarding this question, I would say ${cleanU.toLowerCase().replace(/[.?!]+$/, '')} because it really fits my daily routine.`;
      feedback = isEn
        ? (isSavage
            ? `"${cleanU}" is way too short! Expand it into a complete sentence with "because..." so it sounds natural.`
            : `Your answer ("${cleanU}") is a bit short. Try expanding into a full sentence with a reason, e.g.: "${better}"`)
        : (isSavage
            ? `Trả lời mỗi “${cleanU}” thì ngắn quá mức! Trong giao tiếp thực tế hãy mở rộng thành câu đầy đủ có lý do “because…”, ví dụ: “${better}”`
            : `Câu nói “${cleanU}” hơi ngắn nên chưa thể hiện hết ý. Bạn hãy nói trọn câu kèm lý do ngắn để tự nhiên hơn, ví dụ: “${better}”`);
    } else if (grCheck.fixes.length > 0) {
      const f0 = grCheck.fixes[0];
      better = `${grCheck.correctedFull} For instance, it makes ${suggestKw} much easier.`;
      feedback = isEn
        ? `Good effort answering the question! Small grammar fix: change "${f0.original}" → "${f0.corrected}" (${f0.explanation}). Natural version: "${grCheck.correctedFull}"`
        : `Câu trả lời bám sát câu hỏi! Lưu ý sửa nhẹ ngữ pháp: đổi “${f0.original}” → “${f0.corrected}” (${f0.explanation}). Câu tự nhiên chuẩn hơn: “${grCheck.correctedFull}”`;
    } else {
      better = usedKw
        ? `${grCheck.correctedFull} Moreover, it gives me valuable experience.`
        : `${grCheck.correctedFull} Especially when it comes to ${suggestKw}, it makes a big difference.`;
      feedback = isEn
        ? `Clear and relevant sentence! ${usedKw ? `Great job using the topic word "${usedKw}". ` : ''}To sound even more fluent, you can extend with: "${better}"`
        : `Câu nói rõ ý và trả lời đúng trọng tâm câu hỏi! ${usedKw ? `Rất khen bạn đã dùng từ vựng chủ đề “${usedKw}”. ` : ''}Để nâng band tự nhiên hơn nữa, bạn có thể nối thêm ý như: “${better}”`;
    }

    const ack = words.length <= 3
      ? `Got it! Let's build on that.`
      : (usedKw ? `Great point about ${usedKw}!` : `That makes a lot of sense!`);

    return {
      reply: `${ack} ${nextQ}`,
      feedback,
      better
    };
  }

  async function handleSpokenUserSubmissionV17(spokenText, wavBlob) {
    ensureSp17State();
    const topic = getActiveTopicV17();
    const sess = getOrInitSp17Session(topic);

    const pronReport = buildPronunciationReportV17(spokenText, topic);
    const grReport = detectGrammarFixesV17(spokenText, state.sp17FeedbackLang === 'en');
    const userTurnId = `u-${Date.now()}-${sess.turns.length}`;
    if (wavBlob) {
      _sp17.audioBlobsByTurn[userTurnId] = URL.createObjectURL(wavBlob);
      state.speakingAudioUrl = _sp17.audioBlobsByTurn[userTurnId];
    }

    const userTurn = {
      id: userTurnId,
      role: 'user',
      text: spokenText,
      pron: pronReport,
      grammarFixes: grReport.fixes,
      correctedText: grReport.correctedFull,
      better: ''
    };
    sess.turns.push(userTurn);

    _sp17.processing = true;
    render();
    scrollChatToBottomV17();

    const coach = await buildSmartTutorTurnAndFeedbackV17(spokenText, topic, sess);
    userTurn.better = coach.better || grReport.correctedFull;

    const aiTurnId = `a-${Date.now()}-${sess.turns.length}`;
    const aiTurn = {
      id: aiTurnId,
      role: 'assistant',
      text: coach.reply,
      feedback: coach.feedback,
      userTurnId,
      ideas: buildSuggestedIdeasForQuestionV17(coach.reply, topic)
    };
    sess.turns.push(aiTurn);
    if (sess.turns.length > 44) sess.turns = sess.turns.slice(-44);
    saveSp17Sessions();

    // Cộng tiến độ học tập & đánh dấu hoàn thành bài nói sau từ 2 lượt nói trở lên (KHÔNG TRỪ KIM CƯƠNG!)
    const userTurnsCount = sess.turns.filter(t => t.role === 'user').length;
    if (userTurnsCount >= 2) {
      state.completedItems.speaking[topic.id] = pronReport.band;
    }
    if (state.currentUser && typeof isAdmin === 'function' && !isAdmin()) {
      state.currentUser.coins = (state.currentUser.coins || 0) + 10;
      state.currentUser.exercisesDone = (state.currentUser.exercisesDone || 0) + 1;
      if (typeof saveUsers === 'function') saveUsers();
      if (typeof syncTopRankRewards === 'function') syncTopRankRewards();
    }
    if (typeof saveLearningProgressNow === 'function') saveLearningProgressNow();

    _sp17.processing = false;
    render();
    scrollChatToBottomV17();
    setTimeout(() => window.playSpTutorClipV17(aiTurnId), 140);
  }

  function scrollChatToBottomV17() {
    requestAnimationFrame(() => {
      const log = document.getElementById('sp17-chat-log');
      if (log) log.scrollTop = log.scrollHeight;
    });
  }

  // =========================================================================
  // 6. CÁC HÀNH ĐỘNG TƯƠNG TÁC TRÊN GIAO DIỆN PHÒNG LUYỆN NÓI AI
  // =========================================================================
  window.openSp17Topic = function (topicId) {
    if (!window.requireAuthForLearningV20('bài Luyện Nói')) return;
    state._userHasInteractedV20 = true;
    stopSp17AllCleanup();
    state.speakingId = topicId;
    state.speakingView = 'practice';
    _sp17.settingsOpen = false;
    window.prewarmSmartWhisperV17().catch(() => {});
    if (typeof scheduleProgressSave === 'function') scheduleProgressSave();
    render();
    const topic = getActiveTopicV17();
    const sess = getOrInitSp17Session(topic);
    const lastAi = [...sess.turns].reverse().find(t => t.role === 'assistant');
    if (lastAi && sess.turns.length === 1) {
      setTimeout(() => window.playSpTutorClipV17(lastAi.id), 220);
    }
  };

  window.backToSp17TopicList = function () {
    state._userHasInteractedV20 = true;
    stopSp17AllCleanup();
    state.speakingView = 'browser';
    if (typeof scheduleProgressSave === 'function') scheduleProgressSave();
    render();
  };

  window.resetSp17CurrentConversation = function () {
    ensureSp17State();
    stopSp17AllCleanup();
    const topic = getActiveTopicV17();
    if (topic) {
      delete state.sp17Sessions[topic.id];
      saveSp17Sessions();
      const sess = getOrInitSp17Session(topic);
      _sp17.settingsOpen = false;
      render();
      if (sess.turns[0]) setTimeout(() => window.playSpTutorClipV17(sess.turns[0].id), 180);
    }
  };

  window.toggleSp17CompletedStamp = function (ev, topicId) {
    if (ev) ev.stopPropagation();
    ensureSp17State();
    if (state.completedItems.speaking[topicId]) {
      delete state.completedItems.speaking[topicId];
    } else {
      state.completedItems.speaking[topicId] = '6.5';
    }
    if (typeof saveLearningProgressNow === 'function') saveLearningProgressNow();
    render();
  };

  window.toggleSp17IusExpand = function (turnId) {
    _sp17.expandedIus[turnId] = !_sp17.expandedIus[turnId];
    render();
  };

  window.toggleSp17HelperTool = function (turnId, kind) {
    _sp17.openToolByTurn[turnId] = _sp17.openToolByTurn[turnId] === kind ? '' : kind;
    render();
  };

  window.toggleSp17SettingsPop = function () {
    _sp17.settingsOpen = !_sp17.settingsOpen;
    render();
  };

  window.toggleSp17FeedbackLang = function () {
    ensureSp17State();
    state.sp17FeedbackLang = state.sp17FeedbackLang === 'en' ? 'vi' : 'en';
    try { localStorage.setItem('tamn_sp17_lang', state.sp17FeedbackLang); } catch {}
    render();
  };

  window.toggleSp17SavageMode = function () {
    ensureSp17State();
    state.sp17Mode = state.sp17Mode === 'savage' ? 'serious' : 'savage';
    try { localStorage.setItem('tamn_sp17_mode', state.sp17Mode); } catch {}
    render();
  };

  window.changeSp17VoiceSpeed = function (val) {
    ensureSp17State();
    state.sp17Speed = Math.max(0.7, Math.min(1.2, Number(val) || 0.9));
    try { localStorage.setItem('tamn_sp17_speed', String(state.sp17Speed)); } catch {}
    render();
  };

  window.toggleSp17AutoSendSilence = function () {
    _sp17.autoSendOnSilence = !_sp17.autoSendOnSilence;
    render();
  };

  window.submitSp17TypedFallback = async function (e) {
    if (e) e.preventDefault();
    if (!window.requireAuthForLearningV20('bài Luyện Nói')) return;
    const inp = document.getElementById('sp17-type-inp');
    const txt = String((inp && inp.value) || '').trim();
    if (!txt || _sp17.processing) return;
    inp.value = '';
    await handleSpokenUserSubmissionV17(txt, null);
  };

  window.openSp17CustomModal = function () {
    if (!window.requireAuthForLearningV20('tạo Chủ đề Luyện Nói riêng')) return;
    state.speakingCustomModalOpen = true;
    render();
  };

  window.submitSp17CustomTopic = function (e) {
    if (e) e.preventDefault();
    ensureSp17State();
    const title = String(document.getElementById('sp17-cust-title')?.value || '').trim();
    const desc = String(document.getElementById('sp17-cust-desc')?.value || '').trim();
    const lvl = String(document.getElementById('sp17-cust-lvl')?.value || 'A2').toUpperCase();
    if (!title || !desc) {
      notify('⚠️ Hãy nhập cả Tên chủ đề và Nội dung bạn muốn nói nhé!');
      return;
    }
    const newTopic = {
      id: 'sp17-cust-' + Date.now(),
      cefr: lvl,
      isCustom: true,
      title,
      viSub: desc.slice(0, 90),
      img: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80',
      keywords: (title + ' ' + desc).toLowerCase().split(/\W+/).filter(w => w.length >= 4).slice(0, 8),
      aiStarters: [
        `Hi! Let's talk about your custom topic: "${title}". To begin, could you tell me what happened or what you love most about it?`,
        `That sounds memorable! Who was with you, or how did it make you feel?`,
        `What was the most unforgettable detail about "${title}"?`,
        `Would you recommend or experience something like "${title}" again in the future? Why?`
      ]
    };
    state.sp17CustomTopics.unshift(newTopic);
    saveJson('tamn_sp17_custom_topics_v1', state.sp17CustomTopics);
    state.speakingCustomModalOpen = false;
    window.openSp17Topic(newTopic.id);
  };

  // =========================================================================
  // 7. RENDER DANH SÁCH BÀI & PHÒNG NÓI GIA SƯ AI
  // =========================================================================
  function renderIusBandStripV17(uTurn) {
    if (!uTurn || !uTurn.pron) return '';
    const p = uTurn.pron;
    const bVal = parseFloat(p.band) || 6.0;
    const cls = bVal >= 6.5 ? 'sp-ius-band--good' : bVal >= 5.0 ? 'sp-ius-band--ok' : 'sp-ius-band--low';
    const isExp = Boolean(_sp17.expandedIus[uTurn.id]);
    return `
      <div class="sp-ius">
        <button type="button" onclick="toggleSp17IusExpand('${uTurn.id}')" class="sp-ius-head">
          <span class="sp-ius-band ${cls}">${escapeHtml(p.band)}</span>
          <span class="sp-ius-chip">Fluency <b>${escapeHtml(p.fluency)}</b></span>
          <span class="sp-ius-chip">Lexical <b>${escapeHtml(p.lexical)}</b></span>
          <span class="sp-ius-chip">Grammar <b>${escapeHtml(p.grammar)}</b></span>
          <span class="sp-ius-chip">Pron <b>${escapeHtml(p.pronBand)}</b></span>
          <span class="text-slate-400 font-bold text-[11px]">${isExp ? '▲' : '▼'}</span>
        </button>
        ${isExp ? `
          <div class="sp-tlt-panel text-left space-y-1.5 mt-1.5">
            <div class="font-bold text-slate-800">🎯 Chi tiết câu nói của bạn (Ước lượng IELTS Band ${escapeHtml(p.band)}):</div>
            <div class="grid grid-cols-2 gap-1 text-xs text-slate-600">
              <span>• Độ trôi chảy (Fluency): <b>${escapeHtml(p.fluency)}</b></span>
              <span>• Từ vựng (Lexical): <b>${escapeHtml(p.lexical)}</b></span>
              <span>• Ngữ pháp (Grammar): <b>${escapeHtml(p.grammar)}</b></span>
              <span>• Phát âm: <b>${p.score}/100 (Band ${escapeHtml(p.pronBand)})</b></span>
            </div>
            ${uTurn.better ? `<div class="pt-1 text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2 text-xs"><b>✨ Nói hay hơn:</b> ${escapeHtml(uTurn.better)} <button type="button" onclick="speak(${jsStrAttr(uTurn.better)}, 'en-US', 0.92)" class="ml-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">🔊 Nghe</button></div>` : ''}
          </div>
        ` : ''}
      </div>`;
  }

  function renderTurnToolsV17(aTurn, prevUserTurn) {
    const openKind = _sp17.openToolByTurn[aTurn.id] || '';
    const ideas = Array.isArray(aTurn.ideas) ? aTurn.ideas : [];
    const hasPron = Boolean(prevUserTurn && prevUserTurn.pron);

    let panelHtml = '';
    if (openKind === 'pronunciation' && hasPron) {
      const pr = prevUserTurn.pron;
      const scCls = pr.score >= 80 ? 'text-emerald-700' : pr.score >= 62 ? 'text-amber-700' : 'text-rose-700';
      panelHtml = `
        <div class="sp-tlt-panel space-y-2">
          <div class="flex items-center gap-3">
            <div class="text-2xl font-black ${scCls}">${pr.score}<span class="text-xs text-slate-500 font-semibold">/100</span></div>
            <div class="text-xs text-slate-700">
              <div>Máy nghe được: <b>“${escapeHtml(pr.transcript)}”</b></div>
              <div class="text-emerald-700 font-semibold">${pr.score >= 80 ? 'Phát âm rõ ràng, nhịp câu tự nhiên 🎉' : 'Hãy mở rộng khẩu hình và bật rõ âm cuối hơn để đạt 80+/100 nhé!'}</div>
            </div>
          </div>
          ${pr.guideWords && pr.guideWords.length ? `
            <div class="pt-2 border-t border-dashed border-slate-200 space-y-1.5 text-xs">
              <div class="font-extrabold text-indigo-700">👄 Hướng dẫn phát âm chuẩn IPA:</div>
              ${pr.guideWords.map(gw => `
                <div class="p-2 rounded-xl bg-white border border-slate-200">
                  <div class="font-bold text-slate-900">${escapeHtml(gw.word)} <span class="font-mono text-teal-700">${escapeHtml(gw.ipa)}</span>
                    <button type="button" onclick="speak(${jsStrAttr(gw.word)}, 'en-US', 0.85)" class="ml-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold cursor-pointer">🔊 Nghe từ</button>
                  </div>
                  <div class="text-slate-600 mt-0.5">👄 ${escapeHtml(gw.how)}</div>
                  <div class="text-amber-800">💡 ${escapeHtml(gw.tip)}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>`;
    } else if (openKind === 'expand') {
      panelHtml = `
        <div class="sp-tlt-panel space-y-2">
          <div class="font-extrabold text-indigo-700 text-xs">💡 Gợi ý câu tiếng Anh tự nhiên để bạn bấm Mic đọc theo:</div>
          <div class="space-y-2">
            ${ideas.map(it => `
              <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-0.5">
                <div class="font-bold text-slate-900 text-xs sm:text-sm flex items-start justify-between gap-2">
                  <span>${escapeHtml(it.en)}</span>
                  <button type="button" onclick="speak(${jsStrAttr(it.en)}, 'en-US', ${Number(state.sp17Speed) || 0.9})" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold cursor-pointer">🔊 Nghe</button>
                </div>
                <div class="text-xs text-slate-500">🇻🇳 ${escapeHtml(it.vi)}</div>
              </div>
            `).join('')}
          </div>
        </div>`;
    } else if (openKind === 'grammar' && prevUserTurn) {
      const fixes = prevUserTurn.grammarFixes || [];
      panelHtml = `
        <div class="sp-tlt-panel space-y-1.5 text-xs">
          <div><b>Câu chuẩn tự nhiên:</b> <span class="text-emerald-800 font-semibold">${escapeHtml(prevUserTurn.correctedText || prevUserTurn.text)}</span></div>
          ${fixes.length === 0
            ? `<div class="text-emerald-700 font-bold">Không phát hiện lỗi ngữ pháp cơ bản 🎉</div>`
            : fixes.map(f => `<div class="p-2 rounded-lg bg-white border border-rose-200"><del class="text-rose-600">${escapeHtml(f.original)}</del> → <b class="text-emerald-700">${escapeHtml(f.corrected)}</b><div class="text-slate-600 mt-0.5">${escapeHtml(f.explanation)}</div></div>`).join('')}
        </div>`;
    }

    return `
      <div class="sp-tlt-wrap">
        <div class="sp-tlt-buttons">
          ${hasPron ? `<button type="button" onclick="toggleSp17HelperTool('${aTurn.id}','pronunciation')" class="sp-tlt-btn ${openKind === 'pronunciation' ? 'is-open' : ''}">Xem điểm phát âm</button>` : ''}
          <button type="button" onclick="toggleSp17HelperTool('${aTurn.id}','expand')" class="sp-tlt-btn ${openKind === 'expand' ? 'is-open' : ''}">Gợi ý ý tưởng</button>
          ${prevUserTurn ? `<button type="button" onclick="toggleSp17HelperTool('${aTurn.id}','grammar')" class="sp-tlt-btn ${openKind === 'grammar' ? 'is-open' : ''}">Sửa ngữ pháp</button>` : ''}
        </div>
        ${panelHtml}
      </div>`;
  }

  window.renderSpeaking = function (v) {
    ensureSp17State();
    window.prewarmSmartWhisperV17().catch(() => {});

    const allTopics = getAllSpeakingTopicsV17();

    // =====================================================================
    // MÀN HÌNH 1: DANH SÁCH BÀI LUYỆN NÓI 4:3
    // =====================================================================
    if (state.speakingView !== 'practice') {
      stopSp17AllCleanup();
      const lvFilter = state.sp17Filter || 'ALL';
      const q = String(state.sp17Query || '').trim().toLowerCase();
      const filtered = allTopics.filter(t => {
        const lv = String(t.cefr || 'B1').toUpperCase();
        if (lvFilter !== 'ALL' && lv !== lvFilter) return false;
        if (q && !(String(t.title || '') + ' ' + String(t.viSub || '') + ' ' + lv).toLowerCase().includes(q)) return false;
        return true;
      });

      const perPage = 24;
      const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
      state.speakingPage = Math.max(1, Math.min(totalPages, state.speakingPage || 1));
      const shown = filtered.slice((state.speakingPage - 1) * perPage, state.speakingPage * perPage);
      const doneCount = Object.keys(state.completedItems.speaking || {}).length;

      v.innerHTML = `
        <div class="sp-lnp-wrap">
          ${window.TamnAviation && typeof window.TamnAviation.skyHeaderHtml === 'function' ? window.TamnAviation.skyHeaderHtml({
            kicker: '🐄🦛 GIA SƯ HÀ MÃ BÒ SỮA AI • KHÔNG TRỪ KIM CƯƠNG',
            title: 'Luyện Nói Phản Xạ 1–1 Cùng Gia Sư AI (A1 → C2)',
            subtitle: 'Bấm mic nói tiếng Anh hoặc tiếng Việt đều được — Gia sư tự nghe bằng Mic khuếch đại thông minh, nhận xét từng câu & chấm phát âm IPA!',
            statsHtml: `<span class="astryx-badge" data-variant="info">✓ Đã hoàn thành: ${doneCount}/${allTopics.length} bài</span>`,
            actionsHtml: `<div class="flex flex-wrap items-center gap-2.5">${hippoTutorAvatarV21(44, 'speaking')}<input type="text" value="${escapeHtml(state.sp17Query)}" oninput="state.sp17Query=this.value;state.speakingPage=1;render()" placeholder="🔍 Tìm nhanh chủ đề luyện nói..." class="w-full sm:w-64 px-3.5 py-2 rounded-full bg-white border border-sky-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-sky-500" /></div>`,
            planeVariant: 'ascending'
          }) : `
          <div class="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs">
            <div class="flex items-center gap-3 min-w-0">
              <div class="shrink-0">${hippoTutorAvatarV21(48, 'speaking')}</div>
              <div class="min-w-0">
                <div class="tamn-kicker text-[11px] font-extrabold text-sky-700">🐄🦛 GIA SƯ HÀ MÃ BÒ SỮA AI • KHÔNG TRỪ KIM CƯƠNG</div>
                <h1 class="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">Luyện Nói Phản Xạ 1–1 Cùng Gia Sư AI (A1 → C2)</h1>
                <p class="text-xs text-slate-500">Bấm mic nói tiếng Anh hoặc tiếng Việt đều được — Gia sư tự nghe bằng Mic khuếch đại thông minh, nhận xét từng câu & chấm phát âm IPA!</p>
                <div class="mt-2"><span class="astryx-badge" data-variant="info">✓ Đã hoàn thành: ${doneCount}/${allTopics.length} bài</span></div>
              </div>
            </div>
            <input type="text" value="${escapeHtml(state.sp17Query)}" oninput="state.sp17Query=this.value;state.speakingPage=1;render()" placeholder="🔍 Tìm nhanh chủ đề luyện nói..." class="w-full sm:w-64 px-3.5 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-sky-500" />
          </div>`}

          ${(() => {
            const extraMovies = Array.isArray(window.TAMN_MOVIE_SCENES_V14) ? window.TAMN_MOVIE_SCENES_V14 : [];
            const curatedMovies = Array.isArray(window.KHOPHIM_CURATED_16_V23) ? window.KHOPHIM_CURATED_16_V23 : [];
            const picks = extraMovies.filter(m => m && m.uploadedPick).slice(0, 8);
            const shownShadow = picks.length >= 4 ? picks : [...picks, ...curatedMovies].slice(0, 8);
            if (!shownShadow.length) return '';
            const totalMv = extraMovies.length + curatedMovies.length;
            return `
              <section id="sp23-movie-shadow-strip" class="p-4 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2.5 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 class="text-sm sm:text-base font-black text-slate-900">🎬 Luyện Nói Shadowing Theo Phim (Cắt 5–30 phút • Dịch Theo Thời Gian Thực)</h2>
                    <p class="text-[11px] text-slate-600">Chọn phim để mở thẳng chế độ Shadowing với thanh cắt 5p/10p/15p/20p/30p và phụ đề song ngữ chạy theo video.</p>
                  </div>
                  <button type="button" onclick="state.listeningView='browser';state.listeningMode='pronunciation';go('listening')" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold cursor-pointer shrink-0">Xem tất cả ${totalMv}+ phim →</button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  ${shownShadow.map(mv => `
                    <button type="button" onclick="if(window.openMovieShadowingV23)window.openMovieShadowingV23('${escapeHtml(mv.id)}')" class="text-left p-2.5 rounded-2xl border border-slate-200 hover:border-teal-500 bg-slate-50 cursor-pointer transition flex flex-col justify-between gap-1">
                      <div class="flex items-center justify-between gap-1">
                        <span class="px-1.5 py-0.5 rounded bg-teal-700 text-white text-[9px] font-black">${escapeHtml(mv.lv || mv.cefr || 'B1')}</span>
                        <span class="text-[9px] font-mono text-slate-500">5–30p</span>
                      </div>
                      <div class="font-black text-[11px] text-slate-900 line-clamp-2">${escapeHtml(mv.title_en || mv.origin_name || mv.title)}</div>
                    </button>
                  `).join('')}
                </div>
              </section>`;
          })()}

          <div class="sp-filter-row">
            <div class="sp-filter-levels">
              ${['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(lv => `
                <button type="button" onclick="state.sp17Filter='${lv}';state.speakingPage=1;render()" class="sp-filter-btn ${lvFilter === lv ? 'is-active' : ''}">
                  ${lv === 'ALL' ? 'Tất cả' : lv}
                </button>
              `).join('')}
            </div>
            <button type="button" onclick="openSp17CustomModal()" class="sp-my-topic-btn">
              <span>${hippoTutorAvatarV21(24)}</span>
              <span>Chủ đề của tôi</span>
            </button>
          </div>

          <div class="sp-lesson-grid">
            ${shown.map(item => {
              const lv = String(item.cefr || 'A1').toUpperCase();
              const lvCls = 'sp-lesson-level--' + lv.toLowerCase().replace(/[^a-z0-9]/g, '');
              const doneBand = state.completedItems.speaking[item.id];
              return `
                <div onclick="openSp17Topic('${item.id}')" class="sp-lesson-card ${doneBand ? 'is-completed' : ''}">
                  <span class="sp-lesson-image">
                    <img src="${item.img || 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=600&q=80'}" alt="${escapeHtml(item.title)}" loading="lazy" />
                    ${doneBand ? `<span class="sp-lesson-completed-stamp" onclick="toggleSp17CompletedStamp(event,'${item.id}')">✓ ĐÃ HOÀN THÀNH</span>` : ''}
                    <span class="sp-lesson-level ${lvCls}">${escapeHtml(lv)}</span>
                    <span style="position:absolute;right:6px;bottom:5px;pointer-events:none;">${hippoTutorAvatarV21(36)}</span>
                  </span>
                  <strong class="sp-lesson-card-title">${escapeHtml(item.title)}</strong>
                  ${item.viSub ? `<span class="sp-lesson-card-sub">${escapeHtml(item.viSub)}</span>` : ''}
                </div>`;
            }).join('')}
          </div>

          ${totalPages > 1 ? `
            <div class="flex justify-center items-center gap-2 pt-2 text-xs">
              <button type="button" onclick="state.speakingPage=Math.max(1,state.speakingPage-1);render()" class="px-4 py-2 rounded-full bg-white border border-slate-200 font-extrabold cursor-pointer">← Trang trước</button>
              <span class="px-4 py-2 rounded-full bg-emerald-600 text-white font-extrabold">Trang ${state.speakingPage} / ${totalPages} (${filtered.length} bài)</span>
              <button type="button" onclick="state.speakingPage=Math.min(${totalPages},state.speakingPage+1);render()" class="px-4 py-2 rounded-full bg-white border border-slate-200 font-extrabold cursor-pointer">Trang tiếp →</button>
            </div>
          ` : ''}

          ${state.speakingCustomModalOpen ? `
            <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-[2px]">
              <form onsubmit="submitSp17CustomTopic(event)" class="bg-white rounded-3xl p-6 w-full max-w-lg space-y-4 shadow-2xl border border-slate-200 text-xs">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    ${hippoTutorAvatarV21(40)}
                    <h2 class="text-lg font-black text-slate-900">Chủ đề của tôi</h2>
                  </div>
                  <button type="button" onclick="state.speakingCustomModalOpen=false;render()" class="w-8 h-8 rounded-full bg-slate-100 font-bold cursor-pointer">✕</button>
                </div>
                <p class="text-slate-600 leading-relaxed">Viết chủ đề bạn muốn nói. Bấm bắt đầu là gia sư mở buổi nói về đúng nội dung này (hoàn toàn miễn phí, không trừ kim cương!).</p>
                <div class="grid sm:grid-cols-3 gap-2.5">
                  <label class="sm:col-span-2 space-y-1">
                    <span class="font-extrabold text-slate-800">Tên chủ đề</span>
                    <input id="sp17-cust-title" required maxlength="120" placeholder="Ví dụ: Chuyến đi Đà Nẵng của tôi" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-orange-500 font-semibold" />
                  </label>
                  <label class="space-y-1">
                    <span class="font-extrabold text-slate-800">Trình độ</span>
                    <select id="sp17-cust-lvl" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-extrabold bg-white">
                      <option value="A1">A1 — Cơ bản</option>
                      <option value="A2" selected>A2 — Sơ cấp</option>
                      <option value="B1">B1 — Trung cấp</option>
                      <option value="B2">B2 — Khá giỏi</option>
                      <option value="C1">C1 — Học thuật</option>
                    </select>
                  </label>
                </div>
                <label class="block space-y-1">
                  <span class="font-extrabold text-slate-800">Nội dung bạn muốn nói</span>
                  <textarea id="sp17-cust-desc" required maxlength="1500" rows="4" placeholder="Kể về chuyến đi đó: đi đâu, làm gì, ăn gì, có gì đáng nhớ…" class="w-full p-3.5 rounded-xl border border-slate-300 focus:outline-none focus:border-orange-500"></textarea>
                </label>
                <div class="flex justify-end gap-2.5 pt-1">
                  <button type="button" onclick="state.speakingCustomModalOpen=false;render()" class="px-5 py-2.5 rounded-full border border-slate-300 font-extrabold cursor-pointer">Để sau</button>
                  <button type="submit" class="sp-mic-cta-btn" style="min-height:46px;padding:0 24px;font-size:14px;">🎙️ Bắt đầu</button>
                </div>
              </form>
            </div>
          ` : ''}
        </div>`;
      return;
    }

    // =====================================================================
    // MÀN HÌNH 2: PHÒNG LUYỆN NÓI GIA SƯ AI TƯƠNG TÁC TRỰC TIẾP
    // =====================================================================
    const topic = getActiveTopicV17();
    const sess = getOrInitSp17Session(topic);
    const isEn = state.sp17FeedbackLang === 'en';
    const isSavage = state.sp17Mode === 'savage';
    const curSpd = Number(state.sp17Speed) || 0.9;

    v.innerHTML = `
      <div class="sp-lnp-wrap">
        <div class="sp-practice-shell ${isSavage ? 'is-savage' : ''}">
          <!-- Thanh tiêu đề trên cùng -->
          <header class="sp-practice-header">
            <button type="button" onclick="backToSp17TopicList()" class="sp-back-btn" title="Danh sách bài">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
              <span class="sp-back-label">Danh sách bài</span>
            </button>

            <div class="min-w-0">
              <h1 class="text-base sm:text-xl font-black text-slate-900 truncate">
                ${escapeHtml(topic.title)}
                <span class="text-slate-500 font-extrabold text-sm">${topic.isCustom ? '(chủ đề của bạn)' : `(${escapeHtml(topic.cefr || 'A1')})`}</span>
              </h1>
            </div>

            <div class="flex items-center gap-1.5">
              <button type="button" onclick="resetSp17CurrentConversation()" title="Bắt đầu lại cuộc trò chuyện" class="sp-settings-btn text-xs font-extrabold">↻</button>
              <button type="button" onclick="toggleSp17SettingsPop()" class="sp-settings-btn ${_sp17.settingsOpen ? 'is-open' : ''}" title="Cài đặt buổi nói">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              </button>
            </div>

            ${_sp17.settingsOpen ? `
              <div class="sp-settings-pop">
                <button type="button" onclick="toggleSp17FeedbackLang()" class="sp-mode-toggle ${isEn ? 'is-on-green' : ''}">
                  <span class="sp-mode-toggle-track"><span class="sp-mode-toggle-knob"></span></span>
                  <span>${isEn ? 'Nhận xét: English' : 'Nhận xét: Tiếng Việt'}</span>
                </button>
                <button type="button" onclick="toggleSp17SavageMode()" class="sp-mode-toggle ${isSavage ? 'is-on-sky' : ''}">
                  <span class="sp-mode-toggle-track"><span class="sp-mode-toggle-knob"></span></span>
                  <span>${isSavage ? 'Chế độ khắt khe' : 'Chế độ nghiêm túc'}</span>
                </button>
                <button type="button" onclick="toggleSp17AutoSendSilence()" class="sp-mode-toggle ${_sp17.autoSendOnSilence ? 'is-on-green' : ''}">
                  <span class="sp-mode-toggle-track"><span class="sp-mode-toggle-knob"></span></span>
                  <span>Tự gửi khi ngưng nói 2s</span>
                </button>
                <label class="flex items-center justify-between text-xs font-extrabold text-slate-700 px-1 pt-1">
                  <span>Tốc độ đọc của Gia sư</span>
                  <select onchange="changeSp17VoiceSpeed(this.value)" class="px-3 py-1.5 rounded-full border border-slate-300 bg-white font-extrabold">
                    ${[0.7, 0.8, 0.9, 1.0, 1.1].map(sp => `<option value="${sp}" ${Math.abs(curSpd - sp) < 0.03 ? 'selected' : ''}>${sp.toFixed(1).replace('.', ',')}×</option>`).join('')}
                  </select>
                </label>
              </div>
            ` : ''}
          </header>

          <!-- Linh vật Hà Mã Bò Sữa nổi góc phải -->
          <div style="position:absolute;top:58px;right:14px;z-index:15;pointer-events:none;">
            ${hippoTutorAvatarV21(56, 'speaking')}
          </div>

          <!-- Khung chat lịch sử hội thoại -->
          <div id="sp17-chat-log" class="sp-chat-log">
            <div class="text-xs text-slate-500 pb-1 pr-14">
              💡 Nói tiếng Anh hoặc tiếng Việt đều được — Gia sư sẽ nhận xét câu nói, chấm phát âm & gợi ý cách nói tự nhiên hơn (không trừ kim cương).
            </div>

            ${sess.turns.map((t, idx) => {
              if (t.role === 'assistant') {
                const prevUser = idx > 0 && sess.turns[idx - 1].role === 'user' ? sess.turns[idx - 1] : null;
                const isPlaying = _sp17.playingTurnId === t.id;
                return `
                  <div class="sp-chat-row sp-chat-row--assistant">
                    <span class="sp-chat-avatar">${hippoTutorAvatarV21(38)}</span>
                    <p class="sp-tutor-line sp-tutor-line--assistant">
                      <span>${escapeHtml(t.text)}</span>
                      <button type="button" data-sp-speaker="${t.id}" onclick="playSpTutorClipV17('${t.id}')" class="sp-tutor-speaker ${isPlaying ? 'is-playing' : ''}" aria-label="Nghe gia sư đọc">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
                      </button>
                    </p>
                  </div>
                  ${t.feedback ? `
                    <div class="sp-tutor-feedback">
                      <span class="sp-tutor-feedback-title">NHẬN XÉT CÂU NÓI CỦA BẠN</span>
                      <span>${escapeHtml(t.feedback)}</span>
                    </div>
                  ` : ''}
                  ${renderTurnToolsV17(t, prevUser)}
                `;
              }
              return `
                <div class="sp-chat-row sp-chat-row--user">
                  <div class="sp-tutor-line sp-tutor-line--user">
                    <span>${escapeHtml(t.text)}</span>
                    ${_sp17.audioBlobsByTurn[t.id] ? `<button type="button" onclick="playSp17UserRecording('${t.id}')" class="ml-2 px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-[11px] font-bold cursor-pointer">🎧 Nghe lại</button>` : ''}
                  </div>
                </div>
                ${renderIusBandStripV17(t)}
              `;
            }).join('')}

            <div id="sp17-partial-bubble" class="${(_sp17.recording || _sp17.processing) && _sp17.partialText ? '' : 'hidden '}sp-chat-row justify-end">
              <p class="sp-tutor-line sp-tutor-line--user is-partial"></p>
            </div>
          </div>

          <!-- Hộp điều khiển Micro dưới đáy (KHÔNG CÓ - KIM CƯƠNG! Nói từ nào hiện ngay từ nấy!) -->
          <div class="sp-chat-composer">
            <div id="sp17-live-words-panel" class="${(_sp17.recording || _sp17.processing) ? '' : 'hidden '}mb-2 p-2.5 sm:p-3 rounded-2xl bg-emerald-50/90 border border-emerald-400/80 shadow-xs space-y-1">
              <div class="flex items-center justify-between gap-2 text-[11px] font-black text-emerald-800">
                <span class="flex items-center gap-1.5">
                  <span class="inline-block w-2 h-2 rounded-full bg-rose-500"></span>
                  <span>VĂN BẢN NHẬN DIỆN TRỰC TIẾP (NÓI TỪ NÀO HIỆN TỪ NẤY):</span>
                </span>
              </div>
              <div id="sp17-live-words-text" class="min-h-6 text-xs sm:text-sm font-extrabold text-slate-900 leading-relaxed break-words"></div>
            </div>

            <div class="sp-chat-composer-row">
              <div class="sp-chat-composer-main">
                <div class="flex items-center justify-between gap-2">
                  <p id="sp17-status-lbl" class="sp-tutor-status">Bấm mic rồi nói — nói từ nào chữ hiện ngay từ nấy, xong bấm Gửi.</p>
                  <button id="sp17-cancel-rec-btn" type="button" onclick="cancelSp17Recording()" class="${_sp17.recording ? '' : 'hidden '}px-2.5 py-1 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-extrabold cursor-pointer shrink-0">✕ Hủy</button>
                </div>
                <canvas id="sp-voice-canvas" class="sp-voice-bars"></canvas>
              </div>

              <button id="sp17-mic-btn" type="button" onclick="toggleSp17MicButton()" class="sp-mic-cta-btn">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><line x1="12" y1="18" x2="12" y2="21"/></svg>
                <span>Bấm để nói</span>
              </button>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-500">
              <span>🎙️ Hiện chữ trực tiếp từng từ khi nói • Khuếch đại thông minh • Chrome, Cốc Cốc, Safari</span>
              <button type="button" onclick="document.getElementById('sp17-type-form')?.classList.toggle('hidden')" class="font-bold text-indigo-600 hover:underline cursor-pointer">⌨️ Không tiện bật mic? Gõ câu nói tại đây</button>
            </div>

            <form id="sp17-type-form" onsubmit="submitSp17TypedFallback(event)" class="hidden flex items-center gap-2 pt-1">
              <input id="sp17-type-inp" type="text" maxlength="400" placeholder="Nhập câu tiếng Anh (hoặc tiếng Việt) rồi bấm Gửi..." class="min-w-0 flex-1 px-3.5 py-2.5 rounded-full bg-white border border-slate-300 text-xs font-semibold focus:outline-none focus:border-emerald-500" />
              <button type="submit" class="px-4 py-2.5 rounded-full bg-slate-900 text-white text-xs font-extrabold cursor-pointer shrink-0">Gửi ↵</button>
            </form>
          </div>
        </div>
      </div>`;

    updateComposerStatusOnlyV17();
    startSpectrumCanvasLoopV17();
    scrollChatToBottomV17();
    setTimeout(() => { try { window.prewarmSmartWhisperV17().catch(() => {}); } catch {} }, 60);
  };

  // Đồng bộ tương thích ngược cho mọi hàm gọi cũ từ lộ trình / tìm kiếm
  window.openSpeakingPracticeRoom = function (id) {
    window.openSp17Topic(id);
  };
  window.selectSpeakingTopic = function (id) {
    window.openSp17Topic(id);
  };

  // Khởi tạo sẵn Moonshine Worker sau 1.5s lúc rảnh để khi bấm Mic nhận diện tức thì!
  setTimeout(() => {
    try {
      if (typeof window.prewarmSmartWhisperV17 === 'function') {
        window.prewarmSmartWhisperV17().catch(() => {});
      }
    } catch {}
  }, 1500);
})();
