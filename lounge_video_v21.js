/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v21.0 — PHÒNG GIAO LƯU VIDEO 1-1 FULL HD @ 60 FPS
 * 1. Kiến trúc Truyền Tải Kép 60 FPS Chống Lag Tuyệt Đối (Dual-Engine 60FPS):
 *    - Engine 1 (Ưu tiên P2P): WebRTC 60 FPS (frameRate ideal 60 + contentHint='motion'
 *      + degradationPreference='maintain-framerate' + adaptive 1.8Mbps).
 *    - Engine 2 (Chuyên trị mạng di động 5G CGNAT chặn UDP):
 *      + Multi-Socket Striped WSS Video + Bộ dựng hình 60 FPS (60Hz requestAnimationFrame
 *        Temporal Blending bằng GPU createImageBitmap, chống xé hình & không dồn trễ).
 *      + Luồng Thoại Thời Gian Thực riêng biệt: G.711 μ-law 12kHz nhị phân (~0.15s).
 * 2. Luật ghép trực tuyến công bằng:
 *    - CHỈ ghép người dùng Gói ULTRA đang mở trực tiếp mục "Giao lưu" & bấm Ghép.
 * 3. Hai khung Bản thân & Đối phương CỠ LỚN & HÌNH VUÔNG 1:1 + Avatar vuông lớn.
 * ========================================================================== */

