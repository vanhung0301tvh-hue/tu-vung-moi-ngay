/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v14 — KHO 1.635+ VIDEO & PHIM CẮT CẢNH (5–20 PHÚT, A1→C2)
 * + QUẢN LÝ THỜI HẠN GÓI PRO/ULTRA TỰ ĐỘNG VỀ THƯỜNG KHI HẾT HẠN
 * + TÌM KIẾM ĐƠN DUYỆT BẰNG MÃ ID & NÚT HỦY DUYỆT (THU HỒI GÓI)
 * ========================================================================== */

(function () {
  const CEFR_ORDER = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };

  function cefrRank(lv) {
    const k = String(lv || 'B1').toUpperCase().match(/A1|A2|B1|B2|C1|C2/);
    return k ? (CEFR_ORDER[k[0]] || 3) : 3;
  }

  function fmtSecClock(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  window.fmtPlanDateTimeVi = function (ms) {
    const n = Number(ms || 0);
    if (!n || n <= 0) return '—';
    const d = new Date(n);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}`;
  };

  window.fmtPlanRemainingVi = function (expiresAtMs) {
    const exp = Number(expiresAtMs || 0);
    if (!exp || exp <= 0) return 'Chưa đặt hạn (Cần cập nhật kỳ hạn)';
    const diff = exp - Date.now();
    if (diff <= 0) return '⌛ Đã hết hạn (Tự về Thường)';
    const totalMins = Math.floor(diff / 60000);
    const days = Math.floor(totalMins / 1440);
    const hours = Math.floor((totalMins % 1440) / 60);
    const mins = totalMins % 60;
    if (days > 0) return `⏳ Còn ${days} ngày ${hours} giờ`;
    if (hours > 0) return `⏳ Còn ${hours} giờ ${mins} phút`;
    return `⏳ Còn ${ Math.max(1, mins) } phút`;
  };

  // =========================================================================
  // 1. NẠP 1.386+ CẢNH PHIM CẮT 5–20 PHÚT TỪ 77 PHIM + SẮP XẾP TĂNG DẦN ĐỘ KHÓ A1->C2
  // =========================================================================
  let _moviesHydrated = false;
  let _allMovieTitles = [];

  function hydrateMovieListeningCatalogV14() {
    if (_moviesHydrated) return;
    _moviesHydrated = true;
    if (!state.listeningMovieFilter) state.listeningMovieFilter = 'ALL';

    const rawMovies = Array.isArray(window.TAMN_MOVIE_SCENES_V14) ? window.TAMN_MOVIE_SCENES_V14 : [];
    const existingIds = new Set((state.listeningVideos || []).map(v => v.id));
    const movieMap = new Map();

    const convertedMovies = [];
    rawMovies.forEach((it, idx) => {
      if (!it || existingIds.has(it.id)) return;
      const lv = String(it.lv || it.cefr || 'B1').toUpperCase();
      if (it.sourceOrigin === 'khophim_v23' || it.khophimSlug) {
        const titleEn = it.title_en || it.origin_name || it.title || 'Movie';
        if (!movieMap.has(titleEn)) {
          movieMap.set(titleEn, { en: titleEn, vi: it.title_vi || it.name || titleEn, lv, count: (it.episodes || []).length || 1 });
        }
        convertedMovies.push({ ...it, difficulty: cefrRank(lv) * 1000 + idx });
        return;
      }
      const cs = Number(it.cs || 0);
      const ce = Number(it.ce || (cs + Number(it.dur || 360)));
      const dur = Math.max(60, ce - cs);
      if (it.mv && !movieMap.has(it.mv)) {
        movieMap.set(it.mv, { en: it.mv, vi: it.mvVi || it.mv, lv, count: 0 });
      }
      if (it.mv) movieMap.get(it.mv).count++;

      convertedMovies.push({
        id: it.id || (`mv14-${idx + 1}`),
        difficulty: cefrRank(lv) * 1000 + idx,
        cefr: lv,
        level: lv,
        category: 'Phim cắt cảnh (5–20p)',
        subCategory: it.cat || 'Movie short clip',
        movieName: it.mv || '',
        movieViName: it.mvVi || '',
        sceneNo: it.sc || 1,
        clipStart: cs,
        clipEnd: ce,
        title: it.t,
        uploader: `🎬 Phim ${it.mv || 'Cinema'}`,
        sourceOrigin: 'movie_v14',
        verifiedByAi: true,
        youtubeId: it.yt || '',
        durationSeconds: dur,
        viewCount: Number(it.vw) || 25000,
        img: it.yt ? `https://i.ytimg.com/vi/${it.yt}/hqdefault.jpg` : '',
        lines: (it.l || []).map(arr => ({
          en: arr[0] || '',
          vi: arr[1] || '',
          ipa: arr[2] || '',
          s: Number(arr[3]) || cs,
          e: Number(arr[4]) || (cs + 5),
          t: fmtMmSsRange(arr[3], arr[4])
        }))
      });
    });

    const kpCurated = Array.isArray(window.KHOPHIM_CURATED_16_V23) ? window.KHOPHIM_CURATED_16_V23 : [];
    kpCurated.forEach(km => {
      if (!km) return;
      if (km.title_en && !movieMap.has(km.title_en)) {
        movieMap.set(km.title_en, { en: km.title_en, vi: km.title_vi || km.title_en, lv: km.lv || 'B1', count: (km.episodes || []).length || 1 });
      }
    });

    _allMovieTitles = Array.from(movieMap.values()).sort((a, b) => cefrRank(a.lv) - cefrRank(b.lv));

    // Giữ bài do người dùng tự thêm ở đầu nếu có, đưa 16 phim CEFR kinh điển + toàn bộ kho bài học sắp xếp chuẩn A1 -> C2!
    const userVids = (state.listeningVideos || []).filter(v => v.sourceOrigin === 'user');
    const seenAll = new Set(userVids.map(v => v.id));
    const sysPool = [];
    for (const km of kpCurated) {
      if (km && km.id && !seenAll.has(km.id)) {
        seenAll.add(km.id);
        sysPool.push(km);
      }
    }
    for (const v of [...(state.listeningVideos || []).filter(x => x && x.sourceOrigin !== 'user'), ...convertedMovies]) {
      if (v && v.id && !seenAll.has(v.id)) {
        seenAll.add(v.id);
        sysPool.push(v);
      }
    }
    const sysVids = sysPool.sort((a, b) => {
      const rDiff = cefrRank(a.cefr || a.level) - cefrRank(b.cefr || b.level);
      if (rDiff !== 0) return rDiff;
      return (Number(a.durationSeconds) || 0) - (Number(b.durationSeconds) || 0);
    });

    state.listeningVideos = [...userVids, ...sysVids];
  }

  // Phát liền mạch trọn cảnh phim đã cắt [clipStart -> clipEnd]
  window.playFullCutMovieScene = function () {
    const vid = state.listeningVideos.find(x => x.id === state.listeningId) || state.listeningVideos[0];
    if (!vid || !vid.youtubeId) return;
    clearInterval(state.lsSegTimer);
    const startSec = Number(vid.clipStart || 0);
    const endSec = Number(vid.clipEnd || (startSec + Number(vid.durationSeconds || 360)));
    initListeningYoutubePlayerIfNeeded(() => {
      if (state.lsYtPlayer && typeof state.lsYtPlayer.seekTo === 'function') {
        try {
          state.lsYtPlayer.setPlaybackRate(state.listeningSpeed || 1.0);
          state.lsYtPlayer.seekTo(startSec, true);
          state.lsYtPlayer.playVideo();
          state.lsSegTimer = setInterval(() => {
            try {
              const cur = state.lsYtPlayer.getCurrentTime ? state.lsYtPlayer.getCurrentTime() : 0;
              if (endSec > startSec && cur >= endSec) {
                state.lsYtPlayer.pauseVideo();
                clearInterval(state.lsSegTimer);
                notify(`🎬 Đã phát hết cảnh cắt (${fmtSecClock(startSec)} – ${fmtSecClock(endSec)})! Hãy làm Chép chính tả hoặc Bài tập nhé.`);
              }
            } catch {
              clearInterval(state.lsSegTimer);
            }
          }, 400);
          notify(`🎬 Đang phát trọn cảnh phim: ${fmtSecClock(startSec)} → ${fmtSecClock(endSec)}`);
        } catch {}
      }
    });
  };

  // Khiên Chặn Quảng Cáo Chuẩn Cốc Cốc (No-Cookie Domain + Tự động bỏ qua luồng quảng cáo chèn ngang trong 0.2s)
  window.attachCocCocAdFreeShield = function (player, getExpectedId, getMinStartSec) {
    if (!player) return null;
    let lastCleanSec = Number(typeof getMinStartSec === 'function' ? getMinStartSec() : 0) || 0;
    let lastSkipMs = 0;
    let mutedByShield = false;

    const timer = setInterval(() => {
      try {
        if (!player || typeof player.getVideoData !== 'function') return;
        const expectedId = typeof getExpectedId === 'function' ? getExpectedId() : '';
        if (!expectedId) return;
        const vd = player.getVideoData() || {};
        const curVid = String(vd.video_id || '');
        const now = Date.now();

        // Nếu phát hiện YouTube chèn video quảng cáo khác mã bài học/bài nhạc -> Tắt tiếng & nhảy thẳng vào bài chính ngay lập tức!
        if (curVid && curVid.length >= 5 && curVid !== expectedId) {
          if (now - lastSkipMs > 1400) {
            lastSkipMs = now;
            if (typeof player.mute === 'function') { player.mute(); mutedByShield = true; }
            const minS = Number(typeof getMinStartSec === 'function' ? getMinStartSec() : 0) || 0;
            const resumeAt = Math.max(minS, lastCleanSec || 0);
            if (typeof player.loadVideoById === 'function') {
              player.loadVideoById({ videoId: expectedId, startSeconds: resumeAt });
            }
          }
          return;
        }

        // Đang phát đúng bài chính (0 quảng cáo) -> Khôi phục âm thanh & ghi nhận mốc thời gian sạch
        if (curVid === expectedId) {
          if (mutedByShield && typeof player.unMute === 'function') {
            player.unMute();
            mutedByShield = false;
          }
          if (typeof player.getCurrentTime === 'function') {
            const ct = Number(player.getCurrentTime() || 0);
            if (ct > 0) lastCleanSec = ct;
          }
        }
      } catch {}
    }, 280);

    return timer;
  };

  // Ghi đè initListeningYoutubePlayerIfNeeded: Dùng máy chủ No-Cookie + Khiên Cốc Cốc Chặn Quảng Cáo + Tua đúng mốc cảnh phim
  window.initListeningYoutubePlayerIfNeeded = function (onReadyCb) {
    if (state.nav !== 'listening' || state.listeningView !== 'practice') return;
    const vid = state.listeningVideos.find(x => x.id === state.listeningId) || state.listeningVideos[0];
    const host = document.getElementById('ls-yt-player-box');
    if (!vid || !vid.youtubeId || !host) { if (onReadyCb) onReadyCb(); return; }

    const createNow = () => {
      if (!document.getElementById('ls-yt-player-box')) return;
      try {
        clearInterval(state._lsAdShieldTimer);
        if (state.lsYtPlayer && typeof state.lsYtPlayer.destroy === 'function') {
          try { state.lsYtPlayer.destroy(); } catch {}
        }
        const pVars = {
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          playsinline: 1,
          origin: window.location.origin
        };
        if (vid.clipStart && Number(vid.clipStart) > 0) pVars.start = Math.floor(Number(vid.clipStart));
        if (vid.clipEnd && Number(vid.clipEnd) > Number(vid.clipStart || 0)) pVars.end = Math.ceil(Number(vid.clipEnd));

        state.lsYtPlayer = new YT.Player('ls-yt-player-box', {
          host: 'https://www.youtube-nocookie.com',
          videoId: vid.youtubeId,
          width: '100%',
          height: '100%',
          playerVars: pVars,
          events: {
            onReady: (ev) => {
              state.lsYtVideoId = vid.youtubeId;
              try { ev.target.setPlaybackRate(state.listeningSpeed || 1); } catch {}
              clearInterval(state._lsAdShieldTimer);
              state._lsAdShieldTimer = window.attachCocCocAdFreeShield(
                ev.target,
                () => vid.youtubeId,
                () => Number(vid.clipStart || 0)
              );
              if (onReadyCb) onReadyCb();
            }
          }
        });
      } catch {
        if (onReadyCb) onReadyCb();
      }
    };

    if (window.YT && window.YT.Player) {
      createNow();
    } else {
      const prevCb = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (prevCb) try { prevCb(); } catch {}
        createNow();
      };
      if (!document.getElementById('yt-iframe-api-script')) {
        const tag = document.createElement('script');
        tag.id = 'yt-iframe-api-script';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
    }
  };

  // Ghi đè renderListening: bổ sung Khiên Cốc Cốc Không Quảng Cáo + Bộ lọc 77 Phim + Thẻ cảnh cắt 5-20 phút
  const _origRenderListening = window.renderListening;
  window.renderListening = function (v) {
    hydrateMovieListeningCatalogV14();

    if (state.listeningView === 'practice') {
      _origRenderListening(v);
      const vid = state.listeningVideos.find(x => x.id === state.listeningId) || state.listeningVideos[0];
      const kpSlot = document.getElementById('ls-khophim-player-slot');
      if (kpSlot && kpSlot.parentElement) {
        const sess = state.khophimSession;
        const eps = (sess && Array.isArray(sess.episodes) && sess.episodes.length)
          ? sess.episodes
          : (Array.isArray(vid && vid.episodes) ? vid.episodes : []);
        const servers = (sess && Array.isArray(sess.servers) && sess.servers.length)
          ? sess.servers
          : (window.TamnKhophim && eps[0] ? window.TamnKhophim.rankServers([eps[0]]) : []);
        const activeEp = (sess && sess.activeEpisodeSlug) || (eps[0] && eps[0].slug) || 'tap-01';
        const activeSrvIdx = Number((sess && sess.activeServerIdx) || 0);

        if (!document.getElementById('kp14-controls-bar')) {
          const segStart = Number((sess && sess.segStart) || 0);
          const segDur = Number((sess && sess.segDur) || 600);
          const segLoop = Boolean(sess && sess.segLoop);
          const clockRun = Boolean(sess && sess.iframeClockRunning);
          const fmtSec = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
          const subOn = Boolean(typeof window.isVideoSubOverlayEnabledV25 === 'function' && window.isVideoSubOverlayEnabledV25());
          const ctrlBar = document.createElement('div');
          ctrlBar.id = 'kp14-controls-bar';
          ctrlBar.className = 'mt-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs';
          ctrlBar.innerHTML = `
            <div id="ls-live-sub-bar" class="hidden rounded-xl px-3.5 py-2 bg-white border border-slate-200 text-center"></div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-extrabold text-slate-700">📺 Chọn Tập:</span>
                ${(eps.length ? eps : [{ slug: 'tap-01', episode_name: 'Tập 1' }]).map(ep => `
                  <button type="button" onclick="if(window.selectKhophimEpisode)window.selectKhophimEpisode('${escapeHtml(ep.slug)}')"
                    class="px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${ep.slug === activeEp ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-800 border-slate-300 hover:border-sky-500'}">
                    ${escapeHtml(ep.episode_name || 'Tập 1')}
                  </button>
                `).join('')}
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="if(window.skipKhophimIntro)window.skipKhophimIntro()"
                  class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer">
                  ⏩ Skip Intro
                </button>
                <button type="button" onclick="state.listeningMode='pronunciation';render()"
                  class="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-black cursor-pointer">
                  🎙️ Shadowing
                </button>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-extrabold text-slate-800">✂️ Cắt đoạn 5–30p:</span>
                ${[300, 600, 900, 1200, 1800].map(d => `
                  <button type="button" onclick="if(window.setMovieSegmentV23)window.setMovieSegmentV23(${segStart},${d})"
                    class="px-2 py-1 rounded-lg border font-extrabold cursor-pointer ${segDur === d ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-slate-800 border-slate-300 hover:border-sky-500'}">${d / 60}p</button>
                `).join('')}
                ${[0, 1, 2, 3].map(ci => `
                  <button type="button" onclick="if(window.setMovieSegmentV23)window.setMovieSegmentV23(${ci * segDur},${segDur})"
                    class="px-2 py-1 rounded-lg border font-bold cursor-pointer ${segStart === ci * segDur ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'}">Đoạn ${ci + 1}</button>
                `).join('')}
                <button type="button" id="kp23-loop-btn" onclick="if(window.toggleSegmentLoopV23)window.toggleSegmentLoopV23()"
                  class="px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${segLoop ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-800 border-slate-300'}">${segLoop ? '🔁 Đang lặp đoạn' : '🔁 Lặp đoạn'}</button>
              </div>
              <span id="kp23-seg-clock" class="font-mono font-black text-slate-900 px-2 py-0.5 rounded bg-white border border-slate-300">${fmtSec(segStart)} / ${fmtSec(segStart + segDur)}</span>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-extrabold text-slate-700">🖥️ Server:</span>
                ${servers.map((sv, idx) => `
                  <button type="button" onclick="if(window.selectKhophimServer)window.selectKhophimServer(${idx})"
                    class="px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${idx === activeSrvIdx ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-slate-800 border-slate-300'}">
                    ${escapeHtml(sv.server_name || (sv.isDubbed ? 'Thuyết Minh' : 'Vietsub'))}${sv.isDubbed ? ' (TM)' : ' • Audio Anh'}
                  </button>
                `).join('')}
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" id="kp23-sub-overlay-btn" aria-pressed="${subOn ? 'true' : 'false'}" onclick="if(window.toggleVideoSubOverlayV25)window.toggleVideoSubOverlayV25()" class="px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${subOn ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-800 border-slate-300'}">${subOn ? '💬 Chữ nổi: Bật' : '💬 Chữ nổi: Tắt'}</button>
                <button type="button" id="kp23-clock-btn" onclick="if(window.toggleIframeSubClockV23)window.toggleIframeSubClockV23()" class="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold cursor-pointer">${clockRun ? '⏸ Tạm dừng phụ đề' : '▶ Chạy phụ đề'}</button>
                <button type="button" onclick="if(window.nudgeSubtitleOffsetV23)window.nudgeSubtitleOffsetV23(-2)" class="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold cursor-pointer">-2s</button>
                <button type="button" onclick="if(window.nudgeSubtitleOffsetV23)window.nudgeSubtitleOffsetV23(2)" class="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 font-bold cursor-pointer">+2s</button>
                <label class="px-2.5 py-1 rounded-lg bg-white border border-sky-300 text-sky-800 font-bold cursor-pointer">
                  📂 .SRT/.VTT
                  <input type="file" accept=".srt,.vtt,.txt" class="hidden" onchange="if(window.loadLocalSubtitleFileV23)window.loadLocalSubtitleFileV23(this)" />
                </label>
              </div>
            </div>`;
          kpSlot.parentElement.insertAdjacentElement('afterend', ctrlBar);
        }
        if (window.mountKhophimPlayerV23 && !document.getElementById('ls-hls-video') && !document.getElementById('ls-khophim-iframe')) {
          setTimeout(() => { window.mountKhophimPlayerV23(); }, 0);
        }
        return;
      }

      const host = document.getElementById('ls-yt-player-box');
      if (host && host.parentElement && !document.getElementById('coccoc-ls-adfree-pill')) {
        const shieldBar = document.createElement('div');
        shieldBar.id = 'coccoc-ls-adfree-pill';
        shieldBar.className = 'mb-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold';
        shieldBar.innerHTML = `
          <span>🦁 Chế độ Cốc Cốc Không Quảng Cáo (No-Cookie Ad-Free Shield) • Đang bật bảo vệ 0 QC</span>
          <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-600 text-white">✓ Đã chặn quảng cáo</span>`;
        host.parentElement.insertAdjacentElement('beforebegin', shieldBar);
      }
      if (vid && (vid.clipEnd > vid.clipStart || vid.movieName)) {
        if (host && host.parentElement && !document.getElementById('mv14-scene-bar')) {
          const mins = Math.max(1, Math.round((Number(vid.durationSeconds) || 300) / 60));
          const bar = document.createElement('div');
          bar.id = 'mv14-scene-bar';
          bar.className = 'mt-2 p-2.5 rounded-2xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-2 text-xs';
          bar.innerHTML = `
            <div class="font-bold text-slate-900">
              🎬 <strong>${escapeHtml(vid.movieName || 'Cảnh phim')}</strong> ${vid.sceneNo ? `• Cảnh #${vid.sceneNo}` : ''}
              <span class="font-mono text-[11px] text-sky-800 ml-1">(${fmtSecClock(vid.clipStart || 0)} → ${fmtSecClock(vid.clipEnd || vid.durationSeconds)} • ~${mins} phút)</span>
            </div>
            <button type="button" onclick="playFullCutMovieScene()" class="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold cursor-pointer shadow-sm">
              ▶ Phát liền mạch cả cảnh (${mins}p)
            </button>`;
          host.parentElement.insertAdjacentElement('afterend', bar);
        }
      }
      return;
    }

    const cefrs = ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const allCats = [
      'ALL',
      'Phim cắt cảnh (5–20p)',
      'Daily Conversations',
      'Nghe 1 phút mỗi ngày',
      'Cartoon',
      'Movie short clip',
      'IELTS',
      'BBC',
      'TED',
      'Learning resources',
      'Biến youtube thành trường học thứ hai',
      'Vietnam Today',
      'Bài nghe của tôi'
    ];
    const q = (state.listeningQuery || '').trim().toLowerCase();
    const mvFilter = state.listeningMovieFilter || 'ALL';

    const filtered = state.listeningVideos.filter(item => {
      const lv = String(item.cefr || item.level || 'B1').toUpperCase();
      if (state.listeningCefr !== 'ALL' && !lv.includes(state.listeningCefr)) return false;
      if (mvFilter !== 'ALL' && item.movieName !== mvFilter) return false;
      if (state.listeningCat !== 'ALL') {
        if (state.listeningCat === 'Bài nghe của tôi') {
          if (item.sourceOrigin !== 'user' && item.sourceOrigin !== 'web') return false;
        } else if (String(item.category || '').toLowerCase() !== state.listeningCat.toLowerCase()) {
          return false;
        }
      }
      const dur = Number(item.durationSeconds) || 90;
      if (state.listeningDurFilter === 'short' && dur >= 300) return false;
      if (state.listeningDurFilter === 'm5_10' && (dur < 300 || dur > 600)) return false;
      if (state.listeningDurFilter === 'm10_20' && (dur <= 600 || dur > 1200)) return false;
      if (state.listeningDurFilter === 'medium' && (dur < 300 || dur > 1200)) return false;
      if (state.listeningDurFilter === 'long' && dur <= 1200) return false;
      if (q && !(item.title + ' ' + item.category + ' ' + (item.movieName || '') + ' ' + (item.movieViName || '') + ' ' + lv).toLowerCase().includes(q)) return false;
      return true;
    });

    const perPage = 20;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    state.listeningPage = Math.max(1, Math.min(totalPages, state.listeningPage || 1));
    const pageItems = filtered.slice((state.listeningPage - 1) * perPage, state.listeningPage * perPage);
    const doneTotal = Object.keys(state.completedItems.listening || {}).length;

    const featuredMovies = [
      'We Bare Bears', 'Finding Nemo', 'Madagascar', 'Toy Story',
      'Zootopia', 'Coco', 'Inside Out 2', 'The Wild Robot',
      'Spider-Man: No Way Home', 'Soul', 'Puss in Boots: The Last Wish', 'Oppenheimer (Part I)'
    ].filter(m => _allMovieTitles.some(x => x.en === m));

    const kpAll = Array.isArray(window.KHOPHIM_CURATED_16_V23) ? window.KHOPHIM_CURATED_16_V23 : [];
    const kpExtra = Array.isArray(window.TAMN_MOVIE_SCENES_V14) ? window.TAMN_MOVIE_SCENES_V14.filter(m => m && m.sourceOrigin === 'khophim_v23') : [];
    const kpNewPicks = kpExtra.filter(m => m.uploadedPick);
    const kpStudioPool = [...kpAll, ...kpNewPicks, ...kpExtra.filter(m => !m.uploadedPick)];
    const stTab = state.kpStudioTab || 'featured';
    const kpShown = (Array.isArray(state.khophimSearchResults) && state.khophimSearchResults.length)
      ? state.khophimSearchResults
      : (stTab === 'new' ? kpNewPicks : stTab === 'all' ? kpStudioPool : [...kpAll, ...kpNewPicks])
          .filter(m => state.listeningCefr === 'ALL' || String(m.lv || m.cefr || '').toUpperCase().includes(state.listeningCefr));
    const totalStudioCount = kpAll.length + kpExtra.length;

    v.innerHTML = `
      <div class="space-y-4">
        ${window.TamnAviation && typeof window.TamnAviation.skyHeaderHtml === 'function'
          ? window.TamnAviation.skyHeaderHtml({
              kicker: `KHO NGHE & SHADOWING • ${totalStudioCount} PHIM CEFR (A1 → C2) • CẮT 5–30 PHÚT`,
              title: `Rạp Phim CEFR • ${totalStudioCount} Phim Thật & Phụ Đề Dịch Trực Tiếp`,
              subtitle: 'Đã thay thế toàn bộ phim mẫu cũ bằng thư viện phim thật A1 → C2, cắt đoạn 5–30 phút và đồng bộ phụ đề song ngữ theo thời gian thực. ✓ Đã hoàn thành: ' + doneTotal + ' bài.',
              planeVariant: 'jetliner',
              actionHtml: `<button type="button" onclick="state.listeningUploadOpen=!state.listeningUploadOpen;render()" class="astryx-button" data-variant="secondary" data-size="sm">${state.listeningUploadOpen ? '▲ Đóng khung thêm bài' : '➕ Dán Link / Tải Video'}</button>`
            })
          : `<div class="space-y-1"><div class="tamn-kicker text-[11px] font-extrabold text-teal-800">RẠP PHIM CEFR • ${totalStudioCount} PHIM</div><h1 class="text-xl sm:text-2xl font-black text-slate-900">Rạp Phim CEFR • ${totalStudioCount} Phim Thật</h1></div>`}

        ${state.listeningUploadOpen ? `
          <div class="grid md:grid-cols-2 gap-4">
            <form onsubmit="quickCreateYoutubeListeningLesson(event)" class="travel-card p-4 space-y-2.5 text-xs border border-teal-500 bg-teal-50/30">
              <div class="font-extrabold text-sm text-teal-900">📺 Dán Link YouTube → Tạo Bài Nghe 3 Chế Độ Ngay</div>
              <div class="grid sm:grid-cols-3 gap-2">
                <input id="lnp-yt-quick-url" required placeholder="Dán link video YouTube vào đây..." class="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[var(--border)]" />
                <select id="lnp-yt-quick-lvl" class="px-2.5 py-2 rounded-xl bg-white border border-[var(--border)] font-bold">
                  <option value="A1">Level A1</option><option value="A2">Level A2</option><option value="B1" selected>Level B1</option>
                  <option value="B2">Level B2</option><option value="C1">Level C1</option><option value="C2">Level C2</option>
                </select>
              </div>
              <input id="lnp-yt-quick-title" placeholder="Tên bài nghe..." class="w-full px-3 py-2 rounded-xl bg-white border border-[var(--border)]" />
              <textarea id="lnp-yt-quick-script" rows="2" placeholder="Dán phụ đề tiếng Anh (tùy chọn)..." class="w-full p-2.5 rounded-xl bg-white border border-[var(--border)]"></textarea>
              <button type="submit" class="px-4 py-2 rounded-xl bg-[var(--primary)] text-white font-extrabold cursor-pointer">✨ Tạo Bài Nghe Ngay</button>
            </form>
            <form onsubmit="uploadCommunityListeningVideo(event)" class="travel-card p-4 space-y-2 text-xs border border-[var(--border)]">
              <div class="font-extrabold text-sm text-slate-800">📤 Hoặc Tải File Video / MP3 Từ Máy Lên</div>
              <input id="ul-title" required placeholder="Tiêu đề bài nghe..." class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)]" />
              <input id="ul-link" type="url" placeholder="Link YouTube (nếu có)..." class="w-full px-3 py-2 rounded-xl bg-[var(--content)] border border-[var(--border)]" />
              <input id="ul-file" type="file" accept="video/*,audio/*" class="w-full text-[11px]" />
              <textarea id="ul-script" rows="2" required placeholder="Lời thoại tiếng Anh..." class="w-full p-2 rounded-xl bg-[var(--content)] border border-[var(--border)]"></textarea>
              <button type="submit" class="px-4 py-2 rounded-xl bg-sky-700 text-white font-extrabold cursor-pointer">🤖 Duyệt & Tạo Bài Học</button>
            </form>
          </div>` : ''}

        <!-- Rạp Phim CEFR Studio (92 Phim Thật A1->C2 + Cắt 5–30p + Tìm Kiếm Trực Tuyến) -->
        <section class="travel-card p-4 space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm sm:text-base font-black text-slate-900">🎥 Rạp Phim CEFR Studio (${totalStudioCount} Bộ Phim Thật • A1 → C2)</h2>
              <p class="text-[11px] text-slate-600">Ưu tiên máy chủ Vietsub âm thanh gốc tiếng Anh • Cắt đoạn 5–30 phút • Dịch song ngữ trực tiếp theo video.</p>
            </div>
            <form onsubmit="if(window.searchKhophimUiV23)window.searchKhophimUiV23(event);return false;" class="flex items-center gap-1.5">
              <input id="kp-search-inp" type="text" value="${escapeHtml(state.khophimSearchQuery || '')}" placeholder="🔍 Tìm phim tiếng Anh (VD: Inception, Friends)..." class="px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--border)] w-56 font-medium" />
              <button type="submit" class="px-3 py-1.5 rounded-xl bg-sky-700 text-white font-extrabold cursor-pointer">${state.khophimSearching ? 'Đang tìm…' : 'Tìm phim'}</button>
              ${Array.isArray(state.khophimSearchResults) && state.khophimSearchResults.length ? `<button type="button" onclick="state.khophimSearchResults=[];state.khophimSearchQuery='';render()" class="px-2.5 py-1.5 rounded-xl bg-slate-200 text-slate-800 font-bold cursor-pointer">↺</button>` : ''}
            </form>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${[
              ['featured', `🔥 Tuyển chọn (${kpAll.length + kpNewPicks.length})`],
              ['new', `⭐ Phim mới thêm (${kpNewPicks.length})`],
              ['all', `🎬 Toàn bộ (${totalStudioCount})`]
            ].map(([k, lbl]) => `
              <button type="button" onclick="state.kpStudioTab='${k}';render()" class="px-3 py-1 rounded-full font-extrabold cursor-pointer border ${stTab === k ? 'bg-slate-900 text-white border-transparent' : 'bg-white border-slate-300 text-slate-800'}">${lbl}</button>
            `).join('')}
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            ${kpShown.slice(0, stTab === 'all' ? 48 : 32).map(km => `
              <button type="button" onclick="if(window.openKhophimMovieLesson)window.openKhophimMovieLesson('${escapeHtml(km.id)}')"
                class="text-left p-2.5 rounded-2xl border border-slate-200 hover:border-sky-500 bg-[var(--content)] cursor-pointer transition flex flex-col justify-between gap-1.5">
                <div class="flex items-center justify-between gap-1">
                  <span class="px-2 py-0.5 rounded-md ${km.uploadedPick ? 'bg-teal-700' : 'bg-sky-700'} text-white text-[10px] font-black">${escapeHtml(km.lv || km.cefr)}</span>
                  <span class="text-[10px] text-slate-600 font-mono">${km.uploadedPick ? 'MỚI' : (km.type === 'series' ? 'Series' : 'Movie')}</span>
                </div>
                <div class="font-black text-[11px] text-slate-900 line-clamp-2">${escapeHtml(km.title_en || km.origin_name || km.title)}</div>
                <div class="text-[10px] text-slate-600 line-clamp-1">${escapeHtml(km.title_vi || km.name || '')}</div>
              </button>
            `).join('')}
          </div>
        </section>

        <!-- Bộ lọc Cấp độ + Chọn Phim + Thời lượng + Tìm kiếm -->
        <div class="travel-card p-4 space-y-3 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5 items-center">
              <span class="font-extrabold text-slate-600 mr-1">Độ khó:</span>
              ${cefrs.map(lv => {
                const lvCnt = lv === 'ALL' ? state.listeningVideos.length : state.listeningVideos.filter(x => String(x.cefr || x.level || '').toUpperCase().includes(lv)).length;
                return `<button onclick="state.listeningCefr='${lv}';state.listeningPage=1;render()" class="px-3 py-1.5 rounded-full font-extrabold cursor-pointer border ${state.listeningCefr === lv ? 'bg-teal-700 text-white border-transparent shadow-sm' : 'bg-white border-[var(--border)] hover:border-teal-500'}">
                  ${lv === 'ALL' ? `Tất cả (${lvCnt})` : `${lv} (${lvCnt})`}
                </button>`;
              }).join('')}
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <select onchange="state.listeningDurFilter=this.value;state.listeningPage=1;render()" class="px-3 py-1.5 rounded-xl bg-[var(--content)] border border-[var(--border)] font-bold">
                <option value="ALL" ${state.listeningDurFilter==='ALL'?'selected':''}>⏱ Mọi thời lượng</option>
                <option value="m5_10" ${state.listeningDurFilter==='m5_10'?'selected':''}>🎬 Cảnh 5 – 10 phút</option>
                <option value="m10_20" ${state.listeningDurFilter==='m10_20'?'selected':''}>🎬 Cảnh 10 – 20 phút</option>
                <option value="medium" ${state.listeningDurFilter==='medium'?'selected':''}>🎬 Từ 5 – 20 phút</option>
                <option value="short" ${state.listeningDurFilter==='short'?'selected':''}>⚡ Dưới 5 phút</option>
                <option value="long" ${state.listeningDurFilter==='long'?'selected':''}>📺 Trên 20 phút</option>
              </select>
              <input id="ls-browser-q" type="text" value="${escapeHtml(state.listeningQuery)}" oninput="state.listeningQuery=this.value;state.listeningPage=1;render()" placeholder="🔍 Tìm tên phim (Zootopia, Coco, Inception, Friends...)" class="px-3.5 py-1.5 rounded-xl bg-[var(--content)] focus:bg-white border border-[var(--border)] w-64 font-medium" />
            </div>
          </div>

          <!-- Chọn nhanh Bộ Phim (Từ dễ A1 -> khó C2) -->
          <div class="p-3 rounded-2xl bg-sky-50 border border-sky-200 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-extrabold text-slate-900">🍿 Chọn Bộ Phim Luyện Nghe (${_allMovieTitles.length} Phim • Sắp xếp A1 → C2):</span>
              <select onchange="state.listeningMovieFilter=this.value;state.listeningPage=1;render()" class="px-3 py-1.5 rounded-xl bg-white border border-sky-300 font-extrabold text-slate-900 max-w-xs sm:max-w-md">
                <option value="ALL" ${mvFilter === 'ALL' ? 'selected' : ''}>🎬 Tất cả ${_allMovieTitles.length} bộ phim & video (${state.listeningVideos.length} bài)</option>
                ${_allMovieTitles.map(m => `<option value="${escapeHtml(m.en)}" ${mvFilter === m.en ? 'selected' : ''}>[${m.lv}] ${escapeHtml(m.en)} — ${escapeHtml(m.vi)} (${m.count} cảnh)</option>`).join('')}
              </select>
            </div>
            <div class="flex gap-1.5 overflow-x-auto pb-1">
              <button onclick="state.listeningMovieFilter='ALL';state.listeningPage=1;render()" class="shrink-0 px-2.5 py-1 rounded-full font-bold cursor-pointer border ${mvFilter === 'ALL' ? 'bg-sky-700 text-white border-transparent' : 'bg-white border-sky-200 text-slate-900'}">Tất cả phim</button>
              ${featuredMovies.map(mName => {
                const mObj = _allMovieTitles.find(x => x.en === mName);
                return `<button onclick="state.listeningMovieFilter=${JSON.stringify(mName).replace(/"/g, '&quot;')};state.listeningPage=1;render()" class="shrink-0 px-2.5 py-1 rounded-full font-bold cursor-pointer border ${mvFilter === mName ? 'bg-sky-700 text-white border-transparent' : 'bg-white border-sky-200 text-slate-800 hover:border-sky-500'}">[${mObj.lv}] ${escapeHtml(mName)}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="flex gap-1.5 overflow-x-auto pb-1">
            ${allCats.map(cat => {
              const cnt = cat === 'ALL'
                ? state.listeningVideos.length
                : cat === 'Bài nghe của tôi'
                ? state.listeningVideos.filter(x => x.sourceOrigin === 'user' || x.sourceOrigin === 'web').length
                : state.listeningVideos.filter(x => String(x.category || '').toLowerCase() === cat.toLowerCase()).length;
              if (cnt === 0 && cat !== 'ALL' && cat !== 'Bài nghe của tôi') return '';
              return `<button onclick="state.listeningCat='${cat.replace(/'/g,"\\'")}';state.listeningPage=1;render()" class="shrink-0 px-3 py-1.5 rounded-xl font-bold cursor-pointer border ${state.listeningCat === cat ? 'bg-slate-900 text-white border-transparent' : 'bg-[var(--content)] border-[var(--border)] text-slate-700 hover:bg-white'}">${cat === 'ALL' ? '📚 Tất cả chủ đề' : escapeHtml(cat)} <span class="opacity-70 font-mono">(${cnt})</span></button>`;
            }).join('')}
          </div>
        </div>

        ${!pageItems.length ? `
          <div class="travel-card p-10 text-center text-xs text-slate-500">Không có video / cảnh phim nào khớp với bộ lọc hiện tại.</div>
        ` : `
          <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            ${pageItems.map(item => {
              const mins = Math.max(1, Math.round((Number(item.durationSeconds) || 60) / 60));
              const views = (Number(item.viewCount) || 1200).toLocaleString('vi-VN');
              const progPct = getListeningLessonProgressPct(item);
              const isDone = progPct >= 100 || Boolean(state.completedItems.listening[item.id]);
              const hasCut = Number(item.clipEnd || 0) > Number(item.clipStart || 0);
              return `
                <div onclick="openListeningModeGuide('${item.id}')" class="dt-video-card cursor-pointer ${isDone ? 'is-completed' : ''}">
                  <div class="relative aspect-video bg-slate-900 overflow-hidden">
                    <img src="${item.img}" alt="${escapeHtml(item.title)}" loading="lazy" class="w-full h-full object-cover" />
                    <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-bold backdrop-blur-sm">👁 ${views}</span>
                    <span class="absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-[11px] font-black shadow ${getCefrBadgeClass(item.cefr || item.level)}">${escapeHtml(item.cefr || item.level)}</span>
                    <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-slate-950/85 text-white text-[10px] font-mono font-bold">${mins} phút${hasCut ? ` (${fmtSecClock(item.clipStart)}–${fmtSecClock(item.clipEnd)})` : ''}</span>
                    ${isDone ? `<span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold">✓ Hoàn thành</span>` : (item.movieName ? `<span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-lg bg-indigo-600/90 text-white text-[10px] font-extrabold">🎬 Cảnh #${item.sceneNo}</span>` : '')}
                  </div>
                  <div class="p-3.5 flex-1 flex flex-col justify-between gap-2 text-xs">
                    <div>
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-teal-700">${escapeHtml(item.movieName ? `${item.movieName} • ${item.movieViName}` : item.category)}</div>
                      <div class="font-extrabold text-slate-900 line-clamp-2 mt-0.5 leading-snug">${escapeHtml(item.title)}</div>
                    </div>
                    <div class="space-y-1 pt-1">
                      <div class="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div style="width:${progPct}%;height:100%;background:#0d9488;"></div></div>
                      <div class="flex justify-between items-center text-[10px] text-slate-500 font-bold">
                        <span>${progPct > 0 ? `Đã luyện ${progPct}%` : 'Chép • Phát âm • Song ngữ'}</span>
                        <span class="text-teal-700">Học ngay →</span>
                      </div>
                    </div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        `}

        <div class="flex justify-between items-center pt-2 text-xs">
          <span class="text-slate-500 font-semibold">Hiển thị ${pageItems.length} / ${filtered.length.toLocaleString('vi-VN')} video (Trang ${state.listeningPage}/${totalPages})</span>
          <div class="flex items-center gap-1.5">
            <button onclick="state.listeningPage=Math.max(1,state.listeningPage-1);render();window.scrollTo({top:0,behavior:'smooth'})" ${state.listeningPage<=1?'disabled':''} class="px-3.5 py-1.5 rounded-xl bg-white border border-[var(--border)] font-bold cursor-pointer disabled:opacity-40">← Trước</button>
            <span class="px-3 py-1.5 rounded-xl bg-teal-50 text-teal-800 font-mono font-extrabold">${state.listeningPage} / ${totalPages}</span>
            <button onclick="state.listeningPage=Math.min(${totalPages},state.listeningPage+1);render();window.scrollTo({top:0,behavior:'smooth'})" ${state.listeningPage>=totalPages?'disabled':''} class="px-3.5 py-1.5 rounded-xl bg-white border border-[var(--border)] font-bold cursor-pointer disabled:opacity-40">Sau →</button>
          </div>
        </div>
      </div>`;
  };

  // =========================================================================
  // 2. HỆ THỐNG CẤP GÓI CÓ THỜI HẠN (TỰ ĐỘNG VỀ GÓI THƯỜNG KHI HẾT HẠN!)
  // =========================================================================
  const DURATION_PRESETS = {
    '1m': { days: 30, label: '1 tháng (30 ngày)' },
    '3m': { days: 90, label: '3 tháng (90 ngày)' },
    '6m': { days: 180, label: '6 tháng (180 ngày)' },
    '12m': { days: 365, label: '1 năm (365 ngày)' },
    '7d': { days: 7, label: '7 ngày (Dùng thử)' },
    '1d': { days: 1, label: '1 ngày (24 giờ)' }
  };

  window.enforcePlanExpirationAllUsers = function () {
    if (!Array.isArray(state.users)) return false;
    const now = Date.now();
    let anyExpired = false;

    state.users.forEach(u => {
      if (!u || u.isAdmin) return;
      const exp = Number(u.planExpiresAtMs || 0);
      if (exp > 0 && now >= exp && u.adminGrantedPlan) {
        const oldTier = String(u.adminGrantedPlan || 'pro').toUpperCase();
        const expStr = window.fmtPlanDateTimeVi(exp);
        u.lastExpiredInfo = `Đã hết hạn gói ${oldTier} lúc ${expStr}`;
        u.adminGrantedPlan = null;
        u.basePlanTier = 'free';
        u.planGrantedAtMs = 0;
        u.planExpiresAtMs = 0;
        u.planDurationLabel = '';
        if ((u.topRank || 0) > 0) {
          u.planTier = 'ultra';
          u.ultraFromTop = true;
          u.ultraGrantedBy = 'WEB_TOP_RANK';
        } else {
          u.planTier = 'free';
          u.ultraFromTop = false;
          u.ultraGrantedBy = '';
        }
        u.updatedAt = now;
        anyExpired = true;

        if (typeof pushSingleUserToCloud === 'function') {
          pushSingleUserToCloud(u);
        }
        if (state.currentUser && state.currentUser.username === u.username) {
          state.currentUser = u;
          notify(`⏰ Gói ${oldTier} đã hết hạn (${expStr}). ${u.ultraFromTop ? 'Bạn vẫn giữ Gói ULTRA do đang nằm trong Top Bảng Xếp Hạng!' : 'Hệ thống đã tự động chuyển về Gói Thường (Free).'}`);
        }
      }
    });

    if (anyExpired) {
      saveJson('tamn_real_users_v1', state.users);
      if (typeof backupVaultAsync === 'function') backupVaultAsync();
    }
    return anyExpired;
  };

  // Gắn kiểm tra hết hạn tự động vào syncTopRankRewards & syncChromeUi
  const _origSyncTopRank = window.syncTopRankRewards;
  window.syncTopRankRewards = function () {
    window.enforcePlanExpirationAllUsers();
    if (typeof _origSyncTopRank === 'function') _origSyncTopRank();
  };

  const _origSyncChromeUi = window.syncChromeUi;
  window.syncChromeUi = function () {
    const expiredChanged = window.enforcePlanExpirationAllUsers();
    if (typeof _origSyncTopRank === 'function') _origSyncTopRank();
    if (typeof _origSyncChromeUi === 'function') _origSyncChromeUi();
    // Hiển thị rõ gói ULTRA do Web cấp khi đạt Top 1/2/3 hoặc hạn gói Admin cấp
    const u = state.currentUser;
    const topPlan = document.getElementById('top-user-plan');
    if (u && !isAdmin() && topPlan) {
      if (u.ultraFromTop && (u.topRank || 0) > 0) {
        topPlan.textContent = `💎 ULTRA (Web cấp • TOP ${u.topRank})`;
        topPlan.title = `Web tự động cấp Gói ULTRA cho Top ${u.topRank} Bảng xếp hạng (mất Top = mất gói)`;
      } else if ((u.planTier === 'pro' || u.planTier === 'ultra') && Number(u.planExpiresAtMs || 0) > Date.now()) {
        const daysLeft = Math.max(1, Math.ceil((Number(u.planExpiresAtMs) - Date.now()) / 86400000));
        topPlan.textContent = `${u.planTier === 'ultra' ? '💎 ULTRA' : '⚡ PRO'} • Còn ${daysLeft} ngày`;
        topPlan.title = `Cấp lúc: ${window.fmtPlanDateTimeVi(u.planGrantedAtMs)} • Hết hạn: ${window.fmtPlanDateTimeVi(u.planExpiresAtMs)}`;
      }
    }
    if (expiredChanged && typeof render === 'function') render();
  };

  // Admin cấp gói theo kỳ hạn (1 tháng, 3 tháng, 6 tháng, 1 năm, hoặc tùy chỉnh ngày)
  window.adminGrantTimedPlan = function (uid, tier, extendExisting = false) {
    if (!isAdmin()) {
      notify('⛔ Chỉ tài khoản Admin mới có quyền cấp gói!');
      return;
    }
    const u = state.users.find(x => x.id === uid);
    if (!u) return;

    if (tier === 'free') {
      u.adminGrantedPlan = null;
      u.basePlanTier = 'free';
      u.planTier = 'free';
      u.ultraFromTop = false;
      u.planGrantedAtMs = 0;
      u.planExpiresAtMs = 0;
      u.planDurationLabel = '';
      u.updatedAt = Date.now();
      saveUsers();
      pushSingleUserToCloud(u);
      notify(`🌱 Đã chuyển tài khoản ${u.name} (${u.accountCode}) về Gói Thường (Free)!`);
      render();
      return;
    }

    const sel = document.getElementById(`adm-dur-${uid}`);
    const durKey = sel ? sel.value : '1m';
    let days = 30;
    let durLabel = '1 tháng (30 ngày)';

    if (durKey === 'custom') {
      const rawDays = prompt(`Nhập số ngày muốn cấp gói ${tier.toUpperCase()} cho ${u.name} (${u.accountCode}):`, '30');
      if (rawDays === null) return;
      const parsed = Number(rawDays);
      if (!parsed || parsed <= 0) {
        notify('⚠️ Số ngày không hợp lệ!');
        return;
      }
      days = parsed;
      durLabel = `${days} ngày`;
    } else if (DURATION_PRESETS[durKey]) {
      days = DURATION_PRESETS[durKey].days;
      durLabel = DURATION_PRESETS[durKey].label;
    }

    const now = Date.now();
    const addMs = Math.round(days * 86400000);
    const hasActiveRemaining = extendExisting && Number(u.planExpiresAtMs || 0) > now && u.planTier === tier;
    const startMs = hasActiveRemaining ? Number(u.planGrantedAtMs || now) : now;
    const expMs = (hasActiveRemaining ? Number(u.planExpiresAtMs) : now) + addMs;

    u.adminGrantedPlan = tier;
    u.basePlanTier = tier;
    u.planTier = tier;
    u.ultraFromTop = false;
    u.planGrantedAtMs = startMs;
    u.planExpiresAtMs = expMs;
    u.planDurationLabel = hasActiveRemaining ? `Cộng dồn (+${durLabel})` : durLabel;
    u.updatedAt = now;

    saveUsers();
    pushSingleUserToCloud(u);
    notify(`👑 Đã cấp gói ${tier.toUpperCase()} (${durLabel}) cho ${u.name} (${u.accountCode}) • Hết hạn: ${window.fmtPlanDateTimeVi(expMs)}!`);
    render();
  };

  // Giữ tương thích ngược nếu nơi nào gọi adminSetPlan(uid, tier)
  window.adminSetPlan = function (uid, tier) {
    window.adminGrantTimedPlan(uid, tier, false);
  };

  // =========================================================================
  // 3. DUYỆT ĐƠN VIETQR + TÌM KIẾM BẰNG MÃ ID + NÚT HỦY DUYỆT (THU HỒI GÓI)
  // =========================================================================
  if (typeof state.adminOrderQuery !== 'string') state.adminOrderQuery = '';
  if (!state.adminOrderStatusFilter) state.adminOrderStatusFilter = 'ALL';

  window.adminApproveOrder = function (code) {
    if (!isAdmin()) {
      notify('⛔ Chỉ tài khoản Admin mới có quyền duyệt đơn & cấp gói!');
      return;
    }
    const o = state.orders.find(x => x.code === code);
    if (!o) return;

    const monthsSel = document.getElementById(`adm-ord-months-${code}`);
    const months = Number((monthsSel && monthsSel.value) || o.months || 1) || 1;
    const days = months === 12 ? 365 : months * 30;
    const durLabel = months === 12 ? '1 năm (365 ngày)' : `${months} tháng (${days} ngày)`;
    const now = Date.now();
    const expMs = now + days * 86400000;

    o.months = months;
    o.status = 'paid';
    o.approvedAtMs = now;
    o.expiresAtMs = expMs;
    o.updatedAt = now;
    if (state.activeOrder && state.activeOrder.code === code) {
      state.activeOrder.status = 'paid';
      state.activeOrder.approvedAtMs = now;
      state.activeOrder.expiresAtMs = expMs;
    }
    saveJson('tamn_orders_v1', state.orders);

    const memoLow = String(o.memo || '').trim().toLowerCase();
    const u = state.users.find(x =>
      String(x.accountCode || '').toLowerCase() === memoLow ||
      String(x.username || '').toLowerCase() === memoLow
    );
    if (u) {
      u.adminGrantedPlan = o.tier;
      u.basePlanTier = o.tier;
      u.planTier = o.tier;
      u.ultraFromTop = false;
      u.planGrantedAtMs = now;
      u.planExpiresAtMs = expMs;
      u.planDurationLabel = durLabel;
      u.updatedAt = now;
      saveUsers();
      pushSingleUserToCloud(u);
    }

    pushOrderToCloud(o);
    backupVaultAsync();
    notify(`✅ Đã duyệt đơn ${code}: Cấp gói ${(o.tier || 'pro').toUpperCase()} (${durLabel}) cho ID ${o.memo} • Hết hạn: ${window.fmtPlanDateTimeVi(expMs)}!`);
    render();
  };

  window.adminUnapproveOrder = function (code) {
    if (!isAdmin()) {
      notify('⛔ Chỉ tài khoản Admin mới có quyền hủy duyệt đơn!');
      return;
    }
    const o = state.orders.find(x => x.code === code);
    if (!o) return;

    const now = Date.now();
    o.status = 'waiting_approval';
    o.approvedAtMs = 0;
    o.expiresAtMs = 0;
    o.updatedAt = now;
    if (state.activeOrder && state.activeOrder.code === code) {
      state.activeOrder.status = 'waiting_approval';
    }
    saveJson('tamn_orders_v1', state.orders);

    const memoLow = String(o.memo || '').trim().toLowerCase();
    const u = state.users.find(x =>
      String(x.accountCode || '').toLowerCase() === memoLow ||
      String(x.username || '').toLowerCase() === memoLow
    );
    if (u) {
      u.adminGrantedPlan = null;
      u.basePlanTier = 'free';
      u.planTier = 'free';
      u.ultraFromTop = false;
      u.planGrantedAtMs = 0;
      u.planExpiresAtMs = 0;
      u.planDurationLabel = '';
      u.updatedAt = now;
      saveUsers();
      pushSingleUserToCloud(u);
    }

    pushOrderToCloud(o);
    backupVaultAsync();
    notify(`↩ Đã HỦY DUYỆT đơn ${code} & thu hồi gói của ID ${o.memo} về lại Gói Thường (Free)!`);
    render();
  };

  window.adminDeleteOrder = async function (code) {
    if (!isAdmin() || !code) return;
    if (typeof window.markOrderCodesDeletedV18 === 'function') {
      window.markOrderCodesDeletedV18([code]);
    } else {
      state.orders = state.orders.filter(x => x.code !== code);
      saveJson('tamn_orders_v1', state.orders);
      backupVaultAsync();
    }
    notify(`🗑️ Đã xóa vĩnh viễn đơn ${code} (đồng bộ xóa trên cả Cloud)!`);
    render();
    if (typeof window.purgeDeletedOrdersFromCloud === 'function') {
      await window.purgeDeletedOrdersFromCloud([code]);
    }
  };

  window.adminDeleteAllOrders = async function () {
    if (!isAdmin()) return;
    const targets = getFilteredAdminOrders();
    if (!targets.length) {
      notify('ℹ️ Hiện không có đơn nào để xóa.');
      return;
    }
    const codes = targets.map(o => o && o.code).filter(Boolean);
    if (typeof window.markOrderCodesDeletedV18 === 'function') {
      window.markOrderCodesDeletedV18(codes);
    } else {
      const rmSet = new Set(codes);
      state.orders = state.orders.filter(o => o && !rmSet.has(o.code));
      saveJson('tamn_orders_v1', state.orders);
      backupVaultAsync();
    }
    notify(`🗑️ Đã xóa vĩnh viễn toàn bộ ${codes.length} đơn VietQR (thoát ra vào lại sẽ không hiện lại)!`);
    render();
    if (typeof window.purgeDeletedOrdersFromCloud === 'function') {
      await window.purgeDeletedOrdersFromCloud(codes);
    }
  };

  function getFilteredAdminOrders() {
    const q = String(state.adminOrderQuery || '').trim().toLowerCase();
    const st = state.adminOrderStatusFilter || 'ALL';
    const delOrdSet = typeof window.getDeletedOrderCodesSetV18 === 'function' ? window.getDeletedOrderCodesSetV18() : new Set();
    return (state.orders || []).filter(o => {
      if (!o || (o.code && delOrdSet.has(String(o.code).toUpperCase()))) return false;
      if (st === 'paid' && o.status !== 'paid') return false;
      if (st === 'pending' && o.status === 'paid') return false;
      if (!q) return true;
      const hay = `${o.memo || ''} ${o.code || ''} ${o.userName || ''} ${o.tier || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }

  window.renderAdminOrdersListHtml = function () {
    const list = getFilteredAdminOrders();
    if (!state.orders.length) {
      return `<div class="p-8 text-center text-slate-500">Chưa có đơn chuyển khoản VietQR nào.</div>`;
    }
    if (!list.length) {
      return `<div class="p-8 text-center text-slate-500">Không tìm thấy đơn nào khớp với Mã ID / từ khóa "<strong>${escapeHtml(state.adminOrderQuery)}</strong>".</div>`;
    }
    return list.map(o => {
      const isPaid = o.status === 'paid';
      const months = Number(o.months || 1);
      const matchedUser = state.users.find(x => String(x.accountCode || '').toUpperCase() === String(o.memo || '').toUpperCase());
      return `
        <div class="p-4 flex flex-wrap justify-between items-center gap-3 hover:bg-slate-50/70 transition">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-lg bg-teal-50 border border-teal-300 text-teal-900 font-mono font-black text-xs">🆔 ${escapeHtml(o.memo || 'N/A')}</span>
              <button type="button" onclick="copyText('${escapeHtml(o.memo || '')}','Đã copy Mã ID')" class="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-bold cursor-pointer">📋 Copy ID</button>
              <strong class="font-mono text-xs text-slate-700">Mã đơn: ${escapeHtml(o.code)}</strong>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${o.tier === 'ultra' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-900'}">${escapeHtml((o.tier || 'pro').toUpperCase())} • ${months === 12 ? '1 năm' : `${months} tháng`}</span>
              <span class="font-mono font-bold text-emerald-700">${typeof fmtVnd === 'function' ? fmtVnd(o.amount || 0) : (o.amount || 0) + 'đ'}</span>
            </div>
            <div class="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
              <span>Học viên: <strong>${escapeHtml(o.userName || (matchedUser ? matchedUser.name : 'Học viên'))}</strong> ${matchedUser ? `(TK: <code class="font-mono font-bold">${escapeHtml(matchedUser.username)}</code>)` : (String(o.memo || '').toUpperCase() === 'ADMIN-0001' ? `<span class="text-indigo-700 font-bold">(🛡️ Đơn thử nghiệm của Admin)</span>` : `<span class="text-rose-600 font-bold">(Chưa thấy TK trùng ID trên máy này — bấm Đồng bộ Cloud nếu cần)</span>`)}</span>
              ${o.time ? `<span>Tạo lúc: <strong>${escapeHtml(o.time)}</strong></span>` : ''}
            </div>
            ${isPaid && (o.approvedAtMs || (matchedUser && matchedUser.planExpiresAtMs)) ? `
              <div class="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 font-semibold">
                <span>📅 Cấp lúc: <strong>${window.fmtPlanDateTimeVi(o.approvedAtMs || matchedUser?.planGrantedAtMs)}</strong></span>
                <span>•</span>
                <span>⏰ Hết hạn: <strong>${window.fmtPlanDateTimeVi(o.expiresAtMs || matchedUser?.planExpiresAtMs)}</strong></span>
                <span>•</span>
                <span class="font-extrabold text-teal-800">${window.fmtPlanRemainingVi(o.expiresAtMs || matchedUser?.planExpiresAtMs)}</span>
              </div>` : ''}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold ${isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
              ${isPaid ? '✓ Đã duyệt & Đang chạy gói' : '⏳ Chờ duyệt'}
            </span>
            ${!isPaid ? `
              <select id="adm-ord-months-${escapeHtml(o.code)}" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 font-bold text-xs">
                <option value="1" ${months === 1 ? 'selected' : ''}>1 tháng (30 ngày)</option>
                <option value="3" ${months === 3 ? 'selected' : ''}>3 tháng (90 ngày)</option>
                <option value="6" ${months === 6 ? 'selected' : ''}>6 tháng (180 ngày)</option>
                <option value="12" ${months === 12 ? 'selected' : ''}>1 năm (365 ngày)</option>
              </select>
              <button onclick="adminApproveOrder('${escapeHtml(o.code)}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer shadow-sm">✅ Duyệt & Cấp gói</button>
            ` : `
              <button onclick="adminUnapproveOrder('${escapeHtml(o.code)}')" class="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold cursor-pointer shadow-sm" title="Hủy duyệt đơn này và hạ tài khoản về lại Gói Thường">↩ Hủy duyệt (Về Thường)</button>
            `}
            <button onclick="adminDeleteOrder('${escapeHtml(o.code)}')" title="Xóa đơn này" class="px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold cursor-pointer">🗑️</button>
          </div>
        </div>`;
    }).join('');
  };

  window.renderAdminOrdersListOnly = function () {
    const box = document.getElementById('adm-orders-list-box');
    const cnt = document.getElementById('adm-orders-found-cnt');
    if (box) box.innerHTML = window.renderAdminOrdersListHtml();
    if (cnt) cnt.textContent = `Hiển thị ${getFilteredAdminOrders().length} / ${state.orders.length} đơn`;
  };

  // =========================================================================
  // 4. GHI ĐÈ DANH SÁCH HỌC VIÊN & TRANG ADMIN ĐỂ HIỂN THỊ RÕ NGÀY CẤP / NGÀY HẾT HẠN
  // =========================================================================
  window.renderAdminUsersListHtml = function () {
    window.enforcePlanExpirationAllUsers();
    const list = getFilteredAdminUsers();
    if (!state.users.length) {
      return `<div class="p-8 text-center text-[var(--muted-foreground)] space-y-2">
        <div class="text-2xl">👥</div>
        <div>Chưa có tài khoản học viên nào được đăng ký.</div>
      </div>`;
    }
    if (!list.length) {
      return `<div class="p-8 text-center text-[var(--muted-foreground)]">Không tìm thấy tài khoản nào khớp với từ khóa "<strong>${escapeHtml(state.adminSearchQuery)}</strong>".</div>`;
    }

    return list.map(u => {
      const isPaidPlan = u.planTier === 'pro' || u.planTier === 'ultra';
      const planBadge = u.planTier === 'ultra'
        ? 'bg-sky-100 text-sky-800 border-sky-300'
        : u.planTier === 'pro'
        ? 'bg-amber-100 text-amber-800 border-amber-300'
        : 'bg-slate-100 text-slate-700 border-slate-300';
      const stBadge = u.status === 'banned'
        ? 'bg-rose-100 text-rose-700'
        : u.status === 'locked'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-emerald-100 text-emerald-800';
      const showPw = Boolean(state.adminShowPass[u.id]);
      const hasTimer = Number(u.planExpiresAtMs || 0) > 0;

      return `
        <div class="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/60 transition">
          <div class="flex items-start gap-3 min-w-0">
            ${avatarHtml(u, 42)}
            <div class="space-y-1 min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <strong class="text-sm text-slate-900">${nameWithBadge(u)}</strong>
                <span class="font-mono text-xs font-extrabold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">${escapeHtml(u.accountCode)}</span>
                <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${planBadge}">
                  ${u.planTier === 'free' ? '🌱 Thường (Free)' : u.planTier === 'pro' ? `⚡ PRO${u.planDurationLabel ? ' • ' + escapeHtml(u.planDurationLabel) : ''}` : `💎 ULTRA${u.planDurationLabel ? ' • ' + escapeHtml(u.planDurationLabel) : ''}`}
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${stBadge}">${u.status === 'active' ? '✅ Hoạt động' : u.status === 'locked' ? '🔒 Tạm khóa' : '⛔ Đã BAN'}</span>
              </div>

              <div class="text-[11px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
                <span>TK: <strong class="font-mono text-slate-900">${escapeHtml(u.username)}</strong></span>
                <span>MK: <strong class="font-mono text-slate-900">${showPw ? escapeHtml(u.password) : '••••••'}</strong> <button onclick="state.adminShowPass[${u.id}]=!state.adminShowPass[${u.id}];renderAdminUsersListOnly()" class="underline text-sky-700 cursor-pointer">${showPw ? 'Ẩn' : 'Xem'}</button></span>
                <span>Ngày tạo: <strong>${escapeHtml(u.createdAt || 'Hôm nay')}</strong></span>
                ${u.email ? `<span>Email: <strong>${escapeHtml(u.email)}</strong></span>` : ''}
                ${u.phone ? `<span>SĐT: <strong>${escapeHtml(u.phone)}</strong></span>` : ''}
              </div>

              <!-- Khung hiển thị rõ Thời gian cấp gói & Thời gian hết hạn -->
              ${isPaidPlan ? (hasTimer ? `
                <div class="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-950 font-semibold">
                  <span>📅 Cấp lúc: <strong>${window.fmtPlanDateTimeVi(u.planGrantedAtMs)}</strong></span>
                  <span>→</span>
                  <span>⏰ Hết hạn: <strong class="text-rose-700">${window.fmtPlanDateTimeVi(u.planExpiresAtMs)}</strong></span>
                  <span>•</span>
                  <span class="px-2 py-0.5 rounded-full bg-white border border-emerald-300 font-extrabold text-teal-800">${window.fmtPlanRemainingVi(u.planExpiresAtMs)}</span>
                </div>
              ` : `
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-amber-50 border border-amber-300 text-[11px] text-amber-900 font-bold">
                  ⚠️ Gói cũ chưa gắn ngày hết hạn — Chọn kỳ hạn (VD: 1 tháng) bên phải rồi bấm Cấp PRO/ULTRA để bắt đầu đếm ngược!
                </div>
              `) : (u.lastExpiredInfo ? `
                <div class="text-[11px] text-slate-500 italic">ℹ️ ${escapeHtml(u.lastExpiredInfo)} — Đã tự động về Gói Thường.</div>
              ` : '')}
            </div>
          </div>

          <!-- Cụm điều khiển Admin: Đổi MK + Chọn Kỳ Hạn + Cấp PRO / ULTRA / Cộng dồn / Hạ về Thường -->
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <input id="adm-pw-${u.id}" type="text" placeholder="MK mới..." class="w-24 px-2 py-1.5 rounded-lg bg-[var(--content)] border border-[var(--border)] font-mono text-xs" />
            <button onclick="adminChangeUserPass(${u.id})" class="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white font-bold cursor-pointer text-xs">🔑 MK</button>

            <select id="adm-dur-${u.id}" class="px-2.5 py-1.5 rounded-lg bg-white border border-teal-400 font-extrabold text-teal-900 text-xs" title="Chọn thời hạn gói sẽ cấp">
              <option value="1m">⏱ 1 tháng (30 ngày)</option>
              <option value="3m">⏱ 3 tháng (90 ngày)</option>
              <option value="6m">⏱ 6 tháng (180 ngày)</option>
              <option value="12m">⏱ 1 năm (365 ngày)</option>
              <option value="7d">⏱ 7 ngày</option>
              <option value="1d">⏱ 1 ngày (24h)</option>
              <option value="custom">✏️ Tùy chỉnh số ngày...</option>
            </select>

            <button onclick="adminGrantTimedPlan(${u.id},'pro',false)" class="px-2.5 py-1.5 rounded-lg font-extrabold cursor-pointer bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs ${u.planTier==='pro'?'ring-2 ring-amber-700':''}">⚡ Cấp Pro</button>
            <button onclick="adminGrantTimedPlan(${u.id},'ultra',false)" class="px-2.5 py-1.5 rounded-lg font-extrabold cursor-pointer bg-sky-600 hover:bg-sky-700 text-white text-xs ${u.planTier==='ultra'?'ring-2 ring-sky-950':''}">💎 Cấp Ultra</button>
            ${isPaidPlan ? `<button onclick="adminGrantTimedPlan(${u.id},'${u.planTier}',true)" title="Cộng dồn thêm thời gian vào hạn hiện tại" class="px-2.5 py-1.5 rounded-lg bg-teal-100 hover:bg-teal-200 text-teal-900 font-extrabold cursor-pointer text-xs">➕ Gia hạn</button>` : ''}
            <button onclick="adminGrantTimedPlan(${u.id},'free',false)" class="px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer text-xs ${u.planTier==='free'?'bg-slate-900 text-white border-transparent':'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'}">🌱 Về Thường</button>

            <button onclick="adminSetStatus(${u.id},'${u.status==='active'?'locked':'active'}')" title="Khóa / Mở khóa" class="px-2 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-bold cursor-pointer text-xs">${u.status==='active'?'🔒':'🔓'}</button>
            <button onclick="adminSetStatus(${u.id},'${u.status==='banned'?'active':'banned'}')" title="Ban / Gỡ Ban" class="px-2 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold cursor-pointer text-xs">${u.status==='banned'?'↩':'⛔'}</button>
            <button onclick="adminDeleteUser(${u.id})" title="Xóa tài khoản" class="px-2 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer text-xs">🗑️</button>
          </div>
        </div>`;
    }).join('');
  };

  const _origRenderAdmin = window.renderAdmin;
  window.renderAdmin = function (v) {
    window.enforcePlanExpirationAllUsers();
    if (state.adminTab !== 'orders') {
      _origRenderAdmin(v);
      return;
    }
    if (!isAdmin()) {
      _origRenderAdmin(v);
      return;
    }
    syncUsersFromLocalStorage();
    const freeCnt = state.users.filter(u => (u.planTier || 'free') === 'free').length;
    const proCnt = state.users.filter(u => u.planTier === 'pro').length;
    const ultraCnt = state.users.filter(u => u.planTier === 'ultra').length;
    const waitCnt = state.orders.filter(o => o && o.status !== 'paid').length;
    const paidCnt = state.orders.filter(o => o && o.status === 'paid').length;

    v.innerHTML = `
      <div class="space-y-4">
        <div class="boarding-pass p-5 text-white space-y-2" style="background:linear-gradient(135deg,#991b1b,#dc2626);">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <div class="text-xs font-extrabold uppercase opacity-90">🛡️ QUẢN TRỊ ADMIN • ${ADMIN_CRED.username}</div>
            <button onclick="adminRefreshUsers()" class="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-bold cursor-pointer">🔄 Đồng bộ & Làm mới</button>
          </div>
          <h1 class="text-xl font-black">Duyệt Đơn VietQR Bằng Mã ID • Quản Lý Thời Hạn Gói & Hủy Duyệt</h1>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-xs">
            <div class="rounded-xl bg-white/15 px-3 py-2"><div>Tổng tài khoản</div><strong class="text-lg font-mono">${state.users.length}</strong></div>
            <div class="rounded-xl bg-white/15 px-3 py-2"><div>🌱 Gói Thường</div><strong class="text-lg font-mono">${freeCnt}</strong></div>
            <div class="rounded-xl bg-white/15 px-3 py-2"><div>⚡ Gói Pro</div><strong class="text-lg font-mono">${proCnt}</strong></div>
            <div class="rounded-xl bg-white/15 px-3 py-2"><div>💎 Gói Ultra</div><strong class="text-lg font-mono">${ultraCnt}</strong></div>
          </div>
        </div>

        <div class="flex flex-nowrap sm:flex-wrap overflow-x-auto tamn-no-scrollbar gap-2 text-xs pb-1">
          <button onclick="state.adminTab='users';render()" class="shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-bold cursor-pointer border bg-white border-[var(--border)]">👥 Quản lý Tài khoản (${state.users.length})</button>
          <button onclick="state.adminTab='orders';render()" class="shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-bold cursor-pointer border bg-rose-600 text-white border-transparent">💳 Đơn VietQR (${state.orders.length})</button>
          <button onclick="state.adminTab='themes';render()" class="shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-bold cursor-pointer border bg-white border-[var(--border)]">🎨 Mùa & Lễ</button>
          <button onclick="state.adminTab='cloud';render()" class="shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-bold cursor-pointer border bg-white border-[var(--border)]">☁️ Đồng bộ Laptop ↔ Điện thoại ${isCloudEnabled()?'(🟢 Bật)':''}</button>
          <button onclick="state.adminTab='media';render()" class="shrink-0 whitespace-nowrap px-4 py-2 rounded-full font-bold cursor-pointer border bg-white border-[var(--border)]">🎬 AI Dịch Video/Audio (${state.adminMediaLessons.length})</button>
        </div>

        <!-- Thanh tìm kiếm đơn bằng Mã ID (TAMN-...) + Lọc trạng thái -->
        <div class="travel-card p-4 space-y-3 text-xs border border-teal-400 bg-teal-50/25">
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative flex-1 min-w-64">
              <input id="adm-order-search-inp" type="text" value="${escapeHtml(state.adminOrderQuery)}"
                oninput="state.adminOrderQuery=this.value;renderAdminOrdersListOnly()"
                placeholder="🔍 Nhập Mã ID người dùng (VD: TAMN-100001), Mã đơn (ORD-...) hoặc Tên để tìm & duyệt nhanh..."
                class="w-full px-4 py-2.5 rounded-xl bg-white border border-teal-300 focus:outline-none focus:border-teal-600 font-semibold" />
            </div>
            ${state.adminOrderQuery ? `<button onclick="state.adminOrderQuery='';document.getElementById('adm-order-search-inp').value='';renderAdminOrdersListOnly()" class="px-3 py-2.5 rounded-xl bg-slate-200 font-bold cursor-pointer">✕ Xóa tìm</button>` : ''}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-bold text-slate-600">Trạng thái đơn:</span>
              <button onclick="state.adminOrderStatusFilter='ALL';render()" class="px-3 py-1 rounded-lg font-bold cursor-pointer border ${state.adminOrderStatusFilter==='ALL'?'bg-slate-900 text-white border-transparent':'bg-white border-slate-300'}">Tất cả (${state.orders.length})</button>
              <button onclick="state.adminOrderStatusFilter='pending';render()" class="px-3 py-1 rounded-lg font-bold cursor-pointer border ${state.adminOrderStatusFilter==='pending'?'bg-amber-500 text-white border-transparent':'bg-white border-slate-300'}">⏳ Chờ duyệt (${waitCnt})</button>
              <button onclick="state.adminOrderStatusFilter='paid';render()" class="px-3 py-1 rounded-lg font-bold cursor-pointer border ${state.adminOrderStatusFilter==='paid'?'bg-emerald-600 text-white border-transparent':'bg-white border-slate-300'}">✓ Đã duyệt (${paidCnt})</button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span id="adm-orders-found-cnt" class="font-mono font-extrabold text-teal-800">Hiển thị ${getFilteredAdminOrders().length} / ${state.orders.length} đơn</span>
              ${state.orders.length ? `<button id="adm-delete-all-orders-btn" type="button" onclick="adminDeleteAllOrders()" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer shadow-sm">🗑️ Xóa tất cả đơn (${getFilteredAdminOrders().length})</button>` : ''}
            </div>
          </div>
        </div>

        <div id="adm-orders-list-box" class="travel-card divide-y divide-[var(--border)] text-xs">
          ${window.renderAdminOrdersListHtml()}
        </div>
      </div>`;
  };

  // Hiển thị thêm thông tin hạn gói trong trang Cài đặt & Nâng gói của học viên
  const _origRenderSettings = window.renderSettings;
  window.renderSettings = function (v) {
    _origRenderSettings(v);
    const u = state.currentUser;
    if (u && !isAdmin() && (u.planTier === 'pro' || u.planTier === 'ultra') && Number(u.planExpiresAtMs || 0) > 0) {
      const card = document.createElement('div');
      card.className = 'max-w-3xl mx-auto mb-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-xs space-y-1';
      card.innerHTML = `
        <div class="font-black text-sm text-emerald-900">👑 Thông Tin Thời Hạn Gói ${u.planTier.toUpperCase()} Của Bạn</div>
        <div class="flex flex-wrap gap-x-4 gap-y-1 text-emerald-950">
          <span>📅 Ngày kích hoạt: <strong>${window.fmtPlanDateTimeVi(u.planGrantedAtMs)}</strong></span>
          <span>⏰ Ngày hết hạn: <strong class="text-rose-700">${window.fmtPlanDateTimeVi(u.planExpiresAtMs)}</strong></span>
          <span>${window.fmtPlanRemainingVi(u.planExpiresAtMs)}</span>
        </div>
        <div class="text-[11px] text-slate-600">Khi hết thời hạn trên, hệ thống sẽ tự động chuyển tài khoản về lại Gói Thường (Free).</div>`;
      v.prepend(card);
    }
  };

  // Khởi tạo ngay khi tải file & đặt bộ đếm kiểm tra hết hạn mỗi 15 giây
  hydrateMovieListeningCatalogV14();
  window.enforcePlanExpirationAllUsers();
  setInterval(() => {
    if (window.enforcePlanExpirationAllUsers()) {
      if (typeof render === 'function') render();
    }
  }, 15000);
})();
