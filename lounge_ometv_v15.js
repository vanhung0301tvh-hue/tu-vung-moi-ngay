/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v15 — PHÒNG GIAO LƯU 1-1 CHUẨN OME.TV (DUAL-ENGINE WEBRTC + RELAY)
 * 1. Hiển thị trực tiếp Camera & Micro 2 chiều thời gian thực (WebRTC P2P ưu tiên +
 *    Tự động chuyển mạch HTTPS Live Relay nếu mạng 5G CGNAT chặn UDP).
 * 2. Luật ghép chuẩn 100% Ome.tv:
 *    - CHỈ ghép những người dùng Gói ULTRA đang trực tiếp mở mục "Giao lưu" (state.nav === 'lounge')
 *      VÀ chủ động bấm nút "🎲 Bắt đầu Ghép Ngẫu Nhiên".
 *    - Người dùng Ultra đang chơi Game, làm Đề, Học Nghe/Đọc/Viết/Ngữ pháp, ở Trang chủ
 *      hoặc vừa thoát mục Giao lưu TUYỆT ĐỐI KHÔNG BAO GIỜ bị bắt ghép!
 * 3. Khung hiển thị Bản thân (1/2) & Đối phương được ghép (2/2) CỠ LỚN & HÌNH VUÔNG 1:1
 *    (aspect-square), kèm khung ảnh đại diện bên trong HÌNH VUÔNG CỠ LỚN khi tắt Cam.
 * ========================================================================== */

