/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v20.0 — SESSION INTEGRITY & TELEMETRY SYNC
 * ========================================================================== */
(function () {
  'use strict';

  const LK_STORAGE_KEY = '_tamn_si_lk_v20';
  const BF_STORAGE_KEY = '_tamn_si_bf_v20';
  const TRAP_FIELD_NAME = 'org_department_ref';
  const OVERLAY_ID = 'tamn-sys-gate-v20';

  let _lockedInMemory = false;
  let _overlayObserver = null;
  let _lastEnterSpaceMs = 0;

  const bio = {
    pageLoadedAt: Date.now(),
    authOpenedAt: Date.now(),
    firstInputFocusAt: 0,
    trustedKeydowns: 0,
    untrustedEvents: 0,
    untrustedEventTimes: [],
    pasteCount: 0,
    pointerMoves: 0,
    syntheticZeroClicks: 0,
    zeroClickTimes: [],
    lastKeydownAt: 0,
    ikis: [],
    clickTimestamps: [],
    geminiCheckedUsers: new Set()
  };

  function resetFormBio() {
    bio.authOpenedAt = Date.now();
    bio.firstInputFocusAt = 0;
    bio.trustedKeydowns = 0;
    bio.pasteCount = 0;
    bio.lastKeydownAt = 0;
    bio.ikis = [];
  }

  function getAdminUsername() {
    return (typeof ADMIN_CRED === 'object' && ADMIN_CRED && ADMIN_CRED.username)
      ? String(ADMIN_CRED.username).toLowerCase()
      : 'vanhung1155';
  }

  function isCurrentSessionValidAdmin() {
    try {
      if (typeof state === 'object' && state && state.currentUser && state.currentUser.isAdmin === true) {
        return true;
      }
    } catch {}
    return false;
  }

  function readPersistentLock() {
    if (_lockedInMemory) return true;
    try {
      if (localStorage.getItem(LK_STORAGE_KEY)) return true;
    } catch {}
    try {
      if (sessionStorage.getItem(LK_STORAGE_KEY)) return true;
    } catch {}
    try {
      if (typeof document !== 'undefined' && document.cookie && document.cookie.includes(LK_STORAGE_KEY + '=1')) {
        return true;
      }
    } catch {}
    return false;
  }

  function writePersistentLock(code) {
    _lockedInMemory = true;
    const payload = JSON.stringify({ t: Date.now(), c: String(code || 'SI_20') });
    try { localStorage.setItem(LK_STORAGE_KEY, payload); } catch {}
    try { sessionStorage.setItem(LK_STORAGE_KEY, '1'); } catch {}
    try {
      document.cookie = `${LK_STORAGE_KEY}=1; path=/; max-age=2592000; SameSite=Lax`;
    } catch {}
  }

  function loadRecentAuthFailures() {
    try {
      const raw = sessionStorage.getItem(BF_STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      const cutoff = Date.now() - 45000;
      return arr.filter(x => x && Number(x.t) >= cutoff);
    } catch {
      return [];
    }
  }

  function recordAuthFailure(username, passMeta) {
    const list = loadRecentAuthFailures();
    list.push({
      t: Date.now(),
      u: String(username || '').trim().toLowerCase().slice(0, 48),
      aiPw: Boolean(passMeta && (passMeta.matchesLlmMarkov || passMeta.matchesRlhfCliche))
    });
    try {
      sessionStorage.setItem(BF_STORAGE_KEY, JSON.stringify(list.slice(-25)));
    } catch {}
    return list;
  }

  function computeIkiStats() {
    const arr = bio.ikis;
    if (!arr.length) return { count: 0, meanMs: 0, stdMs: 0 };
    const mean = arr.reduce((s, v) => s + v, 0) / arr.length;
    const variance = arr.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / arr.length;
    return {
      count: arr.length,
      meanMs: Math.round(mean * 10) / 10,
      stdMs: Math.round(Math.sqrt(variance) * 10) / 10
    };
  }

  // ---------------------------------------------------------------------------
  // 1. ENVIRONMENT & HEADLESS / CDP / BROWSER-AGENT INSPECTION
  // ---------------------------------------------------------------------------
  function inspectAutomationEnv() {
    const signals = [];
    let score = 0;
    let hardBot = false;

    try {
      if (navigator.webdriver === true) {
        signals.push('nav_webdriver');
        score += 95;
        hardBot = true;
      }
    } catch {}

    try {
      const ua = String(navigator.userAgent || '');
      if (/HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|WebDriver|Cypress|Crawl4AI|BrowserUse|Browser-Use|Skyvern|AutoGPT|LangChain|LlamaIndex|ClaudeBot|GPTBot|PerplexityBot/i.test(ua)) {
        signals.push('automation_ua');
        score += 95;
        hardBot = true;
      }
    } catch {}

    try {
      const globalMarkers = [
        '__playwright', '__pwInitScripts', '__pw_manual',
        '_phantom', 'callPhantom', '__nightmare',
        'domAutomation', 'domAutomationController',
        '_selenium', '__webdriver_evaluate', '__driver_evaluate',
        '__webdriver_script_fn', '__webdriver_unwrapped'
      ];
      for (let i = 0; i < globalMarkers.length; i++) {
        const k = globalMarkers[i];
        if (k in window && window[k] !== undefined && window[k] !== false) {
          signals.push('global_' + k);
          score += 95;
          hardBot = true;
          break;
        }
      }
    } catch {}

    try {
      const winKeys = Object.getOwnPropertyNames(window);
      for (let i = 0; i < winKeys.length; i++) {
        if (/^\$?cdc_[a-zA-Z0-9]+/.test(winKeys[i])) {
          signals.push('cdp_cdc_win');
          score += 95;
          hardBot = true;
          break;
        }
      }
      const docKeys = Object.getOwnPropertyNames(document);
      for (let i = 0; i < docKeys.length; i++) {
        if (/^\$?cdc_[a-zA-Z0-9]+/.test(docKeys[i])) {
          signals.push('cdp_cdc_doc');
          score += 95;
          hardBot = true;
          break;
        }
      }
    } catch {}

    try {
      if (Array.isArray(navigator.languages) && navigator.languages.length === 0) {
        signals.push('empty_languages');
        score += 45;
      }
    } catch {}

    return { score, hardBot, signals };
  }

  // ---------------------------------------------------------------------------
  // 2. LLM USERNAME & PASSWORD GENERATION / GUESSING FORENSICS
  // ---------------------------------------------------------------------------
  const EXPLICIT_AGENT_TOKENS = [
    'playwright', 'puppeteer', 'selenium', 'webdriver', 'cypress',
    'headless', 'phantomjs', 'nightmarejs', 'browseruse', 'browser_use',
    'skyvern', 'crawl4ai', 'autogpt', 'agentgpt', 'babyagi', 'crewai',
    'langchain', 'llamaindex', 'mcp_agent', 'mcp_client',
    'claude_agent', 'claude_bot', 'claude_computer', 'anthropic_bot',
    'openai_bot', 'operator_ai', 'gpt_agent', 'chatgpt_bot', 'gemini_bot',
    'perplexity_bot', 'ai_agent', 'aiagent', 'ai_bot', 'aibot', 'ai_tester',
    'bot_user', 'botaccount', 'automated_user', 'automation_bot',
    'synthetic_user', 'e2e_test', 'e2e_user', 'qa_automation',
    'scraper_bot', 'web_crawler'
  ];

  const RLHF_PERSONA_USER_RE = /^(?:john[_.-]?doe|jane[_.-]?doe|john[_.-]?smith|jane[_.-]?smith|alex[_.-]?smith|alex[_.-]?rivera|alex[_.-]?chen|alex[_.-]?morgan|alex[_.-]?johnson|alice[_.-]?smith|bob[_.-]?smith|bob[_.-]?johnson|lorem[_.-]?ipsum|foo[_.-]?bar)\d{0,6}$/i;
  const RLHF_TEST_USER_RE = /^(?:test[_.-]?user|user[_.-]?test|test[_.-]?account|account[_.-]?test|demo[_.-]?user|sample[_.-]?user|dummy[_.-]?user|temp[_.-]?user|fake[_.-]?user|mock[_.-]?user|example[_.-]?user|default[_.-]?user|trial[_.-]?user|test[_.-]?student|student[_.-]?test|qa[_.-]?tester|qa[_.-]?user)[_.-]?\d{0,6}$/i;
  const RLHF_DISPLAY_NAME_RE = /^(?:john\s+doe|jane\s+doe|test\s+user|demo\s+user|sample\s+user|dummy\s+user|fake\s+user|mock\s+user|automated\s+user|automated\s+tester|qa\s+tester|e2e\s+tester|ai\s+agent|ai\s+assistant|ai\s+user|bot\s+user|system\s+bot|claude\s+agent|gpt\s+agent)$/i;

  const EPOCH_USER_RE = /^(?:user|usr|u|test|tester|acc|account|acct|bot|agent|guest|stu|student|member|client|auto)[_.-]?(?:17\d{8,11}|18\d{8,11}|202[5-9][01]\d[0-3]\d\d{4,6})$/i;
  const HEX_COLLISION_USER_RE = /^(?:user|usr|test|tester|acc|account|bot|agent|auto)[_-](?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{6,16}$/i;
  const UUID_USER_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  const RLHF_PASSWORD_CLICHES = new Set([
    'password123!', 'password123', 'password@123', 'passw0rd!', 'passw0rd123!',
    'p@ssw0rd', 'p@ssw0rd123', 'p@ssword123', 'p@ssw0rd!',
    'test1234!', 'test1234', 'test@1234', 'test@123', 'testing123!', 'testing123',
    'securepass123!', 'secure123!', 'strongpass123!', 'strong123!',
    'welcome123!', 'welcome@123', 'admin123!', 'admin@123', 'admin@1234',
    'qwerty123!', 'qwerty@123', 'secret123!', 'demo1234!', 'demo@123',
    'sample123!', 'user1234!', 'user@123', 'abcd1234!', 'aa123456!',
    'changeme123!', 'temppass123!', 'default123!',
    'playwright123!', 'automation123!', 'claude123!', 'openai123!', 'agent123!', 'bot12345!'
  ]);

  const RLHF_PASSWORD_STRUCT_RE = /^(?:Password|Passw0rd|P@ssw0rd|SecurePass|StrongPass|TestPass|Testing|Welcome|Secret|Default|Sample|Example|Automation|Playwright|Puppeteer|Selenium|Agent|Claude|OpenAI|TempPass|ChangeMe)\d{2,4}[!@#$%^&?]?$/;
  const EXPLICIT_AI_PASS_RE = /(?:playwright|puppeteer|selenium|webdriver|browseruse|skyvern|crawl4ai|claude_?agent|openai_?bot|ai_?agent|automation)/i;

  function charClassOf(ch) {
    if (ch >= 'A' && ch <= 'Z') return 'U';
    if (ch >= 'a' && ch <= 'z') return 'L';
    if (ch >= '0' && ch <= '9') return 'D';
    return 'S';
  }

  function inspectPasswordProfile(rawPass) {
    const p = String(rawPass || '');
    const len = p.length;
    if (!len) {
      return {
        len: 0, classCount: 0, uniqueRatio: 0, classTransitionRatio: 0,
        maxSameClassRun: 0, matchesLlmMarkov: false, matchesRlhfCliche: false,
        matchesExplicitAiPass: false
      };
    }

    let hasU = false, hasL = false, hasD = false, hasS = false;
    const uniq = new Set();
    let transitions = 0;
    let curRun = 1;
    let maxRun = 1;
    let prevCls = '';

    for (let i = 0; i < len; i++) {
      const ch = p[i];
      uniq.add(ch);
      const cls = charClassOf(ch);
      if (cls === 'U') hasU = true;
      else if (cls === 'L') hasL = true;
      else if (cls === 'D') hasD = true;
      else hasS = true;

      if (i > 0) {
        if (cls !== prevCls) {
          transitions++;
          curRun = 1;
        } else {
          curRun++;
          if (curRun > maxRun) maxRun = curRun;
        }
      }
      prevCls = cls;
    }

    const classCount = (hasU ? 1 : 0) + (hasL ? 1 : 0) + (hasD ? 1 : 0) + (hasS ? 1 : 0);
    const uniqueRatio = Math.round((uniq.size / len) * 100) / 100;
    const classTransitionRatio = len > 1 ? Math.round((transitions / (len - 1)) * 100) / 100 : 0;
    const hasAsterisk = p.includes('*');

    // Schneier / Irregular / GitGuardian 2026 LLM "Vibe-Random" Markov Password Signature:
    // 4 character classes, length 10..24, near-zero character reuse, ultra-high class alternation, avoids '*'
    const matchesLlmMarkov = (
      len >= 10 &&
      len <= 24 &&
      classCount === 4 &&
      uniqueRatio >= 0.90 &&
      classTransitionRatio >= 0.80 &&
      maxRun <= 2 &&
      !hasAsterisk
    );

    const matchesRlhfCliche = (
      RLHF_PASSWORD_CLICHES.has(p.toLowerCase()) ||
      RLHF_PASSWORD_STRUCT_RE.test(p)
    );

    const matchesExplicitAiPass = EXPLICIT_AI_PASS_RE.test(p);

    return {
      len,
      classCount,
      uniqueRatio,
      classTransitionRatio,
      maxSameClassRun: maxRun,
      matchesLlmMarkov,
      matchesRlhfCliche,
      matchesExplicitAiPass
    };
  }

  function analyzeCredentialsForensics({ name = '', username = '', pass = '', mode = 'login', trapFilled = false }) {
    const signals = [];
    let score = 0;
    let userSignalScore = 0;
    let passSignalScore = 0;

    const cleanName = String(name || '').trim();
    const lowerName = cleanName.toLowerCase().replace(/\s+/g, ' ');
    const cleanUser = String(username || '').trim().toLowerCase();
    const localPart = cleanUser.includes('@') ? cleanUser.split('@')[0] : cleanUser;

    if (trapFilled) {
      signals.push('honeypot_trap_filled');
      score += 100;
    }

    // 1. Explicit AI / Automation handles in username or display name
    for (let i = 0; i < EXPLICIT_AGENT_TOKENS.length; i++) {
      const tok = EXPLICIT_AGENT_TOKENS[i];
      if (cleanUser.includes(tok) || lowerName.replace(/\s+/g, '_').includes(tok)) {
        signals.push('explicit_ai_handle:' + tok);
        userSignalScore = Math.max(userSignalScore, 92);
        score += 92;
        break;
      }
    }

    // 2. LLM RLHF persona & test account clichés
    if (RLHF_PERSONA_USER_RE.test(localPart)) {
      signals.push('rlhf_persona_username');
      userSignalScore = Math.max(userSignalScore, 58);
      score += 58;
    }
    if (RLHF_TEST_USER_RE.test(localPart)) {
      signals.push('rlhf_test_username');
      userSignalScore = Math.max(userSignalScore, 64);
      score += 64;
    }
    if (cleanName && RLHF_DISPLAY_NAME_RE.test(lowerName)) {
      signals.push('rlhf_display_name');
      userSignalScore = Math.max(userSignalScore, 50);
      score += 48;
    }

    // 3. Algorithmic timestamp / hex / UUID collision-avoidance handles
    if (EPOCH_USER_RE.test(localPart)) {
      signals.push('epoch_timestamp_username');
      userSignalScore = Math.max(userSignalScore, 85);
      score += 85;
    } else if (HEX_COLLISION_USER_RE.test(localPart) || UUID_USER_RE.test(localPart)) {
      signals.push('hex_or_uuid_username');
      userSignalScore = Math.max(userSignalScore, 85);
      score += 85;
    }

    // 4. Password Forensics
    const pwMeta = inspectPasswordProfile(pass);
    if (pwMeta.matchesExplicitAiPass) {
      signals.push('explicit_ai_password');
      passSignalScore = Math.max(passSignalScore, 95);
      score += 95;
    }
    if (pwMeta.matchesLlmMarkov) {
      signals.push('llm_markov_4class_password');
      const markovPts = bio.pasteCount === 0 ? 85 : 62;
      passSignalScore = Math.max(passSignalScore, markovPts);
      score += markovPts;
    }
    if (pwMeta.matchesRlhfCliche) {
      signals.push('rlhf_cliche_password');
      passSignalScore = Math.max(passSignalScore, 54);
      score += 54;
    }

    // Synergy: AI-flavored username/name + AI-flavored password => immediate certainty
    if (userSignalScore >= 45 && passSignalScore >= 50) {
      signals.push('ai_username_and_password_synergy');
      score = Math.max(score, 96);
    }

    // Privileged account guessing with AI cliche / Markov password
    const privilegedHandles = new Set(['admin', 'administrator', 'root', 'system', 'superuser', 'owner', getAdminUsername(), 'admin-0001']);
    if (mode === 'login' && privilegedHandles.has(cleanUser) && passSignalScore >= 50) {
      signals.push('privileged_handle_ai_password_guess');
      score = Math.max(score, 96);
    }

    // 5. Behavioral & DOM Biometrics
    const env = inspectAutomationEnv();
    if (env.score > 0) {
      score += env.score;
      signals.push(...env.signals);
    }

    const ikiStats = computeIkiStats();
    if (ikiStats.count >= 8 && ikiStats.stdMs < 2.3 && ikiStats.meanMs < 45) {
      signals.push('robotic_keystroke_cadence');
      score += 82;
    }

    if (bio.untrustedEvents >= 2) {
      signals.push('untrusted_dom_events');
      score += 85;
    }

    const now = Date.now();
    const fillMs = Math.max(0, now - (bio.firstInputFocusAt || bio.authOpenedAt || bio.pageLoadedAt));
    const totalChars = cleanName.length + cleanUser.length + String(pass || '').length;

    // Programmatic 4-field registration value injection (0 keydowns + 0 pastes)
    if (mode === 'register' && totalChars >= 14 && bio.trustedKeydowns === 0 && bio.pasteCount === 0) {
      if (fillMs < 1200 || bio.pointerMoves === 0 || userSignalScore > 0 || passSignalScore > 0) {
        signals.push('zero_keystroke_programmatic_signup');
        score += 86;
      } else {
        signals.push('zero_keystroke_signup_suspect');
        score += 35;
      }
    }

    // Rolling credential-guessing check
    const recentFailures = loadRecentAuthFailures();
    const distinctFailedUsers = new Set(recentFailures.map(x => x.u).filter(Boolean));
    if (recentFailures.length >= 4 || distinctFailedUsers.size >= 3) {
      signals.push('credential_guessing_burst');
      score += 100;
    }

    return {
      mode,
      name: cleanName,
      username: cleanUser,
      pwMeta,
      ikiStats,
      trustedKeydowns: bio.trustedKeydowns,
      pasteCount: bio.pasteCount,
      pointerMoves: bio.pointerMoves,
      untrustedEvents: bio.untrustedEvents,
      fillMs,
      failedLogins45s: recentFailures.length,
      distinctUsersProbed45s: distinctFailedUsers.size,
      webdriver: Boolean(navigator.webdriver),
      score: Math.min(100, score),
      signals
    };
  }

  // ---------------------------------------------------------------------------
  // 3. GOOGLE GEMINI AI-VS-AI FORENSIC DETECTOR
  // ---------------------------------------------------------------------------
  async function verifyWithGeminiJudge(report, targetUserObj, fallbackUsername) {
    try {
      if (typeof window.callGoogleHydrogenAi !== 'function') return null;
      if (typeof window.getActiveGeminiApiKey === 'function' && !window.getActiveGeminiApiKey()) {
        return null;
      }

      const targetHandle = String((targetUserObj && targetUserObj.username) || fallbackUsername || report.username || '').trim().toLowerCase();
      if (targetHandle === getAdminUsername()) return null;

      const telemetryPayload = {
        eventMode: report.mode,
        displayName: report.name || (targetUserObj && targetUserObj.name) || '',
        username: targetHandle,
        passwordStructure: report.pwMeta,
        biometrics: {
          trustedKeydowns: report.trustedKeydowns,
          interKeystrokeMeanMs: report.ikiStats.meanMs,
          interKeystrokeStdMs: report.ikiStats.stdMs,
          pasteCount: report.pasteCount,
          pointerMoves: report.pointerMoves,
          untrustedDomEvents: report.untrustedEvents,
          formFillDurationMs: report.fillMs,
          failedLoginsRecent: report.failedLogins45s,
          webdriverFlag: report.webdriver
        },
        preScreenScore: report.score,
        preScreenSignals: report.signals
      };

      const prompt = [
        'You are a cybersecurity AI-vs-AI detector protecting a Vietnamese English-learning web app (Tieng Anh Moi Ngay).',
        'Determine whether this account/session is operated or generated by ANOTHER AI / LLM agent / automated browser bot (e.g., GPT Operator, Claude Computer Use, Browser-Use, Playwright/Puppeteer MCP, Skyvern, or LLM-generated fake persona/credentials) versus a real human student.',
        'Key forensic rules:',
        '1. Real Vietnamese learners use natural names/handles (e.g. Minh Anh, nguyenvanhung, baochau2009, linhchi) and either type with human variance (interKeystrokeStdMs > 8ms) or autofill saved login.',
        '2. AI agents frequently invent English placeholder/synthetic personas (John Doe, Jane Doe, Alex Rivera, Emily Clark, Test User), bot/tool tokens, timestamp/hex usernames (user_17..., test_a1b2c3), Markov 4-class non-repeating alternating passwords (uniqueRatio >= 0.90 & classTransitionRatio >= 0.80), or RLHF cliches (Password123!, Test@1234, Welcome99!), or fill multi-field registration with 0 keydowns & 0 pastes, or brute-force credentials.',
        'Return STRICT JSON ONLY: {"isAi": boolean, "confidence": number (0-100), "aiFamily": string, "reason": string}.',
        'Telemetry JSON:',
        JSON.stringify(telemetryPayload)
      ].join('\n');

      const res = await window.callGoogleHydrogenAi(prompt, {
        jsonMode: true,
        temperature: 0.05,
        maxTokens: 200,
        timeoutMs: 6500
      });
      if (!res || !res.text) return null;

      const cleanJson = String(res.text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const parsed = JSON.parse(cleanJson);
      if (parsed && parsed.isAi === true && Number(parsed.confidence) >= 75) {
        executeInstantLockdown(targetUserObj || targetHandle, 'GEMINI_AI_VERDICT');
        return parsed;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------------------
  // 4. INSTANT ACCOUNT + SESSION + BROWSER LOCKDOWN (STEALTH)
  // ---------------------------------------------------------------------------
  function mountLockdownScreen() {
    if (typeof document === 'undefined' || !document.documentElement) return;

    try {
      const authModal = document.getElementById('auth-modal');
      if (authModal) authModal.classList.add('hidden');
      const viewRoot = document.getElementById('view');
      if (viewRoot) viewRoot.innerHTML = '';
      const appRoot = document.getElementById('app');
      if (appRoot) appRoot.innerHTML = '';
    } catch {}

    let gate = document.getElementById(OVERLAY_ID);
    if (!gate) {
      gate = document.createElement('div');
      gate.id = OVERLAY_ID;
      gate.setAttribute('role', 'alertdialog');
      gate.setAttribute('aria-modal', 'true');
      gate.style.cssText = [
        'position:fixed !important',
        'inset:0 !important',
        'z-index:2147483647 !important',
        'background:radial-gradient(circle at 50% 25%, #0f172a 0%, #020617 75%) !important',
        'color:#f8fafc !important',
        'display:flex !important',
        'align-items:center !important',
        'justify-content:center !important',
        'padding:24px !important',
        'font-family:system-ui,-apple-system,sans-serif !important',
        'user-select:none !important',
        'pointer-events:all !important'
      ].join(';');

      gate.innerHTML = `
        <div style="max-width:440px;width:100%;background:rgba(15,23,42,0.92);border:1px solid rgba(244,63,94,0.45);border-radius:24px;padding:28px 24px;text-align:center;box-shadow:0 25px 60px rgba(0,0,0,0.65);">
          <div style="width:60px;height:60px;margin:0 auto 14px;border-radius:9999px;background:rgba(244,63,94,0.16);border:1px solid rgba(244,63,94,0.45);display:flex;align-items:center;justify-content:center;font-size:28px;">🔒</div>
          <h1 style="margin:0 0 8px;font-size:19px;font-weight:800;color:#fff;letter-spacing:-0.01em;">Truy Cập Đã Bị Khóa Ngay Lập Tức</h1>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#cbd5e1;">
            Hệ thống bảo mật đã phát hiện hoạt động truy cập không hợp lệ và tự động khóa phiên cùng tài khoản liên quan để bảo vệ nền tảng.
          </p>
          <div style="padding:10px 14px;border-radius:14px;background:rgba(2,6,23,0.75);border:1px solid rgba(148,163,184,0.2);font-size:12px;color:#94a3b8;">
            Nếu bạn là học viên thật cần mở khóa, vui lòng liên hệ Quản trị viên qua Zalo <strong style="color:#38bdf8;">0779176786</strong>.
          </div>
        </div>
      `;
      (document.body || document.documentElement).appendChild(gate);
    }

    if (!_overlayObserver && typeof MutationObserver === 'function') {
      _overlayObserver = new MutationObserver(() => {
        if (_lockedInMemory && !document.getElementById(OVERLAY_ID)) {
          mountLockdownScreen();
        }
      });
      _overlayObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
  }

  function resolveOrCreateLockedAccount(target, pendingCreds) {
    try {
      if (typeof state !== 'object' || !state || !Array.isArray(state.users)) return null;
      const adminUser = getAdminUsername();

      let u = null;
      if (target && typeof target === 'object' && target.username) {
        if (target.isAdmin || String(target.username).toLowerCase() === adminUser) return null;
        u = target;
      } else if (typeof target === 'string' && target.trim()) {
        const key = target.trim().toLowerCase();
        if (key === adminUser || key === 'admin-0001') return null;
        u = state.users.find(x =>
          x.username.toLowerCase() === key ||
          (x.accountCode && x.accountCode.toLowerCase() === key) ||
          (x.email && x.email.toLowerCase() === key)
        ) || null;
      } else if (state.currentUser && !state.currentUser.isAdmin) {
        u = state.currentUser;
      }

      // If AI attempted to register a brand-new synthetic username, reserve & lock that username immediately
      if (!u && pendingCreds && pendingCreds.mode === 'register' && pendingCreds.username) {
        const cleanU = String(pendingCreds.username).trim().toLowerCase();
        if (cleanU.length >= 3 && cleanU !== adminUser && typeof createRealUserRecord === 'function') {
          u = createRealUserRecord({
            name: pendingCreds.name || cleanU,
            username: cleanU,
            email: '',
            phone: '',
            pass: pendingCreds.pass || ('lk_' + Date.now()),
            provider: 'Tài khoản Web'
          });
        }
      }

      if (u && !u.isAdmin && String(u.username).toLowerCase() !== adminUser) {
        u.status = 'locked';
        u.planTier = 'free';
        u.basePlanTier = 'free';
        u.adminGrantedPlan = null;
        u.ultraFromTop = false;
        u.topRank = 0;
        u.updatedAt = Date.now() + 50;
        if (typeof saveUsers === 'function') saveUsers();
        if (typeof window.pushSingleUserToCloud === 'function') {
          window.pushSingleUserToCloud(u, { alsoColdBackup: true }).catch(() => {});
        }
        if (typeof backupVaultAsync === 'function') {
          try { backupVaultAsync(); } catch {}
        }
      }
      return u;
    } catch {
      return null;
    }
  }

  function executeInstantLockdown(targetUserOrHandle, code, pendingCreds) {
    if (isCurrentSessionValidAdmin()) return;

    resolveOrCreateLockedAccount(targetUserOrHandle, pendingCreds);
    writePersistentLock(code);

    try {
      if (typeof state === 'object' && state) {
        state.currentUser = null;
        state.sessionUsername = '';
      }
      localStorage.removeItem('tamn_session_user_v1');
      if (typeof setSessionCookie === 'function') setSessionCookie('');
      if (typeof cleanup === 'function') cleanup();
    } catch {}

    mountLockdownScreen();
  }

  // ---------------------------------------------------------------------------
  // 5. STEALTH HONEYPOT TRAPS & PASSIVE BIOMETRIC LISTENERS
  // ---------------------------------------------------------------------------
  function readTrapTriggered(formEl) {
    try {
      const root = formEl || document;
      const traps = root.querySelectorAll(`input[name="${TRAP_FIELD_NAME}"]`);
      for (let i = 0; i < traps.length; i++) {
        if (String(traps[i].value || '').trim().length > 0) return true;
      }
    } catch {}
    return false;
  }

  function ensureStealthTraps() {
    const formIds = ['web-register-form', 'web-login-form', 'social-quick-form'];
    formIds.forEach(fid => {
      const f = document.getElementById(fid);
      if (!f || f.querySelector(`input[name="${TRAP_FIELD_NAME}"]`)) return;
      if (getComputedStyle(f).position === 'static') {
        f.style.position = 'relative';
      }
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.name = TRAP_FIELD_NAME;
      inp.tabIndex = -1;
      inp.autocomplete = 'off';
      inp.setAttribute('aria-hidden', 'true');
      inp.setAttribute('data-lpignore', 'true');
      inp.setAttribute('data-1p-ignore', 'true');
      inp.setAttribute('data-bwignore', 'true');
      inp.style.cssText = 'position:absolute !important;left:-9999px !important;top:-9999px !important;width:1px !important;height:1px !important;opacity:0 !important;pointer-events:none !important;';
      const onTrapMutate = () => {
        if (String(inp.value || '').trim().length > 0) {
          const guessUser = document.getElementById('wr-user')?.value || document.getElementById('wl-user')?.value || document.getElementById('sq-email')?.value || '';
          executeInstantLockdown(guessUser, 'TRAP_INPUT');
        }
      };
      inp.addEventListener('input', onTrapMutate);
      inp.addEventListener('change', onTrapMutate);
      f.insertBefore(inp, f.firstChild);
    });
  }

  function bindPassiveListeners() {
    const blockWhenLocked = (e) => {
      if (!_lockedInMemory) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    window.addEventListener('submit', blockWhenLocked, true);
    window.addEventListener('click', blockWhenLocked, true);
    window.addEventListener('keydown', blockWhenLocked, true);

    document.addEventListener('focusin', (e) => {
      if (!bio.firstInputFocusAt && e.target && e.target.tagName === 'INPUT') {
        bio.firstInputFocusAt = Date.now();
      }
    }, true);

    const isBenignSyntheticClick = (e) => {
      const tgt = e && e.target;
      if (!tgt || !tgt.tagName) return false;
      const tag = tgt.tagName.toUpperCase();
      if (tag === 'A' && tgt.hasAttribute('download')) return true;
      if (tag === 'INPUT') {
        const tp = String(tgt.type || '').toLowerCase();
        if (tp === 'checkbox' || tp === 'radio' || tp === 'file') return true;
      }
      return false;
    };

    const recordUntrustedBurst = (now, code) => {
      bio.untrustedEvents++;
      bio.untrustedEventTimes.push(now);
      while (bio.untrustedEventTimes.length && now - bio.untrustedEventTimes[0] > 8000) {
        bio.untrustedEventTimes.shift();
      }
      if (bio.untrustedEventTimes.length >= 6) {
        executeInstantLockdown(null, code);
        return true;
      }
      return false;
    };

    document.addEventListener('keydown', (e) => {
      if (_lockedInMemory) return;
      const now = Date.now();
      if (e.key === 'Enter' || e.key === ' ') {
        _lastEnterSpaceMs = now;
      }
      if (!e.isTrusted) {
        recordUntrustedBurst(now, 'UNTRUSTED_KEY_STREAM');
        return;
      }
      bio.trustedKeydowns++;
      const tag = e.target && e.target.tagName;
      if ((tag === 'INPUT' || tag === 'TEXTAREA') && e.key && e.key.length === 1) {
        if (bio.lastKeydownAt > 0) {
          const dt = now - bio.lastKeydownAt;
          if (dt >= 0 && dt < 2500) {
            bio.ikis.push(dt);
            if (bio.ikis.length > 40) bio.ikis.shift();
          }
        }
        bio.lastKeydownAt = now;
      }
    }, true);

    document.addEventListener('input', (e) => {
      if (_lockedInMemory) return;
      if (!e.isTrusted) return;
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        bio.trustedKeydowns++;
      }
    }, true);

    document.addEventListener('paste', (e) => {
      if (e.isTrusted) bio.pasteCount++;
    }, true);

    document.addEventListener('pointermove', (e) => {
      if (e.isTrusted && bio.pointerMoves < 500) bio.pointerMoves++;
    }, { capture: true, passive: true });

    document.addEventListener('touchstart', (e) => {
      if (e.isTrusted && bio.pointerMoves < 500) bio.pointerMoves++;
    }, { capture: true, passive: true });

    document.addEventListener('click', (e) => {
      if (_lockedInMemory) return;
      if (isBenignSyntheticClick(e)) return;
      const now = Date.now();
      if (!e.isTrusted) {
        if (recordUntrustedBurst(now, 'UNTRUSTED_CLICK_STREAM')) return;
      } else if (
        e.detail === 0 &&
        e.clientX === 0 &&
        e.clientY === 0 &&
        e.screenX === 0 &&
        e.screenY === 0 &&
        (now - _lastEnterSpaceMs > 300)
      ) {
        bio.syntheticZeroClicks++;
        bio.zeroClickTimes.push(now);
        while (bio.zeroClickTimes.length && now - bio.zeroClickTimes[0] > 8000) {
          bio.zeroClickTimes.shift();
        }
        if (bio.zeroClickTimes.length >= 7) {
          executeInstantLockdown(null, 'SYNTHETIC_CLICK_BURST');
          return;
        }
      }

      bio.clickTimestamps.push(now);
      while (bio.clickTimestamps.length && now - bio.clickTimestamps[0] > 2000) {
        bio.clickTimestamps.shift();
      }
      if (bio.clickTimestamps.length >= 20) {
        executeInstantLockdown(null, 'SUPERHUMAN_CLICK_RATE');
      }
    }, true);
  }

  // ---------------------------------------------------------------------------
  // 6. AUTHENTICATION & NAVIGATION INTERCEPTORS
  // ---------------------------------------------------------------------------
  function installAuthInterceptors() {
    if (typeof window.openAuth === 'function') {
      const _origOpenAuth = window.openAuth;
      window.openAuth = function (tab) {
        if (readPersistentLock() && !isCurrentSessionValidAdmin()) {
          mountLockdownScreen();
          return;
        }
        const env = inspectAutomationEnv();
        if (env.hardBot && !isCurrentSessionValidAdmin()) {
          executeInstantLockdown(null, 'ENV_BOT_OPEN_AUTH');
          return;
        }
        resetFormBio();
        ensureStealthTraps();
        return _origOpenAuth.apply(this, arguments);
      };
    }

    if (typeof window.switchWebAuthTab === 'function') {
      const _origSwitchTab = window.switchWebAuthTab;
      window.switchWebAuthTab = function (tab) {
        resetFormBio();
        ensureStealthTraps();
        return _origSwitchTab.apply(this, arguments);
      };
    }

    if (typeof window.openSocialQuickForm === 'function') {
      const _origSocialOpen = window.openSocialQuickForm;
      window.openSocialQuickForm = function (prov) {
        resetFormBio();
        ensureStealthTraps();
        return _origSocialOpen.apply(this, arguments);
      };
    }

    // Wrap Registration
    if (typeof window.webAccountRegister === 'function') {
      const _origRegister = window.webAccountRegister;
      window.webAccountRegister = async function (e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (readPersistentLock() && !isCurrentSessionValidAdmin()) {
          mountLockdownScreen();
          return;
        }

        const name = (document.getElementById('wr-name')?.value || '').trim();
        const username = (document.getElementById('wr-user')?.value || '').trim().toLowerCase();
        const passRaw = document.getElementById('wr-pass')?.value || '';
        const pass = passRaw.trim() || passRaw;
        const trapFilled = readTrapTriggered(document.getElementById('web-register-form'));

        const report = analyzeCredentialsForensics({
          name,
          username,
          pass,
          mode: 'register',
          trapFilled
        });

        if (report.score >= 80) {
          executeInstantLockdown(username, 'AI_SIGNUP_DETECTED', { mode: 'register', name, username, pass });
          return;
        }

        await _origRegister.call(this, e);

        // Post-signup Gemini AI-vs-AI audit only when heuristic anomaly score >= 25
        const createdUser = (typeof state === 'object' && state && Array.isArray(state.users))
          ? state.users.find(u => u.username.toLowerCase() === username)
          : null;
        if (createdUser && report.score >= 25 && !bio.geminiCheckedUsers.has(createdUser.username)) {
          bio.geminiCheckedUsers.add(createdUser.username);
          verifyWithGeminiJudge(report, createdUser, username);
        }
      };
    }

    // Wrap Login
    if (typeof window.webAccountLogin === 'function') {
      const _origLogin = window.webAccountLogin;
      window.webAccountLogin = async function (e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();

        const rawUser = (document.getElementById('wl-user')?.value || '').trim().toLowerCase();
        const pass = document.getElementById('wl-pass')?.value || '';
        const adminUser = getAdminUsername();

        // Valid Admin credentials bypass lock so owner always retains full control
        const isValidAdminLogin = (
          rawUser === adminUser &&
          typeof ADMIN_CRED === 'object' &&
          ADMIN_CRED &&
          (pass === ADMIN_CRED.pass || pass.trim() === ADMIN_CRED.pass)
        );
        if (isValidAdminLogin) {
          return _origLogin.call(this, e);
        }

        if (readPersistentLock()) {
          mountLockdownScreen();
          return;
        }

        const trapFilled = readTrapTriggered(document.getElementById('web-login-form'));
        const report = analyzeCredentialsForensics({
          name: '',
          username: rawUser,
          pass,
          mode: 'login',
          trapFilled
        });

        if (report.score >= 80) {
          executeInstantLockdown(rawUser, 'AI_LOGIN_DETECTED');
          return;
        }

        const prevUser = (typeof state === 'object' && state) ? state.currentUser : null;
        await _origLogin.call(this, e);
        const afterUser = (typeof state === 'object' && state) ? state.currentUser : null;

        // Detect failed login -> update brute-force & AI password guessing tracker
        if (!afterUser || afterUser === prevUser) {
          if (rawUser && pass) {
            const failures = recordAuthFailure(rawUser, report.pwMeta);
            const distinctUsers = new Set(failures.map(f => f.u).filter(Boolean));
            const adminFails = failures.filter(f => f.u === adminUser || f.u === 'admin' || f.u === 'root');
            if (
              failures.length >= 4 ||
              distinctUsers.size >= 3 ||
              adminFails.length >= 3 ||
              (adminFails.length >= 2 && report.pwMeta.matchesRlhfCliche)
            ) {
              executeInstantLockdown(rawUser, 'AI_CREDENTIAL_GUESSING');
              return;
            }
            if (report.score >= 22 || failures.length >= 2) {
              verifyWithGeminiJudge({ ...report, failedLogins45s: failures.length }, null, rawUser);
            }
          }
          return;
        }

        // Successful login with moderate anomaly -> verify with Gemini AI-vs-AI judge
        if (afterUser && !afterUser.isAdmin && (report.score >= 18 || !bio.geminiCheckedUsers.has(afterUser.username))) {
          if (report.score >= 18) {
            bio.geminiCheckedUsers.add(afterUser.username);
            verifyWithGeminiJudge(report, afterUser, rawUser);
          }
        }
      };
    }

    // Wrap Social Quick Login
    if (typeof window.submitSocialQuickLogin === 'function') {
      const _origSocialSubmit = window.submitSocialQuickLogin;
      window.submitSocialQuickLogin = async function (e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (readPersistentLock() && !isCurrentSessionValidAdmin()) {
          mountLockdownScreen();
          return;
        }

        const name = (document.getElementById('sq-name')?.value || '').trim();
        const handle = (document.getElementById('sq-email')?.value || '').trim().toLowerCase();
        const trapFilled = readTrapTriggered(document.getElementById('social-quick-form'));

        const report = analyzeCredentialsForensics({
          name,
          username: handle || name.toLowerCase().replace(/[^a-z0-9]/g, ''),
          pass: '',
          mode: 'social',
          trapFilled
        });

        if (report.score >= 80) {
          executeInstantLockdown(handle || name, 'AI_SOCIAL_DETECTED');
          return;
        }

        await _origSocialSubmit.call(this, e);
        const cur = (typeof state === 'object' && state) ? state.currentUser : null;
        if (cur && !cur.isAdmin && !bio.geminiCheckedUsers.has(cur.username)) {
          bio.geminiCheckedUsers.add(cur.username);
          verifyWithGeminiJudge(report, cur, cur.username);
        }
      };
    }

    // Guard route navigation as well
    if (typeof window.go === 'function') {
      const _origGo = window.go;
      window.go = function (nav) {
        if (readPersistentLock() && !isCurrentSessionValidAdmin()) {
          mountLockdownScreen();
          return;
        }
        const env = inspectAutomationEnv();
        if (env.hardBot && !isCurrentSessionValidAdmin()) {
          executeInstantLockdown((typeof state === 'object' && state && state.currentUser) || null, 'ENV_BOT_NAV');
          return;
        }
        return _origGo.apply(this, arguments);
      };
    }
  }

  // ---------------------------------------------------------------------------
  // 7. BOOTSTRAP (SILENT)
  // ---------------------------------------------------------------------------
  function bootIntegrityModule() {
    ensureStealthTraps();
    bindPassiveListeners();
    installAuthInterceptors();

    if (readPersistentLock() && !isCurrentSessionValidAdmin()) {
      executeInstantLockdown(null, 'PERSISTED_LOCK');
      return;
    }

    // Immediate AI web-access check on page entry
    setTimeout(() => {
      if (isCurrentSessionValidAdmin()) return;
      const env = inspectAutomationEnv();
      if (env.hardBot) {
        executeInstantLockdown((typeof state === 'object' && state && state.currentUser) || null, 'ENV_BOT_BOOT');
      }
    }, 35);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootIntegrityModule, { once: true });
  } else {
    bootIntegrityModule();
  }
})();
