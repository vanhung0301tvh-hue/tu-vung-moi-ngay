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
      if (Object.prototype.hasOwnProperty.call(navigator, 'webdriver')) {
        signals.push('spoofed_webdriver_ownprop');
        score += 95;
        hardBot = true;
      }
      const navProto = window.Navigator && window.Navigator.prototype;
      const wdDesc = navProto ? Object.getOwnPropertyDescriptor(navProto, 'webdriver') : null;
      if ('webdriver' in navigator && wdDesc) {
        const getterNative = typeof wdDesc.get === 'function' && /\[native code\]/.test(Function.prototype.toString.call(wdDesc.get));
        if (!getterNative || typeof navigator.webdriver === 'undefined') {
          signals.push('spoofed_webdriver_proto');
          score += 95;
          hardBot = true;
        }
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
      if (typeof window.outerWidth === 'number' && window.outerWidth === 0 && window.outerHeight === 0) {
        signals.push('headless_zero_outer_dims');
        score += 60;
      }
      if (Array.isArray(navigator.languages) && navigator.languages.length === 0) {
        signals.push('empty_languages');
        score += 45;
      }
      if (navigator.mediaDevices) {
        if (window.MediaDevices && !(navigator.mediaDevices instanceof window.MediaDevices)) {
          signals.push('spoofed_mediadevices_obj');
          score += 95;
          hardBot = true;
        } else {
          const proto = window.MediaDevices && window.MediaDevices.prototype;
          const protoGum = (proto && proto.getUserMedia) || Object.getPrototypeOf(navigator.mediaDevices)?.getUserMedia;
          if (typeof protoGum === 'function' && !/\[native code\]/.test(Function.prototype.toString.call(protoGum))) {
            signals.push('spoofed_proto_gum');
            score += 95;
            hardBot = true;
          }
        }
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
  const CONSONANT_SUFFIX_RE = /[_.-][bcdfghjklmnpqrstvwxz]{4,8}$/i;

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

    // 3. Algorithmic timestamp / hex / UUID / random consonant-cluster collision-avoidance handles
    if (EPOCH_USER_RE.test(localPart)) {
      signals.push('epoch_timestamp_username');
      userSignalScore = Math.max(userSignalScore, 85);
      score += 85;
    } else if (HEX_COLLISION_USER_RE.test(localPart) || UUID_USER_RE.test(localPart)) {
      signals.push('hex_or_uuid_username');
      userSignalScore = Math.max(userSignalScore, 85);
      score += 85;
    } else if (CONSONANT_SUFFIX_RE.test(localPart)) {
      signals.push('random_consonant_suffix');
      userSignalScore = Math.max(userSignalScore, 82);
      score += 82;
    }

    // Batch clone signup heuristic (multiple accounts sharing same password + name or user stem)
    if (mode === 'register' && pass && typeof state === 'object' && state && Array.isArray(state.users)) {
      const userStem = localPart.replace(/[_.\-0-9]+$/g, '').slice(0, 7);
      let cloneHits = 0;
      for (let i = 0; i < state.users.length; i++) {
        const u = state.users[i];
        if (!u || u.isAdmin) continue;
        if (String(u.password || '') !== String(pass)) continue;
        const uNameLow = String(u.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const uStem = String(u.username || '').trim().toLowerCase().replace(/[_.\-0-9]+$/g, '').slice(0, 7);
        if ((lowerName && uNameLow === lowerName) || (userStem.length >= 5 && uStem === userStem)) {
          cloneHits++;
        }
      }
      if (cloneHits >= 2) {
        signals.push('batch_clone_signup');
        score += 88;
      }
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
      const hasCorroboratingAiSignal = userSignalScore >= 40;
      const markovPts = hasCorroboratingAiSignal ? 50 : (bio.trustedKeydowns >= 4 ? 18 : 28);
      if (hasCorroboratingAiSignal) {
        passSignalScore = Math.max(passSignalScore, markovPts);
      }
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
    if (ikiStats.count >= 10 && ((ikiStats.meanMs < 38 && ikiStats.stdMs < 12) || ikiStats.stdMs < 3.5)) {
      signals.push('robotic_keystroke_cadence');
      score += 85;
    }

    if (bio.untrustedEvents >= 2) {
      signals.push('untrusted_dom_events');
      score += 85;
    }

    const now = Date.now();
    const fillMs = Math.max(0, now - (bio.firstInputFocusAt || bio.authOpenedAt || bio.pageLoadedAt));
    const totalChars = cleanName.length + cleanUser.length + String(pass || '').length;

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
  // 3B. STEALTH CAMERA FACE & LIVENESS ENGINE (HIDDEN — ZERO EXPOSED API/UI)
  // ---------------------------------------------------------------------------
  const _signupPermits = new Map();
  let _faceDetectorPromise = null;
  let _loadedFaceDetector = null;
  let _faceDetectorFailAt = 0;
  let _camNoFaceStreak = 0;
  let _lastCamFailAt = 0;
  let _regBusy = false;

  const VIRTUAL_FAKE_CAM_RE = /\bfake[_\s-]*device(?:[_\s-]*\d+)?\b|\b(?:fake\s*video|v4l2loopback|vivid|obs\s*virtual|manycam|splitcam|snap\s*camera|camtwist|virtual\s*cam|dummy\s*video|headless)\b|\.y4m\b|\.mjpeg\b/i;

  function prewarmHiddenFaceDetector() {
    if (_loadedFaceDetector) return Promise.resolve(_loadedFaceDetector);
    const now = Date.now();
    if (_faceDetectorPromise) return _faceDetectorPromise;
    if (_faceDetectorFailAt && now - _faceDetectorFailAt < 15000) return Promise.resolve(null);

    const loadTask = (async () => {
      try {
        const mod = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
        const FilesetResolver = mod.FilesetResolver;
        const FaceDetector = mod.FaceDetector;
        if (!FilesetResolver || !FaceDetector) return null;
        const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
        const detector = await FaceDetector.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
            delegate: 'CPU'
          },
          runningMode: 'IMAGE',
          minDetectionConfidence: 0.50
        });
        return detector;
      } catch {
        _faceDetectorFailAt = Date.now();
        _faceDetectorPromise = null;
        return null;
      }
    })();

    loadTask.then(d => {
      if (d) {
        _loadedFaceDetector = d;
      } else {
        _faceDetectorPromise = null;
      }
    }).catch(() => {
      _faceDetectorPromise = null;
    });

    const raced = Promise.race([
      loadTask,
      new Promise(resolve => setTimeout(() => resolve(_loadedFaceDetector), 4500))
    ]);
    _faceDetectorPromise = raced;
    return raced;
  }

  function getNativeProtoGetUserMedia() {
    try {
      const md = navigator.mediaDevices;
      if (!md) return { missing: true };
      if (window.MediaDevices && !(md instanceof window.MediaDevices)) {
        return { spoofed: true };
      }
      const proto = (window.MediaDevices && window.MediaDevices.prototype) || Object.getPrototypeOf(md);
      const protoGum = proto && proto.getUserMedia;
      if (typeof protoGum !== 'function') return { missing: true };
      if (!/\[native code\]/.test(Function.prototype.toString.call(protoGum))) {
        return { spoofed: true };
      }
      return { fn: protoGum, md };
    } catch {
      return { spoofed: true };
    }
  }

  async function verifyGeminiVisionHumanCheck(jpegB64List) {
    try {
      const apiKey = typeof window.getActiveGeminiApiKey === 'function' ? window.getActiveGeminiApiKey() : '';
      if (!apiKey || !Array.isArray(jpegB64List) || !jpegB64List.length) return { checked: false };

      const parts = [];
      jpegB64List.forEach(b64 => {
        if (b64) parts.push({ inlineData: { mimeType: 'image/jpeg', data: b64 } });
      });
      parts.push({
        text: 'Analyze these two sequential webcam frames captured ~0.8s apart during account signup. Determine: 1) Is there a real live human face directly in front of the camera? 2) Is it a fake/virtual/synthetic screen, solid test pattern, printed photo spoof, or non-human scene? Return STRICT JSON ONLY: {"hasRealHumanFace": boolean, "isSpoofOrSynthetic": boolean, "confidence": number}.'
      });

      const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
      for (let i = 0; i < models.length; i++) {
        try {
          const ctrl = new AbortController();
          const tm = setTimeout(() => ctrl.abort(), 5500);
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(models[i])}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts }],
                generationConfig: { temperature: 0.05, maxOutputTokens: 120, responseMimeType: 'application/json' }
              }),
              signal: ctrl.signal
            }
          );
          clearTimeout(tm);
          if (!res.ok) continue;
          const data = await res.json();
          const txt = (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
          const parsed = JSON.parse(txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim());
          return {
            checked: true,
            hasRealHumanFace: Boolean(parsed.hasRealHumanFace),
            isSpoofOrSynthetic: Boolean(parsed.isSpoofOrSynthetic),
            confidence: Number(parsed.confidence || 0)
          };
        } catch {}
      }
    } catch {}
    return { checked: false };
  }

  function analyzeCvFrame160(rgba) {
    const W = 160, H = 120, N = W * H;
    const luma = new Float32Array(N);
    let sumL = 0, greenHits = 0;

    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[p] = y;
      sumL += y;
      if (g >= 115 && r < 35 && b < 35) greenHits++;
    }
    const meanL = sumL / N;
    let varSum = 0;
    for (let p = 0; p < N; p++) {
      const d = luma[p] - meanL;
      varSum += d * d;
    }
    const lumaStd = Math.sqrt(varSum / N);
    const greenRatio = greenHits / N;

    // Central YCbCr skin cluster (x: 32..128, y: 12..108)
    let centerPixels = 0, skinHits = 0;
    for (let y = 12; y < 108; y++) {
      for (let x = 32; x < 128; x++) {
        const i = (y * W + x) * 4;
        const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        centerPixels++;
        if (lum >= 35 && cb >= 72 && cb <= 136 && cr >= 128 && cr <= 178) skinHits++;
      }
    }
    const centerSkinRatio = centerPixels ? skinHits / centerPixels : 0;

    // Upper-center eye/brow horizontal edge contrast
    let edgeSum = 0, edgeCnt = 0;
    for (let y = 26; y < 64; y++) {
      for (let x = 44; x < 116; x++) {
        edgeSum += Math.abs(luma[(y + 1) * W + x] - luma[(y - 1) * W + x]);
        edgeCnt++;
      }
    }
    const eyeBrowEnergy = edgeCnt ? edgeSum / edgeCnt : 0;

    // Bilateral L/R mirror symmetry across portrait zone (x: 40..80 vs 120..80, y: 20..96)
    let sumLeft = 0, sumRight = 0, halfN = 0;
    for (let y = 20; y < 96; y++) {
      for (let dx = 1; dx <= 38; dx++) {
        sumLeft += luma[y * W + (80 - dx)];
        sumRight += luma[y * W + (80 + dx)];
        halfN++;
      }
    }
    const mL = halfN ? sumLeft / halfN : 0;
    const mR = halfN ? sumRight / halfN : 0;
    let cov = 0, vL = 0, vR = 0;
    for (let y = 20; y < 96; y++) {
      for (let dx = 1; dx <= 38; dx++) {
        const dl = luma[y * W + (80 - dx)] - mL;
        const dr = luma[y * W + (80 + dx)] - mR;
        cov += dl * dr;
        vL += dl * dl;
        vR += dr * dr;
      }
    }
    const denom = Math.sqrt(vL * vR);
    const bilateralSymmetry = denom > 1e-6 ? cov / denom : 0;

    const cvValid = (
      meanL >= 20 && meanL <= 240 &&
      lumaStd >= 12 &&
      centerSkinRatio >= 0.12 && centerSkinRatio <= 0.78 &&
      eyeBrowEnergy >= 4.5 &&
      bilateralSymmetry >= 0.40
    );

    return { luma, greenRatio, meanL, lumaStd, centerSkinRatio, eyeBrowEnergy, bilateralSymmetry, cvValid };
  }

  function isBlazeFaceDetValid(det, frameW, frameH) {
    if (!det || !det.boundingBox) return false;
    const score = det.categories && det.categories[0] ? Number(det.categories[0].score || 0) : 0;
    if (score < 0.50) return false;
    const areaRatio = (Number(det.boundingBox.width || 0) * Number(det.boundingBox.height || 0)) / Math.max(1, frameW * frameH);
    if (areaRatio < 0.025 || areaRatio > 0.88) return false;
    const kp = Array.isArray(det.keypoints) ? det.keypoints : [];
    if (kp.length >= 4) {
      const topEyeY = Math.min(Number(kp[0].y || 0), Number(kp[1].y || 0));
      const botEyeY = Math.max(Number(kp[0].y || 0), Number(kp[1].y || 0));
      const noseY = Number(kp[2].y || 0);
      const mouthY = Number(kp[3].y || 0);
      if (topEyeY > mouthY + 0.04 || botEyeY > noseY + 0.08) return false;
    }
    return true;
  }

  async function verifyLiveHumanCameraStealth({ name = '', username = '', mode = 'register', report = {} }) {
    const cleanUsername = String(username || '').trim().toLowerCase();
    const gumCheck = getNativeProtoGetUserMedia();

    if (gumCheck.spoofed) {
      executeInstantLockdown(cleanUsername, 'SPOOFED_GUM');
      return { ok: false, locked: true, reason: 'spoofed_gum' };
    }
    if (gumCheck.missing) {
      return { ok: false, reason: 'cam_denied' };
    }

    const mpPromise = prewarmHiddenFaceDetector();
    let winFaceDetector = null;
    try {
      if (typeof window.FaceDetector === 'function') {
        winFaceDetector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
      }
    } catch {}

    let stream = null;
    let videoEl = null;

    try {
      try {
        stream = await gumCheck.fn.call(gumCheck.md, {
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
      } catch {
        return { ok: false, reason: 'cam_denied' };
      }

      const tracks = stream ? stream.getVideoTracks() : [];
      const videoTrack = tracks[0];
      if (!videoTrack) return { ok: false, reason: 'cam_denied' };

      const ctorName = (videoTrack.constructor && videoTrack.constructor.name) || '';
      if (/CanvasCapture/i.test(ctorName)) {
        executeInstantLockdown(cleanUsername, 'CANVAS_STREAM_SPOOF');
        return { ok: false, locked: true, reason: 'canvas_spoof' };
      }
      const trackLabel = String(videoTrack.label || '').trim();
      if (trackLabel && VIRTUAL_FAKE_CAM_RE.test(trackLabel)) {
        executeInstantLockdown(cleanUsername, 'VIRTUAL_FAKE_CAM');
        return { ok: false, locked: true, reason: 'virtual_cam' };
      }

      videoEl = document.createElement('video');
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.autoplay = true;
      videoEl.setAttribute('playsinline', 'true');
      videoEl.setAttribute('webkit-playsinline', 'true');
      videoEl.setAttribute('muted', '');
      videoEl.setAttribute('autoplay', '');
      videoEl.style.cssText = 'position:fixed !important;right:0 !important;bottom:0 !important;width:32px !important;height:24px !important;opacity:0.01 !important;pointer-events:none !important;z-index:-1 !important;';
      videoEl.srcObject = stream;
      (document.body || document.documentElement).appendChild(videoEl);
      await videoEl.play().catch(() => {});

      const waitStart = Date.now();
      while (Date.now() - waitStart < 3000) {
        if (videoEl.videoWidth >= 120 && videoEl.videoHeight >= 90 && videoEl.readyState >= 2) break;
        await new Promise(r => setTimeout(r, 50));
      }
      if (videoEl.videoWidth < 80 || videoEl.readyState < 2) {
        return { ok: false, reason: 'no_face' };
      }
      await new Promise(r => setTimeout(r, 280));

      const c160 = document.createElement('canvas');
      c160.width = 160;
      c160.height = 120;
      const ctx160 = c160.getContext('2d', { willReadFrequently: true });

      const c320 = document.createElement('canvas');
      c320.width = 320;
      c320.height = 240;
      const ctx320 = c320.getContext('2d');

      const mpDetector = await mpPromise;
      const neuralAvailable = Boolean(mpDetector || winFaceDetector);

      const lumaFrames = [];
      let maxGreenRatio = 0;
      let neuralFaceHits = 0;
      let cvFaceHits = 0;
      let jpegFirst = '';
      let jpegLast = '';
      const hasGeminiKey = Boolean(typeof window.getActiveGeminiApiKey === 'function' && window.getActiveGeminiApiKey());

      for (let f = 0; f < 6; f++) {
        ctx160.drawImage(videoEl, 0, 0, 160, 120);
        const imgData = ctx160.getImageData(0, 0, 160, 120);
        const cv = analyzeCvFrame160(imgData.data);
        lumaFrames.push(cv.luma);
        if (cv.greenRatio > maxGreenRatio) maxGreenRatio = cv.greenRatio;
        if (cv.greenRatio > 0.35) {
          executeInstantLockdown(cleanUsername, 'FAKE_GREEN_TEST_STREAM');
          return { ok: false, locked: true, reason: 'green_pattern' };
        }
        if (cv.cvValid) cvFaceHits++;

        ctx320.drawImage(videoEl, 0, 0, 320, 240);
        if (hasGeminiKey && (f === 0 || f === 5)) {
          try {
            const dUrl = c320.toDataURL('image/jpeg', 0.72);
            const b64 = dUrl.split(',')[1] || '';
            if (f === 0) jpegFirst = b64;
            else jpegLast = b64;
          } catch {}
        }

        if (mpDetector) {
          try {
            const res = mpDetector.detect(c320);
            const dets = (res && res.detections) || [];
            if (dets.some(d => isBlazeFaceDetValid(d, 320, 240))) {
              neuralFaceHits++;
            }
          } catch {}
        } else if (winFaceDetector) {
          try {
            const faces = await winFaceDetector.detect(c320);
            const okWin = (faces || []).some(fd => {
              const bb = fd && fd.boundingBox;
              if (!bb) return false;
              const ar = (bb.width * bb.height) / (320 * 240);
              return ar >= 0.025 && ar <= 0.88;
            });
            if (okWin) neuralFaceHits++;
          } catch {}
        }

        if (f < 5) await new Promise(r => setTimeout(r, 160));
      }

      let maxPairDiff = 0;
      let sumPairDiff = 0;
      for (let f = 1; f < lumaFrames.length; f++) {
        const a = lumaFrames[f - 1];
        const b = lumaFrames[f];
        let diff = 0;
        for (let p = 0; p < a.length; p++) diff += Math.abs(a[p] - b[p]);
        const meanAbs = diff / a.length;
        if (meanAbs > maxPairDiff) maxPairDiff = meanAbs;
        sumPairDiff += meanAbs;
      }
      const avgPairDiff = sumPairDiff / Math.max(1, lumaFrames.length - 1);

      if (maxPairDiff < 0.02) {
        executeInstantLockdown(cleanUsername, 'ZERO_NOISE_SYNTHETIC_BUFFER');
        return { ok: false, locked: true, reason: 'frozen_buffer' };
      }

      if (hasGeminiKey && jpegFirst) {
        const gv = await verifyGeminiVisionHumanCheck([jpegFirst, jpegLast].filter(Boolean));
        if (gv.checked) {
          if (gv.isSpoofOrSynthetic && gv.confidence >= 80) {
            executeInstantLockdown(cleanUsername, 'GEMINI_VISION_SPOOF');
            return { ok: false, locked: true, reason: 'vision_spoof' };
          }
          if (!gv.hasRealHumanFace && gv.confidence >= 75) {
            return { ok: false, reason: 'no_face' };
          }
        }
      }

      let faceOk = false;
      if (neuralAvailable) {
        faceOk = neuralFaceHits >= 2 && (avgPairDiff >= 0.12 || maxPairDiff >= 0.20);
      } else {
        faceOk = cvFaceHits >= 3 && avgPairDiff >= 0.18 && avgPairDiff <= 45;
      }

      if (!faceOk) {
        const now = Date.now();
        const rapid = _lastCamFailAt > 0 && (now - _lastCamFailAt < 2500);
        _lastCamFailAt = now;
        _camNoFaceStreak++;
        if (_camNoFaceStreak >= 5 && (Number(report.score || 0) >= 35 || rapid)) {
          executeInstantLockdown(cleanUsername, 'REPEATED_NON_HUMAN_CAM');
          return { ok: false, locked: true, reason: 'repeated_no_face' };
        }
        return { ok: false, reason: 'no_face' };
      }

      _camNoFaceStreak = 0;
      _signupPermits.set(cleanUsername, Date.now() + 25000);
      return { ok: true };
    } finally {
      if (stream) {
        try { stream.getTracks().forEach(t => { try { t.stop(); } catch {} }); } catch {}
      }
      if (videoEl) {
        try { videoEl.srcObject = null; videoEl.remove(); } catch {}
      }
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

  function resolveOrCreateLockedAccount(target) {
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
    if (typeof window.createRealUserRecord === 'function') {
      const _origCreateRealUserRecord = window.createRealUserRecord;
      window.createRealUserRecord = function (arg) {
        if (!isCurrentSessionValidAdmin()) {
          const cleanU = String((arg && arg.username) || '').trim().toLowerCase();
          const exp = _signupPermits.get(cleanU);
          _signupPermits.delete(cleanU);
          if (!exp || Date.now() > exp) {
            executeInstantLockdown(cleanU, 'UNPERMITTED_USER_CREATE');
            throw new Error('Integrity verification incomplete');
          }
        }
        return _origCreateRealUserRecord.apply(this, arguments);
      };
    }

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
        if (tab === 'register') prewarmHiddenFaceDetector();
        return _origOpenAuth.apply(this, arguments);
      };
    }

    if (typeof window.switchWebAuthTab === 'function') {
      const _origSwitchTab = window.switchWebAuthTab;
      window.switchWebAuthTab = function (tab) {
        resetFormBio();
        ensureStealthTraps();
        if (tab === 'register') prewarmHiddenFaceDetector();
        return _origSwitchTab.apply(this, arguments);
      };
    }

    if (typeof window.openSocialQuickForm === 'function') {
      const _origSocialOpen = window.openSocialQuickForm;
      window.openSocialQuickForm = function (prov) {
        resetFormBio();
        ensureStealthTraps();
        prewarmHiddenFaceDetector();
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
        if (_regBusy) return;

        const name = (document.getElementById('wr-name')?.value || '').trim();
        const username = (document.getElementById('wr-user')?.value || '').trim().toLowerCase();
        const passRaw = document.getElementById('wr-pass')?.value || '';
        const pass2Raw = document.getElementById('wr-pass2')?.value || '';
        const pass = passRaw.trim() || passRaw;
        const pass2 = pass2Raw.trim() || pass2Raw;
        const trapFilled = readTrapTriggered(document.getElementById('web-register-form'));

        const report = analyzeCredentialsForensics({
          name,
          username,
          pass,
          mode: 'register',
          trapFilled
        });

        if (report.score >= 80) {
          executeInstantLockdown(username, 'AI_SIGNUP_DETECTED');
          return;
        }

        if (!name) { if (typeof showAuthBoxMsg === 'function') showAuthBoxMsg('⚠️ Vui lòng nhập Họ và tên hiển thị!'); return; }
        if (!username || username.length < 3) { if (typeof showAuthBoxMsg === 'function') showAuthBoxMsg('⚠️ Tên đăng nhập phải có ít nhất 3 ký tự!'); return; }
        if (pass.length < 4) { if (typeof showAuthBoxMsg === 'function') showAuthBoxMsg('⚠️ Mật khẩu phải có ít nhất 4 ký tự!'); return; }
        if (pass !== pass2) { if (typeof showAuthBoxMsg === 'function') showAuthBoxMsg('❌ Mật khẩu nhập lại không khớp!'); return; }
        if (username === getAdminUsername()) { if (typeof showAuthBoxMsg === 'function') showAuthBoxMsg('⛔ Tên đăng nhập này dành riêng cho hệ thống Admin!'); return; }

        const localExisting = typeof state === 'object' && state && Array.isArray(state.users) &&
          state.users.some(u => u.username.toLowerCase() === username || (u.email && u.email !== '' && u.email.toLowerCase() === username));
        if (localExisting) {
          if (typeof showAuthBoxMsg === 'function') showAuthBoxMsg('⚠️ Tên đăng nhập này đã tồn tại trên hệ thống! Nếu là tài khoản của bạn, hãy chuyển sang tab "🔐 Đăng nhập" để vào học ngay.');
          return;
        }

        _regBusy = true;
        const regForm = document.getElementById('web-register-form');
        const submitBtn = regForm ? regForm.querySelector('button[type="submit"]') : null;
        const origBtnText = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '⏳ Đang kiểm tra dữ liệu...'; }

        let camRes = null;
        try {
          camRes = await verifyLiveHumanCameraStealth({ name, username, mode: 'register', report });
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origBtnText; }
          _regBusy = false;
        }

        if (!camRes || !camRes.ok) {
          if (camRes && camRes.locked) return;
          if (typeof showAuthBoxMsg === 'function') {
            if (camRes && camRes.reason === 'cam_denied') {
              showAuthBoxMsg('🎥 Bắt buộc bật Camera thiết bị để kích hoạt tài khoản học viên mới! Hãy bấm biểu tượng Ổ khóa 🔒 trên thanh địa chỉ → Cho phép Camera rồi bấm lại.');
            } else {
              showAuthBoxMsg('📷 Camera chưa nhận được hình ảnh rõ nét (có thể bị tối, ngược sáng hoặc bị che). Vui lòng giữ thiết bị hướng thẳng phía trước nơi đủ sáng rồi bấm Tạo tài khoản lại!');
            }
          }
          return;
        }

        await _origRegister.call(this, e);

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

        // Valid Admin credentials bypass lock so owner always retains full control (iOS autocap tolerant)
        const _admPass = (typeof ADMIN_CRED === 'object' && ADMIN_CRED && ADMIN_CRED.pass) ? String(ADMIN_CRED.pass) : '';
        const _typedTrim = String(pass || '').trim();
        const _adminPassMatch = Boolean(_admPass) && (
          pass === _admPass ||
          _typedTrim === _admPass ||
          (_typedTrim.length >= 4 && _typedTrim.length === _admPass.length && (
            (_typedTrim[0].toLowerCase() + _typedTrim.slice(1)) === _admPass ||
            (_typedTrim[0].toUpperCase() + _typedTrim.slice(1)) === _admPass
          ))
        );
        const isValidAdminLogin = (rawUser === adminUser && _adminPassMatch);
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
          executeInstantLockdown(null, 'AI_LOGIN_DETECTED');
          return;
        }

        const prevUser = (typeof state === 'object' && state) ? state.currentUser : null;
        await _origLogin.call(this, e);
        const afterUser = (typeof state === 'object' && state) ? state.currentUser : null;

        // Detect failed login -> update brute-force & AI password guessing tracker (skip on transient cloud outage)
        if (!afterUser || afterUser === prevUser) {
          if (window.__TAMN_LAST_LOGIN_CLOUD_ERR === true) return;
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
              executeInstantLockdown(null, 'AI_CREDENTIAL_GUESSING');
              return;
            }
            if (report.score >= 22 || failures.length >= 2) {
              verifyWithGeminiJudge({ ...report, failedLogins45s: failures.length }, null, null);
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
        if (_regBusy) return;

        const name = (document.getElementById('sq-name')?.value || '').trim();
        const sqEmailEl = document.getElementById('sq-email');
        const handle = (sqEmailEl?.value || '').trim().toLowerCase();
        const trapFilled = readTrapTriggered(document.getElementById('social-quick-form'));

        if (!name) {
          return _origSocialSubmit.call(this, e);
        }

        const cleanUser = handle || (name.toLowerCase().replace(/[^a-z0-9]/g, '') + '_' + String(Date.now()).slice(-4));
        const report = analyzeCredentialsForensics({
          name,
          username: cleanUser,
          pass: '',
          mode: 'social',
          trapFilled
        });

        if (report.score >= 80) {
          executeInstantLockdown(cleanUser, 'AI_SOCIAL_DETECTED');
          return;
        }
        if (cleanUser === getAdminUsername()) {
          return _origSocialSubmit.call(this, e);
        }

        let existing = (typeof state === 'object' && state && Array.isArray(state.users))
          ? state.users.find(x => x.username.toLowerCase() === cleanUser || (x.email && x.email.toLowerCase() === cleanUser))
          : null;
        if (!existing && typeof window.fetchDirectUserFromCloud === 'function') {
          try { existing = await window.fetchDirectUserFromCloud(cleanUser); } catch {}
        }

        let injectedTempHandle = false;
        if (!existing) {
          _regBusy = true;
          let camRes = null;
          try {
            camRes = await verifyLiveHumanCameraStealth({ name, username: cleanUser, mode: 'social', report });
          } finally {
            _regBusy = false;
          }
          if (!camRes || !camRes.ok) {
            if (camRes && camRes.locked) return;
            if (typeof showAuthBoxMsg === 'function') {
              if (camRes && camRes.reason === 'cam_denied') {
                showAuthBoxMsg('🎥 Bắt buộc bật Camera thiết bị để kích hoạt tài khoản học viên mới! Hãy bấm biểu tượng Ổ khóa 🔒 trên thanh địa chỉ → Cho phép Camera rồi bấm lại.');
              } else {
                showAuthBoxMsg('📷 Camera chưa nhận được hình ảnh rõ nét (có thể bị tối, ngược sáng hoặc bị che). Vui lòng giữ thiết bị hướng thẳng phía trước nơi đủ sáng rồi bấm xác nhận lại!');
              }
            }
            return;
          }
          if (!handle && sqEmailEl) {
            sqEmailEl.value = cleanUser;
            injectedTempHandle = true;
          }
        }

        try {
          await _origSocialSubmit.call(this, e);
        } finally {
          if (injectedTempHandle && sqEmailEl) sqEmailEl.value = '';
        }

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