(function () {
  const QUEUE_KEY = 'tamn-ometv-queue-v15-1939eb1958fd';
  const NTFY_OMETV_TOPIC = 'tamn_ometv_live_v151_1939eb1958fd';
  const HEARTBEAT_MS = 3800;
  const STALE_TTL_MS = 13000;

  const lg = {
    peer: null,
    peerId: '',
    peerReady: false,
    partnerPeerId: '',
    activeCall: null,
    dataConn: null,
    remoteStream: null,
    webrtcMediaActive: false,
    searching: false,
    connected: false,
    facingMode: 'user', // 'user' | 'environment'
    partnerCamOn: true,
    partnerMicOn: true,
    waitingCount: 0,
    hbTimer: null,
    sse: null,
    roomSse: null,
    roomTopic: '',
    seenMsgIds: new Set(),
    callSeconds: 0,
    callClockTimer: null,
    audioCtx: null,
    micMeterRaf: null,
    synthFallbackStream: null,
    relayCheckTimer: null,
    relayPushTimer: null,
    relayPollTimer: null,
    relayAudioTimer: null,
    relayMediaRec: null,
    lastRemoteAudioTs: 0,
    lastRemoteFrameTs: 0,
    _autoPromptedOnce: false,
    _pollingBusy: false
  };

  function getTextDbBase() {
    return (window.TAMN_CLOUD_CONFIG && window.TAMN_CLOUD_CONFIG.textDbBase) || 'https://textdb.dev/api/data';
  }

  async function kvGetJson(key, timeoutMs = 4200) {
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

  async function kvPutJson(key, obj, timeoutMs = 4200) {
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

  async function queueGet() {
    const [parsed, ntfyLines] = await Promise.all([
      kvGetJson(QUEUE_KEY, 4000),
      fetch(`https://ntfy.sh/${NTFY_OMETV_TOPIC}/json?poll=1&since=14s`, { cache: 'no-store' })
        .then(r => r.ok ? r.text() : '')
        .catch(() => '')
    ]);
    const slots = (parsed && typeof parsed.slots === 'object' && parsed.slots !== null) ? Object.assign({}, parsed.slots) : {};
    if (ntfyLines) {
      ntfyLines.split('\n').forEach(line => {
        if (!line.trim()) return;
        try {
          const outer = JSON.parse(line);
          const msg = outer.message ? JSON.parse(outer.message) : outer;
          if (!msg || !msg.p) return;
          if ((msg.a === 'join' || msg.a === 'hb') && msg.prof && msg.prof.peerId) {
            if (!slots[msg.p] || Number(msg.ts || 0) >= Number(slots[msg.p].ts || 0)) {
              slots[msg.p] = msg.prof;
            }
          } else if (msg.a === 'leave' || msg.a === 'matched') {
            delete slots[msg.p];
            if (msg.to) delete slots[msg.to];
          }
        } catch {}
      });
    }
    return { slots };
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

  function pingOmeWakeup(action, extra = {}) {
    postNtfyJson(NTFY_OMETV_TOPIC, Object.assign({ p: lg.peerId, a: action, ts: Date.now() }, extra));
  }

  // Khung ảnh đại diện HÌNH VUÔNG CỠ LỚN (192x192 trên ĐT, 256x256 trên Laptop) khi tắt Cam
  function largeSquareAvatarHtml(u, labelSub = '') {
    const name = u ? (u.name || u.username || 'Học viên Ultra') : 'Bạn';
    const initial = String(name).trim().slice(0, 1).toUpperCase() || 'U';
    const bg = (u && u.color) || '#0d9488';
    return `
      <div class="flex flex-col items-center justify-center text-center gap-4 p-5 select-none w-full h-full">
        <div class="w-48 h-48 sm:w-64 sm:h-64 aspect-square rounded-3xl border-4 border-teal-400/90 shadow-2xl overflow-hidden flex items-center justify-center font-black text-6xl sm:text-7xl text-white shrink-0" style="background:${bg};">
          ${u && u.avatar ? `<img src="${u.avatar}" alt="${escapeHtml(name)}" class="w-full h-full object-cover" />` : escapeHtml(initial)}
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
      avatar: (u.avatar && u.avatar.length < 35000) ? u.avatar : '',
      color: u.color || '#0d9488',
      topRank: u.topRank || 0,
      camOn: Boolean(state.loungeCamOn),
      micOn: Boolean(state.loungeMicOn),
      inLounge: state.nav === 'lounge',
      ts: Date.now()
    };
  }

  // Tạo stream dự phòng nếu máy bàn không gắn Webcam để kết nối WebRTC 2 chiều vẫn thông suốt
  function getOrCreateFallbackMediaStream() {
    if (lg.synthFallbackStream) return lg.synthFallbackStream;
    try {
      const cvs = document.createElement('canvas');
      cvs.width = 480;
      cvs.height = 480;
      const ctx = cvs.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 480, 480);
      const vStream = cvs.captureStream ? cvs.captureStream(4) : new MediaStream();
      vStream.getVideoTracks().forEach(t => { t.enabled = false; });
      lg.synthFallbackStream = vStream;
      return vStream;
    } catch {
      return new MediaStream();
    }
  }

  function attachStreamsToVideoTags() {
    const localVid = document.getElementById('ometv-local-vid');
    const localPh = document.getElementById('ometv-local-placeholder');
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

    const remVid = document.getElementById('ometv-remote-vid');
    const remRelayImg = document.getElementById('ometv-remote-relay-img');
    const remOverlay = document.getElementById('ometv-remote-overlay');
    if (remVid) {
      const hasWebRtcRemoteVid = Boolean(
        lg.connected &&
        lg.remoteStream &&
        lg.remoteStream.getVideoTracks().some(t => t.readyState === 'live') &&
        lg.partnerCamOn !== false
      );
      const hasRelayRemoteImg = Boolean(
        lg.connected &&
        !hasWebRtcRemoteVid &&
        lg.partnerCamOn !== false &&
        remRelayImg &&
        remRelayImg.dataset.hasFrame === '1'
      );

      if (lg.connected && lg.remoteStream) {
        if (remVid.srcObject !== lg.remoteStream) {
          remVid.srcObject = lg.remoteStream;
        }
        remVid.muted = false;
        remVid.play().catch(() => {});
      } else {
        remVid.srcObject = null;
      }

      if (hasWebRtcRemoteVid) {
        remVid.classList.remove('hidden');
        if (remRelayImg) remRelayImg.classList.add('hidden');
        if (remOverlay) remOverlay.classList.add('hidden');
      } else if (hasRelayRemoteImg) {
        remVid.classList.add('hidden');
        remRelayImg.classList.remove('hidden');
        if (remOverlay) remOverlay.classList.add('hidden');
      } else {
        remVid.classList.add('hidden');
        if (remRelayImg) remRelayImg.classList.add('hidden');
        if (remOverlay) remOverlay.classList.remove('hidden');
      }
    }
  }

  function startLocalMicMeter() {
    cancelAnimationFrame(lg.micMeterRaf);
    if (!state.localStream || !state.loungeMicOn || !state.localStream.getAudioTracks().length) {
      const bar = document.getElementById('ometv-mic-bar');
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
        const bar = document.getElementById('ometv-mic-bar');
        if (bar) bar.style.width = `${pct}%`;
        lg.micMeterRaf = requestAnimationFrame(tick);
      };
      lg.micMeterRaf = requestAnimationFrame(tick);
    } catch {}
  }

  // Bật Camera & Micro thực tế (tự động thử linh hoạt từ khung vuông 720x720 xuống cấu hình cơ bản)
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

      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: wantVideo ? { facingMode: lg.facingMode, width: { ideal: 640 }, height: { ideal: 640 } } : false,
          audio: wantAudio ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false
        });
      } catch {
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

      state.localStream = stream;
      state.loungeCamOn = stream.getVideoTracks().some(t => t.enabled);
      state.loungeMicOn = stream.getAudioTracks().some(t => t.enabled);
      state.deviceCamOk = state.loungeCamOn || state.deviceCamOk;
      state.deviceMicOk = state.loungeMicOn || state.deviceMicOk;
      if (typeof updateDeviceGateUi === 'function') updateDeviceGateUi();

      // Thay thế trực tiếp track trong cuộc gọi WebRTC đang diễn ra mà không làm rớt kết nối
      if (lg.activeCall && lg.activeCall.peerConnection) {
        const senders = lg.activeCall.peerConnection.getSenders();
        const vTrack = stream.getVideoTracks()[0];
        const aTrack = stream.getAudioTracks()[0];
        senders.forEach(s => {
          if (s.track && s.track.kind === 'video' && vTrack) s.replaceTrack(vTrack).catch(() => {});
          if (s.track && s.track.kind === 'audio' && aTrack) s.replaceTrack(aTrack).catch(() => {});
        });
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

  // Đồng bộ các hàm cũ trong app.js sang hệ thống Ome.tv v15 mới
  window.setLoungeMedia = async function (wantVid, wantAud) {
    if (!wantVid && !wantAud) {
      window.stopOmeTvMatch(true);
      return;
    }
    await window.ensureLoungeCamMicOn(Boolean(wantVid), Boolean(wantAud));
  };
  window.matchRandomLoungePartner = function () {
    window.startOmeTvRandomMatch();
  };

  // Nếu người dùng đang ở Phòng Giao Lưu mà bấm nút "🎥🎙️ Bật Cam/Mic" trên thanh Header trên cùng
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

  // Tự động tải dự phòng thư viện PeerJS từ jsDelivr / cdnjs nếu mạng nhà mạng chặn unpkg
  function loadPeerJsScriptFallback() {
    if (typeof Peer !== 'undefined') return Promise.resolve(true);
    const urls = [
      'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js'
    ];
    return new Promise((resolve) => {
      let idx = 0;
      const tryNext = () => {
        if (typeof Peer !== 'undefined') { resolve(true); return; }
        if (idx >= urls.length) { resolve(false); return; }
        const s = document.createElement('script');
        s.src = urls[idx++];
        s.onload = () => resolve(typeof Peer !== 'undefined');
        s.onerror = tryNext;
        document.head.appendChild(s);
      };
      tryNext();
    });
  }

  async function ensurePeerReady() {
    if (lg.peer && lg.peerReady && !lg.peer.destroyed && lg.peerId) {
      return lg.peerId;
    }
    await loadPeerJsScriptFallback();
    if (typeof Peer === 'undefined') {
      // Kể cả khi CDN PeerJS bị tường lửa chặn hoàn toàn, vẫn cấp mã phiên để chạy Engine 2 HTTPS Relay!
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
            iceServers: [
              { urls: 'stun:stun.cloudflare.com:3478' },
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
              { urls: 'stun:stun2.l.google.com:19302' },
              { urls: 'stun:global.stun.twilio.com:3478' }
            ]
          }
        });
        lg.peer = p;
        const timeout = setTimeout(() => {
          if (!lg.peerId) lg.peerId = customId;
          lg.peerReady = true;
          resolve(lg.peerId);
        }, 5000);

        p.on('open', (id) => {
          clearTimeout(timeout);
          lg.peerId = id;
          lg.peerReady = true;
          resolve(id);
        });

        // CHỈ nhận cuộc gọi khi người dùng ĐANG MỞ MỤC GIAO LƯU VÀ ĐANG GHÉP!
        p.on('call', (incomingCall) => {
          if (state.nav !== 'lounge' || (!lg.searching && !lg.connected)) {
            try { incomingCall.close(); } catch {}
            return;
          }
          if (lg.connected && lg.partnerPeerId && incomingCall.peer !== lg.partnerPeerId) {
            try { incomingCall.close(); } catch {}
            return;
          }
          // Chống xung đột gọi kép (glare): nếu cả 2 gọi nhau cùng lúc, giữ 1 chiều thống nhất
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

  // Kênh tín hiệu kép: Gửi đồng thời qua WebRTC DataChannel + HTTPS Room SSE (đảm bảo 100% xuyên mọi mạng 5G/Wi-Fi)
  function sendDualSignal(payload) {
    const msg = Object.assign({}, payload, {
      mid: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4),
      fromPeer: lg.peerId
    });
    lg.seenMsgIds.add(msg.mid);
    if (lg.dataConn && lg.dataConn.open) {
      try { lg.dataConn.send(msg); } catch {}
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
    const topic = 'tamn_rv15_' + sorted;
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
    }, 350);
  }

  function closeSharedRoomChannel() {
    if (lg.roomSse) { try { lg.roomSse.close(); } catch {} lg.roomSse = null; }
    lg.roomTopic = '';
  }

  // =========================================================================
  // ENGINE 2: HTTPS LIVE VIDEO & AUDIO RELAY FALLBACK (CHO MẠNG 5G CGNAT CHẶN UDP)
  // Chỉ tự động bật nếu sau 3.2 giây cuộc gọi WebRTC trực tiếp chưa nhận được luồng hình!
  // =========================================================================
  function stopHttpsMediaRelayFallback() {
    clearTimeout(lg.relayCheckTimer);
    clearInterval(lg.relayPushTimer);
    clearInterval(lg.relayPollTimer);
    clearInterval(lg.relayAudioTimer);
    if (lg.relayMediaRec && lg.relayMediaRec.state !== 'inactive') {
      try { lg.relayMediaRec.stop(); } catch {}
    }
    lg.relayMediaRec = null;
    const remRelayImg = document.getElementById('ometv-remote-relay-img');
    if (remRelayImg) {
      remRelayImg.dataset.hasFrame = '0';
      remRelayImg.classList.add('hidden');
    }
  }

  function startHttpsMediaRelayFallback() {
    stopHttpsMediaRelayFallback();
    if (!lg.connected || !lg.peerId || !lg.partnerPeerId || lg.webrtcMediaActive) return;

    const cvs = document.createElement('canvas');
    cvs.width = 240;
    cvs.height = 240;
    const ctx = cvs.getContext('2d');

    // Đẩy khung hình vuông Camera của mình lên kênh HTTPS riêng
    lg.relayPushTimer = setInterval(() => {
      if (!lg.connected || state.nav !== 'lounge' || lg.webrtcMediaActive) {
        stopHttpsMediaRelayFallback();
        return;
      }
      if (!state.loungeCamOn || !state.localStream) return;
      const localVid = document.getElementById('ometv-local-vid');
      if (!localVid || localVid.readyState < 2) return;
      try {
        const vw = localVid.videoWidth || 240;
        const vh = localVid.videoHeight || 240;
        const side = Math.min(vw, vh);
        const sx = Math.floor((vw - side) / 2);
        const sy = Math.floor((vh - side) / 2);
        ctx.drawImage(localVid, sx, sy, side, side, 0, 0, 240, 240);
        const jpg = cvs.toDataURL('image/jpeg', 0.42);
        kvPutJson('tamn-vf15-' + lg.peerId, { f: jpg, ts: Date.now() }, 2500);
      } catch {}
    }, 1050);

    // Đọc khung hình vuông Camera + âm thanh của đối phương
    lg.relayPollTimer = setInterval(async () => {
      if (!lg.connected || state.nav !== 'lounge' || lg.webrtcMediaActive || !lg.partnerPeerId) return;
      if (lg.partnerCamOn) {
        const vf = await kvGetJson('tamn-vf15-' + lg.partnerPeerId, 2500);
        if (vf && vf.f && vf.ts && vf.ts > lg.lastRemoteFrameTs && (Date.now() - vf.ts) < 12000) {
          lg.lastRemoteFrameTs = vf.ts;
          const remRelayImg = document.getElementById('ometv-remote-relay-img');
          if (remRelayImg) {
            remRelayImg.src = vf.f;
            remRelayImg.dataset.hasFrame = '1';
            attachStreamsToVideoTags();
          }
        }
      }
      if (lg.partnerMicOn) {
        const af = await kvGetJson('tamn-af15-' + lg.partnerPeerId, 2500);
        if (af && af.a && af.ts && af.ts > lg.lastRemoteAudioTs && (Date.now() - af.ts) < 10000) {
          lg.lastRemoteAudioTs = af.ts;
          try {
            const aud = new Audio(af.a);
            aud.play().catch(() => {});
          } catch {}
        }
      }
    }, 1050);

    // Đẩy các đoạn thu âm ngắn Opus từ Micro nếu đang bật Mic
    if (typeof MediaRecorder !== 'undefined' && state.localStream && state.localStream.getAudioTracks().length) {
      const recordSlice = () => {
        if (!lg.connected || state.nav !== 'lounge' || lg.webrtcMediaActive || !state.loungeMicOn || !state.localStream) return;
        try {
          const audOnly = new MediaStream(state.localStream.getAudioTracks());
          const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
          const rec = new MediaRecorder(audOnly, mime ? { mimeType: mime, audioBitsPerSecond: 16000 } : { audioBitsPerSecond: 16000 });
          lg.relayMediaRec = rec;
          const chunks = [];
          rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
          rec.onstop = () => {
            if (!chunks.length || !lg.connected || lg.webrtcMediaActive) return;
            const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            if (blob.size > 28000) return;
            const fr = new FileReader();
            fr.onloadend = () => {
              if (typeof fr.result === 'string') {
                kvPutJson('tamn-af15-' + lg.peerId, { a: fr.result, ts: Date.now() }, 2500);
              }
            };
            fr.readAsDataURL(blob);
          };
          rec.start();
          setTimeout(() => { if (rec.state === 'recording') { try { rec.stop(); } catch {} } }, 1650);
        } catch {}
      };
      lg.relayAudioTimer = setInterval(recordSlice, 1800);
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
    lg.lastRemoteAudioTs = 0;
    lg.lastRemoteFrameTs = 0;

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
      const el = document.getElementById('ometv-call-timer');
      if (el) {
        const m = String(Math.floor(lg.callSeconds / 60)).padStart(2, '0');
        const s = String(lg.callSeconds % 60).padStart(2, '0');
        el.textContent = `${m}:${s}`;
      }
    }, 1000);

    // Nếu sau 3.2s mạng di động 5G CGNAT chặn UDP WebRTC, tự động bật Engine 2 HTTPS Relay
    clearTimeout(lg.relayCheckTimer);
    lg.relayCheckTimer = setTimeout(() => {
      if (lg.connected && !lg.webrtcMediaActive && state.nav === 'lounge') {
        startHttpsMediaRelayFallback();
      }
    }, 3200);

    state.loungeMsgs = [{
      from: 'Hệ thống Ome.tv',
      text: `🎉 Đã ghép trực tiếp 1-1 thành công${state.loungePartner ? ' với ' + state.loungePartner.name : ''}! Hai bạn đang kết nối trực tiếp trong Phòng Giao Lưu.`,
      sys: true
    }];
    updateLoungeSurgicalUi();
    renderChatMessagesOnly();
  }

  function bindMediaCallEvents(call, remoteProfile, partnerPid) {
    lg.activeCall = call;
    establishMatchedSession(remoteProfile, partnerPid || call.peer);

    call.on('stream', (remStream) => {
      lg.remoteStream = remStream;
      if (remStream.getVideoTracks().length > 0 || remStream.getAudioTracks().length > 0) {
        lg.webrtcMediaActive = true;
        stopHttpsMediaRelayFallback();
      }
      remStream.getTracks().forEach(t => {
        t.onunmute = () => {
          lg.webrtcMediaActive = true;
          stopHttpsMediaRelayFallback();
          updateLoungeSurgicalUi();
        };
      });
      updateLoungeSurgicalUi();
    });

    call.on('close', () => {
      if (lg.activeCall !== call) return;
      if (lg.connected) handleRemoteDisconnected('👋 Cuộc trò chuyện 1-1 đã kết thúc.');
    });
  }

  function handleRemoteDisconnected(reasonMsg) {
    stopHttpsMediaRelayFallback();
    closeSharedRoomChannel();
    if (lg.activeCall) { try { lg.activeCall.close(); } catch {} lg.activeCall = null; }
    if (lg.dataConn) { try { lg.dataConn.close(); } catch {} lg.dataConn = null; }
    lg.remoteStream = null;
    lg.webrtcMediaActive = false;
    lg.connected = false;
    lg.searching = false;
    lg.partnerPeerId = '';
    state.loungePartner = null;
    clearInterval(lg.callClockTimer);
    if (reasonMsg) notify(reasonMsg);
    updateLoungeSurgicalUi();
  }

  async function removeSelfFromQueueAsync() {
    if (!lg.peerId) return;
    pingOmeWakeup('leave');
    try {
      const qObj = await queueGet();
      if (qObj.slots && qObj.slots[lg.peerId]) {
        delete qObj.slots[lg.peerId];
        await queuePut(qObj);
      }
    } catch {}
  }

  // Vòng lặp hàng chờ chuẩn Ome.tv: CHỈ chạy khi state.nav === 'lounge' & lg.searching === true!
  async function pollAndHeartbeatOmeQueue() {
    if (state.nav !== 'lounge' || !lg.searching || lg.connected || !lg.peerId || lg._pollingBusy) return;
    lg._pollingBusy = true;
    try {
      const now = Date.now();
      const qObj = await queueGet();
      const slots = qObj.slots || {};

      // Loại bỏ ngay các phiên hết hạn (>13s không gửi nhịp tim vì đã sang tab Game / thoát trang)
      Object.keys(slots).forEach(pid => {
        const s = slots[pid];
        if (!s || s.inLounge === false || (now - Number(s.ts || 0)) > STALE_TTL_MS) {
          delete slots[pid];
        }
      });

      if (state.nav !== 'lounge' || !lg.searching || lg.connected) return;

      // Tìm người dùng Ultra khác CŨNG ĐANG MỞ PHÒNG GIAO LƯU VÀ ĐANG CHỜ GHÉP
      const myUsername = state.currentUser ? String(state.currentUser.username || '').toLowerCase() : '';
      const candidates = Object.values(slots).filter(s => {
        if (!s || !s.peerId || s.peerId === lg.peerId) return false;
        if (myUsername && s.username && String(s.username).toLowerCase() === myUsername) return false;
        return true;
      });
      lg.waitingCount = candidates.length + 1;

      if (candidates.length > 0 && !lg.connected) {
        candidates.sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
        const target = candidates[0];
        const mySlotAlreadyInQueue = Boolean(slots[lg.peerId]);

        // Nếu cả 2 vừa bấm cùng một mili-giây và đều đã nằm trong hàng chờ, chỉ 1 bên chủ động quay số để tránh xung đột!
        if (mySlotAlreadyInQueue && lg.peerId < target.peerId) {
          const myProfWait = buildMyProfilePayload();
          slots[lg.peerId] = myProfWait;
          await queuePut({ slots, updatedAt: now });
          pingOmeWakeup('hb', { prof: myProfWait });
          updateLoungeSurgicalUi();
          return;
        }

        // Xóa cả 2 khỏi hàng chờ để không người thứ 3 nào chen vào cặp 1-1 này
        delete slots[target.peerId];
        delete slots[lg.peerId];
        await queuePut({ slots, updatedAt: now });

        const myProf = buildMyProfilePayload();
        // Đánh thức đối phương tức thì qua cả SSE lẫn WebRTC P2P
        pingOmeWakeup('matched', { to: target.peerId, callerProfile: myProf });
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

      // Chưa có đối phương nào khác đang bấm Ghép trong Phòng Giao Lưu -> ghi nhịp tim chờ của mình
      const myProf = buildMyProfilePayload();
      slots[lg.peerId] = myProf;
      await queuePut({ slots, updatedAt: now });
      pingOmeWakeup('hb', { prof: myProf });
      updateLoungeSurgicalUi();
    } finally {
      lg._pollingBusy = false;
    }
  }

  function startOmeSseListener() {
    if (lg.sse || typeof EventSource === 'undefined') return;
    try {
      const es = new EventSource(`https://ntfy.sh/${NTFY_OMETV_TOPIC}/sse`);
      es.onmessage = (ev) => {
        try {
          const d = JSON.parse(ev.data);
          const msg = d.message ? JSON.parse(d.message) : d;
          if (!msg || msg.p === lg.peerId) return;
          if (state.nav !== 'lounge') return;

          // Nếu đối phương đã chọn ghép đích danh mình qua hàng chờ
          if (msg.a === 'matched' && msg.to === lg.peerId && lg.searching && !lg.connected && msg.callerProfile) {
            establishMatchedSession(msg.callerProfile, msg.callerProfile.peerId || msg.p);
            return;
          }
          if (lg.searching && !lg.connected) {
            pollAndHeartbeatOmeQueue();
          }
        } catch {}
      };
      lg.sse = es;
    } catch {}
  }

  // BẮT ĐẦU GHÉP NGẪU NHIÊN 1-1 (Giống nút Start trên Ome.tv — chỉ hoạt động trong Phòng Giao Lưu!)
  window.startOmeTvRandomMatch = async function () {
    if (state.nav !== 'lounge') {
      notify('⚠️ Bạn chỉ có thể bấm Ghép ngẫu nhiên khi đang ở trực tiếp trong Phòng Giao Lưu!');
      return;
    }
    if (!getPlanLimits().canLoungeCamMic && !isAdmin()) {
      notify('💎 Tính năng Giao lưu Cam & Mic 1-1 chỉ dành cho Gói ULTRA!');
      return;
    }

    // Mở khóa âm thanh trình duyệt di động ngay trên thao tác chạm nút của người dùng
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!lg.audioCtx) lg.audioCtx = new AC();
        if (lg.audioCtx.state === 'suspended') lg.audioCtx.resume().catch(() => {});
      }
    } catch {}

    // Nếu đang nói chuyện với 1 người -> bấm nút này sẽ chuyển sang người tiếp theo (Next) giống Ome.tv!
    if (lg.connected) {
      sendDualSignal({ type: 'bye' });
      handleRemoteDisconnected('');
    }

    // Tự động bật Camera & Micro trước khi vào hàng chờ để 2 bên thấy mặt & nghe tiếng nhau!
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
    renderChatMessagesOnly();

    startOmeSseListener();
    clearInterval(lg.hbTimer);
    await pollAndHeartbeatOmeQueue();
    pingOmeWakeup('join');
    lg.hbTimer = setInterval(() => {
      if (state.nav !== 'lounge' || !lg.searching || lg.connected) {
        clearInterval(lg.hbTimer);
        return;
      }
      pollAndHeartbeatOmeQueue();
    }, HEARTBEAT_MS);
  };

  // DỪNG GHÉP / TẮT CAM MIC (Giống nút Stop trên Ome.tv)
  window.stopOmeTvMatch = function (alsoTurnOffCam = false) {
    clearInterval(lg.hbTimer);
    clearInterval(lg.callClockTimer);
    if (lg.connected) sendDualSignal({ type: 'bye' });
    stopHttpsMediaRelayFallback();
    closeSharedRoomChannel();
    if (lg.activeCall) { try { lg.activeCall.close(); } catch {} lg.activeCall = null; }
    if (lg.dataConn) { try { lg.dataConn.close(); } catch {} lg.dataConn = null; }
    lg.remoteStream = null;
    lg.webrtcMediaActive = false;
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
  };

  // Được gọi tự động từ cleanup() ngay khoảnh khắc người dùng chuyển sang Game / Nghe / Đọc / Trang chủ!
  window.leaveLoungeAndCleanupV15 = function () {
    lg._autoPromptedOnce = false;
    window.stopOmeTvMatch(true);
    if (lg.sse) { try { lg.sse.close(); } catch {} lg.sse = null; }
  };

  window.addEventListener('beforeunload', () => {
    window.leaveLoungeAndCleanupV15();
  });

  window.sendOmeTvChatMsg = function (e) {
    e.preventDefault();
    const inp = document.getElementById('ometv-chat-inp');
    const txt = (inp && inp.value || '').trim();
    if (!txt) return;
    const myName = state.currentUser ? state.currentUser.name : 'Bạn';
    state.loungeMsgs.push({ from: myName, text: txt, me: true });
    sendDualSignal({ type: 'chat', from: myName, text: txt });
    inp.value = '';
    renderChatMessagesOnly();
  };

  function renderChatMessagesOnly() {
    const box = document.getElementById('ometv-chat-list');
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

  // Cập nhật giao diện mượt mà KHÔNG phá hủy thẻ <video>
  function updateLoungeSurgicalUi() {
    if (state.nav !== 'lounge') return;
    attachStreamsToVideoTags();

    const localPh = document.getElementById('ometv-local-placeholder');
    if (localPh && (!state.loungeCamOn || !state.localStream)) {
      localPh.innerHTML = largeSquareAvatarHtml(
        state.currentUser,
        state.loungeMicOn ? '🎙️ Micro đang Bật • Camera đang Tắt' : 'Bấm "🎥 Cam" để hiện hình hoặc "🎲 Bắt đầu Ghép"'
      );
    }

    const remOverlay = document.getElementById('ometv-remote-overlay');
    if (remOverlay) {
      if (lg.connected && state.loungePartner) {
        remOverlay.innerHTML = largeSquareAvatarHtml(
          state.loungePartner,
          lg.partnerCamOn
            ? '📡 Đang đồng bộ hình ảnh trực tiếp từ đối phương...'
            : (lg.partnerMicOn ? '🎙️ Đang nói chuyện trực tiếp (Đối phương tắt Cam)' : '🔇 Đối phương đang tắt Cam & Mic')
        );
      } else if (lg.searching) {
        remOverlay.innerHTML = `
          <div class="flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div class="relative flex items-center justify-center w-44 h-44 sm:w-56 sm:h-56">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-3xl bg-teal-400 opacity-25"></span>
              <div class="relative w-40 h-40 sm:w-52 sm:h-52 rounded-3xl bg-teal-500/20 border-4 border-teal-400 flex items-center justify-center text-6xl shadow-2xl">🎲</div>
            </div>
            <div class="space-y-1.5 max-w-sm">
              <div class="font-black text-base sm:text-xl text-white">Đang tìm người trong Phòng Giao Lưu...</div>
              <p class="text-xs sm:text-sm text-teal-100 leading-relaxed">Chỉ ghép với học viên <strong>Gói Ultra</strong> khác cũng đang mở trực tiếp <strong>Phòng Giao Lưu</strong> và bấm Ghép (giống 100% Ome.tv — không bắt ghép người đang chơi Game hay ở mục khác).</p>
            </div>
          </div>`;
      } else {
        remOverlay.innerHTML = `
          <div class="flex flex-col items-center justify-center text-center p-6 space-y-4">
            <div class="w-44 h-44 sm:w-56 sm:h-56 aspect-square rounded-3xl bg-white/10 border-4 border-dashed border-sky-400/60 flex items-center justify-center text-6xl sm:text-7xl shadow-inner">🌍</div>
            <div class="space-y-1 max-w-sm">
              <div class="font-black text-base sm:text-xl text-white">Khung Đối Phương (Chưa Bắt Đầu Ghép)</div>
              <p class="text-xs sm:text-sm text-slate-200 leading-relaxed">Bấm nút vàng <strong class="text-amber-300">"🎲 Bắt đầu Ghép Ngẫu Nhiên"</strong> để kết nối Cam & Mic 1-1 với học viên Ultra đang trực tuyến trong phòng.</p>
            </div>
          </div>`;
      }
    }

    const statusBadge = document.getElementById('ometv-status-badge');
    if (statusBadge) {
      if (lg.connected && state.loungePartner) {
        statusBadge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500 text-slate-950 shadow';
        statusBadge.innerHTML = `🟢 Đang giao lưu 1-1 với ${escapeHtml(state.loungePartner.name)} • <span id="ometv-call-timer" class="font-mono">00:00</span>`;
      } else if (lg.searching) {
        statusBadge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-amber-400 text-slate-950 animate-pulse';
        statusBadge.textContent = '🔍 Đang tìm người đang mở Phòng Giao Lưu...';
      } else {
        statusBadge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-slate-200';
        statusBadge.textContent = '⏸️ Đang xem trước Cam (Chưa vào hàng chờ ghép)';
      }
    }

    const startBtn = document.getElementById('ometv-start-btn');
    if (startBtn) {
      startBtn.innerHTML = lg.connected
        ? '⏭️ Người tiếp theo (Next)'
        : (lg.searching ? '🔄 Đang tìm... (Làm mới)' : '🎲 Bắt đầu Ghép Ngẫu Nhiên');
    }

    const camBtn = document.getElementById('ometv-cam-btn');
    if (camBtn) {
      camBtn.className = `px-3.5 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer transition ${state.loungeCamOn ? 'bg-teal-600 text-white shadow' : 'bg-rose-600 text-white'}`;
      camBtn.textContent = state.loungeCamOn ? '🎥 Cam: Bật' : '🚫 Cam: Tắt';
    }

    const micBtn = document.getElementById('ometv-mic-btn');
    if (micBtn) {
      micBtn.className = `px-3.5 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer transition ${state.loungeMicOn ? 'bg-emerald-600 text-white shadow' : 'bg-rose-600 text-white'}`;
      micBtn.textContent = state.loungeMicOn ? '🎙️ Mic: Bật' : '🔇 Mic: Tắt';
    }

    const partnerTopTag = document.getElementById('ometv-partner-tag');
    if (partnerTopTag) {
      partnerTopTag.innerHTML = lg.connected && state.loungePartner
        ? `👤 ${escapeHtml(state.loungePartner.name)} (2/2) • ${lg.partnerMicOn ? '🎙️ Mic Bật' : '🔇 Mic Tắt'}`
        : '👤 Đối phương được ghép (2/2)';
    }
  }

  // =========================================================================
  // GIAO DIỆN PHÒNG GIAO LƯU 1-1: 2 KHUNG HÌNH VUÔNG (1:1) CỠ LỚN BẰNG NHAU
  // =========================================================================
  window.renderLounge = function (v) {
    if (!getPlanLimits().canLoungeCamMic && !isAdmin()) {
      v.innerHTML = `
        <div class="max-w-xl mx-auto travel-card p-8 text-center space-y-4 border-2 border-sky-500">
          <div class="text-4xl">💎🎥🔒</div>
          <h1 class="text-xl font-black">Phòng Giao Lưu Video 1-1 Ome.tv (Đặc Quyền Gói Ultra)</h1>
          <p class="text-xs text-[var(--muted-foreground)]">Chỉ học viên <strong>Gói Ultra</strong> đang mở trực tiếp Phòng Giao Lưu mới được kết nối Camera & Micro 1-1 thời gian thực.</p>
          <div class="flex justify-center gap-2">
            <button onclick="go('pricing')" class="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-extrabold cursor-pointer">💎 Nâng Gói Ultra Ngay</button>
          </div>
        </div>`;
      return;
    }

    // Giữ nguyên cây DOM <video> nếu đang ở trong Phòng Giao Lưu để Camera không bao giờ bị tắt/nháy!
    if (document.getElementById('ometv-stage-root')) {
      updateLoungeSurgicalUi();
      renderChatMessagesOnly();
      return;
    }

    const myName = state.currentUser ? state.currentUser.name : 'Bạn';

    v.innerHTML = `
      <div id="ometv-stage-root" class="max-w-6xl mx-auto space-y-4">
        <!-- Thanh điều khiển Ome.tv gọn đẹp trên cả Điện thoại & Laptop -->
        <div class="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black text-white bg-rose-600">🎥 OME.TV 1-1 • CHỈ GHÉP KHI CẢ 2 ĐANG Ở PHÒNG GIAO LƯU</span>
              <span id="ometv-status-badge" class="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-800 text-slate-200">⏸️ Sẵn sàng</span>
            </div>
            <h1 class="text-base sm:text-xl font-black text-slate-900">Phòng Giao Lưu Cam & Mic 1 – 1 (Gói Ultra)</h1>
          </div>

          <div class="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button id="ometv-start-btn" type="button" onclick="startOmeTvRandomMatch()" class="col-span-2 sm:col-span-1 px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black cursor-pointer shadow-md transition">
              🎲 Bắt đầu Ghép Ngẫu Nhiên
            </button>
            <button id="ometv-cam-btn" type="button" onclick="toggleLoungeCamTrack()" class="px-3.5 py-2.5 rounded-2xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer transition">
              🎥 Cam: Bật
            </button>
            <button id="ometv-mic-btn" type="button" onclick="toggleLoungeMicTrack()" class="px-3.5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer transition">
              🎙️ Mic: Bật
            </button>
            <button type="button" onclick="switchLoungeCameraFacing()" title="Đổi Camera Trước / Sau" class="px-3 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">
              🔄 Đổi Cam
            </button>
            <button type="button" onclick="stopOmeTvMatch(true)" class="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer transition">
              ⏹️ Dừng & Tắt
            </button>
          </div>
        </div>

        <!-- HAI KHUNG HÌNH VUÔNG (1:1) CỠ LỚN BẰNG NHAU CHO BẢN THÂN & ĐỐI PHƯƠNG ĐƯỢC GHÉP -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-stretch">
          <!-- KHUNG VUÔNG 1: BẢN THÂN (1:1 SQUARE CỠ LỚN) -->
          <div id="ometv-self-box" class="relative w-full aspect-square rounded-3xl overflow-hidden bg-slate-950 border-4 border-teal-500 shadow-2xl flex items-center justify-center">
            <video id="ometv-local-vid" autoplay muted playsinline webkit-playsinline class="w-full h-full object-cover mirror-vid hidden"></video>
            <div id="ometv-local-placeholder" class="w-full h-full flex items-center justify-center"></div>

            <!-- Nhãn tên + Thanh sóng âm Micro trực tiếp -->
            <div class="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
              <span class="px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold shadow">
                🙋 ${escapeHtml(myName)} (1/2 • Bản thân)
              </span>
              <div class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 shadow">
                <span class="text-[11px] text-emerald-300 font-bold">🎙️</span>
                <div class="w-16 h-2 rounded-full bg-slate-700 overflow-hidden">
                  <div id="ometv-mic-bar" class="h-full bg-emerald-400 transition-all duration-75" style="width:0%"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- KHUNG VUÔNG 2: ĐỐI PHƯƠNG ĐƯỢC GHÉP (1:1 SQUARE CỠ LỚN) -->
          <div id="ometv-partner-box" class="relative w-full aspect-square rounded-3xl overflow-hidden border-4 border-sky-500 shadow-2xl flex items-center justify-center" style="background:linear-gradient(145deg,#0f172a 0%,#0f766e 100%);">
            <video id="ometv-remote-vid" autoplay playsinline webkit-playsinline class="w-full h-full object-cover hidden"></video>
            <img id="ometv-remote-relay-img" alt="Live Partner Video" data-has-frame="0" class="w-full h-full object-cover hidden" />
            <div id="ometv-remote-overlay" class="w-full h-full flex items-center justify-center"></div>

            <div class="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
              <span id="ometv-partner-tag" class="px-3 py-1.5 rounded-xl bg-slate-950/80 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold shadow">
                👤 Đối phương được ghép (2/2)
              </span>
              <span class="px-2.5 py-1.5 rounded-xl bg-sky-500/35 backdrop-blur-md border border-sky-300/40 text-sky-100 text-[10px] font-black">
                1:1 VUÔNG
              </span>
            </div>
          </div>
        </div>

        <!-- Khung Chat trực tiếp thời gian thực bên dưới 2 khung vuông lớn -->
        <div class="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3 text-xs">
          <div id="ometv-chat-list" class="max-h-48 min-h-20 overflow-y-auto space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-100"></div>
          <form onsubmit="sendOmeTvChatMsg(event)" class="flex gap-2">
            <input id="ometv-chat-inp" type="text" placeholder="Nhập tin nhắn tiếng Anh giao lưu với đối phương..." class="flex-1 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-teal-500 focus:bg-white font-medium" />
            <button type="submit" class="px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold cursor-pointer">Gửi ↵</button>
          </form>
        </div>
      </div>`;

    updateLoungeSurgicalUi();
    renderChatMessagesOnly();

    // Khi vừa mở Phòng Giao Lưu: tự động bật sẵn Cam & Mic xem trước của bản thân giống Ome.tv,
    // NHƯNG tuyệt đối chưa vào hàng chờ ghép cho tới khi người dùng bấm "🎲 Bắt đầu Ghép Ngẫu Nhiên"!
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
