/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v25.7 — ĐỒNG BỘ TÀI KHOẢN & GIAO DIỆN ĐA THIẾT BỊ (iOS/ANDROID/LAPTOP)
 * - Tầng 0: Firebase Realtime Database riêng (nếu gắn)
 * - Tầng 1: TextDB Simple-CORS Cloud (0 preflight OPTIONS, 200KB/khóa, ưu tiên iOS Safari)
 * - Tầng 2: Restful-API Smart Vault (có circuit breaker 15p khi gặp HTTP 405/429)
 * - Tầng 3: Immanuel KV Cloud (hàng đợi tuần tự >=400ms + retry chống 503, tự khôi phục user cũ)
 * - Tầng 4A: Ntfy Event Stream + SSE Push
 * - Tầng 4B: MQTT over WSS (0 CORS, nhận chủ đề mùa retained tức thì <0.3s trên iPhone)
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

  const KV_ROSTER_FLAG_KEY = 'tamn_kv_roster_synced_v257';
  const TEXTDB_MAX_CHARS = 185000;

  window._tamnCloudV257Ready = true;
  if (window._tamnBootSyncTm) {
    try { clearTimeout(window._tamnBootSyncTm); } catch {}
    window._tamnBootSyncTm = null;
  }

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
    const base = window.TAMN_CLOUD_CONFIG || {};
    const ov = window.__TAMN_CLOUD_CONFIG_OVERRIDE;
    if (ov && typeof ov === 'object') return Object.assign({}, base, ov);
    return base;
  }

  // -------------------------------------------------------------------------
  // TRẠNG THÁI CHẨN ĐOÁN TỪNG TẦNG CLOUD (HIỂN THỊ TRUNG THỰC TRONG ADMIN)
  // -------------------------------------------------------------------------
  const _diag = {
    firebase: { status: 'off', note: 'Chưa gắn', ts: 0 },
    textdb: { status: 'idle', note: 'Chưa kiểm tra', ts: 0 },
    restful: { status: 'idle', note: 'Dự phòng', ts: 0 },
    kv: { status: 'idle', note: 'Dự phòng', ts: 0 },
    mqtt: { status: 'idle', note: 'Đang kết nối...', ts: 0 },
    ntfy: { status: 'idle', note: 'Chưa kiểm tra', ts: 0 }
  };

  function setDiag(tier, status, note) {
    if (!_diag[tier]) return;
    _diag[tier] = { status: String(status || 'idle'), note: String(note || ''), ts: Date.now() };
  }

  window.getTamnCloudDiagnosticsV257 = function () {
    const snap = {};
    Object.keys(_diag).forEach(k => { snap[k] = { ..._diag[k] }; });
    snap.restfulCooldownSec = Math.max(0, Math.ceil((_restfulCooldownUntilMs - Date.now()) / 1000));
    snap.lastSyncOk = Boolean(state && state.cloud && state.cloud.status === 'connected');
    snap.userCount = (state && Array.isArray(state.users)) ? state.users.length : 0;
    return snap;
  };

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
    if (tpTrim.length >= 4 && spTrim.length === tpTrim.length) {
      const tpLowerFirst = tpTrim[0].toLowerCase() + tpTrim.slice(1);
      const tpUpperFirst = tpTrim[0].toUpperCase() + tpTrim.slice(1);
      if (spTrim === tpLowerFirst || spTrim === tpUpperFirst) return true;
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // HÌNH DẠNG KHO VAULT CHUNG & HÀNG ĐỢI GHI TUẦN TỰ CHỐNG GHI ĐÈ
  // -------------------------------------------------------------------------
  let _cachedVaultData = null;
  let _lastVaultFetchMs = 0;
  let _vaultFetchedOnce = false;
  let _vaultWriteChain = Promise.resolve();

  function ensureVaultShape(raw) {
    const d = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? { ...raw } : {};
    if (!d.users || typeof d.users !== 'object' || Array.isArray(d.users)) d.users = {};
    if (!d.orders || typeof d.orders !== 'object' || Array.isArray(d.orders)) d.orders = {};
    if (!d.progress || typeof d.progress !== 'object' || Array.isArray(d.progress)) d.progress = {};
    if (!Array.isArray(d.del)) d.del = [];
    if (!Array.isArray(d.delOrders)) d.delOrders = [];
    d.v = 257;
    return d;
  }

  function compactVaultForSize(vaultObj, maxChars = TEXTDB_MAX_CHARS) {
    const v = ensureVaultShape(vaultObj);
    let json = JSON.stringify(v);
    if (json.length <= maxChars) return json;

    // Ưu tiên giữ 100% tài khoản & chủ đề mùa; cắt bớt lịch sử đơn/tiến độ cũ nếu vượt ngưỡng
    const trimmed = ensureVaultShape(JSON.parse(json));
    if (trimmed.orders && typeof trimmed.orders === 'object') {
      const ordKeys = Object.keys(trimmed.orders).sort((a, b) => Number((trimmed.orders[b] && trimmed.orders[b].updatedAt) || 0) - Number((trimmed.orders[a] && trimmed.orders[a].updatedAt) || 0));
      while (ordKeys.length > 20 && JSON.stringify(trimmed).length > maxChars) {
        delete trimmed.orders[ordKeys.pop()];
      }
    }
    if (trimmed.progress && typeof trimmed.progress === 'object') {
      const pKeys = Object.keys(trimmed.progress).sort((a, b) => Number((trimmed.progress[b] && trimmed.progress[b].updatedAtMs) || 0) - Number((trimmed.progress[a] && trimmed.progress[a].updatedAtMs) || 0));
      while (pKeys.length > 0 && JSON.stringify(trimmed).length > maxChars) {
        delete trimmed.progress[pKeys.pop()];
      }
    }
    return JSON.stringify(trimmed);
  }

  function enqueueVaultWrite(mutatorFn) {
    const task = _vaultWriteChain.then(mutatorFn, mutatorFn);
    _vaultWriteChain = task.then(() => undefined, () => undefined);
    return task;
  }

  // -------------------------------------------------------------------------
  // TẦNG 1: TEXTDB SIMPLE-CORS CLOUD (0 PREFLIGHT OPTIONS — ƯU TIÊN iOS SAFARI)
  // -------------------------------------------------------------------------
  function getTextDbReadBase() {
    return String(getCfg().textDbReadBase || 'https://textdb.online').replace(/\/+$/, '');
  }
  function getTextDbWriteUrl() {
    return String(getCfg().textDbWriteUrl || 'https://api.textdb.online/update/').trim();
  }
  function getTextDbVaultKey() {
    return String(getCfg().textDbVaultKey || '').trim();
  }
  function getTextDbSeasonKey() {
    return String(getCfg().textDbSeasonKey || '').trim();
  }

  async function textDbGetJson(key, timeoutMs = 6500) {
    if (!key) return { ok: false, empty: false, data: null };
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${getTextDbReadBase()}/${encodeURIComponent(key)}?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (!res.ok) {
        setDiag('textdb', 'error', `HTTP ${res.status}`);
        return { ok: false, empty: false, data: null, status: res.status };
      }
      const txt = (await res.text()).trim();
      if (!txt) {
        setDiag('textdb', 'connected', 'Trống (sẵn sàng)');
        return { ok: true, empty: true, data: null };
      }
      const parsed = JSON.parse(txt);
      setDiag('textdb', 'connected', 'OK (GET 200)');
      return { ok: true, empty: false, data: parsed };
    } catch (e) {
      clearTimeout(tm);
      setDiag('textdb', 'error', e && e.name === 'AbortError' ? 'Quá thời gian' : 'Lỗi mạng');
      return { ok: false, empty: false, data: null };
    }
  }

  async function textDbPutJson(key, obj, timeoutMs = 7500) {
    if (isLocalSandboxHost() || !key) return false;
    let jsonStr;
    try {
      jsonStr = (key === getTextDbVaultKey()) ? compactVaultForSize(obj, TEXTDB_MAX_CHARS) : JSON.stringify(obj);
    } catch {
      return false;
    }
    if (!jsonStr || jsonStr.length > TEXTDB_MAX_CHARS) return false;
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const body = new URLSearchParams({ key, value: jsonStr }).toString();
      // Simple-CORS POST (application/x-www-form-urlencoded) -> 0 OPTIONS preflight trên iOS Safari
      const res = await fetch(getTextDbWriteUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (!res.ok) {
        setDiag('textdb', 'error', `POST HTTP ${res.status}`);
        return false;
      }
      const parsed = await res.json().catch(() => null);
      const ok = Boolean(parsed && Number(parsed.status) === 1);
      if (ok) {
        setDiag('textdb', 'connected', 'OK (POST 200)');
        if (key === getTextDbVaultKey()) {
          _cachedVaultData = ensureVaultShape(obj);
          _vaultFetchedOnce = true;
          _lastVaultFetchMs = Date.now();
        }
      } else {
        setDiag('textdb', 'error', 'Phản hồi lưu không hợp lệ');
      }
      return ok;
    } catch (e) {
      clearTimeout(tm);
      setDiag('textdb', 'error', e && e.name === 'AbortError' ? 'Lưu quá thời gian' : 'Lỗi mạng khi lưu');
      return false;
    }
  }

  window._tamnTextDbGetJsonV257 = textDbGetJson;
  window._tamnTextDbPutJsonV257 = textDbPutJson;

  // -------------------------------------------------------------------------
  // TẦNG 2: RESTFUL-API SMART VAULT (DỰ PHÒNG + CIRCUIT BREAKER 15 PHÚT KHI 405/429)
  // -------------------------------------------------------------------------
  let _restfulCooldownUntilMs = 0;

  function getVaultBase() {
    return String(getCfg().autoCloudApiBase || 'https://api.restful-api.dev/objects').replace(/\/+$/, '');
  }
  function getCoreVaultId() {
    const cfg = getCfg();
    return String(cfg.autoCloudVaultId || cfg.autoCloudMasterId || '').trim();
  }

  async function restfulVaultGet(objId, timeoutMs = 5500) {
    if (!objId) return { ok: false, data: null };
    if (Date.now() < _restfulCooldownUntilMs) {
      setDiag('restful', 'cooldown', 'Tạm nghỉ (hết lượt ngày)');
      return { ok: false, rateLimited: true, data: null };
    }
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${getVaultBase()}/${encodeURIComponent(objId)}?t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (res.status === 405 || res.status === 429) {
        _restfulCooldownUntilMs = Date.now() + 15 * 60 * 1000;
        setDiag('restful', 'cooldown', `HTTP ${res.status} (tạm nghỉ 15p)`);
        return { ok: false, rateLimited: true, data: null };
      }
      if (!res.ok) {
        setDiag('restful', 'error', `HTTP ${res.status}`);
        return { ok: false, data: null };
      }
      const json = await res.json();
      const data = (json && typeof json.data === 'object' && json.data !== null) ? json.data : {};
      setDiag('restful', 'connected', 'OK (GET 200)');
      return { ok: true, data };
    } catch {
      clearTimeout(tm);
      setDiag('restful', 'error', 'Lỗi mạng');
      return { ok: false, data: null };
    }
  }

  async function restfulVaultPut(objId, name, dataObj, timeoutMs = 7000) {
    if (isLocalSandboxHost() || !objId) return false;
    if (Date.now() < _restfulCooldownUntilMs) return false;
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(`${getVaultBase()}/${encodeURIComponent(objId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name || 'tamn_vault_v257', data: dataObj }),
        signal: ctrl.signal
      });
      clearTimeout(tm);
      if (res.status === 405 || res.status === 429) {
        _restfulCooldownUntilMs = Date.now() + 15 * 60 * 1000;
        setDiag('restful', 'cooldown', `HTTP ${res.status} (tạm nghỉ 15p)`);
        return false;
      }
      if (res.ok) {
        setDiag('restful', 'connected', 'OK (PUT 200)');
        if (objId === getCoreVaultId()) {
          _vaultFetchedOnce = true;
          _lastVaultFetchMs = Date.now();
          _cachedVaultData = ensureVaultShape(dataObj);
        }
      } else {
        setDiag('restful', 'error', `PUT HTTP ${res.status}`);
      }
      return res.ok;
    } catch {
      clearTimeout(tm);
      setDiag('restful', 'error', 'Lỗi mạng khi PUT');
      return false;
    }
  }

  window._tamnRestfulVaultGetV25 = restfulVaultGet;
  window._tamnRestfulVaultPutV25 = restfulVaultPut;

  // -------------------------------------------------------------------------
  // TẦNG 3: IMMANUEL KEYVALUE CLOUD (HÀNG ĐỢI TUẦN TỰ >=400MS + RETRY CHỐNG 503)
  // -------------------------------------------------------------------------
  let _kvQueue = Promise.resolve();
  let _kvLastCallAt = 0;

  function kvQueueRun(fn) {
    const run = async () => {
      const waitMs = Math.max(0, 400 - (Date.now() - _kvLastCallAt));
      if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
      _kvLastCallAt = Date.now();
      return await fn();
    };
    const next = _kvQueue.then(run, run);
    _kvQueue = next.then(() => undefined, () => undefined);
    return next;
  }

  async function kvFetchWithOneRetry(url, fetchOpts, timeoutMs) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, { ...fetchOpts, signal: ctrl.signal });
        clearTimeout(tm);
        if (res.ok) return res;
        if (attempt === 0 && (res.status === 503 || res.status === 502 || res.status === 429)) {
          await new Promise(r => setTimeout(r, 650));
          continue;
        }
        return res;
      } catch {
        clearTimeout(tm);
        if (attempt === 0) {
          await new Promise(r => setTimeout(r, 650));
          continue;
        }
        return null;
      }
    }
    return null;
  }

  function kvPutRaw(key, valStr, timeoutMs = 5500) {
    if (isLocalSandboxHost()) return Promise.resolve(false);
    const appKey = getCfg().kvAppKey;
    const safeVal = String(valStr ?? '');
    if (!appKey || !key || safeVal.length > 185) return Promise.resolve(false);
    return kvQueueRun(async () => {
      const res = await kvFetchWithOneRetry(
        `https://keyvalue.immanuel.co/api/KeyVal/UpdateValue/${encodeURIComponent(appKey)}/${encodeURIComponent(key)}/${encodeURIComponent(safeVal)}`,
        { method: 'POST', body: '' },
        timeoutMs
      );
      const ok = Boolean(res && res.ok);
      setDiag('kv', ok ? 'connected' : 'error', ok ? 'OK (POST)' : (res ? `HTTP ${res.status}` : '503/CORS'));
      return ok;
    });
  }

  function kvGetRaw(key, timeoutMs = 5000) {
    const appKey = getCfg().kvAppKey;
    if (!appKey || !key) return Promise.resolve({ ok: false, value: null });
    return kvQueueRun(async () => {
      const res = await kvFetchWithOneRetry(
        `https://keyvalue.immanuel.co/api/KeyVal/GetValue/${encodeURIComponent(appKey)}/${encodeURIComponent(key)}?t=${Date.now()}`,
        { method: 'GET', cache: 'no-store' },
        timeoutMs
      );
      if (!res || !res.ok) {
        setDiag('kv', 'error', res ? `HTTP ${res.status}` : '503/Mạng');
        return { ok: false, value: null };
      }
      try {
        const val = await res.json();
        setDiag('kv', 'connected', 'OK (GET)');
        return { ok: true, value: typeof val === 'string' ? val : '' };
      } catch {
        setDiag('kv', 'error', 'JSON lỗi');
        return { ok: false, value: null };
      }
    });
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

  function decodeKvTupleToUser(rawVal) {
    const tup = fromUrlSafeB64(rawVal);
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
      return decodeKvTupleToUser(res.value);
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // TẦNG 4A: NTFY PER-USER EVENT STREAM (<350 BYTES)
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
      if (!res.ok) {
        setDiag('ntfy', 'error', `HTTP ${res.status}`);
        return finalize();
      }
      streamOk = true;
      setDiag('ntfy', 'connected', 'OK (poll 200)');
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
    } catch {
      setDiag('ntfy', 'error', 'Lỗi mạng');
    }
    return finalize();
  }

  // -------------------------------------------------------------------------
  // TẦNG 4B: MQTT OVER WSS REALTIME + RETAINED SEASON (0 CORS TRÊN iOS SAFARI)
  // -------------------------------------------------------------------------
  let _mqttClient = null;
  let _mqttBrokerIdx = 0;
  let _mqttConnecting = false;

  function mqttPublishLiveV257(payloadObj) {
    if (isLocalSandboxHost()) return false;
    const topic = getCfg().mqttLiveTopic;
    if (!topic || !_mqttClient || !_mqttClient.connected) return false;
    try {
      const msg = JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: Date.now(), ...(payloadObj || {}) });
      _mqttClient.publish(topic, msg, { qos: 0, retain: false });
      return true;
    } catch {
      return false;
    }
  }

  function mqttPublishSeasonRetainedV257(rec) {
    if (isLocalSandboxHost() || !rec || !rec.id) return false;
    const topic = getCfg().mqttSeasonTopic;
    if (!topic || !_mqttClient || !_mqttClient.connected) return false;
    try {
      const msg = JSON.stringify({
        id: String(rec.id).toLowerCase(),
        updatedAt: Number(rec.updatedAt) || Date.now(),
        updatedBy: 'admin'
      });
      _mqttClient.publish(topic, msg, { qos: 1, retain: true });
      mqttPublishLiveV257({ season: String(rec.id).toLowerCase(), ts: Number(rec.updatedAt) || Date.now() });
      return true;
    } catch {
      return false;
    }
  }

  window._tamnMqttPublishLiveV257 = mqttPublishLiveV257;

  function startMqttSyncV257(forceReconnect = false) {
    const cfg = getCfg();
    const brokers = Array.isArray(cfg.mqttBrokers) && cfg.mqttBrokers.length ? cfg.mqttBrokers : [];
    const seasonTopic = String(cfg.mqttSeasonTopic || '').trim();
    const liveTopic = String(cfg.mqttLiveTopic || '').trim();
    if (!brokers.length || (!seasonTopic && !liveTopic)) return;
    if (typeof window.mqtt === 'undefined' || typeof window.mqtt.connect !== 'function') {
      setDiag('mqtt', 'off', 'Chưa nạp MQTT');
      return;
    }
    if (_mqttClient && _mqttClient.connected && !forceReconnect) return;
    if (_mqttConnecting && !forceReconnect) return;

    if (_mqttClient) {
      try { _mqttClient.end(true); } catch {}
      _mqttClient = null;
    }

    const brokerUrl = brokers[_mqttBrokerIdx % brokers.length];
    _mqttConnecting = true;
    setDiag('mqtt', 'idle', 'Đang nối WSS...');
    try {
      const client = window.mqtt.connect(brokerUrl, {
        clientId: `tamn_${CLIENT_INSTANCE_ID}_${Math.random().toString(36).slice(2, 6)}`,
        clean: true,
        connectTimeout: 7000,
        reconnectPeriod: 6000,
        keepalive: 30
      });
      _mqttClient = client;

      client.on('connect', () => {
        _mqttConnecting = false;
        setDiag('mqtt', 'connected', 'WSS OK');
        const topics = [seasonTopic, liveTopic].filter(Boolean);
        client.subscribe(topics, { qos: 0 }, () => {});
      });

      client.on('message', (topic, message) => {
        try {
          const parsed = JSON.parse(String(message || ''));
          if (!parsed || typeof parsed !== 'object') return;
          if (topic === seasonTopic && parsed.id) {
            const sRec = {
              id: String(parsed.id).toLowerCase(),
              updatedAt: Number(parsed.updatedAt || parsed.ts) || Date.now(),
              updatedBy: String(parsed.updatedBy || 'admin')
            };
            if (typeof window.onCloudSeasonSyncV24 === 'function') {
              window.onCloudSeasonSyncV24(sRec);
            } else {
              window.__TAMN_PENDING_SEASON_V24 = sRec;
            }
            return;
          }
          if (topic === liveTopic && parsed.sender !== CLIENT_INSTANCE_ID) {
            if (parsed.season && typeof window.onCloudSeasonSyncV24 === 'function') {
              window.onCloudSeasonSyncV24({
                id: String(parsed.season).toLowerCase(),
                updatedAt: Number(parsed.ts) || Date.now(),
                updatedBy: 'admin'
              });
            }
            if (parsed.avUser && typeof window.syncAvatarsWithCloudV19 === 'function') {
              window.syncAvatarsWithCloudV19(String(parsed.avUser)).catch(() => {});
            }
            if (parsed.u || parsed.ord || parsed.del || parsed.prog || parsed.delOrd) {
              window.syncCloudAll(false, { forcePrimary: true });
            }
          }
        } catch {}
      });

      client.on('error', () => {
        _mqttConnecting = false;
        setDiag('mqtt', 'error', 'Lỗi WSS');
        _mqttBrokerIdx = (_mqttBrokerIdx + 1) % brokers.length;
      });

      client.on('close', () => {
        _mqttConnecting = false;
        if (_mqttClient === client) setDiag('mqtt', 'idle', 'Đang nối lại...');
      });
    } catch {
      _mqttConnecting = false;
      setDiag('mqtt', 'error', 'Không mở được WSS');
    }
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

  // Ghi nguyên tử vào TextDB Vault (có hàng đợi tuần tự chống race) + Restful Vault (nếu không cooldown)
  async function mutatePrimaryAndMirrorVaults(mutatorFn, alsoMirrorRestful = true) {
    if (isLocalSandboxHost()) return { textdbOk: false, restfulOk: false };
    return enqueueVaultWrite(async () => {
      const tdbKey = getTextDbVaultKey();
      const vaultId = getCoreVaultId();
      let textdbOk = false;
      let restfulOk = false;
      let baseVault = ensureVaultShape(_cachedVaultData);

      if (tdbKey) {
        const gotTdb = await textDbGetJson(tdbKey, 6500);
        if (gotTdb.ok && gotTdb.data) {
          baseVault = ensureVaultShape(gotTdb.data);
        }
        const nextVault = ensureVaultShape(mutatorFn(baseVault));
        nextVault.updatedAt = Date.now();
        textdbOk = await textDbPutJson(tdbKey, nextVault, 7500);
        if (textdbOk) baseVault = nextVault;
      } else {
        baseVault = ensureVaultShape(mutatorFn(baseVault));
        baseVault.updatedAt = Date.now();
      }

      if (alsoMirrorRestful && vaultId && Date.now() >= _restfulCooldownUntilMs) {
        const gotR = await restfulVaultGet(vaultId, 5000);
        if (gotR.ok) {
          const rNext = ensureVaultShape(mutatorFn(ensureVaultShape(gotR.data)));
          // Gộp thêm toàn bộ user từ baseVault để tránh mất user
          if (baseVault && baseVault.users) {
            Object.keys(baseVault.users).forEach(uk => {
              if (!rNext.users[uk] || Number((baseVault.users[uk] && baseVault.users[uk].ts) || 0) >= Number((rNext.users[uk] && rNext.users[uk].ts) || 0)) {
                rNext.users[uk] = baseVault.users[uk];
              }
            });
          }
          rNext.updatedAt = Date.now();
          restfulOk = await restfulVaultPut(vaultId, 'tamn_vault_v257', rNext, 6500);
        }
      }
      return { textdbOk, restfulOk };
    });
  }

  // -------------------------------------------------------------------------
  // ĐẨY 1 TÀI KHOẢN LÊN ĐỒNG THỜI CÁC TẦNG (CÓ XÁC NHẬN HTTP 200)
  // -------------------------------------------------------------------------
  window.pushSingleUserToCloud = async function (u) {
    if (isLocalSandboxHost()) return false;
    if (!isCloudEnabled() || !u || !u.username || u.isAdmin || isRevokedBotAccount(u)) return false;
    u.username = String(u.username).trim().toLowerCase();
    if (!u.accountCode) u.accountCode = generateUniqueAccountCode();
    u.accountCode = String(u.accountCode).toUpperCase();
    u.updatedAt = Date.now();
    u.passwordNeedsHydrate = false;

    const compact = compactUserForAutoCloud(u);
    const hasFb = Boolean(getActiveCloudDbUrl());

    const vaultPromise = mutatePrimaryAndMirrorVaults((curVault) => {
      const next = ensureVaultShape(curVault);
      next.users[u.username] = compact;
      next.del = next.del.filter(c => String(c).toUpperCase() !== u.accountCode && String(c).toLowerCase() !== u.username);
      return next;
    }, true);

    const results = await Promise.allSettled([
      hasFb ? fbRequest(`users/${safeFbKey(u.accountCode)}`, 'PUT', u).then(() => true).catch(() => false) : Promise.resolve(false),
      vaultPromise.then(r => Boolean(r && (r.textdbOk || r.restfulOk))),
      kvPutUserTuple(u)
    ]);

    ntfyPublishUserEvent(compact).catch(() => {});
    mqttPublishLiveV257({ u: u.username, c: u.accountCode });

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
    const tdbKey = getTextDbVaultKey();
    const vaultId = getCoreVaultId();
    const hasFb = Boolean(getActiveCloudDbUrl());

    const [fbRes, tdbRes, restfulRes, streamMap] = await Promise.all([
      hasFb ? fbRequest('users', 'GET').then(d => ({ ok: true, data: d })).catch(() => ({ ok: false, data: null })) : Promise.resolve({ ok: false, data: null }),
      tdbKey ? textDbGetJson(tdbKey, 6000) : Promise.resolve({ ok: false, data: null }),
      vaultId ? restfulVaultGet(vaultId, 5000) : Promise.resolve({ ok: false, data: null }),
      ntfyReadUserStream()
    ]);

    let anyCloudOk = Boolean(
      fbRes.ok || tdbRes.ok || restfulRes.ok || (streamMap && streamMap.__ok)
    );
    window.__TAMN_LAST_LOGIN_CLOUD_ERR = !anyCloudOk;

    if (tdbRes && tdbRes.ok && tdbRes.data) {
      _cachedVaultData = ensureVaultShape(tdbRes.data);
      _vaultFetchedOnce = true;
      _lastVaultFetchMs = Date.now();
    } else if (restfulRes && restfulRes.ok && restfulRes.data) {
      _cachedVaultData = ensureVaultShape(restfulRes.data);
      _vaultFetchedOnce = true;
      _lastVaultFetchMs = Date.now();
    }

    const delSet = getDeletedUserCodes();
    REVOKED_BOT_CODES.forEach(c => delSet.add(c));
    if (tdbRes && tdbRes.data && Array.isArray(tdbRes.data.del)) tdbRes.data.del.forEach(c => delSet.add(String(c).toUpperCase()));
    if (restfulRes && restfulRes.data && Array.isArray(restfulRes.data.del)) restfulRes.data.del.forEach(c => delSet.add(String(c).toUpperCase()));

    let candidate = null;
    let foundInPrimary = false;
    const consider = (uObj, fromPrimary = false) => {
      if (!uObj || isRevokedBotAccount(uObj)) return;
      const expanded = uObj.username ? uObj : expandUserFromAutoCloud(uObj);
      if (!expanded || !expanded.accountCode || isRevokedBotAccount(expanded)) return;
      if (delSet.has(String(expanded.accountCode).toUpperCase())) return;
      const match = expanded.username === q ||
        expanded.accountCode.toLowerCase() === q ||
        (expanded.email && expanded.email.toLowerCase() === q);
      if (match) {
        if (fromPrimary) foundInPrimary = true;
        candidate = mergeTwoUserRecords(candidate, expanded);
      }
    };

    if (fbRes.ok && fbRes.data && typeof fbRes.data === 'object') Object.values(fbRes.data).forEach(x => consider(x, true));
    if (tdbRes && tdbRes.ok && tdbRes.data && tdbRes.data.users) Object.values(tdbRes.data.users).forEach(x => consider(x, true));
    if (restfulRes && restfulRes.ok && restfulRes.data && restfulRes.data.users) Object.values(restfulRes.data.users).forEach(x => consider(x, false));
    if (streamMap && typeof streamMap === 'object') Object.values(streamMap).forEach(x => consider(x, false));

    if (!candidate) {
      const kvUser = await kvGetUserTuple(q);
      if (kvUser) {
        anyCloudOk = true;
        window.__TAMN_LAST_LOGIN_CLOUD_ERR = false;
        consider(kvUser, false);
      }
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
      // Nếu tìm thấy ở KV/Restful/Stream nhưng chưa có trong Kho Chính Tầng 1 -> tự động sao lưu vào Tầng 1
      if (!foundInPrimary && !isLocalSandboxHost() && getTextDbVaultKey()) {
        const compactCand = compactUserForAutoCloud(candidate);
        mutatePrimaryAndMirrorVaults((curVault) => {
          const next = ensureVaultShape(curVault);
          next.users[candidate.username] = compactCand;
          return next;
        }, false).catch(() => {});
      }
    }
    return candidate;
  };

  // -------------------------------------------------------------------------
  // ĐỒNG BỘ TIẾN ĐỘ HỌC TẬP ĐA THIẾT BỊ (FIREBASE + TEXTDB + RESTFUL VAULT)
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
      }
      await mutatePrimaryAndMirrorVaults((curVault) => {
        const next = ensureVaultShape(curVault);
        next.progress[uname] = payload;
        return next;
      }, false);
      mqttPublishLiveV257({ prog: uname });
    }, 2200);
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
      if (!remote && getTextDbVaultKey()) {
        const tdbRes = await textDbGetJson(getTextDbVaultKey(), 5500);
        if (tdbRes.ok && tdbRes.data && tdbRes.data.progress && tdbRes.data.progress[uname]) {
          remote = tdbRes.data.progress[uname];
        }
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
  // ĐỒNG BỘ TOÀN BỘ TÀI KHOẢN + CHỦ ĐỀ MÙA + ĐƠN HÀNG (SINGLE-FLIGHT COALESCING)
  // -------------------------------------------------------------------------
  let _v13SyncPromise = null;
  let _v13SyncFollowUp = null;
  let _lastBgSyncDoneMs = 0;
  let _kvRosterLoadedThisSession = false;

  async function runSyncCloudAllInternal(showToast = false, opts = {}) {
    if (!isCloudEnabled()) return false;
    state.cloud.status = 'syncing';
    updateCloudPillUi();

    try {
      const hasFb = Boolean(getActiveCloudDbUrl());
      const tdbKey = getTextDbVaultKey();
      const tdbSeasonKey = getTextDbSeasonKey();
      const vaultId = getCoreVaultId();
      const needRestful = Boolean(
        vaultId &&
        Date.now() >= _restfulCooldownUntilMs &&
        (!_vaultFetchedOnce || showToast || (opts && opts.forceVault) || (Date.now() - _lastVaultFetchMs > 300000))
      );

      if (hasFb) setDiag('firebase', 'idle', 'Đang đọc...');
      else setDiag('firebase', 'off', 'Chưa gắn');

      const [fbRes, tdbVaultRes, tdbSeasonRes, restfulRes, streamUsers] = await Promise.all([
        hasFb
          ? fbRequest('', 'GET').then(d => { setDiag('firebase', 'connected', 'OK'); return { ok: true, data: d }; }).catch(() => { setDiag('firebase', 'error', 'Lỗi'); return { ok: false, data: null }; })
          : Promise.resolve({ ok: false, data: null }),
        tdbKey ? textDbGetJson(tdbKey, 6500) : Promise.resolve({ ok: false, empty: false, data: null }),
        tdbSeasonKey ? textDbGetJson(tdbSeasonKey, 5000) : Promise.resolve({ ok: false, empty: false, data: null }),
        needRestful ? restfulVaultGet(vaultId, 5500) : Promise.resolve({ ok: false, data: null, skipped: true }),
        ntfyReadUserStream()
      ]);

      const fbRoot = (fbRes.ok && fbRes.data && typeof fbRes.data === 'object') ? fbRes.data : null;
      const tdbVault = (tdbVaultRes.ok && tdbVaultRes.data && typeof tdbVaultRes.data === 'object') ? ensureVaultShape(tdbVaultRes.data) : null;
      const restfulVault = (restfulRes.ok && restfulRes.data && typeof restfulRes.data === 'object') ? ensureVaultShape(restfulRes.data) : null;
      const hasPrimarySeason = Boolean(
        (fbRoot && fbRoot.siteConfig && fbRoot.siteConfig.seasonalTheme && fbRoot.siteConfig.seasonalTheme.id) ||
        (tdbSeasonRes && tdbSeasonRes.ok && !tdbSeasonRes.empty && tdbSeasonRes.data && tdbSeasonRes.data.id) ||
        (tdbVault && tdbVault.seasonalTheme && tdbVault.seasonalTheme.id)
      );
      const needKvSeason = Boolean(getCfg().kvAppKey && (!hasPrimarySeason || showToast || (opts && opts.forceKvRoster)));
      const kvSeasonRes = needKvSeason ? await kvGetSeason() : { ok: false, data: null, skipped: true };

      if (tdbVault) {
        _vaultFetchedOnce = true;
        _lastVaultFetchMs = Date.now();
        _cachedVaultData = tdbVault;
      } else if (restfulVault) {
        _vaultFetchedOnce = true;
        _lastVaultFetchMs = Date.now();
        _cachedVaultData = restfulVault;
      }

      const anyRemoteReadOk = Boolean(
        fbRes.ok || tdbVaultRes.ok || tdbSeasonRes.ok || restfulRes.ok || kvSeasonRes.ok || (streamUsers && streamUsers.__ok)
      );

      // 1. Đồng bộ chủ đề Mùa & Lễ do Admin đặt (lấy updatedAt mới nhất từ MỌI tầng)
      let latestSeasonRec = null;
      const candSeasons = [
        fbRoot && fbRoot.siteConfig && fbRoot.siteConfig.seasonalTheme,
        tdbSeasonRes && tdbSeasonRes.ok && !tdbSeasonRes.empty && tdbSeasonRes.data,
        tdbVault && tdbVault.seasonalTheme,
        restfulVault && restfulVault.seasonalTheme,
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

      // 2. Đồng bộ cấu hình nguồn video Khóa học do Admin đặt
      let latestCourseMediaRec = null;
      const candMedia = [
        fbRoot && fbRoot.siteConfig && fbRoot.siteConfig.courseMediaConfig,
        tdbVault && tdbVault.courseMediaConfig,
        restfulVault && restfulVault.courseMediaConfig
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

      // 3. Tombstones xóa tài khoản
      const delSet = getDeletedUserCodes();
      REVOKED_BOT_CODES.forEach(c => delSet.add(c));
      if (fbRoot && fbRoot.deletedUsers && typeof fbRoot.deletedUsers === 'object') {
        Object.keys(fbRoot.deletedUsers).forEach(c => delSet.add(String(c).toUpperCase()));
      }
      if (tdbVault && Array.isArray(tdbVault.del)) tdbVault.del.forEach(c => delSet.add(String(c).toUpperCase()));
      if (restfulVault && Array.isArray(restfulVault.del)) restfulVault.del.forEach(c => delSet.add(String(c).toUpperCase()));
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

      if (fbRoot && fbRoot.users && typeof fbRoot.users === 'object') Object.values(fbRoot.users).forEach(ingest);
      if (tdbVault && tdbVault.users && typeof tdbVault.users === 'object') Object.values(tdbVault.users).forEach(ingest);
      if (restfulVault && restfulVault.users && typeof restfulVault.users === 'object') Object.values(restfulVault.users).forEach(ingest);
      if (streamUsers) Object.values(streamUsers).forEach(ingest);

      // 4. Khôi phục danh sách user cũ từ Immanuel KV (tuần tự chống 503) CHỈ khi Kho Chính trống/lỗi hoặc Admin chủ động bấm Đồng bộ
      let kvRosterSyncedFlag = false;
      try { kvRosterSyncedFlag = localStorage.getItem(KV_ROSTER_FLAG_KEY) === '1'; } catch {}
      const primaryHasUsers = Boolean(
        (fbRoot && fbRoot.users && Object.keys(fbRoot.users).length > 0) ||
        (tdbVault && tdbVault.users && Object.keys(tdbVault.users).length > 0)
      );
      const shouldCheckKvRoster = Boolean(
        getCfg().kvAppKey &&
        ((opts && opts.forceKvRoster) || showToast || (!primaryHasUsers && !_kvRosterLoadedThisSession && !kvRosterSyncedFlag))
      );
      let needBackfillPrimary = false;
      if (shouldCheckKvRoster) {
        _kvRosterLoadedThisSession = true;
        try {
          const kvSlugs = await kvGetUserIndex();
          if (kvSlugs.length) {
            const knownSlugs = new Set();
            byUsername.forEach((_, uname) => knownSlugs.add(cloudUserSlug(uname)));
            const missingSlugs = kvSlugs.filter(s => s && !knownSlugs.has(s)).slice(-20);
            let recoveredAll = true;
            for (const s of missingSlugs) {
              const r = await kvGetRaw(`u13_${s}`, 4500);
              if (!r.ok) { recoveredAll = false; continue; }
              if (!r.value) continue;
              try {
                const decoded = decodeKvTupleToUser(r.value);
                if (decoded && decoded.username && !isRevokedBotAccount(decoded)) {
                  const code = String(decoded.accountCode || '').toUpperCase();
                  if (!code || !delSet.has(code)) {
                    ingest(decoded);
                    needBackfillPrimary = true;
                  }
                }
              } catch {}
            }
            if (recoveredAll) {
              try { localStorage.setItem(KV_ROSTER_FLAG_KEY, '1'); } catch {}
            }
          }
        } catch {}
      }

      // 5. Hợp nhất với tài khoản trên máy hiện tại & xác định delta cần đẩy lên
      const tdbUsersMap = (tdbVault && tdbVault.users && typeof tdbVault.users === 'object') ? tdbVault.users : {};
      const restfulUsersMap = (restfulVault && restfulVault.users && typeof restfulVault.users === 'object') ? restfulVault.users : {};
      const localNeedPush = [];

      state.users.forEach(lu => {
        if (!lu || !lu.username || lu.isAdmin || isRevokedBotAccount(lu)) return;
        const uname = String(lu.username).trim().toLowerCase();
        const code = String(lu.accountCode || '').toUpperCase();
        if (code && delSet.has(code)) return;

        const merged = mergeTwoUserRecords(byUsername.get(uname), lu);
        byUsername.set(uname, merged);

        const inTdb = tdbUsersMap[uname];
        const inRestful = restfulUsersMap[uname];
        const inFb = fbRoot && fbRoot.users && fbRoot.users[safeFbKey(merged.accountCode)];
        const newerThanTdb = tdbVaultRes.ok && (!inTdb || Number(merged.updatedAt || 0) > Number(inTdb.ts || 0) || (inTdb.h && !merged.passwordNeedsHydrate));
        const newerThanRestful = restfulRes.ok && (!inRestful || Number(merged.updatedAt || 0) > Number(inRestful.ts || 0));
        const newerThanFb = fbRes.ok && (!inFb || Number(merged.updatedAt || 0) > Number(inFb.updatedAt || 0));
        if (newerThanTdb || newerThanRestful || newerThanFb) {
          localNeedPush.push(merged);
        }
      });

      // Đảm bảo nếu Tầng 1 TextDB thiếu bất kỳ user nào đã khôi phục từ KV/Restful/Stream thì backfill
      if (tdbVaultRes.ok && byUsername.size > Object.keys(tdbUsersMap).length) {
        needBackfillPrimary = true;
      }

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
      state._cloudHydratedOnceV257 = true;

      // 6. Hợp nhất đơn hàng VietQR & tombstones delOrders
      const delOrdSet = window.getDeletedOrderCodesSetV18();
      if (fbRoot && Array.isArray(fbRoot.delOrders)) fbRoot.delOrders.forEach(c => { if (c) delOrdSet.add(String(c).toUpperCase()); });
      if (tdbVault && Array.isArray(tdbVault.delOrders)) tdbVault.delOrders.forEach(c => { if (c) delOrdSet.add(String(c).toUpperCase()); });
      if (restfulVault && Array.isArray(restfulVault.delOrders)) restfulVault.delOrders.forEach(c => { if (c) delOrdSet.add(String(c).toUpperCase()); });
      window.saveDeletedOrderCodesSetV18(delOrdSet);

      const ordMap = new Map();
      const putOrd = (o) => {
        if (!o || !o.code) return;
        if (delOrdSet.has(String(o.code).trim().toUpperCase())) return;
        const prev = ordMap.get(o.code);
        if (!prev || Number(o.updatedAt || 0) >= Number(prev.updatedAt || 0)) ordMap.set(o.code, o);
      };
      if (fbRoot && fbRoot.orders && typeof fbRoot.orders === 'object') Object.values(fbRoot.orders).forEach(putOrd);
      if (tdbVault && tdbVault.orders && typeof tdbVault.orders === 'object') Object.values(tdbVault.orders).forEach(putOrd);
      if (restfulVault && restfulVault.orders && typeof restfulVault.orders === 'object') Object.values(restfulVault.orders).forEach(putOrd);

      const primaryOrdersMap = (tdbVault && tdbVault.orders) || (restfulVault && restfulVault.orders) || {};
      let ordersNeedPush = (tdbVaultRes.ok || restfulRes.ok) && Object.keys(primaryOrdersMap).some(k => delOrdSet.has(String(k).toUpperCase()));
      state.orders.forEach(lo => {
        if (!lo || !lo.code || delOrdSet.has(String(lo.code).trim().toUpperCase())) return;
        const inP = primaryOrdersMap[lo.code];
        if ((tdbVaultRes.ok || restfulRes.ok) && (!inP || Number(lo.updatedAt || 0) > Number(inP.updatedAt || 0))) ordersNeedPush = true;
        putOrd(lo);
      });
      state.orders = Array.from(ordMap.values()).sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
      saveJson('tamn_orders_v1', state.orders);

      // 7. Ghi ngược delta/backfill lên Cloud (bị chặn an toàn khi chạy localhost)
      if ((localNeedPush.length > 0 || ordersNeedPush || needBackfillPrimary) && !isLocalSandboxHost()) {
        if (hasFb && localNeedPush.length > 0) {
          const fbPatch = {};
          localNeedPush.forEach(u => { fbPatch[safeFbKey(u.accountCode)] = u; });
          if (Object.keys(fbPatch).length) await fbRequest('users', 'PATCH', fbPatch).catch(() => {});
        }
        if (hasFb && ordersNeedPush) {
          const ordPatch = {};
          state.orders.slice(0, 60).forEach(o => { if (o && o.code) ordPatch[safeFbKey(o.code)] = o; });
          if (Object.keys(ordPatch).length) await fbRequest('orders', 'PATCH', ordPatch).catch(() => {});
          await fbRequest('delOrders', 'PUT', Array.from(delOrdSet).slice(-500)).catch(() => {});
        }
        const buildMergedVault = (existing) => {
          const next = ensureVaultShape(existing);
          const nextUsers = {};
          Object.keys(next.users).forEach(k => {
            const vu = next.users[k];
            const vc = String((vu && vu.c) || '').toUpperCase();
            if (vu && !isRevokedBotAccount(vu) && !(vc && delSet.has(vc))) nextUsers[k] = vu;
          });
          finalUsers.forEach(u => { nextUsers[u.username] = compactUserForAutoCloud(u); });
          const nextOrders = {};
          state.orders.slice(0, 60).forEach(o => {
            if (o && o.code && !delOrdSet.has(String(o.code).toUpperCase())) nextOrders[o.code] = o;
          });
          const preservedSeason = latestSeasonRec || next.seasonalTheme || (typeof window.getGlobalSeasonRecordV24 === 'function' ? window.getGlobalSeasonRecordV24() : null);
          const preservedCourseMedia = latestCourseMediaRec || next.courseMediaConfig || (typeof window.getCourseMediaConfigV24 === 'function' ? window.getCourseMediaConfigV24() : null);
          return {
            v: 257,
            updatedAt: Date.now(),
            users: nextUsers,
            del: Array.from(delSet),
            delOrders: Array.from(delOrdSet).slice(-500),
            orders: nextOrders,
            seasonalTheme: preservedSeason && preservedSeason.id ? preservedSeason : null,
            courseMediaConfig: preservedCourseMedia && (preservedCourseMedia.baseUrl !== undefined || preservedCourseMedia.overrides) ? preservedCourseMedia : null,
            progress: next.progress
          };
        };
        if (tdbVaultRes.ok || restfulRes.ok) {
          await mutatePrimaryAndMirrorVaults(buildMergedVault, restfulRes.ok);
        }
        // Không đẩy ồ ạt lên KV — chỉ cập nhật tuần tự user thật sự mới
        for (const u of localNeedPush.slice(0, 3)) {
          await kvPutUserTuple(u);
        }
      }

      // 8. Tự khôi phục phiên đăng nhập bị treo trên iOS Safari khi Cloud vừa tải xong danh sách user
      let sessionRestoredNow = false;
      if (state.currentUser && !state.currentUser.isAdmin) {
        const fresh = state.users.find(x => x.username.toLowerCase() === state.currentUser.username.toLowerCase());
        if (fresh) {
          if (fresh.status === 'banned' || fresh.status === 'locked') logoutUser();
          else state.currentUser = fresh;
        }
      } else if (!state.currentUser) {
        const pendingU = String(state._pendingSessionUsername || localStorage.getItem('tamn_session_user_v1') || (typeof getSessionCookie === 'function' ? getSessionCookie() : '') || '').trim();
        if (pendingU && pendingU !== ADMIN_CRED.username) {
          const foundPending = state.users.find(x => x.username.toLowerCase() === pendingU.toLowerCase());
          if (foundPending) {
            if (foundPending.status === 'active') {
              state.currentUser = foundPending;
              state.sessionUsername = foundPending.username;
              state._pendingSessionUsername = '';
              localStorage.setItem('tamn_session_user_v1', foundPending.username);
              if (typeof setSessionCookie === 'function') setSessionCookie(foundPending.username);
              sessionRestoredNow = true;
            } else {
              state._pendingSessionUsername = '';
              localStorage.removeItem('tamn_session_user_v1');
            }
          } else if (anyRemoteReadOk) {
            state._pendingSessionUsername = '';
          }
        }
      }

      syncTopRankRewards();
      saveJson('tamn_real_users_v1', state.users);
      backupVaultAsync();
      await pullProgressFromCloudForCurrentUser(true);

      if (anyRemoteReadOk) {
        state.cloud.status = 'connected';
        state.cloud.lastSyncAt = new Date().toLocaleTimeString('vi-VN');
        state.cloud.lastError = '';
      } else {
        state.cloud.status = 'error';
        state.cloud.lastError = 'Không kết nối được máy chủ đồng bộ — kiểm tra mạng hoặc bấm Làm mới iOS / gắn Firebase trong Admin → Cloud';
      }
      updateCloudPillUi();

      if (showToast) {
        if (anyRemoteReadOk) {
          notify(`🟢 Đã đồng bộ Đám mây (${hasFb ? 'Firebase + Đa tầng' : 'Cloud v25.7 Đa tầng'})! Hiện có ${state.users.length} tài khoản dùng chung mọi thiết bị.`);
        } else {
          notify(`⚠️ ${state.cloud.lastError}`);
        }
      }
      if (sessionRestoredNow || JSON.stringify(state.users) !== prevJson) {
        const safeFullRenderNavs = new Set(['home', 'leaderboard', 'admin', 'pricing', 'settings']);
        const typingDuel = state.nav === 'duel' && document.activeElement && document.activeElement.id === 'duel-1v1-chat-inp';
        if (safeFullRenderNavs.has(state.nav) || (state.nav === 'duel' && !typingDuel)) render();
        else if (typeof syncChromeUi === 'function') syncChromeUi();
      }
      if (typeof window.syncAvatarsWithCloudV19 === 'function' && (showToast || (opts && opts.forceVault))) {
        window.syncAvatarsWithCloudV19().catch(() => {});
      }
      _lastBgSyncDoneMs = Date.now();
      return anyRemoteReadOk;
    } catch (err) {
      state.cloud.status = 'error';
      state.cloud.lastError = String((err && err.message) || err);
      updateCloudPillUi();
      return false;
    }
  }

  window.syncCloudAll = function (showToast = false, opts = {}) {
    if (!isCloudEnabled()) return Promise.resolve(false);
    const urgent = Boolean(showToast || (opts && (opts.forcePrimary || opts.forceVault || opts.forceKvRoster)));
    if (_v13SyncPromise) {
      if (urgent) {
        _v13SyncFollowUp = {
          showToast: Boolean((_v13SyncFollowUp && _v13SyncFollowUp.showToast) || showToast),
          opts: Object.assign({}, _v13SyncFollowUp && _v13SyncFollowUp.opts, opts)
        };
      }
      return _v13SyncPromise;
    }
    if (!urgent && _lastBgSyncDoneMs > 0 && Date.now() - _lastBgSyncDoneMs < 3500) {
      return Promise.resolve(state.cloud.status === 'connected');
    }
    _v13SyncPromise = runSyncCloudAllInternal(showToast, opts).finally(() => {
      _v13SyncPromise = null;
      if (_v13SyncFollowUp) {
        const next = _v13SyncFollowUp;
        _v13SyncFollowUp = null;
        window.syncCloudAll(next.showToast, next.opts);
      }
    });
    return _v13SyncPromise;
  };

  // Xóa tài khoản đồng bộ trên Firebase + Kho Chính + Restful + Ntfy + MQTT
  window.pushDeleteUserToCloud = async function (accountCode) {
    if (isLocalSandboxHost()) return false;
    const code = String(accountCode || '').toUpperCase();
    const target = state.users.find(x => x.accountCode === code);
    const cfg = getCfg();
    try {
      if (getActiveCloudDbUrl()) {
        await Promise.allSettled([
          fbRequest(`deletedUsers/${safeFbKey(code)}`, 'PUT', true),
          fbRequest(`users/${safeFbKey(code)}`, 'DELETE')
        ]);
      }
      await mutatePrimaryAndMirrorVaults((curVault) => {
        const next = ensureVaultShape(curVault);
        Object.keys(next.users).forEach(uname => {
          if (next.users[uname] && String(next.users[uname].c).toUpperCase() === code) delete next.users[uname];
        });
        next.del = Array.from(new Set([...next.del, code]));
        return next;
      }, true);
      if (cfg.ntfyUserStreamTopic) {
        await fetch(`https://ntfy.sh/${cfg.ntfyUserStreamTopic}`, {
          method: 'POST',
          body: JSON.stringify({ tp: 'del_u13', c: code, u: target && target.username ? target.username : '', ts: Date.now() })
        }).catch(() => {});
      }
      mqttPublishLiveV257({ del: code });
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
    if (Array.isArray(arr)) arr.forEach(c => { if (c) s.add(String(c).trim().toUpperCase()); });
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
    (codes || []).forEach(c => { if (c) delOrdSet.add(String(c).trim().toUpperCase()); });
    window.saveDeletedOrderCodesSetV18(delOrdSet);
    state.orders = (state.orders || []).filter(o => o && o.code && !delOrdSet.has(String(o.code).trim().toUpperCase()));
    saveJson('tamn_orders_v1', state.orders);
    if (typeof backupVaultAsync === 'function') backupVaultAsync();
    return delOrdSet;
  };

  window.purgeDeletedOrdersFromCloud = async function (codes) {
    const delOrdSet = window.markOrderCodesDeletedV18(codes);
    if (isLocalSandboxHost() || !isCloudEnabled()) return true;
    try {
      if (getActiveCloudDbUrl()) {
        await Promise.allSettled([
          ...(codes || []).map(c => fbRequest(`orders/${safeFbKey(c)}`, 'DELETE')),
          fbRequest('delOrders', 'PUT', Array.from(delOrdSet).slice(-500))
        ]);
      }
      await mutatePrimaryAndMirrorVaults((curVault) => {
        const next = ensureVaultShape(curVault);
        const mergedDelOrd = new Set([...delOrdSet, ...next.delOrders.map(x => String(x).toUpperCase())]);
        window.saveDeletedOrderCodesSetV18(mergedDelOrd);
        Object.keys(next.orders).forEach(k => { if (mergedDelOrd.has(String(k).toUpperCase())) delete next.orders[k]; });
        next.delOrders = Array.from(mergedDelOrd).slice(-500);
        return next;
      }, true);
      if (getCfg().realtimePushTopic) {
        fetch(`https://ntfy.sh/${getCfg().realtimePushTopic}`, {
          method: 'POST',
          body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: Date.now(), delOrd: (codes || []).slice(0, 20) })
        }).catch(() => {});
      }
      mqttPublishLiveV257({ delOrd: true });
      return true;
    } catch {
      return false;
    }
  };

  window.pushOrderToCloud = async function (ord) {
    if (isLocalSandboxHost() || !isCloudEnabled() || !ord || !ord.code) return false;
    ord.updatedAt = Number(ord.updatedAt || Date.now());
    try {
      const jobs = [];
      if (getActiveCloudDbUrl()) {
        jobs.push(fbRequest(`orders/${safeFbKey(ord.code)}`, 'PUT', ord).then(() => true).catch(() => false));
      }
      jobs.push(mutatePrimaryAndMirrorVaults((curVault) => {
        const next = ensureVaultShape(curVault);
        next.orders[ord.code] = ord;
        return next;
      }, true).then(r => Boolean(r && (r.textdbOk || r.restfulOk))));
      const res = await Promise.allSettled(jobs);
      if (getCfg().realtimePushTopic) {
        fetch(`https://ntfy.sh/${getCfg().realtimePushTopic}`, {
          method: 'POST',
          body: JSON.stringify({ sender: CLIENT_INSTANCE_ID, ts: Date.now(), ord: ord.code })
        }).catch(() => {});
      }
      mqttPublishLiveV257({ ord: ord.code });
      return res.some(r => r.status === 'fulfilled' && Boolean(r.value));
    } catch {
      return false;
    }
  };

  // -------------------------------------------------------------------------
  // ĐẨY CHỦ ĐỀ MÙA & LỄ ADMIN LÊN ĐỒNG THỜI 6 KÊNH (GỒM MQTT RETAINED <0.3S!)
  // -------------------------------------------------------------------------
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
    const hasFb = Boolean(getActiveCloudDbUrl());
    const tdbSeasonKey = getTextDbSeasonKey();
    const channels = [];

    const [fbRes, tdbSeasonRes, vaultRes, kvRes] = await Promise.allSettled([
      hasFb ? fbRequest('siteConfig/seasonalTheme', 'PUT', payload).then(() => true).catch(() => false) : Promise.resolve(false),
      tdbSeasonKey ? textDbPutJson(tdbSeasonKey, payload, 6500) : Promise.resolve(false),
      mutatePrimaryAndMirrorVaults((curVault) => {
        const next = ensureVaultShape(curVault);
        const prevTs = Number((next.seasonalTheme && next.seasonalTheme.updatedAt) || 0);
        if (payload.updatedAt >= prevTs) next.seasonalTheme = payload;
        return next;
      }, true),
      kvPutSeason(payload)
    ]);

    if (fbRes.status === 'fulfilled' && fbRes.value) channels.push('firebase');
    if (tdbSeasonRes.status === 'fulfilled' && tdbSeasonRes.value) channels.push('textdb_season');
    if (vaultRes.status === 'fulfilled' && vaultRes.value) {
      if (vaultRes.value.textdbOk) channels.push('textdb_vault');
      if (vaultRes.value.restfulOk) channels.push('restful_vault');
    }
    if (kvRes.status === 'fulfilled' && kvRes.value) channels.push('kv');
    if (mqttPublishSeasonRetainedV257(payload)) channels.push('mqtt_retained');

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
    try {
      const jobs = [];
      if (getActiveCloudDbUrl()) {
        jobs.push(fbRequest('siteConfig/courseMediaConfig', 'PUT', payload).then(() => true).catch(() => false));
      }
      jobs.push(mutatePrimaryAndMirrorVaults((curVault) => {
        const next = ensureVaultShape(curVault);
        next.courseMediaConfig = payload;
        return next;
      }, true).then(r => Boolean(r && (r.textdbOk || r.restfulOk))));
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
      const syncedOk = await window.pushSingleUserToCloud(u, { alsoColdBackup: true });
      e.target.reset();
      loginAsUserObj(u);
      notify(syncedOk
        ? `☁️ Đã tạo & đồng bộ tài khoản "${u.username}" (${u.accountCode})! Bạn có thể đăng nhập ngay trên mọi iPhone, Android & Laptop.`
        : `🎉 Đã tạo tài khoản "${u.username}" (${u.accountCode})!`);
    } finally {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
    }
  };

  window.webAccountLogin = async function (e) {
    e.preventDefault();
    showAuthBoxMsg('');
    window.__TAMN_LAST_LOGIN_CLOUD_ERR = false;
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
      window.syncCloudAll(false, { forcePrimary: true });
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
        showAuthBoxMsg('☁️ Đang tải tài khoản từ Đám mây đa thiết bị (Laptop ↔ iPhone)...', false);
        await window.fetchDirectUserFromCloud(rawUser);
        u = findMatchingUser();
        if (!u) {
          const syncOk = await window.syncCloudAll(false, { forcePrimary: true, forceVault: true });
          if (!syncOk && window.__TAMN_LAST_LOGIN_CLOUD_ERR !== false) window.__TAMN_LAST_LOGIN_CLOUD_ERR = true;
          else if (syncOk) window.__TAMN_LAST_LOGIN_CLOUD_ERR = false;
          u = findMatchingUser();
        }
        showAuthBoxMsg('');
      }

      if (!u) {
        const userExistsWrongPw = state.users.some(x =>
          x.username.toLowerCase() === rawUser ||
          (x.accountCode && x.accountCode.toLowerCase() === rawUser)
        );
        if (userExistsWrongPw) {
          window.__TAMN_LAST_LOGIN_CLOUD_ERR = false;
          showAuthBoxMsg(`❌ Mật khẩu chưa đúng cho tài khoản "${rawUser}"! Hãy kiểm tra lại chữ hoa/thường hoặc dấu cách.`);
        } else if (window.__TAMN_LAST_LOGIN_CLOUD_ERR) {
          showAuthBoxMsg('⚠️ Thiết bị tạm thời không kết nối được máy chủ đồng bộ — hãy kiểm tra Wi-Fi/4G rồi thử lại!');
        } else {
          showAuthBoxMsg(`❌ Không tìm thấy tài khoản "${rawUser}" trên Đám mây! Hãy kiểm tra lại tên đăng nhập (hoặc nếu máy kia vừa tạo khi mất mạng, hãy mở lại máy đó 2 giây để đẩy lên mây).`);
        }
        return;
      }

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
    if (!u) u = state.users.find(x => x.username === cleanUser || (x.email && x.email === cleanUser));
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
      }, 1500);
    }
  };

  // Dọn ngay các tài khoản bot đã thu hồi khỏi bộ nhớ đệm cục bộ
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

  // Khởi chạy đồng bộ duy nhất + mở SSE & MQTT WSS + tự nối lại khi mở app trên iOS Safari
  function ensureRealtimeAliveV257() {
    try {
      const deadNtfy = !state.cloud.sse || state.cloud.sse.readyState === 2;
      const deadFb = Boolean(getActiveCloudDbUrl()) && (!state.cloud.fbSse || state.cloud.fbSse.readyState === 2);
      if ((deadNtfy || deadFb) && typeof startRealtimeCloudSse === 'function') {
        startRealtimeCloudSse();
      }
      startMqttSyncV257(false);
    } catch {}
  }

  let _resumeThrottleTm = null;
  function onResumeCloudSyncV257() {
    if (!isCloudEnabled()) return;
    ensureRealtimeAliveV257();
    clearTimeout(_resumeThrottleTm);
    _resumeThrottleTm = setTimeout(() => {
      window.syncCloudAll(false, { forcePrimary: (Date.now() - _lastVaultFetchMs > 60000) });
    }, 180);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') onResumeCloudSyncV257();
  });
  window.addEventListener('pageshow', (ev) => {
    if (ev && ev.persisted) onResumeCloudSyncV257();
  });
  window.addEventListener('online', onResumeCloudSyncV257);
  window.addEventListener('focus', () => {
    if (document.visibilityState === 'visible') onResumeCloudSyncV257();
  });

  if (typeof startCloudAutoSyncLoop === 'function') {
    if (state.cloud && state.cloud.timer) clearInterval(state.cloud.timer);
    window.syncCloudAll(false, { forcePrimary: true });
    if (typeof startRealtimeCloudSse === 'function') startRealtimeCloudSse();
    startMqttSyncV257(false);
    state.cloud.timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        ensureRealtimeAliveV257();
        window.syncCloudAll(false);
      }
    }, Math.max(25000, Number(getCfg().syncIntervalMs) || 30000));
  }
})();