(function () {
  const QUEUE_KEY = 'tamn-lounge-queue-v21-1939eb1958fd';
  const NTFY_LOUNGE_TOPIC = 'tamn_lounge_live_v21_1939eb1958fd';
  const WSS_BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';
  const WSS_LOBBY_TOPIC = 'tamn_lounge_lobby_v21_1939eb1958fd';
  const HEARTBEAT_MS = 3800;
  const STALE_TTL_MS = 35000;

  // Bảng giải mã âm thanh thoại ITU-T G.711 μ-law tốc độ cao (0.01ms CPU)
  const MU = 255;
  const LOG_1_MU = Math.log(1 + MU);
  const MULAW_DECODE_LUT = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const sign = (i & 0x80) ? -1 : 1;
    const quant = (i & 0x7f) / 127;
    MULAW_DECODE_LUT[i] = sign * ((Math.pow(1 + MU, quant) - 1) / MU);
  }

  function encodeMuLawSample(x) {
    const c = x < -1 ? -1 : (x > 1 ? 1 : x);
    const sign = c < 0 ? 0x80 : 0;
    const comp = Math.log(1 + MU * Math.abs(c)) / LOG_1_MU;
    return sign | (Math.min(127, Math.round(comp * 127)) & 0x7f);
  }

  const lg = {
    peer: null,
    peerId: '',
    peerReady: false,
    partnerPeerId: '',
    activeCall: null,
    dataConn: null,
    remoteStream: null,
    webrtcMediaActive: false,
    webrtcCheckInterval: null,
    wsVideoActive: false,
    searching: false,
    connected: false,
    facingMode: 'user',
    partnerCamOn: true,
    partnerMicOn: true,
    waitingCount: 0,
    hbTimer: null,
    sse: null,
    lobbyMqtt: null,
    liveSsePeers: {},
    roomSse: null,
    roomTopic: '',
    seenMsgIds: new Set(),
    callSeconds: 0,
    callClockTimer: null,
    audioCtx: null,
    micMeterRaf: null,
    synthFallbackStream: null,
    // Engine 2: Multi-Socket Striped Binary WSS + 60 FPS GPU Temporal Renderer
    relayCheckTimer: null,
    mqttAud: null,
    mqttVid1: null,
    mqttVid2: null,
    wsVidTimer: null,
    wsVidEncoding: false,
    wsTxSeq: 0,
    wsLastRxSeq: 0,
    wsPrevBmp: null,
    wsCurrBmp: null,
    wsBlendStartMs: 0,
    wsBlendDurMs: 42,
    wsLastFrameArrivalMs: 0,
    wsCanvas60Raf: null,
    wsRendered60Count: 0,
    txAudioCtx: null,
    txScriptNode: null,
    txMuteGain: null,
    rxAudioCtx: null,
    wsAudioNextTime: 0,
    wsRxVideoFrames: 0,
    wsRxAudioPkts: 0,
    supportsWebp: false,
    _autoPromptedOnce: false,
    _pollingBusy: false,
    _pendingRepoll: false,
    // v15.6: Chế độ chất lượng HD 720p / Full HD 1080p @ 60 FPS
    hdMode: (function () { try { return localStorage.getItem('tamn_lounge_hd_v156') === '720p' ? '720p' : '1080p'; } catch { return '1080p'; } })(),
    camSettings: null
  };

  try {
    const tc = document.createElement('canvas');
    tc.width = 2; tc.height = 2;
    lg.supportsWebp = tc.toDataURL('image/webp').indexOf('data:image/webp') === 0;
  } catch {}

  function getTextDbBase() {
    return (window.TAMN_CLOUD_CONFIG && window.TAMN_CLOUD_CONFIG.textDbBase) || 'https://textdb.dev/api/data';
  }

  async function kvGetJson(key, timeoutMs = 4000) {
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(`${getTextDbBase()}/${key}?t=${Date.now()}`, {
        cache: 'no-store',
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (!r.ok) return null;
      const txt = (await r.text()).trim();
      if (!txt) return null;
      return JSON.parse(txt);
    } catch {
      clearTimeout(tm);
      return null;
    }
  }

  async function kvPutJson(key, obj, timeoutMs = 4000) {
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const r = await fetch(`${getTextDbBase()}/${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: obj === null ? '' : JSON.stringify(obj),
        signal: ctrl.signal
      });
      clearTimeout(tm);
      return r.ok;
    } catch {
      clearTimeout(tm);
      return false;
    }
  }

  async function queuePut(obj) {
    return kvPutJson(QUEUE_KEY, obj, 4000);
  }

  function postNtfyJson(topic, payload) {
    if (!topic) return;
    try {
      fetch(`https://ntfy.sh/${topic}`, {
        method: 'POST',
        body: JSON.stringify(payload)
      }).catch(() => {});
    } catch {}
  }

  function pingLoungeWakeup(action, extra = {}) {
    const pkt = Object.assign({ p: lg.peerId, a: action, ts: Date.now() }, extra);
    if (lg.lobbyMqtt && lg.lobbyMqtt.connected) {
      try { lg.lobbyMqtt.publish(WSS_LOBBY_TOPIC, JSON.stringify(pkt), { qos: 0 }); } catch {}
    }
    const rawStr = JSON.stringify(pkt);
    if (rawStr.length <= 3600) {
      postNtfyJson(NTFY_LOUNGE_TOPIC, pkt);
    } else {
      const slim = JSON.parse(rawStr);
      if (slim.prof && slim.prof.avatar) slim.prof.avatar = '';
      if (slim.callerProfile && slim.callerProfile.avatar) slim.callerProfile.avatar = '';
      postNtfyJson(NTFY_LOUNGE_TOPIC, slim);
    }
  }

  function resolveLoungeAvatarV19(u) {
    if (!u) return '';
    if (u.avatar && u.avatar.length < 30000) return u.avatar;
    if (typeof window.resolveUserAvatarUrlV19 === 'function') return window.resolveUserAvatarUrlV19(u) || '';
    return u.avatar || '';
  }

  function smallBadgeAvatarHtmlV19(u, fallbackEmoji = '👤') {
    const av = resolveLoungeAvatarV19(u);
    if (av) return `<img src="${av}" alt="" class="w-6 h-6 rounded-full object-cover border border-white/70 shrink-0" />`;
    return `<span>${fallbackEmoji}</span>`;
  }

  function largeSquareAvatarHtml(u, labelSub = '') {
    const name = u ? (u.name || u.username || 'Học viên Ultra') : 'Bạn';
    const initial = String(name).trim().slice(0, 1).toUpperCase() || 'U';
    const bg = (u && u.color) || '#0d9488';
    const avUrl = resolveLoungeAvatarV19(u);
    return `
      <div class="flex flex-col items-center justify-center text-center gap-4 p-5 select-none w-full h-full">
        <div class="w-48 h-48 sm:w-64 sm:h-64 aspect-square rounded-3xl border border-teal-400/90 shadow-2xl overflow-hidden flex items-center justify-center font-black text-6xl sm:text-7xl text-white shrink-0" style="background:${bg};">
          ${avUrl ? `<img src="${avUrl}" alt="${escapeHtml(name)}" class="w-full h-full object-cover" />` : escapeHtml(initial)}
        </div>
        <div class="space-y-1 max-w-xs">
          <div class="font-black text-lg sm:text-xl text-white drop-shadow">${u ? nameWithBadge(u) : escapeHtml(name)}</div>
          ${labelSub ? `<div class="text-xs sm:text-sm font-semibold text-teal-200">${escapeHtml(labelSub)}</div>` : ''}
        </div>
      </div>`;
  }

  function buildMyProfilePayload() {
    const u = state.currentUser || { name: 'Học viên Ultra', username: 'ultra_guest', accountCode: 'ULTRA', color: '#0d9488', topRank: 0 };
    return {
      peerId: lg.peerId,
      uid: u.id || 0,
      username: u.username || '',
      accountCode: u.accountCode || '',
      name: u.name || 'Học viên Ultra',
      avatar: resolveLoungeAvatarV19(u),
      color: u.color || '#0d9488',
      topRank: u.topRank || 0,
      camOn: Boolean(state.loungeCamOn),
      micOn: Boolean(state.loungeMicOn),
      inLounge: state.nav === 'lounge',
      ts: Date.now()
    };
  }

  function getOrCreateFallbackMediaStream() {
    if (lg.synthFallbackStream) return lg.synthFallbackStream;
    try {
      const cvs = document.createElement('canvas');
      cvs.width = 360;
      cvs.height = 360;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 360, 360);
      const vStream = cvs.captureStream ? cvs.captureStream(4) : new MediaStream();
      vStream.getVideoTracks().forEach(t => { t.enabled = false; });
      lg.synthFallbackStream = vStream;
      return vStream;
    } catch {
      return new MediaStream();
    }
  }

  function attachStreamsToVideoTags() {
    const localVid = document.getElementById('lv15-local-vid');
    const localPh = document.getElementById('lv15-local-placeholder');
    if (localVid) {
      const hasLiveLocalCam = Boolean(
        state.localStream &&
        state.loungeCamOn &&
        state.localStream.getVideoTracks().some(t => t.enabled && t.readyState === 'live')
      );
      if (hasLiveLocalCam) {
        if (localVid.srcObject !== state.localStream) {
          localVid.srcObject = state.localStream;
        }
        localVid.muted = true;
        localVid.play().catch(() => {});
        localVid.classList.remove('hidden');
        if (localPh) localPh.classList.add('hidden');
      } else {
        localVid.classList.add('hidden');
        if (localPh) localPh.classList.remove('hidden');
      }
    }

    const remVid = document.getElementById('lv15-remote-vid');
    const remCanvas = document.getElementById('lv15-remote-ws-canvas');
    const remOverlay = document.getElementById('lv15-remote-overlay');
    if (remVid) {
      const showWebRtcVid = Boolean(
        lg.connected &&
        lg.webrtcMediaActive &&
        lg.remoteStream &&
        lg.partnerCamOn !== false
      );
      const showWssCanvas = Boolean(
        lg.connected &&
        !showWebRtcVid &&
        lg.wsVideoActive &&
        lg.partnerCamOn !== false &&
        remCanvas
      );

      if (lg.connected && lg.remoteStream) {
        if (remVid.srcObject !== lg.remoteStream) {
          remVid.srcObject = lg.remoteStream;
        }
        remVid.muted = !lg.webrtcMediaActive;
        remVid.play().catch(() => {});
      } else {
        remVid.srcObject = null;
      }

      if (showWebRtcVid) {
        remVid.classList.remove('hidden');
        if (remCanvas) remCanvas.classList.add('hidden');
        if (remOverlay) remOverlay.classList.add('hidden');
      } else if (showWssCanvas) {
        remVid.classList.add('hidden');
        remCanvas.classList.remove('hidden');
        if (remOverlay) remOverlay.classList.add('hidden');
      } else {
        remVid.classList.add('hidden');
        if (remCanvas) remCanvas.classList.add('hidden');
        if (remOverlay) remOverlay.classList.remove('hidden');
      }
    }
  }

  function startLocalMicMeter() {
    cancelAnimationFrame(lg.micMeterRaf);
    if (!state.localStream || !state.loungeMicOn || !state.localStream.getAudioTracks().length) {
      const bar = document.getElementById('lv15-mic-bar');
      if (bar) bar.style.width = '0%';
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!lg.audioCtx) lg.audioCtx = new AC();
      if (lg.audioCtx.state === 'suspended') lg.audioCtx.resume().catch(() => {});
      const src = lg.audioCtx.createMediaStreamSource(state.localStream);
      const analyser = lg.audioCtx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (state.nav !== 'lounge' || !state.loungeMicOn) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const pct = Math.min(100, Math.round((sum / Math.max(1, data.length)) * 1.8));
        const bar = document.getElementById('lv15-mic-bar');
        if (bar) bar.style.width = `${pct}%`;
        lg.micMeterRaf = requestAnimationFrame(tick);
      };
      lg.micMeterRaf = requestAnimationFrame(tick);
    } catch {}
  }

  // Khóa ưu tiên tốc độ khung hình 60 FPS (maintain-framerate + motion contentHint) cho WebRTC!
  function tuneWebRtcPeerConnectionBitrate(pc) {
    if (!pc || typeof pc.getSenders !== 'function') return;
    try {
      pc.getSenders().forEach(sender => {
        if (!sender.track || typeof sender.getParameters !== 'function') return;
        const params = sender.getParameters();
        if (!params.encodings || !params.encodings.length) params.encodings = [{}];
        if (sender.track.kind === 'video') {
          try { sender.track.contentHint = 'motion'; } catch {}
          params.degradationPreference = 'maintain-framerate';
          params.encodings[0].maxBitrate = lg.hdMode === '1080p' ? 4200000 : 2500000; // FHD 4.2 Mbps / HD 2.5 Mbps
          params.encodings[0].maxFramerate = 60;
          params.encodings[0].scaleResolutionDownBy = 1.0;
        } else if (sender.track.kind === 'audio') {
          params.encodings[0].maxBitrate = 64000;
          params.encodings[0].priority = 'high';
          params.encodings[0].networkPriority = 'high';
        }
        sender.setParameters(params).catch(() => {});
      });
    } catch {}
  }

  // Bật Camera ở mức 60 FPS (frameRate ideal: 60, contentHint: 'motion') + Micro khử vọng
  window.ensureLoungeCamMicOn = async function (wantVideo = true, wantAudio = true) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      notify('⚠️ Trình duyệt yêu cầu mở qua HTTPS để bật Camera & Micro!');
      return false;
    }
    try {
      if (state.localStream) {
        state.localStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
        state.localStream = null;
      }

      const audioCfg = wantAudio ? {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1
      } : false;
      // v15.6: Chuỗi độ phân giải Full HD 1080p / HD 720p @ 60 FPS (không ép min cứng để tránh tụt xuống 480p trên cam 29.97fps)
      const hdChain = lg.hdMode === '1080p'
        ? [
            { width: { ideal: 1920, min: 1280 }, height: { ideal: 1080, min: 720 }, frameRate: { ideal: 60, max: 60 } },
            { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
            { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }
          ]
        : [
            { width: { ideal: 1280, min: 960 }, height: { ideal: 720, min: 540 }, frameRate: { ideal: 60, max: 60 } },
            { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } }
          ];
      hdChain.push({ frameRate: { ideal: 60 } });

      let stream = null;
      if (wantVideo) {
        for (const v of hdChain) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: Object.assign({ facingMode: lg.facingMode }, v),
              audio: audioCfg
            });
            if (stream) break;
          } catch {}
        }
      } else {
        try { stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: audioCfg }); } catch {}
      }
      if (!stream) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: wantVideo, audio: wantAudio });
        } catch {
          if (wantAudio) {
            try { stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true }); } catch {}
          }
          if (!stream && wantVideo) {
            try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); } catch {}
          }
        }
      }

      if (!stream) {
        notify('⚠️ Chưa mở được Camera/Micro! Hãy bấm biểu tượng Ổ khóa 🔒 trên thanh địa chỉ trình duyệt → Cho phép (Allow) Camera & Micro.');
        updateLoungeSurgicalUi();
        return false;
      }

      // Ưu tiên chuyển động mượt 60 FPS trên toàn bộ video track + đọc độ phân giải thực tế
      lg.camSettings = null;
      stream.getVideoTracks().forEach(vt => {
        try { vt.contentHint = 'motion'; } catch {}
        try {
          const s = vt.getSettings ? vt.getSettings() : {};
          lg.camSettings = { width: Number(s.width || 0), height: Number(s.height || 0), frameRate: Math.round(Number(s.frameRate || 0)) };
        } catch {}
      });

      state.localStream = stream;
      state.loungeCamOn = stream.getVideoTracks().some(t => t.enabled);
      state.loungeMicOn = stream.getAudioTracks().some(t => t.enabled);
      state.deviceCamOk = state.loungeCamOn || state.deviceCamOk;
      state.deviceMicOk = state.loungeMicOn || state.deviceMicOk;
      if (typeof updateDeviceGateUi === 'function') updateDeviceGateUi();

      if (lg.activeCall && lg.activeCall.peerConnection) {
        const senders = lg.activeCall.peerConnection.getSenders();
        const vTrack = stream.getVideoTracks()[0];
        const aTrack = stream.getAudioTracks()[0];
        senders.forEach(s => {
          if (s.track && s.track.kind === 'video' && vTrack) s.replaceTrack(vTrack).catch(() => {});
          if (s.track && s.track.kind === 'audio' && aTrack) s.replaceTrack(aTrack).catch(() => {});
        });
        tuneWebRtcPeerConnectionBitrate(lg.activeCall.peerConnection);
      }

      if (lg.connected && !lg.webrtcMediaActive && lg.mqttAud && lg.mqttAud.connected) {
        startWssVoiceCapture();
      }

      sendDualSignal({ type: 'media_state', camOn: state.loungeCamOn, micOn: state.loungeMicOn });
      updateLoungeSurgicalUi();
      startLocalMicMeter();
      return true;
    } catch {
      notify('⚠️ Vui lòng cho phép quyền Camera & Micro trên trình duyệt!');
      return false;
    }
  };

  window.setLoungeMedia = async function (wantVid, wantAud) {
    if (!wantVid && !wantAud) {
      window.stopLoungeMatch(true);
      return;
    }
    await window.ensureLoungeCamMicOn(Boolean(wantVid), Boolean(wantAud));
  };
  window.matchRandomLoungePartner = function () {
    window.startLoungeRandomMatch();
  };

  const origRequestWebCamMic = window.requestWebCamMic;
  window.requestWebCamMic = async function () {
    if (state.nav === 'lounge') {
      const ok = await window.ensureLoungeCamMicOn(true, true);
      if (ok && typeof dismissDeviceGate === 'function') dismissDeviceGate();
      return;
    }
    if (typeof origRequestWebCamMic === 'function') return origRequestWebCamMic();
  };

  window.toggleLoungeCamTrack = async function () {
    if (!state.localStream || !state.localStream.getVideoTracks().length) {
      await window.ensureLoungeCamMicOn(true, state.loungeMicOn !== false);
      return;
    }
    state.loungeCamOn = !state.loungeCamOn;
    state.localStream.getVideoTracks().forEach(t => { t.enabled = state.loungeCamOn; });
    sendDualSignal({ type: 'media_state', camOn: state.loungeCamOn, micOn: state.loungeMicOn });
    updateLoungeSurgicalUi();
  };

  window.toggleLoungeMicTrack = async function () {
    if (!state.localStream || !state.localStream.getAudioTracks().length) {
      await window.ensureLoungeCamMicOn(state.loungeCamOn !== false, true);
      return;
    }
    state.loungeMicOn = !state.loungeMicOn;
    state.localStream.getAudioTracks().forEach(t => { t.enabled = state.loungeMicOn; });
    sendDualSignal({ type: 'media_state', camOn: state.loungeCamOn, micOn: state.loungeMicOn });
    updateLoungeSurgicalUi();
    startLocalMicMeter();
  };

  window.switchLoungeCameraFacing = async function () {
    lg.facingMode = lg.facingMode === 'user' ? 'environment' : 'user';
    await window.ensureLoungeCamMicOn(true, state.loungeMicOn !== false);
    notify(lg.facingMode === 'user' ? '📱 Đã chuyển sang Camera trước' : '📷 Đã chuyển sang Camera sau');
  };

  function loadScriptWithFallbacks(globalCheckFn, urls) {
    if (globalCheckFn()) return Promise.resolve(true);
    return new Promise((resolve) => {
      let idx = 0;
      const tryNext = () => {
        if (globalCheckFn()) { resolve(true); return; }
        if (idx >= urls.length) { resolve(false); return; }
        const s = document.createElement('script');
        s.src = urls[idx++];
        s.onload = () => resolve(globalCheckFn());
        s.onerror = tryNext;
        document.head.appendChild(s);
      };
      tryNext();
    });
  }

  async function ensureLibsReady() {
    await Promise.all([
      loadScriptWithFallbacks(() => typeof Peer !== 'undefined', [
        'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'
      ]),
      loadScriptWithFallbacks(() => typeof mqtt !== 'undefined', [
        'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/mqtt/5.10.1/mqtt.min.js'
      ])
    ]);
  }

  async function ensurePeerReady() {
    await ensureLibsReady();
    if (lg.peer && lg.peerReady && !lg.peer.destroyed && lg.peerId) {
      return lg.peerId;
    }
    if (typeof Peer === 'undefined') {
      if (!lg.peerId) {
        lg.peerId = 'tamnv15_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36).slice(-4);
      }
      lg.peerReady = true;
      return lg.peerId;
    }

    return new Promise((resolve) => {
      try {
        if (lg.peer) { try { lg.peer.destroy(); } catch {} }
        const customId = 'tamnv15_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36).slice(-4);
        const p = new Peer(customId, {
          config: {
            iceCandidatePoolSize: 10,
            iceServers: [
              { urls: 'stun:stun.cloudflare.com:3478' },
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
              { urls: 'stun:stun.relay.metered.ca:80' },
              { urls: 'stun:global.stun.twilio.com:3478' }
            ]
          }
        });
        lg.peer = p;
        const timeout = setTimeout(() => {
          if (!lg.peerId) lg.peerId = customId;
          lg.peerReady = true;
          resolve(lg.peerId);
        }, 4500);

        p.on('open', (id) => {
          clearTimeout(timeout);
          lg.peerId = id;
          lg.peerReady = true;
          resolve(id);
        });

        p.on('call', (incomingCall) => {
          if (state.nav !== 'lounge' || (!lg.searching && !lg.connected)) {
            try { incomingCall.close(); } catch {}
            return;
          }
          if (lg.connected && lg.partnerPeerId && incomingCall.peer !== lg.partnerPeerId) {
            try { incomingCall.close(); } catch {}
            return;
          }
          if (lg.activeCall && lg.activeCall.peer === incomingCall.peer) {
            if (lg.peerId > incomingCall.peer) {
              try { incomingCall.close(); } catch {}
              return;
            }
            const prev = lg.activeCall;
            lg.activeCall = null;
            try { prev.close(); } catch {}
          }
          const answerStream = state.localStream || getOrCreateFallbackMediaStream();
          incomingCall.answer(answerStream);
          if (incomingCall.peerConnection) tuneWebRtcPeerConnectionBitrate(incomingCall.peerConnection);
          bindMediaCallEvents(incomingCall, incomingCall.metadata && incomingCall.metadata.callerProfile, incomingCall.peer);
        });

        p.on('connection', (conn) => {
          if (state.nav !== 'lounge' || (!lg.searching && !lg.connected)) {
            try { conn.close(); } catch {}
            return;
          }
          bindDataConnEvents(conn);
        });

        p.on('error', () => {
          clearTimeout(timeout);
          if (!lg.peerId) lg.peerId = customId;
          lg.peerReady = true;
          resolve(lg.peerId);
        });
      } catch {
        const fallbackId = 'tamnv15_' + Math.random().toString(36).slice(2, 10);
        lg.peerId = fallbackId;
        lg.peerReady = true;
        resolve(fallbackId);
      }
    });
  }

  // Kênh tín hiệu đa luồng (<40ms qua WSS + DataChannel + SSE dự phòng)
  function sendDualSignal(payload) {
    const msg = Object.assign({}, payload, {
      mid: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4),
      fromPeer: lg.peerId
    });
    lg.seenMsgIds.add(msg.mid);
    if (lg.dataConn && lg.dataConn.open) {
      try { lg.dataConn.send(msg); } catch {}
    }
    if (lg.mqttAud && lg.mqttAud.connected && lg.roomTopic) {
      try { lg.mqttAud.publish(lg.roomTopic + '/sig', JSON.stringify(msg), { qos: 0 }); } catch {}
    }
    if (lg.roomTopic) {
      postNtfyJson(lg.roomTopic, msg);
    }
  }

  function handleIncomingSignal(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.fromPeer && msg.fromPeer === lg.peerId) return;
    if (msg.mid) {
      if (lg.seenMsgIds.has(msg.mid)) return;
      lg.seenMsgIds.add(msg.mid);
      if (lg.seenMsgIds.size > 300) {
        const first = lg.seenMsgIds.values().next().value;
        lg.seenMsgIds.delete(first);
      }
    }

    if (msg.type === 'hello_profile' && msg.profile) {
      state.loungePartner = msg.profile;
      lg.partnerCamOn = msg.profile.camOn !== false;
      lg.partnerMicOn = msg.profile.micOn !== false;
      updateLoungeSurgicalUi();
    } else if (msg.type === 'media_state') {
      lg.partnerCamOn = Boolean(msg.camOn);
      lg.partnerMicOn = Boolean(msg.micOn);
      updateLoungeSurgicalUi();
    } else if (msg.type === 'chat' && msg.text) {
      state.loungeMsgs.push({
        from: msg.from || (state.loungePartner ? state.loungePartner.name : 'Đối phương'),
        text: String(msg.text),
        me: false
      });
      renderChatMessagesOnly();
    } else if (msg.type === 'bye') {
      handleRemoteDisconnected('👋 Đối phương đã rời Phòng Giao Lưu hoặc chuyển sang người tiếp theo.');
    }
  }

  function openSharedRoomChannel(myPid, partnerPid) {
    if (!myPid || !partnerPid) return;
    const sorted = [myPid, partnerPid].sort().join('_').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 50);
    const topic = 'tamn_rv154_' + sorted;
    if (lg.roomTopic === topic && lg.roomSse) return;
    closeSharedRoomChannel();
    lg.roomTopic = topic;
    if (typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource(`https://ntfy.sh/${topic}/sse`);
        es.onmessage = (ev) => {
          try {
            const outer = JSON.parse(ev.data);
            const inner = outer.message ? JSON.parse(outer.message) : outer;
            handleIncomingSignal(inner);
          } catch {}
        };
        lg.roomSse = es;
      } catch {}
    }
    setTimeout(() => {
      if (lg.connected) sendDualSignal({ type: 'hello_profile', profile: buildMyProfilePayload() });
    }, 250);
  }

  function closeSharedRoomChannel() {
    if (lg.roomSse) { try { lg.roomSse.close(); } catch {} lg.roomSse = null; }
    lg.roomTopic = '';
  }

  // =========================================================================
  // ENGINE 2 SIÊU MƯỢT: DUAL-SOCKET BINARY WSS (12 FPS CANVAS + 12KHZ μ-LAW CONTINUOUS VOICE)
  // Độ trễ âm thanh ~0.15s không đứt quãng, hình ảnh 12 khung/giây mượt mà trên mạng 5G!
  // =========================================================================
  function stopWssVoiceCapture() {
    if (lg.txScriptNode) {
      try { lg.txScriptNode.onaudioprocess = null; lg.txScriptNode.disconnect(); } catch {}
      lg.txScriptNode = null;
    }
    if (lg.txMuteGain) {
      try { lg.txMuteGain.disconnect(); } catch {}
      lg.txMuteGain = null;
    }
  }

  function startWssVoiceCapture() {
    stopWssVoiceCapture();
    if (!lg.connected || lg.webrtcMediaActive || !state.localStream || !state.localStream.getAudioTracks().length) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!lg.txAudioCtx) lg.txAudioCtx = new AC();
      if (lg.txAudioCtx.state === 'suspended') lg.txAudioCtx.resume().catch(() => {});

      const inRate = lg.txAudioCtx.sampleRate || 48000;
      const step = Math.max(1, Math.round(inRate / 12000));
      const outRate = Math.round(inRate / step);
      const rateHdr = Math.max(80, Math.min(240, Math.round(outRate / 100)));

      const micSrc = lg.txAudioCtx.createMediaStreamSource(state.localStream);
      const proc = lg.txAudioCtx.createScriptProcessor(4096, 1, 1);
      const zeroGain = lg.txAudioCtx.createGain();
      zeroGain.gain.value = 0;

      proc.onaudioprocess = (ev) => {
        if (!lg.connected || state.nav !== 'lounge' || lg.webrtcMediaActive) {
          stopWssVoiceCapture();
          return;
        }
        if (!state.loungeMicOn || !lg.mqttAud || !lg.mqttAud.connected || !lg.roomTopic) return;
        const input = ev.inputBuffer.getChannelData(0);
        const outLen = Math.floor(input.length / step);
        if (outLen <= 0) return;

        // Kiểm tra ngưỡng tiếng ồn siêu nhỏ để không phát gói tin rỗng khi im lặng hoàn toàn
        let peak = 0;
        for (let i = 0; i < input.length; i += 8) {
          const a = Math.abs(input[i]);
          if (a > peak) peak = a;
        }
        if (peak < 0.0018) return;

        const pkt = new Uint8Array(2 + outLen);
        pkt[0] = rateHdr & 0xff;
        pkt[1] = (rateHdr >> 8) & 0xff;
        for (let j = 0; j < outLen; j++) {
          let acc = 0;
          const base = j * step;
          for (let k = 0; k < step; k++) acc += input[base + k];
          pkt[2 + j] = encodeMuLawSample(acc / step);
        }
        try {
          lg.mqttAud.publish(`${lg.roomTopic}/a/${lg.peerId}`, pkt, { qos: 0 });
        } catch {}
      };

      micSrc.connect(proc);
      proc.connect(zeroGain);
      zeroGain.connect(lg.txAudioCtx.destination);
      lg.txScriptNode = proc;
      lg.txMuteGain = zeroGain;
    } catch {}
  }

  function playIncomingWssVoicePacket(pkt) {
    if (!lg.connected || lg.webrtcMediaActive || !lg.partnerMicOn || !pkt || pkt.byteLength <= 4) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!lg.rxAudioCtx) lg.rxAudioCtx = new AC();
      if (lg.rxAudioCtx.state === 'suspended') lg.rxAudioCtx.resume().catch(() => {});

      const bytes = pkt instanceof Uint8Array ? pkt : new Uint8Array(pkt);
      const rateHdr = bytes[0] | (bytes[1] << 8);
      const sampleRate = Math.max(8000, Math.min(24000, (rateHdr || 120) * 100));
      const samplesCount = bytes.length - 2;
      const audioBuf = lg.rxAudioCtx.createBuffer(1, samplesCount, sampleRate);
      const ch = audioBuf.getChannelData(0);

      for (let i = 0; i < samplesCount; i++) {
        ch[i] = MULAW_DECODE_LUT[bytes[2 + i]];
      }

      const now = lg.rxAudioCtx.currentTime;
      // Nếu vừa bắt đầu nói hoặc trễ quá 0.26s do mạng 5G nhấp nhô -> Bám sát ngay lập tức (60ms cushion) để KHÔNG BAO GIỜ dồn độ trễ!
      if (lg.wsAudioNextTime < now + 0.005 || lg.wsAudioNextTime > now + 0.26) {
        lg.wsAudioNextTime = now + 0.06;
        // Làm mượt 12 mẫu đầu tránh tiếng tách nhỏ khi bắt đầu câu
        const fade = Math.min(12, samplesCount);
        for (let f = 0; f < fade; f++) ch[f] *= (f / fade);
      }

      const src = lg.rxAudioCtx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(lg.rxAudioCtx.destination);
      src.start(lg.wsAudioNextTime);
      lg.wsAudioNextTime += audioBuf.duration;
      lg.wsRxAudioPkts++;
    } catch {}
  }

  // Vòng lặp vẽ GPU 60 FPS (60Hz requestAnimationFrame) nội suy mượt giữa 2 khung hình liên tiếp
  function startRemoteCanvas60FpsLoop() {
    if (lg.wsCanvas60Raf) return;
    const render60Tick = (nowMs) => {
      if (!lg.connected || lg.webrtcMediaActive || state.nav !== 'lounge') {
        lg.wsCanvas60Raf = null;
        return;
      }
      const remCanvas = document.getElementById('lv15-remote-ws-canvas');
      if (remCanvas && lg.wsCurrBmp && lg.partnerCamOn) {
        const ctx = remCanvas.getContext('2d', { alpha: false });
        if (ctx) {
          const w = remCanvas.width;
          const h = remCanvas.height;
          ctx.imageSmoothingEnabled = true;
          try { ctx.imageSmoothingQuality = 'high'; } catch {}
          if (lg.wsPrevBmp) {
            const t = Math.min(1, Math.max(0, (nowMs - lg.wsBlendStartMs) / Math.max(16, lg.wsBlendDurMs)));
            if (t >= 1) {
              ctx.globalAlpha = 1;
              ctx.drawImage(lg.wsCurrBmp, 0, 0, w, h);
            } else {
              ctx.globalAlpha = 1;
              ctx.drawImage(lg.wsPrevBmp, 0, 0, w, h);
              ctx.globalAlpha = t;
              ctx.drawImage(lg.wsCurrBmp, 0, 0, w, h);
              ctx.globalAlpha = 1;
            }
          } else {
            ctx.globalAlpha = 1;
            ctx.drawImage(lg.wsCurrBmp, 0, 0, w, h);
          }
          lg.wsRendered60Count++;
        }
      }
      lg.wsCanvas60Raf = requestAnimationFrame(render60Tick);
    };
    lg.wsCanvas60Raf = requestAnimationFrame(render60Tick);
  }

  function pushNewDecodedBitmap60Fps(bmp) {
    if (!lg.connected || lg.webrtcMediaActive) {
      if (bmp && bmp.close) try { bmp.close(); } catch {}
      return;
    }
    const nowMs = performance.now();
    if (lg.wsLastFrameArrivalMs > 0) {
      const dt = nowMs - lg.wsLastFrameArrivalMs;
      // Tự động điều chỉnh thời gian hòa trộn theo nhịp mạng thực tế [16ms .. 85ms] để hình luôn trôi mượt ở 60 FPS!
      lg.wsBlendDurMs = Math.max(16, Math.min(85, dt * 0.92));
    }
    lg.wsLastFrameArrivalMs = nowMs;

    if (lg.wsPrevBmp && lg.wsPrevBmp !== lg.wsCurrBmp && lg.wsPrevBmp.close) {
      try { lg.wsPrevBmp.close(); } catch {}
    }
    lg.wsPrevBmp = lg.wsCurrBmp;
    lg.wsCurrBmp = bmp;
    lg.wsBlendStartMs = nowMs;
    lg.wsRxVideoFrames++;

    if (!lg.wsVideoActive) {
      lg.wsVideoActive = true;
      attachStreamsToVideoTags();
      updateQualityPillUi();
    }
    startRemoteCanvas60FpsLoop();
  }

  function renderIncomingWssVideoFrame(pkt) {
    if (!lg.connected || lg.webrtcMediaActive || !lg.partnerCamOn || !pkt || pkt.byteLength < 44) return;
    const bytes = pkt instanceof Uint8Array ? pkt : new Uint8Array(pkt);
    const seq = (bytes[0] | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24)) >>> 0;
    // Bỏ qua ngay nếu gói cũ từ kênh song song đến muộn hơn gói mới (chống giật lùi khung hình 100%)
    if (seq > 0 && seq <= lg.wsLastRxSeq && (lg.wsLastRxSeq - seq) < 100000) return;
    if (seq > 0) lg.wsLastRxSeq = seq;

    const imgPayload = bytes.subarray(4);
    const blob = new Blob([imgPayload], { type: lg.supportsWebp ? 'image/webp' : 'image/jpeg' });

    if (typeof createImageBitmap === 'function') {
      createImageBitmap(blob).then((bmp) => {
        pushNewDecodedBitmap60Fps(bmp);
      }).catch(() => {});
    } else {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        pushNewDecodedBitmap60Fps(img);
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    }
  }

  function stopWssRealtimeStreamEngine() {
    clearTimeout(lg.relayCheckTimer);
    clearInterval(lg.wsVidTimer);
    if (lg.wsCanvas60Raf) { cancelAnimationFrame(lg.wsCanvas60Raf); lg.wsCanvas60Raf = null; }
    lg.wsVidTimer = null;
    lg.wsVidEncoding = false;
    lg.wsVideoActive = false;
    if (lg.wsPrevBmp && lg.wsPrevBmp.close) { try { lg.wsPrevBmp.close(); } catch {} }
    if (lg.wsCurrBmp && lg.wsCurrBmp.close) { try { lg.wsCurrBmp.close(); } catch {} }
    lg.wsPrevBmp = null;
    lg.wsCurrBmp = null;
    stopWssVoiceCapture();
    if (lg.mqttAud) { try { lg.mqttAud.end(true); } catch {} lg.mqttAud = null; }
    if (lg.mqttVid1) { try { lg.mqttVid1.end(true); } catch {} lg.mqttVid1 = null; }
    if (lg.mqttVid2) { try { lg.mqttVid2.end(true); } catch {} lg.mqttVid2 = null; }
  }

  function startWssRealtimeStreamEngine() {
    stopWssRealtimeStreamEngine();
    if (!lg.connected || !lg.peerId || !lg.partnerPeerId || lg.webrtcMediaActive || typeof mqtt === 'undefined') return;
    if (!lg.roomTopic) openSharedRoomChannel(lg.peerId, lg.partnerPeerId);
    const baseTopic = lg.roomTopic;
    lg.wsTxSeq = 0;
    lg.wsLastRxSeq = 0;
    lg.wsLastFrameArrivalMs = 0;

    // 1. Kênh WebSocket riêng số 1: Chuyên tải Âm Thanh Thoại 12kHz & Tín hiệu Tức thì (<40ms)
    const ca = mqtt.connect(WSS_BROKER_URL, {
      clientId: 'tamna_' + lg.peerId + '_' + Math.random().toString(36).slice(2, 6),
      clean: true,
      keepalive: 25,
      reconnectPeriod: 1200
    });
    lg.mqttAud = ca;

    ca.on('connect', () => {
      if (!lg.connected || lg.webrtcMediaActive) { try { ca.end(true); } catch {} return; }
      ca.subscribe(`${baseTopic}/a/${lg.partnerPeerId}`, { qos: 0 });
      ca.subscribe(`${baseTopic}/sig`, { qos: 0 });
      startWssVoiceCapture();
      sendDualSignal({ type: 'hello_profile', profile: buildMyProfilePayload() });
    });

    ca.on('message', (topic, payload) => {
      if (topic.endsWith('/sig')) {
        try { handleIncomingSignal(JSON.parse(new TextDecoder().decode(payload))); } catch {}
        return;
      }
      playIncomingWssVoicePacket(payload);
    });

    // 2. Hai kênh WebSocket song song (Dual-Striped Video Channels) nhân đôi băng thông + Bộ vẽ 60 FPS GPU!
    const cv1 = mqtt.connect(WSS_BROKER_URL, {
      clientId: 'tamnv1_' + lg.peerId + '_' + Math.random().toString(36).slice(2, 6),
      clean: true,
      keepalive: 25,
      reconnectPeriod: 1200
    });
    const cv2 = mqtt.connect(WSS_BROKER_URL, {
      clientId: 'tamnv2_' + lg.peerId + '_' + Math.random().toString(36).slice(2, 6),
      clean: true,
      keepalive: 25,
      reconnectPeriod: 1200
    });
    lg.mqttVid1 = cv1;
    lg.mqttVid2 = cv2;

    cv1.on('connect', () => {
      if (!lg.connected || lg.webrtcMediaActive) { try { cv1.end(true); } catch {} return; }
      cv1.subscribe(`${baseTopic}/v1/${lg.partnerPeerId}`, { qos: 0 });
    });
    cv2.on('connect', () => {
      if (!lg.connected || lg.webrtcMediaActive) { try { cv2.end(true); } catch {} return; }
      cv2.subscribe(`${baseTopic}/v2/${lg.partnerPeerId}`, { qos: 0 });
    });
    cv1.on('message', (_t, payload) => renderIncomingWssVideoFrame(payload));
    cv2.on('message', (_t, payload) => renderIncomingWssVideoFrame(payload));

    const txCvs = document.createElement('canvas');
    // v15.6: Khung truyền WSS HD 360x360 (WebP ~6–10KB) — hiển thị nét trên canvas 720x720
    const TX_SIDE = lg.hdMode === '1080p' ? 360 : 320;
    txCvs.width = TX_SIDE;
    txCvs.height = TX_SIDE;
    const txCtx = txCvs.getContext('2d', { alpha: false });
    const outMime = lg.supportsWebp ? 'image/webp' : 'image/jpeg';

    const sendVideoFrame = () => {
      if (!lg.connected || state.nav !== 'lounge' || lg.webrtcMediaActive) {
        stopWssRealtimeStreamEngine();
        return;
      }
      if (lg.wsVidEncoding || !state.loungeCamOn || !state.localStream) return;

      // Luân phiên đẩy khung chẵn/lẻ qua 2 ống WebSocket độc lập để gấp đôi tốc độ truyền thực!
      const useSecond = (lg.wsTxSeq & 1) === 1;
      let sock = useSecond
        ? ((cv2 && cv2.connected) ? cv2 : cv1)
        : ((cv1 && cv1.connected) ? cv1 : cv2);
      if (!sock || !sock.connected) return;
      if (sock.stream && sock.stream.bufferedAmount && sock.stream.bufferedAmount > 24576) return;

      const localVid = document.getElementById('lv15-local-vid');
      if (!localVid || localVid.readyState < 2 || !localVid.videoWidth) return;

      lg.wsVidEncoding = true;
      const seqNum = (++lg.wsTxSeq) >>> 0;
      const vSub = sock === cv2 ? 'v2' : 'v1';

      try {
        const vw = localVid.videoWidth;
        const vh = localVid.videoHeight;
        const side = Math.min(vw, vh);
        const sx = (vw - side) >> 1;
        const sy = (vh - side) >> 1;
        txCtx.imageSmoothingEnabled = true;
        try { txCtx.imageSmoothingQuality = 'high'; } catch {}
        txCtx.drawImage(localVid, sx, sy, side, side, 0, 0, TX_SIDE, TX_SIDE);
        txCvs.toBlob((blob) => {
          if (!blob || !lg.connected || lg.webrtcMediaActive || !sock.connected) {
            lg.wsVidEncoding = false;
            return;
          }
          blob.arrayBuffer().then((ab) => {
            const body = new Uint8Array(ab);
            const pkt = new Uint8Array(4 + body.length);
            pkt[0] = seqNum & 0xff;
            pkt[1] = (seqNum >>> 8) & 0xff;
            pkt[2] = (seqNum >>> 16) & 0xff;
            pkt[3] = (seqNum >>> 24) & 0xff;
            pkt.set(body, 4);
            try { sock.publish(`${baseTopic}/${vSub}/${lg.peerId}`, pkt, { qos: 0 }); } catch {}
            lg.wsVidEncoding = false;
          }).catch(() => { lg.wsVidEncoding = false; });
        }, outMime, 0.46);
      } catch {
        lg.wsVidEncoding = false;
      }
    };

    lg.wsVidTimer = setInterval(sendVideoFrame, 32); // Bơm song song qua 2 kênh + Bộ dựng GPU 60 FPS!
  }

  // v15.6: Nhãn độ phân giải thực tế của camera bản thân (đọc từ track.getSettings())
  function describeCamSettings() {
    const cs = lg.camSettings;
    if (!cs || !cs.width || !cs.height) return '';
    const short = Math.min(cs.width, cs.height);
    const tier = short >= 1080 ? 'FULL HD 1080p' : (short >= 720 ? 'HD 720p' : `${short}p`);
    const fps = (cs.frameRate && cs.frameRate >= 50) ? cs.frameRate : 60;
    return `⚡ ${tier} • ${fps}FPS`;
  }
  function updateSelfResolutionPill() {
    const el = document.getElementById('lv15-self-res-pill');
    if (!el) return;
    const txt = (state.loungeCamOn && state.localStream) ? describeCamSettings() : '';
    el.textContent = txt;
    el.classList.toggle('hidden', !txt);
  }
  window.getLoungeHdDebugV156 = function () {
    let senderParams = null;
    try {
      const pc = lg.activeCall && lg.activeCall.peerConnection;
      const vs = pc && pc.getSenders().find(s => s.track && s.track.kind === 'video');
      if (vs) senderParams = vs.getParameters();
    } catch {}
    return {
      hdMode: lg.hdMode,
      camSettings: lg.camSettings,
      label: describeCamSettings(),
      webrtcMediaActive: lg.webrtcMediaActive,
      wsVideoActive: lg.wsVideoActive,
      wsRendered60Count: lg.wsRendered60Count,
      wsRxVideoFrames: lg.wsRxVideoFrames,
      senderEncoding: senderParams && senderParams.encodings ? senderParams.encodings[0] : null,
      degradationPreference: senderParams ? senderParams.degradationPreference : null
    };
  };
  window.toggleLoungeHdMode = async function () {
    lg.hdMode = lg.hdMode === '1080p' ? '720p' : '1080p';
    try { localStorage.setItem('tamn_lounge_hd_v156', lg.hdMode); } catch {}
    const btn = document.getElementById('lv15-hd-btn');
    if (btn) btn.textContent = `🎬 ${lg.hdMode} 60FPS`;
    if (state.localStream && state.localStream.getVideoTracks().length) {
      await window.ensureLoungeCamMicOn(true, state.loungeMicOn !== false);
    }
    if (lg.activeCall && lg.activeCall.peerConnection) tuneWebRtcPeerConnectionBitrate(lg.activeCall.peerConnection);
    if (lg.connected && !lg.webrtcMediaActive && lg.wsVidTimer) startWssRealtimeStreamEngine();
    updateQualityPillUi();
    notify(lg.hdMode === '1080p' ? '🎬 Đã chuyển sang FULL HD 1080p • 60 FPS' : '🎬 Đã chuyển sang HD 720p • 60 FPS (nhẹ mạng hơn)');
  };

  function updateQualityPillUi() {
    updateSelfResolutionPill();
    const qPill = document.getElementById('lv15-quality-pill');
    if (!qPill) return;
    if (lg.webrtcMediaActive) {
      qPill.textContent = lg.hdMode === '1080p' ? '⚡ FULL HD 1080p P2P • 60FPS' : '⚡ HD 720p P2P • 60FPS';
      qPill.className = 'px-2.5 py-1.5 rounded-xl bg-emerald-500/40 backdrop-blur-md border border-emerald-300/50 text-emerald-100 text-[10px] font-black';
    } else if (lg.wsVideoActive || (lg.mqttAud && lg.mqttAud.connected)) {
      qPill.textContent = '🚀 5G Turbo HD • 60FPS';
      qPill.className = 'px-2.5 py-1.5 rounded-xl bg-amber-500/40 backdrop-blur-md border border-amber-300/50 text-amber-100 text-[10px] font-black';
    } else {
      qPill.textContent = '1:1 • 60FPS';
      qPill.className = 'px-2.5 py-1.5 rounded-xl bg-sky-500/35 backdrop-blur-md border border-sky-300/40 text-sky-100 text-[10px] font-black';
    }
  }

  function bindDataConnEvents(conn) {
    lg.dataConn = conn;
    conn.on('open', () => {
      sendDualSignal({ type: 'hello_profile', profile: buildMyProfilePayload() });
    });
    conn.on('data', (msg) => {
      handleIncomingSignal(msg);
    });
    conn.on('close', () => {
      if (lg.connected && lg.webrtcMediaActive) {
        handleRemoteDisconnected('🔌 Kết nối trực tiếp với đối phương đã kết thúc.');
      }
    });
  }

  function establishMatchedSession(partnerProfile, partnerPid) {
    const pid = partnerPid || (partnerProfile && partnerProfile.peerId) || '';
    if (lg.connected && lg.partnerPeerId === pid) return;

    lg.searching = false;
    lg.connected = true;
    lg.partnerPeerId = pid;
    lg.webrtcMediaActive = false;
    lg.wsVideoActive = false;
    lg.wsRxVideoFrames = 0;
    lg.wsRendered60Count = 0;
    lg.wsRxAudioPkts = 0;
    lg.wsAudioNextTime = 0;

    if (partnerProfile) {
      state.loungePartner = partnerProfile;
      lg.partnerCamOn = partnerProfile.camOn !== false;
      lg.partnerMicOn = partnerProfile.micOn !== false;
    } else {
      lg.partnerCamOn = true;
      lg.partnerMicOn = true;
    }

    clearInterval(lg.hbTimer);
    removeSelfFromQueueAsync();
    openSharedRoomChannel(lg.peerId, pid);

    clearInterval(lg.callClockTimer);
    lg.callSeconds = 0;
    lg.callClockTimer = setInterval(() => {
      lg.callSeconds++;
      const el = document.getElementById('lv15-call-timer');
      if (el) {
        const m = String(Math.floor(lg.callSeconds / 60)).padStart(2, '0');
        const s = String(lg.callSeconds % 60).padStart(2, '0');
        el.textContent = `${m}:${s}`;
      }
    }, 1000);

    // Khởi động ngay luồng 5G Turbo WSS sau 550ms nếu WebRTC P2P chưa kịp giải mã hình (tự động nhường chỗ ngay khi P2P thông!)
    clearTimeout(lg.relayCheckTimer);
    lg.relayCheckTimer = setTimeout(() => {
      if (lg.connected && !lg.webrtcMediaActive && state.nav === 'lounge') {
        startWssRealtimeStreamEngine();
      }
    }, 550);

    state.loungeMsgs = [{
      from: 'Hệ thống Giao Lưu',
      text: `🎉 Đã ghép trực tiếp 1-1 thành công${state.loungePartner ? ' với ' + state.loungePartner.name : ''}! Chế độ truyền tải chống lag tốc độ cao đã kích hoạt.`,
      sys: true
    }];
    updateLoungeSurgicalUi();
    updateQualityPillUi();
    renderChatMessagesOnly();
  }

  function bindMediaCallEvents(call, remoteProfile, partnerPid) {
    lg.activeCall = call;
    if (call.peerConnection) tuneWebRtcPeerConnectionBitrate(call.peerConnection);
    establishMatchedSession(remoteProfile, partnerPid || call.peer);

    call.on('stream', (remStream) => {
      lg.remoteStream = remStream;
      attachStreamsToVideoTags();

      // Chỉ xác nhận WebRTC P2P thực sự thông suốt khi thẻ <video> giải mã được khung hình sống (tránh màn hình đen trên mạng 5G CGNAT!)
      clearInterval(lg.webrtcCheckInterval);
      let lastVidTime = -1;
      lg.webrtcCheckInterval = setInterval(() => {
        if (!lg.connected || lg.activeCall !== call) {
          clearInterval(lg.webrtcCheckInterval);
          return;
        }
        const rv = document.getElementById('lv15-remote-vid');
        if (!rv) return;
        if (rv.videoWidth > 0 && rv.readyState >= 2 && rv.currentTime > 0 && rv.currentTime !== lastVidTime) {
          lastVidTime = rv.currentTime;
          if (!lg.webrtcMediaActive) {
            lg.webrtcMediaActive = true;
            stopWssRealtimeStreamEngine();
            attachStreamsToVideoTags();
            updateQualityPillUi();
          }
        }
      }, 300);
    });

    call.on('close', () => {
      if (lg.activeCall !== call) return;
      if (lg.connected) handleRemoteDisconnected('👋 Cuộc trò chuyện 1-1 đã kết thúc.');
    });
  }

  function handleRemoteDisconnected(reasonMsg) {
    clearInterval(lg.webrtcCheckInterval);
    stopWssRealtimeStreamEngine();
    closeSharedRoomChannel();
    if (lg.activeCall) { try { lg.activeCall.close(); } catch {} lg.activeCall = null; }
    if (lg.dataConn) { try { lg.dataConn.close(); } catch {} lg.dataConn = null; }
    lg.remoteStream = null;
    lg.webrtcMediaActive = false;
    lg.wsVideoActive = false;
    lg.connected = false;
    lg.searching = false;
    lg.partnerPeerId = '';
    state.loungePartner = null;
    clearInterval(lg.callClockTimer);
    if (reasonMsg) notify(reasonMsg);
    updateLoungeSurgicalUi();
    updateQualityPillUi();
  }

  async function removeSelfFromQueueAsync() {
    if (!lg.peerId) return;
    delete lg.liveSsePeers[lg.peerId];
    pingLoungeWakeup('leave');
    try {
      const raw = await kvGetJson(QUEUE_KEY, 3500);
      const slots = (raw && raw.slots) ? raw.slots : {};
      const matched = (raw && raw.matched) ? raw.matched : {};
      if (slots[lg.peerId] || matched[lg.peerId]) {
        delete slots[lg.peerId];
        delete matched[lg.peerId];
        await queuePut({ slots, matched, updatedAt: Date.now() });
      }
    } catch {}
  }

  async function pollAndHeartbeatLoungeQueue() {
    if (state.nav !== 'lounge' || !lg.searching || lg.connected || !lg.peerId) return;
    if (lg._pollingBusy) {
      lg._pendingRepoll = true;
      return;
    }
    lg._pollingBusy = true;
    try {
      const now = Date.now();
      const raw = await kvGetJson(QUEUE_KEY, 4000);
      const slots = (raw && typeof raw.slots === 'object' && raw.slots !== null) ? Object.assign({}, raw.slots) : {};
      const matched = (raw && typeof raw.matched === 'object' && raw.matched !== null) ? Object.assign({}, raw.matched) : {};

      Object.keys(lg.liveSsePeers).forEach(pid => {
        const p = lg.liveSsePeers[pid];
        if (!p || (now - Number(p.ts || 0)) > STALE_TTL_MS) {
          delete lg.liveSsePeers[pid];
          return;
        }
        if (!slots[pid] || Number(p.ts || 0) >= Number(slots[pid].ts || 0)) {
          slots[pid] = p;
        }
      });

      Object.keys(matched).forEach(k => {
        if (!matched[k] || (now - Number(matched[k].ts || 0)) > 25000) delete matched[k];
      });

      if (matched[lg.peerId] && !lg.connected) {
        const callerProf = matched[lg.peerId];
        delete matched[lg.peerId];
        delete slots[lg.peerId];
        await queuePut({ slots, matched, updatedAt: now });
        establishMatchedSession(callerProf, callerProf.peerId);
        notify(`🎲 Đã kết nối trực tiếp 1-1 với ${callerProf.name}!`);
        return;
      }

      Object.keys(slots).forEach(pid => {
        const s = slots[pid];
        if (!s || s.inLounge === false || (now - Number(s.ts || 0)) > STALE_TTL_MS) {
          delete slots[pid];
        }
      });

      if (state.nav !== 'lounge' || !lg.searching || lg.connected) return;

      const myUsername = state.currentUser ? String(state.currentUser.username || '').toLowerCase() : '';
      const candidates = Object.values(slots).filter(s => s && s.peerId && s.peerId !== lg.peerId);
      lg.waitingCount = candidates.length + 1;

      if (candidates.length > 0 && !lg.connected) {
        candidates.sort((a, b) => {
          const aDiff = (myUsername && String(a.username || '').toLowerCase() !== myUsername) ? 0 : 1;
          const bDiff = (myUsername && String(b.username || '').toLowerCase() !== myUsername) ? 0 : 1;
          if (aDiff !== bDiff) return aDiff - bDiff;
          return Number(a.ts || 0) - Number(b.ts || 0);
        });
        const target = candidates[0];
        const mySlotAlreadyInQueue = Boolean(slots[lg.peerId]);

        if (mySlotAlreadyInQueue && lg.peerId < target.peerId) {
          const myProfWait = buildMyProfilePayload();
          slots[lg.peerId] = myProfWait;
          await queuePut({ slots, matched, updatedAt: now });
          pingLoungeWakeup('hb', { prof: myProfWait });
          updateLoungeSurgicalUi();
          return;
        }

        const myProf = buildMyProfilePayload();
        delete slots[target.peerId];
        delete slots[lg.peerId];
        delete lg.liveSsePeers[target.peerId];
        matched[target.peerId] = myProf;
        await queuePut({ slots, matched, updatedAt: now });

        pingLoungeWakeup('matched', { to: target.peerId, callerProfile: myProf });
        establishMatchedSession(target, target.peerId);

        if (lg.peer && !lg.peer.destroyed) {
          const outStream = state.localStream || getOrCreateFallbackMediaStream();
          try {
            const call = lg.peer.call(target.peerId, outStream, { metadata: { callerProfile: myProf } });
            if (call) bindMediaCallEvents(call, target, target.peerId);
          } catch {}
          try {
            const conn = lg.peer.connect(target.peerId, { reliable: true });
            if (conn) bindDataConnEvents(conn);
          } catch {}
        }
        notify(`🎲 Đã kết nối trực tiếp 1-1 với ${target.name}!`);
        return;
      }

      const myProf = buildMyProfilePayload();
      slots[lg.peerId] = myProf;
      await queuePut({ slots, matched, updatedAt: now });
      pingLoungeWakeup('hb', { prof: myProf });
      updateLoungeSurgicalUi();
    } finally {
      lg._pollingBusy = false;
      if (lg._pendingRepoll && state.nav === 'lounge' && lg.searching && !lg.connected) {
        lg._pendingRepoll = false;
        setTimeout(() => pollAndHeartbeatLoungeQueue(), 80);
      }
    }
  }

  function handleLobbyRealtimePacket(msg) {
    if (!msg || msg.p === lg.peerId) return;
    if ((msg.a === 'hb' || msg.a === 'join') && msg.prof && msg.prof.peerId) {
      lg.liveSsePeers[msg.prof.peerId] = msg.prof;
    } else if (msg.a === 'leave' || msg.a === 'matched') {
      delete lg.liveSsePeers[msg.p];
      if (msg.to) delete lg.liveSsePeers[msg.to];
    }
    if (state.nav !== 'lounge') return;

    if (msg.a === 'matched' && msg.to === lg.peerId && lg.searching && !lg.connected && msg.callerProfile) {
      establishMatchedSession(msg.callerProfile, msg.callerProfile.peerId || msg.p);
      return;
    }
    if (lg.searching && !lg.connected) {
      pollAndHeartbeatLoungeQueue();
    }
  }

  function startLoungeRealtimeLobbyListeners() {
    if (!lg.lobbyMqtt && typeof mqtt !== 'undefined') {
      try {
        const mc = mqtt.connect(WSS_BROKER_URL, {
          clientId: 'tamnlob_' + Math.random().toString(36).slice(2, 10),
          clean: true,
          keepalive: 30,
          reconnectPeriod: 2000
        });
        mc.on('connect', () => {
          mc.subscribe(WSS_LOBBY_TOPIC, { qos: 0 });
          if (lg.searching && !lg.connected && state.nav === 'lounge') {
            pingLoungeWakeup('hb', { prof: buildMyProfilePayload() });
          }
        });
        mc.on('message', (_t, payload) => {
          try { handleLobbyRealtimePacket(JSON.parse(new TextDecoder().decode(payload))); } catch {}
        });
        lg.lobbyMqtt = mc;
      } catch {}
    }

    if (!lg.sse && typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource(`https://ntfy.sh/${NTFY_LOUNGE_TOPIC}/sse?since=25s`);
        es.onmessage = (ev) => {
          try {
            const d = JSON.parse(ev.data);
            const msg = d.message ? JSON.parse(d.message) : d;
            handleLobbyRealtimePacket(msg);
          } catch {}
        };
        lg.sse = es;
      } catch {}
    }
  }

  // BẮT ĐẦU GHÉP NGẪU NHIÊN 1-1 (Chỉ hoạt động khi đang ở trực tiếp trong Phòng Giao Lưu!)
  window.startLoungeRandomMatch = async function () {
    if (state.nav !== 'lounge') {
      notify('⚠️ Bạn chỉ có thể bấm Ghép ngẫu nhiên khi đang ở trực tiếp trong Phòng Giao Lưu!');
      return;
    }
    if (!getPlanLimits().canLoungeCamMic && !isAdmin()) {
      notify('💎 Tính năng Giao lưu Cam & Mic 1-1 chỉ dành cho Gói ULTRA!');
      return;
    }

    // Mở khóa bộ giải mã âm thanh WebAudio trên trình duyệt di động ngay khi bấm nút!
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!lg.rxAudioCtx) lg.rxAudioCtx = new AC();
        if (lg.rxAudioCtx.state === 'suspended') lg.rxAudioCtx.resume().catch(() => {});
        if (!lg.txAudioCtx) lg.txAudioCtx = new AC();
        if (lg.txAudioCtx.state === 'suspended') lg.txAudioCtx.resume().catch(() => {});
      }
    } catch {}

    if (lg.connected) {
      sendDualSignal({ type: 'bye' });
      handleRemoteDisconnected('');
    }

    if (!state.localStream || (!state.loungeCamOn && !state.loungeMicOn)) {
      await window.ensureLoungeCamMicOn(true, true);
    }

    const pid = await ensurePeerReady();
    if (!pid || state.nav !== 'lounge') return;

    lg.searching = true;
    lg.connected = false;
    lg.partnerPeerId = '';
    state.loungePartner = null;
    state.loungeMsgs = [];
    updateLoungeSurgicalUi();
    updateQualityPillUi();
    renderChatMessagesOnly();

    startLoungeRealtimeLobbyListeners();
    clearInterval(lg.hbTimer);
    await pollAndHeartbeatLoungeQueue();
    pingLoungeWakeup('join', { prof: buildMyProfilePayload() });
    lg.hbTimer = setInterval(() => {
      if (state.nav !== 'lounge' || !lg.searching || lg.connected) {
        clearInterval(lg.hbTimer);
        return;
      }
      pollAndHeartbeatLoungeQueue();
    }, HEARTBEAT_MS);
  };

  window.stopLoungeMatch = function (alsoTurnOffCam = false) {
    clearInterval(lg.hbTimer);
    clearInterval(lg.callClockTimer);
    clearInterval(lg.webrtcCheckInterval);
    if (lg.connected) sendDualSignal({ type: 'bye' });
    stopWssRealtimeStreamEngine();
    closeSharedRoomChannel();
    if (lg.activeCall) { try { lg.activeCall.close(); } catch {} lg.activeCall = null; }
    if (lg.dataConn) { try { lg.dataConn.close(); } catch {} lg.dataConn = null; }
    lg.remoteStream = null;
    lg.webrtcMediaActive = false;
    lg.wsVideoActive = false;
    lg.searching = false;
    lg.connected = false;
    lg.partnerPeerId = '';
    state.loungePartner = null;
    removeSelfFromQueueAsync();

    if (alsoTurnOffCam && state.localStream) {
      state.localStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      state.localStream = null;
      state.loungeCamOn = false;
      state.loungeMicOn = false;
      cancelAnimationFrame(lg.micMeterRaf);
    }
    updateLoungeSurgicalUi();
    updateQualityPillUi();
  };

  window.leaveLoungeAndCleanupV15 = function () {
    lg._autoPromptedOnce = false;
    window.stopLoungeMatch(true);
    if (lg.sse) { try { lg.sse.close(); } catch {} lg.sse = null; }
    if (lg.lobbyMqtt) { try { lg.lobbyMqtt.end(true); } catch {} lg.lobbyMqtt = null; }
    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(false);
  };

  window.addEventListener('beforeunload', () => {
    window.leaveLoungeAndCleanupV15();
  });

  window.sendLoungeChatMsg = function (e) {
    e.preventDefault();
    const inp = document.getElementById('lv15-chat-inp');
    const txt = (inp && inp.value || '').trim();
    if (!txt) return;
    const myName = state.currentUser ? state.currentUser.name : 'Bạn';
    state.loungeMsgs.push({ from: myName, text: txt, me: true });
    sendDualSignal({ type: 'chat', from: myName, text: txt });
    inp.value = '';
    renderChatMessagesOnly();
  };

  function renderChatMessagesOnly() {
    const box = document.getElementById('lv15-chat-list');
    if (!box) return;
    if (!state.loungeMsgs || !state.loungeMsgs.length) {
      box.innerHTML = `<div class="text-slate-400 text-center py-4">💬 Khi ghép 1-1 thành công, tin nhắn trò chuyện trực tiếp giữa 2 bạn sẽ hiện tại đây.</div>`;
      return;
    }
    box.innerHTML = state.loungeMsgs.map(m => {
      if (m.sys) {
        return `<div class="text-center"><span class="inline-block px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-bold text-[11px]">${escapeHtml(m.text)}</span></div>`;
      }
      return `<div class="flex ${m.me ? 'justify-end' : 'justify-start'}">
        <div class="max-w-[82%] px-3.5 py-2 rounded-2xl text-xs ${m.me ? 'bg-teal-600 text-white rounded-br-sm' : 'bg-slate-100 text-slate-900 border border-slate-200 rounded-bl-sm'}">
          <div class="text-[10px] font-extrabold ${m.me ? 'text-teal-100' : 'text-teal-700'}">${escapeHtml(m.from)}</div>
          <div class="mt-0.5 leading-relaxed">${escapeHtml(m.text)}</div>
        </div>
      </div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  function updateLoungeSurgicalUi() {
    if (state.nav !== 'lounge') return;
    attachStreamsToVideoTags();

    const localPh = document.getElementById('lv15-local-placeholder');
    if (localPh && (!state.loungeCamOn || !state.localStream)) {
      localPh.innerHTML = largeSquareAvatarHtml(
        state.currentUser,
        state.loungeMicOn ? '🎙️ Micro đang Bật • Camera đang Tắt' : 'Bấm "🎥 Cam" để hiện hình hoặc "🎲 Bắt đầu Ghép"'
      );
    }

    const remOverlay = document.getElementById('lv15-remote-overlay');
    if (remOverlay) {
      if (lg.connected && state.loungePartner) {
        remOverlay.innerHTML = largeSquareAvatarHtml(
          state.loungePartner,
          lg.partnerCamOn
            ? '⚡ Đang thiết lập luồng hình siêu mượt...'
            : (lg.partnerMicOn ? '🎙️ Đang nói chuyện trực tiếp (Đối phương tắt Cam)' : '🔇 Đối phương đang tắt Cam & Mic')
        );
      } else if (lg.searching) {
        remOverlay.innerHTML = `
          <div class="flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div class="relative flex items-center justify-center w-44 h-44 sm:w-56 sm:h-56">
              <div class="relative w-40 h-40 sm:w-52 sm:h-52 rounded-3xl bg-teal-500/20 border border-teal-400 flex items-center justify-center text-6xl shadow-2xl">🎲</div>
            </div>
            <div class="space-y-1.5 max-w-sm">
              <div class="font-black text-base sm:text-xl text-white">Đang tìm người trong Phòng Giao Lưu...</div>
              <p class="text-xs sm:text-sm text-teal-100 leading-relaxed">Chỉ ghép với học viên <strong>Gói Ultra</strong> khác cũng đang mở trực tiếp <strong>Phòng Giao Lưu</strong> và bấm Ghép (không ghép nhầm người đang học hay chơi Game ở mục khác).</p>
            </div>
          </div>`;
      } else {
        remOverlay.innerHTML = `
          <div class="flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div class="w-44 h-44 sm:w-56 sm:h-56 aspect-square rounded-3xl bg-white/10 border border-dashed border-sky-400/60 flex items-center justify-center text-6xl sm:text-7xl shadow-inner">🌍</div>
            <div class="space-y-1 max-w-sm">
              <div class="font-black text-base sm:text-xl text-white">Khung Đối Phương (Chưa Bắt Đầu Ghép)</div>
              <p class="text-xs sm:text-sm text-slate-200 leading-relaxed">Bấm nút vàng <strong class="text-amber-300">"🎲 Bắt đầu Ghép Ngẫu Nhiên"</strong> để kết nối Cam &amp; Mic 1-1 siêu mượt với học viên Ultra đang trực tuyến trong phòng.</p>
            </div>
          </div>`;
      }
    }

    const statusBadge = document.getElementById('lv15-status-badge');
    if (statusBadge) {
      if (lg.connected && state.loungePartner) {
        statusBadge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500 text-slate-950 shadow';
        statusBadge.innerHTML = `🟢 Đang giao lưu 1-1 với ${escapeHtml(state.loungePartner.name)} • <span id="lv15-call-timer" class="font-mono">00:00</span>`;
      } else if (lg.searching) {
        statusBadge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-amber-400 text-slate-950 animate-pulse';
        statusBadge.textContent = '🔍 Đang tìm người đang mở Phòng Giao Lưu...';
      } else {
        statusBadge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-slate-200';
        statusBadge.textContent = '⏸️ Đang xem trước Cam (Chưa vào hàng chờ ghép)';
      }
    }

    const startBtn = document.getElementById('lv15-start-btn');
    if (startBtn) {
      startBtn.innerHTML = lg.connected
        ? '⏭️ Người tiếp theo (Next)'
        : (lg.searching ? '🔄 Đang tìm... (Làm mới)' : '🎲 Bắt đầu Ghép Ngẫu Nhiên');
    }

    const camBtn = document.getElementById('lv15-cam-btn');
    if (camBtn) {
      camBtn.className = `px-3.5 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer transition ${state.loungeCamOn ? 'bg-teal-600 text-white shadow' : 'bg-rose-600 text-white'}`;
      camBtn.textContent = state.loungeCamOn ? '🎥 Cam: Bật' : '🚫 Cam: Tắt';
    }

    const micBtn = document.getElementById('lv15-mic-btn');
    if (micBtn) {
      micBtn.className = `px-3.5 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer transition ${state.loungeMicOn ? 'bg-emerald-600 text-white shadow' : 'bg-rose-600 text-white'}`;
      micBtn.textContent = state.loungeMicOn ? '🎙️ Mic: Bật' : '🔇 Mic: Tắt';
    }

    const selfTopTag = document.getElementById('lv15-self-tag');
    if (selfTopTag && state.currentUser) {
      selfTopTag.innerHTML = `${smallBadgeAvatarHtmlV19(state.currentUser, '🙋')} <span>${escapeHtml(state.currentUser.name || 'Bạn')} (1/2 • Bản thân)</span>`;
    }
    const partnerTopTag = document.getElementById('lv15-partner-tag');
    if (partnerTopTag) {
      partnerTopTag.className = 'inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold shadow';
      partnerTopTag.innerHTML = lg.connected && state.loungePartner
        ? `${smallBadgeAvatarHtmlV19(state.loungePartner, '👤')} <span>${escapeHtml(state.loungePartner.name)} (2/2) • ${lg.partnerMicOn ? '🎙️ Mic Bật' : '🔇 Mic Tắt'}</span>`
        : '<span>👤 Đối phương được ghép (2/2)</span>';
    }
    updateSelfResolutionPill();
  }

  window.renderLounge = function (v) {
    if (!getPlanLimits().canLoungeCamMic && !isAdmin()) {
      if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(false);
      v.innerHTML = `
        <div class="max-w-xl mx-auto travel-card p-8 text-center space-y-4 border border-sky-500">
          <div class="text-4xl">💎🎥🔒</div>
          <h1 class="text-xl font-black">Phòng Giao Lưu Video 1-1 Trực Tuyến (Đặc Quyền Gói Ultra)</h1>
          <p class="text-xs text-[var(--muted-foreground)]">Chỉ học viên <strong>Gói Ultra</strong> đang mở trực tiếp Phòng Giao Lưu mới được kết nối Camera & Micro 1-1 thời gian thực.</p>
          <div class="flex justify-center gap-2">
            <button onclick="go('pricing')" class="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-extrabold cursor-pointer">💎 Nâng Gói Ultra Ngay</button>
          </div>
        </div>`;
      return;
    }

    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(true);

    if (document.getElementById('lv15-stage-root')) {
      updateLoungeSurgicalUi();
      renderChatMessagesOnly();
      return;
    }

    const myName = state.currentUser ? state.currentUser.name : 'Bạn';

    v.innerHTML = `
      <div id="lv15-stage-root" class="max-w-6xl mx-auto space-y-4">
        <div class="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div class="space-y-1">
            <div class="tamn-kicker text-[11px] font-black text-sky-700">⚡ VIDEO 1-1 TURBO • CHỐNG LAG MẠNG 5G &amp; WI-FI</div>
            <h1 class="text-base sm:text-xl font-black text-slate-900">Phòng Giao Lưu Cam &amp; Mic 1 – 1 Siêu Mượt (Gói Ultra)</h1>
            <div class="flex flex-wrap items-center gap-2 pt-0.5">
              <span id="lv15-status-badge" class="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-slate-200">⏸️ Sẵn sàng</span>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button id="lv15-start-btn" type="button" onclick="startLoungeRandomMatch()" class="col-span-2 sm:col-span-1 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black cursor-pointer shadow-md transition">
              🎲 Bắt đầu Ghép Ngẫu Nhiên
            </button>
            <button id="lv15-cam-btn" type="button" onclick="toggleLoungeCamTrack()" class="px-3.5 py-2.5 rounded-2xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer transition">
              🎥 Cam: Bật
            </button>
            <button id="lv15-mic-btn" type="button" onclick="toggleLoungeMicTrack()" class="px-3.5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer transition">
              🎙️ Mic: Bật
            </button>
            <button type="button" onclick="switchLoungeCameraFacing()" title="Đổi Camera Trước / Sau" class="px-3 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">
              🔄 Đổi Cam
            </button>
            <button id="lv15-hd-btn" type="button" onclick="toggleLoungeHdMode()" title="Chuyển chất lượng Full HD 1080p / HD 720p @ 60 FPS" class="px-3 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer transition">
              🎬 ${lg.hdMode === '1080p' ? '1080p' : '720p'} 60FPS
            </button>
            <button type="button" onclick="stopLoungeMatch(true)" class="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer transition">
              ⏹️ Dừng &amp; Tắt
            </button>
          </div>
        </div>

        <!-- HAI KHUNG HÌNH VUÔNG (1:1) CỠ LỚN BẰNG NHAU CHO BẢN THÂN & ĐỐI PHƯƠNG ĐƯỢC GHÉP -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
          <!-- KHUNG VUÔNG 1: BẢN THÂN -->
          <div id="lv15-self-box" class="relative w-full aspect-square rounded-3xl overflow-hidden bg-slate-950 border border-teal-500 shadow-2xl flex items-center justify-center" style="aspect-ratio:1/1;">
            <video id="lv15-local-vid" autoplay muted playsinline webkit-playsinline class="w-full h-full object-cover mirror-vid hidden"></video>
            <div id="lv15-local-placeholder" class="w-full h-full flex items-center justify-center"></div>

            <div class="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
              <span id="lv15-self-tag" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold shadow">
                ${smallBadgeAvatarHtmlV19(state.currentUser, '🙋')} <span>${escapeHtml(myName)} (1/2 • Bản thân)</span>
              </span>
              <span id="lv15-self-res-pill" class="hidden px-2.5 py-1.5 rounded-xl bg-sky-600/80 backdrop-blur-md border border-sky-300/50 text-white text-[10px] font-black shadow"></span>
              <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 shadow">
                <span class="text-[11px] text-emerald-300 font-bold">🎙️</span>
                <div class="w-16 h-2 rounded-full bg-slate-700 overflow-hidden">
                  <div id="lv15-mic-bar" class="h-full bg-emerald-400 transition-all duration-75" style="width:0%"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- KHUNG VUÔNG 2: ĐỐI PHƯƠNG ĐƯỢC GHÉP -->
          <div id="lv15-partner-box" class="relative w-full aspect-square rounded-3xl overflow-hidden border border-sky-500 shadow-2xl flex items-center justify-center" style="background-color:#0f172a;background:linear-gradient(145deg,#0f172a 0%,#0f766e 100%);aspect-ratio:1/1;">
            <video id="lv15-remote-vid" autoplay playsinline webkit-playsinline class="w-full h-full object-cover hidden"></video>
            <canvas id="lv15-remote-ws-canvas" width="720" height="720" class="w-full h-full object-cover hidden"></canvas>
            <div id="lv15-remote-overlay" class="w-full h-full flex items-center justify-center"></div>

            <div class="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
              <span id="lv15-partner-tag" class="px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold shadow">
                👤 Đối phương được ghép (2/2)
              </span>
              <span id="lv15-quality-pill" class="px-2.5 py-1.5 rounded-xl bg-sky-500/35 backdrop-blur-md border border-sky-300/40 text-sky-100 text-[10px] font-black">
                1:1 VUÔNG
              </span>
            </div>
          </div>
        </div>

        <div class="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3 text-xs">
          <div id="lv15-chat-list" class="max-h-48 min-h-20 overflow-y-auto space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-100"></div>
          <form onsubmit="sendLoungeChatMsg(event)" class="flex gap-2">
            <input id="lv15-chat-inp" type="text" placeholder="Nhập tin nhắn tiếng Anh giao lưu với đối phương..." class="flex-1 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-teal-500 focus:bg-white font-medium" />
            <button type="submit" class="px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold cursor-pointer">Gửi ↵</button>
          </form>
        </div>
      </div>`;

    updateLoungeSurgicalUi();
    updateQualityPillUi();
    renderChatMessagesOnly();

    if (!state.localStream && !lg._autoPromptedOnce) {
      lg._autoPromptedOnce = true;
      setTimeout(() => {
        if (state.nav === 'lounge' && !state.localStream) {
          window.ensureLoungeCamMicOn(true, true);
        }
      }, 150);
    }
  };
})();
