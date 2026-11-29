/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v15.5 — ĐỐI KHÁNG 1 VS 1: HỆ THỐNG TỰ GHÉP 100%
 * - KHÔNG có nút chọn / ghép tay. Không ai được chọn đối thủ — KỂ CẢ ADMIN.
 * - Mỗi học viên có "Chỉ số Ghép Trận" (MMR) tính từ 4 yếu tố:
 *     1. Thời gian học (giờ học thực tế trên các mục Nghe/Nói/Đọc/Viết/Ngữ pháp/Từ vựng...)
 *     2. Số bài đã làm (bài Nghe/Nói/Đọc/Viết đã chấm + phần lộ trình + bài khóa học)
 *     3. Số lần đăng nhập
 *     4. Thứ hạng trong Top (Bảng xếp hạng)
 * - Toàn bộ học viên được xếp theo MMR rồi ghép cặp liền kề (1–2, 3–4, ...) nên
 *   hai người có trình độ chuyên cần gần nhau nhất luôn gặp nhau.
 * - Thuật toán xác định (deterministic): mọi thiết bị có cùng danh sách học viên
 *   đều ra cùng một bảng cặp đấu.
 * ========================================================================== */

(function () {
  const STATS_KEY = 'tamn_duel_stats_v15';
  const LOGIN_FLAG_KEY = 'tamn_duel_login_counted_v15';
  const TICK_SEC = 15;
  const IDLE_LIMIT_MS = 2 * 60 * 1000;
  const STUDY_NAVS = new Set(['listening', 'speaking', 'writing', 'reading', 'grammar', 'vocab', 'roadmaps', 'courses', 'weekly_quiz']);

  // Trọng số điểm Chỉ số Ghép Trận
  const W = {
    base: 1000,
    perStudyHour: 30,
    perTask: 10,
    perLogin: 4,
    top: { 1: 300, 2: 220, 3: 160 },
    top10: 80
  };

  let lastActivityAt = Date.now();
  let lastLocalSaveAt = 0;
  let lastCloudPushAt = 0;
  let dirtySinceCloudPush = false;

  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'].forEach(ev => {
    window.addEventListener(ev, () => { lastActivityAt = Date.now(); }, { passive: true, capture: true });
  });

  // ------------------------------------------------------------------------
  // LƯU TRỮ CHỈ SỐ (giữ giá trị lớn nhất giữa máy này & đám mây — không bao giờ tụt)
  // ------------------------------------------------------------------------
  function loadStatsMap() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {}; } catch { return {}; }
  }
  function saveStatsMap(m) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(m)); } catch {}
  }

  function isRealLearner(u) {
    return Boolean(u && u.username && !u.isAdmin && u.role !== 'admin');
  }

  function findUserRecords(username) {
    const uname = String(username || '').toLowerCase();
    const list = [];
    if (state.currentUser && String(state.currentUser.username || '').toLowerCase() === uname) list.push(state.currentUser);
    (state.users || []).forEach(u => {
      if (u && String(u.username || '').toLowerCase() === uname && !list.includes(u)) list.push(u);
    });
    return list;
  }

  function countDoneTasksForCurrentUser() {
    const u = state.currentUser;
    if (!u) return 0;
    let total = 0;
    const ci = state.completedItems || {};
    ['listening', 'speaking', 'reading', 'writing'].forEach(k => {
      const bucket = ci[k] || {};
      Object.keys(bucket).forEach(id => { if (bucket[id]) total += 1; });
    });
    const parts = u.completedAtlasParts || {};
    Object.keys(parts).forEach(k => { total += Math.max(0, Number(parts[k]) || 0); });
    const lessons = u.completedCourseLessons || {};
    Object.keys(lessons).forEach(k => { if (lessons[k]) total += 1; });
    return total;
  }

  // Gộp chỉ số của tài khoản hiện tại: lấy MAX giữa bộ nhớ máy & bản ghi đồng bộ
  function syncCurrentUserStats(delta = {}) {
    const me = state.currentUser;
    if (!isRealLearner(me)) return null;
    const key = String(me.username).toLowerCase();
    const map = loadStatsMap();
    const prev = map[key] || { s: 0, t: 0, l: 0 };
    const recs = findUserRecords(key);
    const fromRecs = recs.reduce((acc, r) => ({
      s: Math.max(acc.s, Number(r.studySec || 0)),
      t: Math.max(acc.t, Number(r.tasksDone || 0)),
      l: Math.max(acc.l, Number(r.loginCount || 0))
    }), { s: 0, t: 0, l: 0 });

    const next = {
      s: Math.max(prev.s, fromRecs.s) + (delta.s || 0),
      t: Math.max(prev.t, fromRecs.t, countDoneTasksForCurrentUser()),
      l: Math.max(prev.l, fromRecs.l) + (delta.l || 0)
    };
    const changed = next.s !== fromRecs.s || next.t !== fromRecs.t || next.l !== fromRecs.l;
    map[key] = next;
    saveStatsMap(map);
    recs.forEach(r => {
      r.studySec = next.s;
      r.tasksDone = next.t;
      r.loginCount = next.l;
    });
    if (changed) dirtySinceCloudPush = true;
    return { next, changed };
  }

  function persistStats(force = false) {
    const now = Date.now();
    if (force || now - lastLocalSaveAt > 60000) {
      lastLocalSaveAt = now;
      try { if (typeof saveUsers === 'function') saveUsers(); } catch {}
    }
    if (dirtySinceCloudPush && (force || now - lastCloudPushAt > 4 * 60 * 1000)) {
      lastCloudPushAt = now;
      dirtySinceCloudPush = false;
      const me = state.currentUser;
      try { if (isRealLearner(me) && typeof pushSingleUserToCloud === 'function') pushSingleUserToCloud(me); } catch {}
    }
  }

  // ------------------------------------------------------------------------
  // ĐẾM GIỜ HỌC (chỉ khi đang mở mục học, tab đang hiển thị & có thao tác trong 2 phút)
  // ------------------------------------------------------------------------
  function isMediaPlaying() {
    try {
      return Array.from(document.querySelectorAll('video, audio')).some(m => !m.paused && !m.ended && m.currentTime > 0);
    } catch { return false; }
  }

  setInterval(() => {
    const me = state.currentUser;
    if (!isRealLearner(me)) return;
    const studying = document.visibilityState === 'visible'
      && STUDY_NAVS.has(state.nav)
      && (Date.now() - lastActivityAt < IDLE_LIMIT_MS || isMediaPlaying());
    syncCurrentUserStats(studying ? { s: TICK_SEC } : {});
    persistStats(false);
    if (state.nav === 'duel') {
      const root = document.getElementById('duel-auto-root');
      if (root && !root.matches(':hover')) render();
    }
  }, TICK_SEC * 1000);

  window.addEventListener('pagehide', () => persistStats(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persistStats(true); });

  // ------------------------------------------------------------------------
  // ĐẾM SỐ LẦN ĐĂNG NHẬP (mỗi lần đăng nhập / mỗi phiên trình duyệt mới = +1)
  // ------------------------------------------------------------------------
  function countLoginOnce() {
    const me = state.currentUser;
    if (!isRealLearner(me)) return;
    const uname = String(me.username).toLowerCase();
    let flag = '';
    try { flag = sessionStorage.getItem(LOGIN_FLAG_KEY) || ''; } catch {}
    if (flag === uname) return;
    try { sessionStorage.setItem(LOGIN_FLAG_KEY, uname); } catch {}
    syncCurrentUserStats({ l: 1 });
    persistStats(true);
  }

  if (typeof window.loginAsUserObj === 'function') {
    const originalLogin = window.loginAsUserObj;
    window.loginAsUserObj = function (u) {
      try { sessionStorage.removeItem(LOGIN_FLAG_KEY); } catch {}
      const out = originalLogin.apply(this, arguments);
      if (u && state.currentUser && state.currentUser.username === u.username) countLoginOnce();
      return out;
    };
  }
  setTimeout(countLoginOnce, 2500);

  // ------------------------------------------------------------------------
  // CHỈ SỐ GHÉP TRẬN (MMR) & THUẬT TOÁN TỰ GHÉP
  // ------------------------------------------------------------------------
  function getEligiblePlayers() {
    return (state.users || []).filter(u => u && u.status === 'active' && isRealLearner(u));
  }

  function getTopRankMap() {
    const map = {};
    try {
      (typeof getRankedRealUsers === 'function' ? getRankedRealUsers() : []).forEach((u, i) => {
        map[String(u.username).toLowerCase()] = i + 1;
      });
    } catch {}
    return map;
  }

  // Chỉ dùng dữ liệu đã đồng bộ trên bản ghi học viên → mọi thiết bị tính ra cùng một chỉ số
  function getStatsOf(u, rankMap) {
    const studySec = Math.max(0, Number(u.studySec || 0));
    const tasksDone = Math.max(0, Number(u.tasksDone || 0));
    const loginCount = Math.max(0, Number(u.loginCount || 0));
    const rank = (rankMap || getTopRankMap())[String(u.username || '').toLowerCase()] || 0;
    const hasActivity = (u.streak || 0) > 0 || (u.coins || 0) > 0 || studySec > 0 || tasksDone > 0;
    const topPts = !rank || !hasActivity ? 0 : (W.top[rank] || (rank <= 10 ? W.top10 : 0));
    const studyPts = Math.round((studySec / 3600) * W.perStudyHour);
    const taskPts = tasksDone * W.perTask;
    const loginPts = loginCount * W.perLogin;
    return {
      studySec, tasksDone, loginCount, rank,
      studyPts, taskPts, loginPts, topPts,
      mmr: W.base + studyPts + taskPts + loginPts + topPts
    };
  }

  window.getDuelMatchRating = function (u) {
    return u ? getStatsOf(u).mmr : W.base;
  };

  function getSeasonInfo() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    return { key: `${y}-${String(m + 1).padStart(2, '0')}`, label: `Tháng ${String(m + 1).padStart(2, '0')}/${y}`, index: y * 12 + m };
  }

  // Xếp hạng theo MMR → ghép liền kề. Số lẻ: 1 người được "nghỉ lượt", xoay vòng theo tháng.
  function computeAutoPairs() {
    const rankMap = getTopRankMap();
    const season = getSeasonInfo();
    const players = getEligiblePlayers()
      .map(u => ({ u, st: getStatsOf(u, rankMap) }))
      .sort((a, b) => (b.st.mmr - a.st.mmr)
        || String(a.u.accountCode || a.u.username).localeCompare(String(b.u.accountCode || b.u.username)));

    let bye = null;
    const pool = players.slice();
    if (pool.length % 2 === 1) {
      const byeIdx = season.index % pool.length;
      bye = pool.splice(byeIdx, 1)[0];
    }
    const pairs = [];
    for (let i = 0; i + 1 < pool.length; i += 2) pairs.push([pool[i], pool[i + 1]]);
    return { pairs, bye, total: players.length, season };
  }

  function findMyPairing(result) {
    const me = state.currentUser;
    if (!isRealLearner(me)) return { pair: null, isBye: false, index: -1 };
    const uname = String(me.username).toLowerCase();
    const idx = result.pairs.findIndex(p => p.some(x => String(x.u.username).toLowerCase() === uname));
    if (idx >= 0) return { pair: result.pairs[idx], isBye: false, index: idx };
    const isBye = Boolean(result.bye && String(result.bye.u.username).toLowerCase() === uname);
    return { pair: null, isBye, index: -1 };
  }

  // Khóa đối thủ: chỉ hệ thống được quyết định — mọi lệnh gán tay (kể cả Admin/Console) bị bỏ qua
  try {
    Object.defineProperty(state, 'duelOpponent', {
      configurable: false,
      enumerable: true,
      get() {
        const mine = findMyPairing(computeAutoPairs());
        if (!mine.pair) return null;
        const uname = String(state.currentUser.username).toLowerCase();
        const op = mine.pair.find(x => String(x.u.username).toLowerCase() !== uname);
        return op ? op.u : null;
      },
      set() { /* bỏ qua: đối thủ chỉ do hệ thống tự ghép */ }
    });
  } catch {}

  window.matchDuelDay1 = function () {
    notify('🤖 Đối kháng 1 vs 1 do hệ thống tự ghép — không ai được chọn đối thủ, kể cả Admin.');
  };

  // ------------------------------------------------------------------------
  // GIAO DIỆN
  // ------------------------------------------------------------------------
  function fmtHours(sec) {
    const h = sec / 3600;
    if (h < 1) return `${Math.round(sec / 60)} phút`;
    return `${h.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giờ`;
  }
  function rankLabel(r) {
    if (!r) return 'Chưa vào Top';
    if (r === 1) return '🥇 Top 1';
    if (r === 2) return '🥈 Top 2';
    if (r === 3) return '🥉 Top 3';
    return `#${r}`;
  }

  function statRows(st) {
    const row = (icon, label, value, pts) => `
      <div class="flex items-center justify-between gap-2 py-1.5 text-[11px]">
        <span class="text-[var(--muted-foreground)]">${icon} ${label}</span>
        <span class="font-bold text-slate-800">${value} <span class="font-mono text-[10px] text-teal-700">+${pts}</span></span>
      </div>`;
    return `
      <div class="w-full divide-y divide-[var(--border)] mt-1 text-left">
        ${row('⏱️', 'Thời gian học', fmtHours(st.studySec), st.studyPts)}
        ${row('📝', 'Bài đã làm', st.tasksDone.toLocaleString('vi-VN'), st.taskPts)}
        ${row('🔑', 'Lần đăng nhập', st.loginCount.toLocaleString('vi-VN'), st.loginPts)}
        ${row('🏆', 'Thứ hạng Top', rankLabel(st.rank), st.topPts)}
      </div>`;
  }

  function playerCard(entry, accent, isMe) {
    const u = entry.u, st = entry.st;
    return `
      <div class="p-4 rounded-2xl bg-[var(--content)] border-2 ${accent} flex flex-col items-center gap-1.5 text-center">
        ${avatarHtml(u, 56)}
        <div class="font-bold text-sm">${nameWithBadge(u)}${isMe ? ' <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-700 align-middle">Bạn</span>' : ''}</div>
        <div class="text-[10px] uppercase tracking-widest font-extrabold text-[var(--muted-foreground)]">Chỉ số ghép trận</div>
        <div class="text-2xl font-mono font-black ${isMe ? 'text-teal-700' : 'text-orange-600'}">${st.mmr.toLocaleString('vi-VN')}</div>
        ${statRows(st)}
      </div>`;
  }

  function bracketList(result, myIdx) {
    if (!result.pairs.length && !result.bye) return '';
    const meName = state.currentUser ? String(state.currentUser.username || '').toLowerCase() : '';
    const nm = x => `${escapeHtml(x.u.name || x.u.username)} <span class="font-mono text-[10px] text-[var(--muted-foreground)]">${x.st.mmr}</span>`;
    const rows = result.pairs.slice(0, 50).map((p, i) => {
      const mine = i === myIdx;
      return `<div class="px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${mine ? 'bg-teal-50' : ''}">
        <span class="font-mono font-bold w-8 shrink-0 text-[var(--muted-foreground)]">#${i + 1}</span>
        <span class="flex-1 text-right truncate">${nm(p[0])}</span>
        <span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black text-amber-200" style="background:linear-gradient(135deg,#0f172a,#ea580c);">VS</span>
        <span class="flex-1 truncate">${nm(p[1])}</span>
      </div>`;
    }).join('');
    const byeRow = result.bye ? `<div class="px-4 py-2.5 text-xs text-[var(--muted-foreground)] ${String(result.bye.u.username).toLowerCase() === meName ? 'bg-amber-50' : ''}">⏸️ Nghỉ lượt tháng này (số học viên lẻ, xoay vòng hằng tháng): <strong class="text-slate-800">${escapeHtml(result.bye.u.name || result.bye.u.username)}</strong></div>` : '';
    return `
      <div class="travel-card overflow-hidden">
        <div class="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <h2 class="text-sm font-extrabold">📋 Bảng cặp đấu do hệ thống ghép</h2>
          <span class="text-[10px] font-bold text-[var(--muted-foreground)]">${result.pairs.length} cặp • ${result.total} học viên</span>
        </div>
        <div class="divide-y divide-[var(--border)] max-h-96 overflow-y-auto" data-scroll-id="duel-bracket">${rows}${byeRow}</div>
      </div>`;
  }

  window.renderDuel = function (v) {
    const me = state.currentUser;
    if (isRealLearner(me)) syncCurrentUserStats();
    const result = computeAutoPairs();
    const mine = findMyPairing(result);
    const admin = typeof isAdmin === 'function' && isAdmin();
    const uname = me ? String(me.username || '').toLowerCase() : '';

    let stage;
    if (!me) {
      stage = `
        <div class="travel-card p-8 text-center space-y-3">
          <div class="text-4xl">⚔️🔐</div>
          <h2 class="text-base font-extrabold">Đăng nhập để được hệ thống tự ghép đối thủ</h2>
          <p class="text-xs text-[var(--muted-foreground)]">Bạn không cần bấm gì — chỉ cần học đều, hệ thống sẽ tự tìm người có chỉ số gần bạn nhất.</p>
          <button onclick="openAuth('login')" class="px-5 py-2.5 rounded-xl bg-[var(--primary)] text-white text-xs font-extrabold cursor-pointer">🔑 Đăng nhập</button>
        </div>`;
    } else if (admin) {
      stage = `
        <div class="travel-card p-5 flex items-start gap-3 border-2 border-slate-800">
          <div class="text-2xl">🛡️</div>
          <div class="text-xs space-y-1">
            <div class="font-extrabold text-sm">Chế độ Admin: chỉ xem</div>
            <p class="text-[var(--muted-foreground)]">Admin không tham gia đấu và <strong>không thể chọn hay đổi cặp đấu</strong>. Mọi cặp bên dưới do hệ thống tự ghép theo chỉ số học tập.</p>
          </div>
        </div>`;
    } else if (mine.pair) {
      const meEntry = mine.pair.find(x => String(x.u.username).toLowerCase() === uname);
      const opEntry = mine.pair.find(x => x !== meEntry);
      const diff = meEntry.st.mmr - opEntry.st.mmr;
      const verdict = diff === 0 ? '⚖️ Ngang tài ngang sức!' : diff > 0 ? `🔥 Bạn đang dẫn ${diff.toLocaleString('vi-VN')} điểm` : `💪 Bạn đang kém ${Math.abs(diff).toLocaleString('vi-VN')} điểm — học thêm để vượt lên!`;
      stage = `
        <div class="travel-card p-5 sm:p-6 space-y-4">
          <div class="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
            ${playerCard(meEntry, 'border-teal-500', true)}
            <div class="flex flex-col items-center gap-2">
              <div class="w-14 h-14 rounded-full flex items-center justify-center font-black text-amber-200 border-2 border-amber-400 text-lg" style="background:linear-gradient(135deg,#0f172a,#ea580c);">VS</div>
              <span class="text-[10px] font-extrabold text-[var(--muted-foreground)]">Cặp #${mine.index + 1}</span>
            </div>
            ${playerCard(opEntry, 'border-orange-400', false)}
          </div>
          <div class="text-center text-xs font-bold">${verdict}</div>
        </div>`;
    } else if (mine.isBye) {
      stage = `
        <div class="travel-card p-8 text-center space-y-2">
          <div class="text-4xl">⏸️</div>
          <h2 class="text-base font-extrabold">Tháng này bạn được nghỉ lượt</h2>
          <p class="text-xs text-[var(--muted-foreground)]">Số học viên đang lẻ nên hệ thống xoay vòng 1 người nghỉ mỗi tháng. Khi có thêm học viên, bạn sẽ được tự ghép ngay.</p>
        </div>`;
    } else {
      stage = `
        <div class="travel-card p-8 text-center space-y-2">
          <div class="text-4xl">⏳</div>
          <h2 class="text-base font-extrabold">Đang chờ thêm học viên</h2>
          <p class="text-xs text-[var(--muted-foreground)]">Cần ít nhất 2 học viên đang hoạt động để hệ thống tự ghép cặp đấu.</p>
        </div>`;
    }

    const mySt = isRealLearner(me) ? getStatsOf(me) : null;

    v.innerHTML = `
      <div id="duel-auto-root" class="max-w-4xl mx-auto space-y-4">
        <div class="flex flex-wrap justify-between items-end gap-2">
          <div>
            <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700">🤖 HỆ THỐNG TỰ GHÉP • MÙA ${escapeHtml(result.season.label.toUpperCase())}</span>
            <h1 class="text-xl font-black mt-1">⚔️ Đối Kháng 1 vs 1</h1>
            <p class="text-xs text-[var(--muted-foreground)]">Không có nút chọn đối thủ. Không ai được chọn — kể cả Admin. Cặp đấu tự cập nhật theo chỉ số học tập mới nhất.</p>
          </div>
          ${mySt ? `<div class="text-right text-xs"><div class="text-[10px] uppercase tracking-widest font-extrabold text-[var(--muted-foreground)]">Chỉ số của bạn</div><div class="text-2xl font-mono font-black text-teal-700">${mySt.mmr.toLocaleString('vi-VN')}</div></div>` : ''}
        </div>

        ${stage}

        <div class="travel-card p-4 grid sm:grid-cols-4 gap-3 text-xs">
          <div class="sm:col-span-4 font-extrabold text-sm">🧮 Cách hệ thống tính Chỉ số Ghép Trận</div>
          <div class="p-3 rounded-xl bg-[var(--content)] border border-[var(--border)]"><div class="font-bold">⏱️ Giờ học</div><div class="text-[var(--muted-foreground)]">+${W.perStudyHour} điểm / giờ học thực tế</div></div>
          <div class="p-3 rounded-xl bg-[var(--content)] border border-[var(--border)]"><div class="font-bold">📝 Làm bài</div><div class="text-[var(--muted-foreground)]">+${W.perTask} điểm / bài hoàn thành</div></div>
          <div class="p-3 rounded-xl bg-[var(--content)] border border-[var(--border)]"><div class="font-bold">🔑 Đăng nhập</div><div class="text-[var(--muted-foreground)]">+${W.perLogin} điểm / lần đăng nhập</div></div>
          <div class="p-3 rounded-xl bg-[var(--content)] border border-[var(--border)]"><div class="font-bold">🏆 Trong Top</div><div class="text-[var(--muted-foreground)]">Top 1 +${W.top[1]} • Top 2 +${W.top[2]} • Top 3 +${W.top[3]} • Top 4–10 +${W.top10}</div></div>
          <div class="sm:col-span-4 text-[11px] text-[var(--muted-foreground)]">Tất cả học viên được xếp theo chỉ số từ cao đến thấp, rồi ghép lần lượt 2 người liền kề — nên đối thủ của bạn luôn là người có chỉ số gần bạn nhất. Thời gian học chỉ được tính khi bạn đang mở mục học và có thao tác.</div>
        </div>

        ${bracketList(result, mine.index)}
      </div>`;
  };

  // Vẽ lại nếu người dùng đang đứng ở mục Đối kháng khi script vừa tải
  if (state.nav === 'duel' && typeof render === 'function') {
    try { render(); } catch {}
  }
})();
