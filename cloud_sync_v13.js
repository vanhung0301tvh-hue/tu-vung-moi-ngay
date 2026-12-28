/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v13.2 — ĐỒNG BỘ TÀI KHOẢN & TIẾN ĐỘ ĐA THIẾT BỊ TUYỆT ĐỐI
 * Tạo tài khoản trên bất kỳ máy nào (Laptop / PC / Điện thoại / Máy tính bảng)
 * -> Đăng nhập ngay lập tức trên TẤT CẢ các thiết bị khác (Wi-Fi / 4G / 5G / Ẩn danh)!
 * ========================================================================== */

(function () {
  const REVOKED_BOT_CODES = new Set([
    'TAMN-4386186', 'TAMN-4334764', 'TAMN-7221299', 'TAMN-7002240', 'TAMN-3521721',
    'TAMN-3661127', 'TAMN-9801438', 'TAMN-7549758', 'TAMN-7104929', 'TAMN-9208274'
  ]);
  const REVOKED_BOT_USERS = new Set([
    'minhanh_kbwcd', 'minhanh_aqvwj', 'minhanh_xmeqf', 'minhanh_cnbqp', 'minhanh_ibqyd',
    'minhanh_nihad', 'minhanh_bgxcd', 'minhanh7153', 'minhanh7234', 'minhanh7368'
  ]);

  function isLocalSandboxHost() {
    try {
      const h = String(location.hostname || '').toLowerCase();
      return (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') && window.__TAMN_ALLOW_LOCAL_CLOUD_WRITE !== true;
    } catch {
      return false;
    }
  }
  try { window.isLocalSandboxHost = isLocalSandboxHost; } catch {}

  function isRevokedBotAccount(obj) {
    if (!obj || typeof obj !== 'object') return false;
    const uname = String(obj.username || obj.u || '').trim().toLowerCase();
    const code = String(obj.accountCode || obj.c || '').trim().toUpperCase();
    const pass = String(obj.password || obj.p || '');
    if (code && REVOKED_BOT_CODES.has(code)) return true;
    if (uname && REVOKED_BOT_USERS.has(uname)) return true;
    if (uname && /^minhanh(?:_[a-z]{4,8}|\d{4})$/i.test(uname) && pass === 'HocTiengAnh2026!') return true;
    return false;
  }

  // Chặn ghi mây từ môi trường localhost để test cục bộ không bao giờ đẩy user rác lên web thật
  if (typeof window.broadcastRealtimeSyncSignal === 'function') {
    const _origBroadcastSync = window.broadcastRealtimeSyncSignal;
    window.broadcastRealtimeSyncSignal = async function () {
      if (isLocalSandboxHost()) return false;
      return _origBroadcastSync.apply(this, arguments);
    };
  }
  if (typeof window.upsertAutoCloudSingleUser === 'function') {
    const _origUpsertAuto = window.upsertAutoCloudSingleUser;
    window.upsertAutoCloudSingleUser = async function () {
      if (isLocalSandboxHost()) return false;
      return _origUpsertAuto.apply(this, arguments);
    };
  }

  function getCfg() {
    return window.TAMN_CLOUD_CONFIG || {};
  }

  // Mã hóa tên đăng nhập thành khóa URL an toàn 1-1 không bao giờ đụng độ
  function cloudUserSlug(raw) {
    const s = String(raw || '').trim().toLowerCase();
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) out += ch;
      else out += `_${ch.charCodeAt(0).toString(16)}_`;
    }
    return out || 'anon';
  }

  function toUrlSafeB64(obj) {
    const json = JSON.stringify(obj);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromUrlSafeB64(str) {
    if (!str || typeof str !== 'string') return null;
    let b64 = str.trim().replace(/^"|"$/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    return JSON.parse(decodeURIComponent(escape(atob(b64))));
  }

  // So khớp mật khẩu thông minh chống lỗi bàn phím Điện thoại (tự viết hoa chữ đầu / tự thêm dấu cách cuối)
  function isPasswordMatchAcrossDevices(storedPass, typedPass) {
    const sp = String(storedPass ?? '');
    const tp = String(typedPass ?? '');
    if (!sp || !tp) return false;
    if (sp === tp) return true;
    const spTrim = sp.trim();
    const tpTrim = tp.trim();
    if (spTrim && spTrim === tpTrim) return true;
    // Bàn phím iPhone / Android rất hay tự viết hoa chữ cái đầu tiên khi gõ mật khẩu hoặc tên
    if (tpTrim.length >= 4 && spTrim.length === tpTrim.length) {
      const tpLowerFirst = tpTrim[0].toLowerCase() + tpTrim.slice(1);
      const tpUpperFirst = tpTrim[0].toUpperCase() + tpTrim.slice(1);
      if (spTrim === tpLowerFirst || spTrim === tpUpperFirst) return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // TẦNG 1: RESTFUL-API SMART VAULT (CÓ CORS ĐẦY ĐỦ, ĐỌC/GHI CÓ KIỂM SOÁT LƯỢT)
  // -------------------------------------------------------------------------
  let _vaultFetchedOnce = false;
  let _lastVaultFetchMs = 0;
  let _cachedVaultData = null;

  function getVaultBase() {
    return String(getCfg().autoCloudApiBase || 'https://api.restful-api.dev/objects').replace(/\/+$/, '');
  }

  function getCoreVaultId() {
    const cfg = getCfg();
    return String(cfg.autoCloudVaultId || cfg.autoCloudMasterId || '').trim();
  }

  async function restfulVaultGet(objId, timeoutMs = 6500) {
    if (!objId) return { ok: false, data: null };
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${getVaultBase()}/${encodeURIComponent(objId)}?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (!res.ok) return { ok: false, data: null };
      const json = await res.json();
      const data = (json && typeof json.data === 'object' && json.data !== null) ? json.data : {};
      return { ok: true, data };
    } catch {
      clearTimeout(tm);
      return { ok: false, data: null };
    }
  }

  async function restfulVaultPut(objId, name, dataObj, timeoutMs = 7500) {
    if (isLocalSandboxHost() || !objId) return false;
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${getVaultBase()}/${encodeURIComponent(objId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name || 'tamn_vault_v25', data: dataObj }),
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (res.ok && objId === getCoreVaultId()) {
        _vaultFetchedOnce = true;
        _lastVaultFetchMs = Date.now();
        _cachedVaultData = dataObj;
      }
      return res.ok;
    } catch {
      clearTimeout(tm);
      return false;
    }
  }

  function ensureVaultShape(raw) {
    const d = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? { ...raw } : {};
    if (!d.users || typeof d.users !== 'object' || Array.isArray(d.users)) d.users = {};
    if (!d.orders || typeof d.orders !== 'object' || Array.isArray(d.orders)) d.orders = {};
    if (!d.progress || typeof d.progress !== 'object' || Array.isArray(d.progress)) d.progress = {};
    if (!Array.isArray(d.del)) d.del = [];
    if (!Array.isArray(d.delOrders)) d.delOrders = [];
    d.v = 25;
    return d;
  }

  // Expose helper for app.js avatar sync
  window._tamnRestfulVaultGetV25 = restfulVaultGet;
  window._tamnRestfulVaultPutV25 = restfulVaultPut;

  // -------------------------------------------------------------------------
  // TẦNG 2: IMMANUEL KEYVALUE CLOUD (SIMPLE-CORS POST body:'' — KHÔNG LỖI 411)
  // -------------------------------------------------------------------------
  async function kvPutRaw(key, valStr, timeoutMs = 5500) {
    if (isLocalSandboxHost()) return false;
    const appKey = getCfg().kvAppKey;
    const safeVal = String(valStr ?? '');
    if (!appKey || !key || safeVal.length > 185) return false;
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      // KHÔNG đặt headers tùy chỉnh để trình duyệt/iOS Safari gửi CORS simple request với Content-Length: 0
      const res = await fetch(
        `https://keyvalue.immanuel.co/api/KeyVal/UpdateValue/${encodeURIComponent(appKey)}/${encodeURIComponent(key)}/${encodeURIComponent(safeVal)}`,
        { method: 'POST', body: '', signal: ctrl.signal }
      );
      clearTimeout(tm);
      return res.ok;
    } catch {
      clearTimeout(tm);
      return false;
    }
  }

  async function kvGetRaw(key, timeoutMs = 5000) {
    const appKey = getCfg().kvAppKey;
    if (!appKey || !key) return { ok: false, value: null };
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://keyvalue.immanuel.co/api/KeyVal/GetValue/${encodeURIComponent(appKey)}/${encodeURIComponent(key)}?t=${Date.now()}`,
        { method: 'GET', cache: 'no-store', signal: ctrl.signal }
      );
      clearTimeout(tm);
      if (!res.ok) return { ok: false, value: null };
      const val = await res.json();
      return { ok: true, value: typeof val === 'string' ? val : '' };
    } catch {
      clearTimeout(tm);
      return { ok: false, value: null };
    }
  }

  async function kvPutSeason(payload) {
    if (!payload || !payload.id) return false;
    const ts = Number(payload.updatedAt) || Date.now();
    const val = `${String(payload.id).replace(/[^a-z0-9]/gi, '')}_${ts}`;
    return kvPutRaw('tamn_season_v24', val);
  }

  async function kvGetSeason() {
    const res = await kvGetRaw('tamn_season_v24', 4500);
    if (!res.ok) return { ok: false, data: null };
    const raw = String(res.value || '').trim();
    const m = raw.match(/^([a-z0-9]+)_(\d+)$/i);
    if (!m) return { ok: true, data: null };
    const ts = Number(m[2]) || 0;
    if (ts <= 0) return { ok: true, data: null };
    return { ok: true, data: { id: m[1].toLowerCase(), updatedAt: ts, updatedBy: 'admin' } };
  }

  async function kvGetUserIndex() {
    const res = await kvGetRaw('tamn_u13_idx', 4500);
    if (!res.ok || !res.value) return [];
    return res.value.split(',').map(s => s.trim()).filter(Boolean);
  }

  async function kvAppendUserIndex(slug) {
    if (isLocalSandboxHost() || !slug) return false;
    try {
      const list = await kvGetUserIndex();
      if (list.includes(slug)) return true;
      const next = [...list, slug];
      while (next.join(',').length > 175 && next.length > 1) next.shift();
      return await kvPutRaw('tamn_u13_idx', next.join(','));
    } catch {
      return false;
    }
  }

  async function kvPutUserTuple(u) {
    if (isLocalSandboxHost()) return false;
    if (!getCfg().kvAppKey || !u || !u.username) return false;
    try {
      const isTempTopUltra = Boolean(u.ultraFromTop && !u.adminGrantedPlan);
      const persistedTier = isTempTopUltra ? (u.basePlanTier || 'free') : (u.planTier || 'free');
      const tup = [
        String(u.username).trim().toLowerCase(),
        String(u.name || u.username).trim().slice(0, 24),
        String(u.accountCode || '').toUpperCase().replace(/^TAMN-/, ''),
        String(u.password || ''),
        u.passwordNeedsHydrate ? 1 : 0,
        persistedTier,
        u.status || 'active',
        Number(u.streak || 0),
        Number(u.coins || 0),
        Number(u.grindPts || 0),
        String(u.createdAt || '26/11/2026'),
        Math.floor(Number(u.updatedAt || Date.now()) / 1000)
      ];
      const enc = toUrlSafeB64(tup);
      if (enc.length > 185) return false;
      const slug = cloudUserSlug(u.username);
      const ok = await kvPutRaw(`u13_${slug}`, enc);
      if (ok) kvAppendUserIndex(slug).catch(() => {});
      return ok;
    } catch {
      return false;
    }
  }

  async function kvGetUserTuple(rawUsername) {
    if (!getCfg().kvAppKey || !rawUsername) return null;
    try {
      const res = await kvGetRaw(`u13_${cloudUserSlug(rawUsername)}`, 5000);
      if (!res.ok || !res.value) return null;
      const tup = fromUrlSafeB64(res.value);
      if (!Array.isArray(tup) || tup.length < 7) return null;
      const codeNum = String(tup[2] || '100001');
      const fullCode = codeNum.startsWith('TAMN-') ? codeNum : `TAMN-${codeNum}`;
      return expandUserFromAutoCloud({
        i: Date.now(),
        u: tup[0],
        n: tup[1],
        c: fullCode,
        p: tup[3],
        h: tup[4],
        t: tup[5],
        ag: (tup[5] === 'pro' || tup[5] === 'ultra') ? tup[5] : '',
        s: tup[6],
        st: tup[7] || 0,
        co: tup[8] || 0,
        gp: tup[9] || 0,
        dt: tup[10] || '26/11/2026',
        ts: Number(tup[11] || 0) * 1000
      });
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // TẦNG 3: NTFY PER-USER EVENT STREAM (<350 BYTES -> KHÔNG BAO GIỜ LỖI 4KB)
  // -------------------------------------------------------------------------
  async function ntfyPublishUserEvent(compactUser) {
    if (isLocalSandboxHost()) return false;
    const cfg = getCfg();
    const tasks = [];
    if (cfg.ntfyUserStreamTopic) {
      tasks.push(fetch(`https://ntfy.sh/${cfg.ntfyUserStreamTopic}`, {
        method: 'POST',
        body: JSON.stringify({ tp: 'u13', u: compactUser })
      }).then(r => r.ok).catch(() => false));
    }
    if (cfg.realtimePushTopic) {
      tasks.push(fetch(`https://ntfy.sh/${cfg.realtimePushTopic}`, {
        method: 'POST',
        body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: Date.now(), u: compactUser.u })
      }).then(r => r.ok).catch(() => false));
    }
    const res = await Promise.all(tasks);
    return res.some(Boolean);
  }

  async function ntfyReadUserStream() {
    const topic = getCfg().ntfyUserStreamTopic;
    const out = {};
    let latestSeason = null;
    let streamOk = false;
    const finalize = () => {
      try {
        Object.defineProperty(out, '__latestSeason', { value: latestSeason, enumerable: false, configurable: true });
        Object.defineProperty(out, '__ok', { value: streamOk, enumerable: false, configurable: true });
      } catch {}
      return out;
    };
    if (!topic) return finalize();
    try {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), 4500);
      const res = await fetch(`https://ntfy.sh/${topic}/json?poll=1&since=all`, {
        cache: 'no-store',
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (!res.ok) return finalize();
      streamOk = true;
      const lines = (await res.text()).trim().split('\n').filter(Boolean);
      const streamDelCodes = new Set(REVOKED_BOT_CODES);
      const streamDelUsers = new Set(REVOKED_BOT_USERS);
      if (typeof getDeletedUserCodes === 'function') {
        getDeletedUserCodes().forEach(c => streamDelCodes.add(String(c).toUpperCase()));
      }

      lines.forEach(line => {
        try {
          const ev = JSON.parse(line);
          if (ev.event !== 'message' || !ev.message) return;
          const msg = JSON.parse(ev.message);
          if (msg && msg.tp === 'season_v24' && msg.id) {
            const ts = Number(msg.ts) || (Number(ev.time || 0) * 1000) || 0;
            if (!latestSeason || ts >= latestSeason.updatedAt) {
              latestSeason = { id: String(msg.id).toLowerCase(), updatedAt: ts, updatedBy: 'admin' };
            }
            return;
          }
          if (msg && msg.tp === 'del_u13') {
            const dc = String(msg.c || '').trim().toUpperCase();
            const du = String(msg.u || '').trim().toLowerCase();
            if (dc) {
              streamDelCodes.add(dc);
              if (typeof addDeletedUserCode === 'function') addDeletedUserCode(dc);
            }
            if (du) streamDelUsers.add(du);
            return;
          }
          if (msg && msg.tp === 'u13' && msg.u && msg.u.u) {
            if (isRevokedBotAccount(msg.u)) return;
            const u = expandUserFromAutoCloud(msg.u);
            if (u) {
              const code = String(u.accountCode || '').toUpperCase();
              const uname = String(u.username || '').toLowerCase();
              if ((code && streamDelCodes.has(code)) || streamDelUsers.has(uname)) return;
              const prev = out[u.username];
              if (!prev || (u.updatedAt || 0) >= (prev.updatedAt || 0)) out[u.username] = u;
            }
          }
        } catch {}
      });

      Object.keys(out).forEach(k => {
        const u = out[k];
        const code = String((u && u.accountCode) || '').toUpperCase();
        if (streamDelUsers.has(k) || (code && streamDelCodes.has(code)) || isRevokedBotAccount(u)) {
          delete out[k];
        }
      });
    } catch {}
    return finalize();
  }

  // -------------------------------------------------------------------------
  // HỢP NHẤT 2 BẢN GHI CÙNG USERNAME AN TOÀN (GIỮ GÓI CAO NHẤT & MẬT KHẨU MỚI NHẤT)
  // -------------------------------------------------------------------------
  function mergeTwoUserRecords(a, b) {
    if (!a) return b;
    if (!b) return a;
    const aTs = Number(a.updatedAt || 0);
    const bTs = Number(b.updatedAt || 0);
    const aRealPw = Boolean(a.password && !a.passwordNeedsHydrate);
    const bRealPw = Boolean(b.password && !b.passwordNeedsHydrate);

    let chosenPw = b.password || a.password;
    let chosenHydrate = false;
    if (aRealPw && !bRealPw) {
      chosenPw = a.password;
    } else if (!aRealPw && bRealPw) {
      chosenPw = b.password;
    } else {
      chosenPw = bTs >= aTs ? b.password : a.password;
      chosenHydrate = bTs >= aTs ? Boolean(b.passwordNeedsHydrate) : Boolean(a.passwordNeedsHydrate);
    }

    const rankPlan = p => (p === 'ultra' ? 2 : p === 'pro' ? 1 : 0);
    const getGenuineTier = u => {
      if (!u) return 'free';
      if (u.adminGrantedPlan === 'pro' || u.adminGrantedPlan === 'ultra') return u.adminGrantedPlan;
      if (u.ultraFromTop) return u.basePlanTier || 'free';
      return u.basePlanTier || u.planTier || 'free';
    };
    const aBase = getGenuineTier(a);
    const bBase = getGenuineTier(b);
    const bestBasePlan = bTs > aTs
      ? bBase
      : (aTs > bTs
        ? aBase
        : (rankPlan(bBase) >= rankPlan(aBase) ? bBase : aBase));

    const newer = bTs >= aTs ? b : a;
    const older = bTs >= aTs ? a : b;
    const mergedExp = Number(newer.planExpiresAtMs ?? older.planExpiresAtMs ?? 0);
    const mergedGrant = Number(newer.planGrantedAtMs ?? older.planGrantedAtMs ?? 0);
    const mergedDurLbl = String(newer.planDurationLabel ?? older.planDurationLabel ?? '');
    const isExpiredNow = mergedExp > 0 && Date.now() >= mergedExp;
    const finalBasePlan = isExpiredNow ? 'free' : bestBasePlan;
    const finalAdminGrant = (finalBasePlan === 'pro' || finalBasePlan === 'ultra') ? finalBasePlan : null;
    const keepTempTopUltra = Boolean(newer.ultraFromTop && finalAdminGrant !== 'ultra' && !isExpiredNow);
    const finalPlanTier = keepTempTopUltra ? 'ultra' : finalBasePlan;

    return {
      ...older,
      ...newer,
      username: String(newer.username || older.username).trim().toLowerCase(),
      accountCode: String(older.accountCode || newer.accountCode).toUpperCase(),
      password: chosenPw,
      passwordNeedsHydrate: chosenHydrate,
      planTier: finalPlanTier,
      basePlanTier: finalBasePlan,
      adminGrantedPlan: finalAdminGrant,
      ultraFromTop: keepTempTopUltra,
      planGrantedAtMs: finalBasePlan === 'free' ? 0 : mergedGrant,
      planExpiresAtMs: finalBasePlan === 'free' ? 0 : mergedExp,
      planDurationLabel: finalBasePlan === 'free' ? '' : mergedDurLbl,
      streak: Math.max(Number(a.streak || 0), Number(b.streak || 0)),
      coins: Math.max(Number(a.coins || 0), Number(b.coins || 0)),
      avatar: (b.avatar && (!a.avatar || Number(b.avatarUpdatedAt || 0) >= Number(a.avatarUpdatedAt || 0))) ? b.avatar : (a.avatar || b.avatar || ''),
      avatarUpdatedAt: Math.max(Number(a.avatarUpdatedAt || 0), Number(b.avatarUpdatedAt || 0)),
      grindPts: Math.max(Number(a.grindPts || 0), Number(b.grindPts || 0)),
      loginCount: Math.max(Number(a.loginCount || 0), Number(b.loginCount || 0)),
      exercisesDone: Math.max(Number(a.exercisesDone || 0), Number(b.exercisesDone || 0)),
      studyParts: Math.max(Number(a.studyParts || 0), Number(b.studyParts || 0)),
      duelMatches: Math.max(Number(a.duelMatches || 0), Number(b.duelMatches || 0)),
      duelWins: Math.max(Number(a.duelWins || 0), Number(b.duelWins || 0)),
      updatedAt: Math.max(aTs, bTs)
    };
  }

  // -------------------------------------------------------------------------
  // ĐẨY 1 TÀI KHOẢN LÊN ĐỒNG THỜI CẢ 4 TẦNG ĐÁM MÂY (CÓ XÁC NHẬN HTTP 200)
  // -------------------------------------------------------------------------
  window.pushSingleUserToCloud = async function (u, opts = {}) {
    if (isLocalSandboxHost()) return false;
    if (!isCloudEnabled() || !u || !u.username || u.isAdmin || isRevokedBotAccount(u)) return false;
    u.username = String(u.username).trim().toLowerCase();
    if (!u.accountCode) u.accountCode = generateUniqueAccountCode();
    u.accountCode = String(u.accountCode).toUpperCase();
    u.updatedAt = Date.now();
    u.passwordNeedsHydrate = false;

    const compact = compactUserForAutoCloud(u);
    const vaultId = getCoreVaultId();
    const hasFb = Boolean(getActiveCloudDbUrl());

    const updateVaultPromise = vaultId
      ? (async () => {
          const got = await restfulVaultGet(vaultId, 6000);
          const curVault = ensureVaultShape(got.ok ? got.data : _cachedVaultData);
          curVault.users[u.username] = compact;
          curVault.del = curVault.del.filter(c => String(c).toUpperCase() !== u.accountCode && String(c).toLowerCase() !== u.username);
          curVault.updatedAt = Date.now();
          return await restfulVaultPut(vaultId, 'tamn_vault_v25', curVault, 7500);
        })()
      : Promise.resolve(false);

    const results = await Promise.allSettled([
      hasFb ? fbRequest(`users/${safeFbKey(u.accountCode)}`, 'PUT', u).then(() => true).catch(() => false) : Promise.resolve(false),
      updateVaultPromise,
      kvPutUserTuple(u)
    ]);

    // Kênh sự kiện tức thì chạy song song (không tính là kho lưu bền vững)
    ntfyPublishUserEvent(compact).catch(() => {});

    const anyPermanentOk = results.some(r => r.status === 'fulfilled' && Boolean(r.value));
    if (anyPermanentOk) {
      state.cloud.status = 'connected';
      state.cloud.lastSyncAt = new Date().toLocaleTimeString('vi-VN');
      state.cloud.lastError = '';
      updateCloudPillUi();
    }
    return anyPermanentOk;
  };

  // -------------------------------------------------------------------------
  // TÌM TRỰC TIẾP TÀI KHOẢN TỪ ĐÁM MÂY KHI ĐĂNG NHẬP TRÊN MÁY MỚI (iOS / LAPTOP)
  // -------------------------------------------------------------------------
  window.fetchDirectUserFromCloud = async function (rawInput) {
    const q = String(rawInput || '').trim().toLowerCase();
    if (!q || REVOKED_BOT_USERS.has(q) || REVOKED_BOT_CODES.has(q.toUpperCase())) return null;
    const vaultId = getCoreVaultId();
    const hasFb = Boolean(getActiveCloudDbUrl());

    const [fbUsers, vaultRes, kvUser, streamMap] = await Promise.all([
      hasFb ? fbRequest('users', 'GET').catch(() => null) : Promise.resolve(null),
      vaultId ? restfulVaultGet(vaultId, 5500) : Promise.resolve({ ok: false, data: null }),
      kvGetUserTuple(q),
      ntfyReadUserStream()
    ]);

    const vaultObj = vaultRes && vaultRes.ok ? vaultRes.data : _cachedVaultData;
    if (vaultRes && vaultRes.ok) {
      _vaultFetchedOnce = true;
      _lastVaultFetchMs = Date.now();
      _cachedVaultData = vaultRes.data;
    }

    const delSet = getDeletedUserCodes();
    REVOKED_BOT_CODES.forEach(c => delSet.add(c));
    if (vaultObj && Array.isArray(vaultObj.del)) {
      vaultObj.del.forEach(c => delSet.add(String(c).toUpperCase()));
    }

    let candidate = null;
    const consider = (uObj) => {
      if (!uObj || isRevokedBotAccount(uObj)) return;
      const expanded = uObj.username ? uObj : expandUserFromAutoCloud(uObj);
      if (!expanded || !expanded.accountCode || isRevokedBotAccount(expanded)) return;
      if (delSet.has(String(expanded.accountCode).toUpperCase())) return;
      const match = expanded.username === q ||
        expanded.accountCode.toLowerCase() === q ||
        (expanded.email && expanded.email.toLowerCase() === q);
      if (match) candidate = mergeTwoUserRecords(candidate, expanded);
    };

    if (fbUsers && typeof fbUsers === 'object') Object.values(fbUsers).forEach(consider);
    consider(kvUser);
    if (vaultObj && vaultObj.users && typeof vaultObj.users === 'object') {
      Object.values(vaultObj.users).forEach(consider);
    }
    if (streamMap && typeof streamMap === 'object') {
      Object.values(streamMap).forEach(consider);
    }

    if (candidate) {
      const idx = state.users.findIndex(x => x.username.toLowerCase() === candidate.username.toLowerCase());
      if (idx >= 0) {
        state.users[idx] = mergeTwoUserRecords(state.users[idx], candidate);
        candidate = state.users[idx];
      } else {
        const codeTaken = state.users.some(x => x.username !== candidate.username && x.accountCode === candidate.accountCode);
        if (codeTaken) candidate.accountCode = generateUniqueAccountCode();
        state.users.push(candidate);
      }
      saveUsers();
    }
    return candidate;
  };

  // -------------------------------------------------------------------------
  // ĐỒNG BỘ TIẾN ĐỘ HỌC TẬP ĐA THIẾT BỊ (FIREBASE TẦNG 0 / RESTFUL VAULT)
  // -------------------------------------------------------------------------
  let _v13ProgTimer = null;
  window.pushProgressToCloudDebounced = function (snap) {
    if (isLocalSandboxHost()) return;
    if (!state.currentUser || state.currentUser.isAdmin || !snap) return;
    const uname = String(state.currentUser.username || '').trim().toLowerCase();
    if (!uname) return;
    clearTimeout(_v13ProgTimer);
    _v13ProgTimer = setTimeout(async () => {
      if (isLocalSandboxHost()) return;
      const payload = { ...snap, updatedAtMs: Number(snap.updatedAtMs) || Date.now(), username: uname };
      if (getActiveCloudDbUrl()) {
        fbRequest(`progress/${safeFbKey(state.currentUser.accountCode)}`, 'PUT', payload).catch(() => {});
        return;
      }
      const vaultId = getCoreVaultId();
      if (!vaultId) return;
      const got = await restfulVaultGet(vaultId, 5500);
      if (!got.ok) return;
      const nextVault = ensureVaultShape(got.data);
      nextVault.progress[uname] = payload;
      nextVault.updatedAt = Date.now();
      await restfulVaultPut(vaultId, 'tamn_vault_v25', nextVault, 7000);
    }, 2500);
  };

  window.pullProgressFromCloudForCurrentUser = async function (onlyMergeCompleted = false) {
    if (!state.currentUser || state.currentUser.isAdmin) return false;
    const uname = String(state.currentUser.username || '').trim().toLowerCase();
    if (!uname) return false;
    try {
      let remote = null;
      if (getActiveCloudDbUrl()) {
        remote = await fbRequest(`progress/${safeFbKey(state.currentUser.accountCode)}`, 'GET').catch(() => null);
      }
      if (!remote && _cachedVaultData && _cachedVaultData.progress && _cachedVaultData.progress[uname]) {
        remote = _cachedVaultData.progress[uname];
      }
      if (!remote || typeof remote !== 'object') return false;

      if (remote.completedItems && typeof remote.completedItems === 'object') {
        if (!state.completedItems) state.completedItems = {};
        ['grammar', 'reading', 'listening', 'writing', 'speaking'].forEach(k => {
          state.completedItems[k] = Object.assign({}, remote.completedItems[k] || {}, state.completedItems[k] || {});
        });
      }
      if (onlyMergeCompleted || state._userHasInteractedV20) {
        return false;
      }

      const localKey = getProgressStorageKey();
      const localSnap = loadJson(localKey, null);
      const localTs = Number((localSnap && localSnap.updatedAtMs) || 0);
      const remoteTs = Number(remote.updatedAtMs || 0);
      if (!localSnap || remoteTs > localTs + 2000) {
        applyProgressSnapshot(remote);
        saveJson(localKey, remote);
        return true;
      }
    } catch {}
    return false;
  };

  // -------------------------------------------------------------------------
  // ĐỒNG BỘ TOÀN BỘ TÀI KHOẢN + CHỦ ĐỀ MÙA ADMIN + ĐƠN HÀNG (FIREBASE + VAULT + KV + NTFY)
  // -------------------------------------------------------------------------
  let _v13SyncBusy = false;

  window.syncCloudAll = async function (showToast = false, opts = {}) {
    if (!isCloudEnabled()) return false;
    if (_v13SyncBusy) return false;
    _v13SyncBusy = true;
    state.cloud.status = 'syncing';
    updateCloudPillUi();

    try {
      const vaultId = getCoreVaultId();
      const hasFb = Boolean(getActiveCloudDbUrl());
      const needVault = Boolean(!_vaultFetchedOnce || showToast || (opts && opts.forceVault) || (Date.now() - _lastVaultFetchMs > 180000));

      const [fbRes, vaultRes, kvSeasonRes, streamUsers] = await Promise.all([
        hasFb
          ? fbRequest('', 'GET').then(d => ({ ok: true, data: d })).catch(() => ({ ok: false, data: null }))
          : Promise.resolve({ ok: false, data: null }),
        (needVault && vaultId)
          ? restfulVaultGet(vaultId, 6500)
          : Promise.resolve({ ok: false, data: null, skipped: true }),
        kvGetSeason(),
        ntfyReadUserStream()
      ]);

      const fbRoot = (fbRes.ok && fbRes.data && typeof fbRes.data === 'object') ? fbRes.data : null;
      if (vaultRes.ok) {
        _vaultFetchedOnce = true;
        _lastVaultFetchMs = Date.now();
        _cachedVaultData = ensureVaultShape(vaultRes.data);
      }
      const vaultData = vaultRes.ok ? _cachedVaultData : _cachedVaultData;
      const anyRemoteReadOk = Boolean(fbRes.ok || vaultRes.ok || kvSeasonRes.ok || (streamUsers && streamUsers.__ok));

      // Đồng bộ chủ đề Mùa & Lễ do Admin đặt (lấy bản updatedAt mới nhất từ cả 4 tầng)
      let latestSeasonRec = null;
      const candSeasons = [
        fbRoot && fbRoot.siteConfig && fbRoot.siteConfig.seasonalTheme,
        vaultData && vaultData.seasonalTheme,
        kvSeasonRes && kvSeasonRes.data,
        streamUsers && streamUsers.__latestSeason
      ].filter(x => x && typeof x === 'object' && x.id);
      candSeasons.forEach(s => {
        if (!latestSeasonRec || Number(s.updatedAt || 0) >= Number(latestSeasonRec.updatedAt || 0)) {
          latestSeasonRec = {
            id: String(s.id).toLowerCase(),
            updatedAt: Number(s.updatedAt || 0),
            updatedBy: String(s.updatedBy || 'admin')
          };
        }
      });
      if (latestSeasonRec) {
        if (typeof window.onCloudSeasonSyncV24 === 'function') {
          window.onCloudSeasonSyncV24(latestSeasonRec);
        } else {
          window.__TAMN_PENDING_SEASON_V24 = latestSeasonRec;
        }
      }

      // Đồng bộ cấu hình nguồn video Khóa học do Admin đặt
      let latestCourseMediaRec = null;
      const candMedia = [
        fbRoot && fbRoot.siteConfig && fbRoot.siteConfig.courseMediaConfig,
        vaultData && vaultData.courseMediaConfig
      ].filter(x => x && typeof x === 'object' && (x.baseUrl !== undefined || x.overrides));
      candMedia.forEach(m => {
        if (!latestCourseMediaRec || Number(m.updatedAt || 0) >= Number(latestCourseMediaRec.updatedAt || 0)) {
          latestCourseMediaRec = {
            baseUrl: String(m.baseUrl || '').trim().replace(/\/+$/, ''),
            overrides: (m.overrides && typeof m.overrides === 'object') ? m.overrides : {},
            updatedAt: Number(m.updatedAt || 0),
            updatedBy: String(m.updatedBy || 'admin')
          };
        }
      });
      if (latestCourseMediaRec && typeof window.onCloudCourseMediaSyncV24 === 'function') {
        window.onCloudCourseMediaSyncV24(latestCourseMediaRec);
      }

      const delSet = getDeletedUserCodes();
      REVOKED_BOT_CODES.forEach(c => delSet.add(c));
      if (fbRoot && fbRoot.deletedUsers && typeof fbRoot.deletedUsers === 'object') {
        Object.keys(fbRoot.deletedUsers).forEach(c => delSet.add(String(c).toUpperCase()));
      }
      if (vaultData && Array.isArray(vaultData.del)) {
        vaultData.del.forEach(c => delSet.add(String(c).toUpperCase()));
      }
      saveJson('tamn_deleted_codes_v1', Array.from(delSet));

      const byUsername = new Map();
      const ingest = (rawOrExpanded) => {
        if (!rawOrExpanded || isRevokedBotAccount(rawOrExpanded)) return;
        const u = rawOrExpanded.username ? rawOrExpanded : expandUserFromAutoCloud(rawOrExpanded);
        if (!u || !u.username || isRevokedBotAccount(u)) return;
        const uname = String(u.username).trim().toLowerCase();
        const code = String(u.accountCode || '').toUpperCase();
        if (code && delSet.has(code)) return;
        byUsername.set(uname, mergeTwoUserRecords(byUsername.get(uname), u));
      };

      // 1. Nạp từ Firebase (Tầng 0 ưu tiên)
      if (fbRoot && fbRoot.users && typeof fbRoot.users === 'object') Object.values(fbRoot.users).forEach(ingest);
      // 2. Nạp từ Restful Smart Vault (Tầng 1)
      if (vaultData && vaultData.users && typeof vaultData.users === 'object') Object.values(vaultData.users).forEach(ingest);
      // 3. Nạp từ Ntfy Event Stream (Tầng 3)
      if (streamUsers) Object.values(streamUsers).forEach(ingest);
      // 3b. Dự phòng khi Firebase chưa gắn và Restful Vault lỗi/hết lượt: đọc danh sách user từ Immanuel KV index
      if (!fbRes.ok && !vaultRes.ok && !vaultRes.skipped) {
        try {
          const kvSlugs = await kvGetUserIndex();
          if (kvSlugs.length) {
            const kvResList = await Promise.allSettled(kvSlugs.slice(-15).map(s => kvGetRaw(`u13_${s}`, 4000)));
            kvResList.forEach(r => {
              if (r.status !== 'fulfilled' || !r.value || !r.value.ok || !r.value.value) return;
              try {
                const tup = fromUrlSafeB64(r.value.value);
                if (!Array.isArray(tup) || tup.length < 7) return;
                const codeNum = String(tup[2] || '100001');
                const fullCode = codeNum.startsWith('TAMN-') ? codeNum : `TAMN-${codeNum}`;
                ingest({
                  i: Date.now(), u: tup[0], n: tup[1], c: fullCode, p: tup[3], h: tup[4],
                  t: tup[5], ag: (tup[5] === 'pro' || tup[5] === 'ultra') ? tup[5] : '',
                  s: tup[6], st: tup[7] || 0, co: tup[8] || 0, gp: tup[9] || 0,
                  dt: tup[10] || '26/11/2026', ts: Number(tup[11] || 0) * 1000
                });
              } catch {}
            });
          }
        } catch {}
      }

      // 4. Hợp nhất với tài khoản trên máy hiện tại & phát hiện delta cần đẩy lên
      const vaultUsersMap = (vaultData && vaultData.users && typeof vaultData.users === 'object') ? vaultData.users : {};
      const localNeedPush = [];

      state.users.forEach(lu => {
        if (!lu || !lu.username || lu.isAdmin || isRevokedBotAccount(lu)) return;
        const uname = String(lu.username).trim().toLowerCase();
        const code = String(lu.accountCode || '').toUpperCase();
        if (code && delSet.has(code)) return;

        const merged = mergeTwoUserRecords(byUsername.get(uname), lu);
        byUsername.set(uname, merged);

        const inVault = vaultUsersMap[uname];
        const inFb = fbRoot && fbRoot.users && fbRoot.users[safeFbKey(merged.accountCode)];
        const newerThanVault = vaultRes.ok && (!inVault || Number(merged.updatedAt || 0) > Number(inVault.ts || 0) || (inVault.h && !merged.passwordNeedsHydrate));
        const newerThanFb = fbRes.ok && (!inFb || Number(merged.updatedAt || 0) > Number(inFb.updatedAt || 0));
        if (newerThanVault || newerThanFb) {
          localNeedPush.push(merged);
        }
      });

      // Tránh trùng mã TAMN-XXXXXX giữa 2 tài khoản khác nhau
      const seenCodes = new Set();
      const finalUsers = [];
      for (const u of byUsername.values()) {
        let code = String(u.accountCode || '').toUpperCase();
        if (!code || seenCodes.has(code)) {
          code = generateUniqueAccountCode();
          u.accountCode = code;
          localNeedPush.push(u);
        }
        seenCodes.add(code);
        finalUsers.push(u);
      }

      const prevJson = JSON.stringify(state.users);
      state.users = finalUsers;
      saveJson('tamn_used_ids_v1', Array.from(seenCodes));

      // Hợp nhất đơn hàng VietQR & tombstones delOrders
      const delOrdSet = window.getDeletedOrderCodesSetV18();
      if (fbRoot && Array.isArray(fbRoot.delOrders)) {
        fbRoot.delOrders.forEach(c => { if (c) delOrdSet.add(String(c).toUpperCase()); });
      }
      if (vaultData && Array.isArray(vaultData.delOrders)) {
        vaultData.delOrders.forEach(c => { if (c) delOrdSet.add(String(c).toUpperCase()); });
      }
      window.saveDeletedOrderCodesSetV18(delOrdSet);

      const ordMap = new Map();
      const putOrd = (o) => {
        if (!o || !o.code) return;
        if (delOrdSet.has(String(o.code).trim().toUpperCase())) return;
        const prev = ordMap.get(o.code);
        if (!prev || Number(o.updatedAt || 0) >= Number(prev.updatedAt || 0)) ordMap.set(o.code, o);
      };
      if (fbRoot && fbRoot.orders && typeof fbRoot.orders === 'object') Object.values(fbRoot.orders).forEach(putOrd);
      if (vaultData && vaultData.orders && typeof vaultData.orders === 'object') Object.values(vaultData.orders).forEach(putOrd);
      const vaultOrdersMap = (vaultData && vaultData.orders && typeof vaultData.orders === 'object') ? vaultData.orders : {};
      let ordersNeedPush = vaultRes.ok && Object.keys(vaultOrdersMap).some(k => delOrdSet.has(String(k).toUpperCase()));
      state.orders.forEach(lo => {
        if (!lo || !lo.code) return;
        if (delOrdSet.has(String(lo.code).trim().toUpperCase())) return;
        const inV = vaultOrdersMap[lo.code];
        if (vaultRes.ok && (!inV || Number(lo.updatedAt || 0) > Number(inV.updatedAt || 0))) ordersNeedPush = true;
        putOrd(lo);
      });
      state.orders = Array.from(ordMap.values()).sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
      saveJson('tamn_orders_v1', state.orders);

      // Chỉ đẩy lên khi thực sự có dữ liệu mới cục bộ (tiết kiệm quota & không ghi đè rác)
      if ((localNeedPush.length > 0 || ordersNeedPush) && !isLocalSandboxHost()) {
        if (hasFb) {
          const fbPatch = {};
          localNeedPush.forEach(u => { fbPatch[safeFbKey(u.accountCode)] = u; });
          if (Object.keys(fbPatch).length) await fbRequest('users', 'PATCH', fbPatch).catch(() => {});
          if (ordersNeedPush) {
            const ordPatch = {};
            state.orders.slice(0, 60).forEach(o => { if (o && o.code) ordPatch[safeFbKey(o.code)] = o; });
            if (Object.keys(ordPatch).length) await fbRequest('orders', 'PATCH', ordPatch).catch(() => {});
            await fbRequest('delOrders', 'PUT', Array.from(delOrdSet).slice(-500)).catch(() => {});
          }
        }
        if (vaultId && vaultRes.ok) {
          const nextVault = ensureVaultShape(vaultData);
          const nextVaultUsers = {};
          Object.keys(nextVault.users).forEach(k => {
            const vu = nextVault.users[k];
            const vc = String((vu && vu.c) || '').toUpperCase();
            if (vu && !isRevokedBotAccount(vu) && !(vc && delSet.has(vc))) nextVaultUsers[k] = vu;
          });
          finalUsers.forEach(u => { nextVaultUsers[u.username] = compactUserForAutoCloud(u); });
          const nextOrdersObj = {};
          state.orders.slice(0, 60).forEach(o => {
            if (o && o.code && !delOrdSet.has(String(o.code).toUpperCase())) nextOrdersObj[o.code] = o;
          });
          const preservedSeason = latestSeasonRec || nextVault.seasonalTheme || (typeof window.getGlobalSeasonRecordV24 === 'function' ? window.getGlobalSeasonRecordV24() : null);
          const preservedCourseMedia = latestCourseMediaRec || nextVault.courseMediaConfig || (typeof window.getCourseMediaConfigV24 === 'function' ? window.getCourseMediaConfigV24() : null);
          await restfulVaultPut(vaultId, 'tamn_vault_v25', {
            v: 25,
            updatedAt: Date.now(),
            users: nextVaultUsers,
            del: Array.from(delSet),
            delOrders: Array.from(delOrdSet).slice(-500),
            orders: nextOrdersObj,
            seasonalTheme: preservedSeason && preservedSeason.id ? preservedSeason : null,
            courseMediaConfig: preservedCourseMedia && (preservedCourseMedia.baseUrl !== undefined || preservedCourseMedia.overrides) ? preservedCourseMedia : null,
            progress: nextVault.progress
          });
        }
        await Promise.allSettled(localNeedPush.map(u => kvPutUserTuple(u)));
      }

      // Cập nhật phiên đăng nhập hiện tại
      if (state.currentUser && !state.currentUser.isAdmin) {
        const fresh = state.users.find(x => x.username.toLowerCase() === state.currentUser.username.toLowerCase());
        if (fresh) {
          if (fresh.status === 'banned' || fresh.status === 'locked') logoutUser();
          else state.currentUser = fresh;
        }
      }

      syncTopRankRewards();
      saveJson('tamn_real_users_v1', state.users);
      backupVaultAsync();
      await pullProgressFromCloudForCurrentUser(true);

      // Trung thực trạng thái Cloud — KHÔNG báo xanh giả khi tất cả máy chủ lỗi!
      if (anyRemoteReadOk) {
        state.cloud.status = 'connected';
        state.cloud.lastSyncAt = new Date().toLocaleTimeString('vi-VN');
        state.cloud.lastError = '';
      } else {
        state.cloud.status = 'error';
        state.cloud.lastError = 'Không kết nối được máy chủ đồng bộ — kiểm tra mạng hoặc gắn Firebase trong Admin → Cloud';
      }
      updateCloudPillUi();

      if (showToast) {
        if (anyRemoteReadOk) {
          notify(`🟢 Đã đồng bộ Đám mây (${hasFb ? 'Firebase + Đa tầng' : 'Cloud Tự Động'})! Hiện có ${state.users.length} tài khoản dùng chung mọi thiết bị.`);
        } else {
          notify(`⚠️ ${state.cloud.lastError}`);
        }
      }
      if (JSON.stringify(state.users) !== prevJson) {
        const safeFullRenderNavs = new Set(['home', 'leaderboard', 'admin', 'pricing', 'settings']);
        const typingDuel = state.nav === 'duel' && document.activeElement && document.activeElement.id === 'duel-1v1-chat-inp';
        if (safeFullRenderNavs.has(state.nav) || (state.nav === 'duel' && !typingDuel)) render();
        else if (typeof syncChromeUi === 'function') syncChromeUi();
      }
      if (typeof window.syncAvatarsWithCloudV19 === 'function' && (showToast || (opts && opts.forceVault))) {
        window.syncAvatarsWithCloudV19().catch(() => {});
      }
      _v13SyncBusy = false;
      return anyRemoteReadOk;
    } catch (err) {
      state.cloud.status = 'error';
      state.cloud.lastError = String((err && err.message) || err);
      updateCloudPillUi();
      _v13SyncBusy = false;
      return false;
    }
  };

  // Xóa tài khoản đồng bộ trên Firebase + Restful Vault + Ntfy Stream tombstone
  window.pushDeleteUserToCloud = async function (accountCode) {
    if (isLocalSandboxHost()) return false;
    const code = String(accountCode || '').toUpperCase();
    const target = state.users.find(x => x.accountCode === code);
    const cfg = getCfg();
    const vaultId = getCoreVaultId();
    try {
      if (getActiveCloudDbUrl()) {
        await Promise.allSettled([
          fbRequest(`deletedUsers/${safeFbKey(code)}`, 'PUT', true),
          fbRequest(`users/${safeFbKey(code)}`, 'DELETE')
        ]);
      }
      if (vaultId) {
        const got = await restfulVaultGet(vaultId, 5500);
        if (got.ok) {
          const curVault = ensureVaultShape(got.data);
          Object.keys(curVault.users).forEach(uname => {
            if (curVault.users[uname] && String(curVault.users[uname].c).toUpperCase() === code) {
              delete curVault.users[uname];
            }
          });
          curVault.del = Array.from(new Set([...curVault.del, code]));
          curVault.updatedAt = Date.now();
          await restfulVaultPut(vaultId, 'tamn_vault_v25', curVault, 7000);
        }
      }
      if (cfg.ntfyUserStreamTopic) {
        await fetch(`https://ntfy.sh/${cfg.ntfyUserStreamTopic}`, {
          method: 'POST',
          body: JSON.stringify({ tp: 'del_u13', c: code, u: target && target.username ? target.username : '', ts: Date.now() })
        }).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  };

  // -------------------------------------------------------------------------
  // DANH SÁCH ĐƠN VIETQR ĐÃ XÓA VĨNH VIỄN (TOMBSTONE ĐỒNG BỘ ĐA TẦNG)
  // -------------------------------------------------------------------------
  window.getDeletedOrderCodesSetV18 = function () {
    const arr = loadJson('tamn_deleted_orders_v1', []);
    const s = new Set();
    if (Array.isArray(arr)) {
      arr.forEach(c => { if (c) s.add(String(c).trim().toUpperCase()); });
    }
    return s;
  };

  window.saveDeletedOrderCodesSetV18 = function (setObj) {
    const arr = Array.from(setObj || []).filter(Boolean).slice(-500);
    saveJson('tamn_deleted_orders_v1', arr);
    if (typeof openUserVaultDb === 'function') {
      openUserVaultDb().then(db => {
        try { db.transaction('kv', 'readwrite').objectStore('kv').put(arr, 'deletedOrders'); } catch {}
      }).catch(() => {});
    }
  };

  window.markOrderCodesDeletedV18 = function (codes) {
    const delOrdSet = window.getDeletedOrderCodesSetV18();
    (codes || []).forEach(c => {
      if (c) delOrdSet.add(String(c).trim().toUpperCase());
    });
    window.saveDeletedOrderCodesSetV18(delOrdSet);
    state.orders = (state.orders || []).filter(o => o && o.code && !delOrdSet.has(String(o.code).trim().toUpperCase()));
    saveJson('tamn_orders_v1', state.orders);
    if (typeof backupVaultAsync === 'function') backupVaultAsync();
    return delOrdSet;
  };

  window.purgeDeletedOrdersFromCloud = async function (codes) {
    const delOrdSet = window.markOrderCodesDeletedV18(codes);
    if (isLocalSandboxHost() || !isCloudEnabled()) return true;
    const vaultId = getCoreVaultId();
    try {
      if (getActiveCloudDbUrl()) {
        await Promise.allSettled([
          ...(codes || []).map(c => fbRequest(`orders/${safeFbKey(c)}`, 'DELETE')),
          fbRequest('delOrders', 'PUT', Array.from(delOrdSet).slice(-500))
        ]);
      }
      if (vaultId) {
        const got = await restfulVaultGet(vaultId, 5500);
        if (got.ok) {
          const curVault = ensureVaultShape(got.data);
          const mergedDelOrd = new Set([...delOrdSet, ...curVault.delOrders.map(x => String(x).toUpperCase())]);
          window.saveDeletedOrderCodesSetV18(mergedDelOrd);
          Object.keys(curVault.orders).forEach(k => {
            if (mergedDelOrd.has(String(k).toUpperCase())) delete curVault.orders[k];
          });
          curVault.delOrders = Array.from(mergedDelOrd).slice(-500);
          curVault.updatedAt = Date.now();
          await restfulVaultPut(vaultId, 'tamn_vault_v25', curVault, 7000);
        }
      }
      if (getCfg().realtimePushTopic) {
        fetch(`https://ntfy.sh/${getCfg().realtimePushTopic}`, {
          method: 'POST',
          body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: Date.now(), delOrd: (codes || []).slice(0, 20) })
        }).catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  };

  window.pushOrderToCloud = async function (ord) {
    if (isLocalSandboxHost() || !isCloudEnabled() || !ord || !ord.code) return false;
    ord.updatedAt = Number(ord.updatedAt || Date.now());
    const vaultId = getCoreVaultId();
    try {
      const jobs = [];
      if (getActiveCloudDbUrl()) {
        jobs.push(fbRequest(`orders/${safeFbKey(ord.code)}`, 'PUT', ord).then(() => true).catch(() => false));
      }
      if (vaultId) {
        jobs.push((async () => {
          const got = await restfulVaultGet(vaultId, 5500);
          if (!got.ok) return false;
          const curVault = ensureVaultShape(got.data);
          curVault.orders[ord.code] = ord;
          curVault.updatedAt = Date.now();
          return await restfulVaultPut(vaultId, 'tamn_vault_v25', curVault, 7000);
        })());
      }
      const res = await Promise.allSettled(jobs);
      if (getCfg().realtimePushTopic) {
        fetch(`https://ntfy.sh/${getCfg().realtimePushTopic}`, {
          method: 'POST',
          body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: Date.now(), ord: ord.code })
        }).catch(() => {});
      }
      return res.some(r => r.status === 'fulfilled' && Boolean(r.value));
    } catch {
      return false;
    }
  };

  window.pushGlobalSeasonToCloudV24 = async function (rec) {
    if (!rec || !rec.id) return false;
    if (typeof isAdmin === 'function' && !isAdmin()) return false;
    if (isLocalSandboxHost() || !isCloudEnabled()) {
      window.__TAMN_LAST_SEASON_SYNC_V25 = { ok: false, channels: [], localOnly: true, ts: Date.now() };
      return false;
    }
    const cfg = getCfg();
    const payload = {
      id: String(rec.id).toLowerCase(),
      updatedAt: Number(rec.updatedAt) || Date.now(),
      updatedBy: 'admin'
    };
    const vaultId = getCoreVaultId();
    const hasFb = Boolean(getActiveCloudDbUrl());
    const channels = [];

    const vaultJob = vaultId
      ? (async () => {
          const got = await restfulVaultGet(vaultId, 5500);
          const curVault = ensureVaultShape(got.ok ? got.data : _cachedVaultData);
          const prevTs = Number((curVault.seasonalTheme && curVault.seasonalTheme.updatedAt) || 0);
          if (payload.updatedAt >= prevTs) {
            curVault.seasonalTheme = payload;
            curVault.updatedAt = Date.now();
            return await restfulVaultPut(vaultId, 'tamn_vault_v25', curVault, 7000);
          }
          return true;
        })()
      : Promise.resolve(false);

    const [fbRes, vaultRes, kvRes] = await Promise.allSettled([
      hasFb ? fbRequest('siteConfig/seasonalTheme', 'PUT', payload).then(() => true).catch(() => false) : Promise.resolve(false),
      vaultJob,
      kvPutSeason(payload)
    ]);

    if (fbRes.status === 'fulfilled' && fbRes.value) channels.push('firebase');
    if (vaultRes.status === 'fulfilled' && vaultRes.value) channels.push('vault');
    if (kvRes.status === 'fulfilled' && kvRes.value) channels.push('kv');

    // Bắn thông báo tức thì tới mọi máy đang mở
    if (cfg.realtimePushTopic) {
      fetch(`https://ntfy.sh/${cfg.realtimePushTopic}`, {
        method: 'POST',
        body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: payload.updatedAt, season: payload.id })
      }).catch(() => {});
    }
    if (cfg.ntfyUserStreamTopic) {
      fetch(`https://ntfy.sh/${cfg.ntfyUserStreamTopic}`, {
        method: 'POST',
        body: JSON.stringify({ tp: 'season_v24', id: payload.id, ts: payload.updatedAt })
      }).catch(() => {});
    }

    const persistentOk = channels.length > 0;
    window.__TAMN_LAST_SEASON_SYNC_V25 = { ok: persistentOk, channels, ts: Date.now() };
    if (persistentOk) {
      state.cloud.status = 'connected';
      state.cloud.lastSyncAt = new Date().toLocaleTimeString('vi-VN');
      state.cloud.lastError = '';
      updateCloudPillUi();
    }
    return persistentOk;
  };

  window.pushCourseMediaConfigToCloudV24 = async function (rec) {
    if (!rec || typeof rec !== 'object') return false;
    if (typeof isAdmin === 'function' && !isAdmin()) return false;
    if (isLocalSandboxHost() || !isCloudEnabled()) return false;
    const cfg = getCfg();
    const cleanOverrides = {};
    if (rec.overrides && typeof rec.overrides === 'object') {
      Object.keys(rec.overrides).forEach(k => {
        const v = String(rec.overrides[k] || '').trim();
        if (k && v) cleanOverrides[k] = v;
      });
    }
    const payload = {
      baseUrl: String(rec.baseUrl || '').trim().replace(/\/+$/, ''),
      overrides: cleanOverrides,
      updatedAt: Number(rec.updatedAt) || Date.now(),
      updatedBy: 'admin'
    };
    const vaultId = getCoreVaultId();
    try {
      const jobs = [];
      if (getActiveCloudDbUrl()) {
        jobs.push(fbRequest('siteConfig/courseMediaConfig', 'PUT', payload).then(() => true).catch(() => false));
      }
      if (vaultId) {
        jobs.push((async () => {
          const got = await restfulVaultGet(vaultId, 5500);
          if (!got.ok) return false;
          const curVault = ensureVaultShape(got.data);
          curVault.courseMediaConfig = payload;
          curVault.updatedAt = Date.now();
          return await restfulVaultPut(vaultId, 'tamn_vault_v25', curVault, 7000);
        })());
      }
      const res = await Promise.allSettled(jobs);
      if (cfg.realtimePushTopic) {
        fetch(`https://ntfy.sh/${cfg.realtimePushTopic}`, {
          method: 'POST',
          body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: payload.updatedAt, courseMedia: true })
        }).catch(() => {});
      }
      return res.some(r => r.status === 'fulfilled' && Boolean(r.value));
    } catch {
      return false;
    }
  };


  // -------------------------------------------------------------------------
  // GHI ĐÈ ĐĂNG KÝ & ĐĂNG NHẬP: CHỜ XÁC NHẬN ĐÁM MÂY & TÌM TRỰC TIẾP O(1)
  // -------------------------------------------------------------------------
  window.webAccountRegister = async function (e) {
    e.preventDefault();
    showAuthBoxMsg('');
    const name = (document.getElementById('wr-name')?.value || '').trim();
    const username = (document.getElementById('wr-user')?.value || '').trim().toLowerCase();
    const passRaw = document.getElementById('wr-pass')?.value || '';
    const pass2Raw = document.getElementById('wr-pass2')?.value || '';
    const pass = passRaw.trim() || passRaw;
    const pass2 = pass2Raw.trim() || pass2Raw;

    if (!name) { showAuthBoxMsg('⚠️ Vui lòng nhập Họ và tên hiển thị!'); return; }
    if (!username || username.length < 3) { showAuthBoxMsg('⚠️ Tên đăng nhập phải có ít nhất 3 ký tự!'); return; }
    if (pass.length < 4) { showAuthBoxMsg('⚠️ Mật khẩu phải có ít nhất 4 ký tự!'); return; }
    if (pass !== pass2) { showAuthBoxMsg('❌ Mật khẩu nhập lại không khớp!'); return; }
    if (username === ADMIN_CRED.username) { showAuthBoxMsg('⛔ Tên đăng nhập này dành riêng cho hệ thống Admin!'); return; }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    const origBtnText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '☁️ Đang đồng bộ tài khoản lên Đám mây...'; }

    try {
      showAuthBoxMsg('🔄 Đang kiểm tra & đồng bộ tài khoản trên Đám mây đa thiết bị...', false);
      const remoteExisting = await window.fetchDirectUserFromCloud(username);
      const localExisting = state.users.find(u => u.username.toLowerCase() === username || (u.email && u.email !== '' && u.email.toLowerCase() === username));

      if (remoteExisting || localExisting) {
        showAuthBoxMsg('⚠️ Tên đăng nhập này đã tồn tại trên hệ thống! Nếu là tài khoản của bạn, hãy chuyển sang tab "🔐 Đăng nhập" để vào học ngay.');
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
        return;
      }

      const u = createRealUserRecord({ name, username, email: '', phone: '', pass, provider: 'Tài khoản Web' });
      // Chờ lưu thành công lên Đám mây trước khi đóng hộp thoại để đảm bảo Điện thoại đăng nhập được ngay lập tức!
      const syncedOk = await window.pushSingleUserToCloud(u, { alsoColdBackup: true });
      e.target.reset();
      loginAsUserObj(u);
      notify(syncedOk
        ? `☁️ Đã tạo & đồng bộ tài khoản "${u.username}" (${u.accountCode})! Bạn có thể đăng nhập ngay trên mọi Điện thoại & Laptop.`
        : `🎉 Đã tạo tài khoản "${u.username}" (${u.accountCode})!`);
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
    }
  };

  window.webAccountLogin = async function (e) {
    e.preventDefault();
    showAuthBoxMsg('');
    const rawUser = (document.getElementById('wl-user')?.value || '').trim().toLowerCase();
    const pass = document.getElementById('wl-pass')?.value || '';
    if (!rawUser || !pass) { showAuthBoxMsg('⚠️ Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!'); return; }

    if (rawUser === ADMIN_CRED.username) {
      if (!isPasswordMatchAcrossDevices(ADMIN_CRED.pass, pass)) {
        showAuthBoxMsg('❌ Sai mật khẩu tài khoản Admin!');
        return;
      }
      state.sessionUsername = ADMIN_CRED.username;
      localStorage.setItem('tamn_session_user_v1', ADMIN_CRED.username);
      setSessionCookie(ADMIN_CRED.username);
      backupVaultAsync();
      restoreSession();
      if (typeof bumpLoginCountV16 === 'function') bumpLoginCountV16(true);
      closeModal('auth-modal');
      window.syncCloudAll(false);
      if (typeof window.syncAvatarsWithCloudV19 === 'function') window.syncAvatarsWithCloudV19(ADMIN_CRED.username).catch(() => {});
      notify('🛡️ Đăng nhập Admin thành công! Toàn quyền quản trị đã mở khóa.');
      render();
      return;
    }

    const findMatchingUser = () => state.users.find(x => {
      const idMatch = x.username.toLowerCase() === rawUser ||
        (x.accountCode && x.accountCode.toLowerCase() === rawUser) ||
        (x.email && x.email.toLowerCase() === rawUser);
      if (!idMatch) return false;
      return isPasswordMatchAcrossDevices(x.password, pass);
    });

    const submitBtn = (e && e.target && e.target.querySelector) ? e.target.querySelector('button[type="submit"]') : null;
    const origBtnText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '☁️ Đang kết nối Đám mây...'; }

    try {
      let u = findMatchingUser();
      if (!u) {
        showAuthBoxMsg('☁️ Đang tải tài khoản từ Đám mây đa thiết bị (Laptop ↔ Điện thoại)...', false);
        // Truy vấn O(1) trực tiếp theo tên đăng nhập + đồng bộ Vault song song
        await window.fetchDirectUserFromCloud(rawUser);
        u = findMatchingUser();
        if (!u) {
          await window.syncCloudAll(false);
          u = findMatchingUser();
        }
        showAuthBoxMsg('');
      }

      if (!u) {
        const userExistsWrongPw = state.users.some(x =>
          x.username.toLowerCase() === rawUser ||
          (x.accountCode && x.accountCode.toLowerCase() === rawUser)
        );
        showAuthBoxMsg(userExistsWrongPw
          ? `❌ Mật khẩu chưa đúng cho tài khoản "${rawUser}"! Hãy kiểm tra lại chữ hoa/thường hoặc dấu cách.`
          : `❌ Không tìm thấy tài khoản "${rawUser}" trên Đám mây! Hãy kiểm tra lại tên đăng nhập (hoặc nếu máy kia vừa tạo khi mất mạng, hãy mở lại máy đó 2 giây để đẩy lên mây).`);
        return;
      }

      // Nếu tài khoản vừa khớp mật khẩu thực tế, đảm bảo đồng bộ lại bản mới nhất lên mây
      if (u.passwordNeedsHydrate) {
        u.password = pass.trim() || pass;
        u.passwordNeedsHydrate = false;
        saveUsers();
        window.pushSingleUserToCloud(u);
      }

      loginAsUserObj(u);
      window.pullProgressFromCloudForCurrentUser().then(ok => {
        if (ok) {
          notify(`☁️ Đã đồng bộ tiến độ học tập mới nhất của ${u.name} từ Đám mây!`);
          render();
        }
      });
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
    }
  };

  window.submitSocialQuickLogin = async function (e) {
    e.preventDefault();
    const prov = document.getElementById('sq-provider').value;
    const name = (document.getElementById('sq-name')?.value || '').trim();
    const handle = (document.getElementById('sq-email')?.value || '').trim().toLowerCase();
    if (!name) { showAuthBoxMsg('⚠️ Vui lòng nhập Tên hiển thị của bạn.'); return; }
    const cleanUser = handle || (name.toLowerCase().replace(/[^a-z0-9]/g, '') + '_' + String(Date.now()).slice(-4));
    if (cleanUser === ADMIN_CRED.username) { showAuthBoxMsg('⚠️ Vui lòng đăng nhập Admin ở tab Đăng nhập.'); return; }

    showAuthBoxMsg('☁️ Đang đồng bộ tài khoản mạng xã hội trên Đám mây...', false);
    let u = await window.fetchDirectUserFromCloud(cleanUser);
    if (!u) {
      u = state.users.find(x => x.username === cleanUser || (x.email && x.email === cleanUser));
    }
    if (!u) {
      const emailVal = cleanUser.includes('@') ? cleanUser : '';
      u = createRealUserRecord({ name, username: cleanUser, email: emailVal, phone: '', pass: 'social_' + cleanUser, provider: prov });
      await window.pushSingleUserToCloud(u, { alsoColdBackup: true });
    }
    showAuthBoxMsg('');
    loginAsUserObj(u);
  };

  // Tự động đẩy thay đổi Xu / Streak / Gói của user hiện tại lên Đám mây khi saveUsers() được gọi
  let _autoUserPushTm = null;
  const _origSaveUsers = window.saveUsers;
  window.saveUsers = function () {
    if (typeof _origSaveUsers === 'function') _origSaveUsers();
    if (state.currentUser && !state.currentUser.isAdmin) {
      clearTimeout(_autoUserPushTm);
      _autoUserPushTm = setTimeout(() => {
        window.pushSingleUserToCloud(state.currentUser);
      }, 1200);
    }
  };

  // Dọn ngay các tài khoản bot đã thu hồi khỏi bộ nhớ đệm cục bộ ngay khi khởi chạy (kể cả khi mất mạng)
  if (typeof state === 'object' && state && Array.isArray(state.users)) {
    const cleaned = state.users.filter(u => !isRevokedBotAccount(u));
    if (cleaned.length !== state.users.length) {
      state.users = cleaned;
      if (state.currentUser && !state.currentUser.isAdmin && isRevokedBotAccount(state.currentUser)) {
        state.currentUser = null;
      }
      if (typeof syncTopRankRewards === 'function') syncTopRankRewards();
      if (typeof saveJson === 'function') saveJson('tamn_real_users_v1', state.users);
    }
  }

  // Khởi chạy đồng bộ ngay lập tức + mở SSE Push + tự nối lại khi mở app trên iOS Safari
  function ensureSseAliveV25() {
    try {
      const deadNtfy = !state.cloud.sse || state.cloud.sse.readyState === 2;
      const deadFb = Boolean(getActiveCloudDbUrl()) && (!state.cloud.fbSse || state.cloud.fbSse.readyState === 2);
      if ((deadNtfy || deadFb) && typeof startRealtimeCloudSse === 'function') {
        startRealtimeCloudSse();
      }
    } catch {}
  }

  function onResumeCloudSyncV25() {
    if (!isCloudEnabled()) return;
    ensureSseAliveV25();
    window.syncCloudAll(false, { forceVault: (Date.now() - _lastVaultFetchMs > 90000) });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') onResumeCloudSyncV25();
  });
  window.addEventListener('pageshow', (ev) => {
    if (ev && ev.persisted) onResumeCloudSyncV25();
  });
  window.addEventListener('online', onResumeCloudSyncV25);

  if (typeof startCloudAutoSyncLoop === 'function') {
    if (state.cloud && state.cloud.timer) clearInterval(state.cloud.timer);
    window.syncCloudAll(false, { forceVault: true });
    if (typeof startRealtimeCloudSse === 'function') startRealtimeCloudSse();
    state.cloud.timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        ensureSseAliveV25();
        window.syncCloudAll(false);
      }
    }, Math.max(20000, Number(getCfg().syncIntervalMs) || 25000));
  }
})();
