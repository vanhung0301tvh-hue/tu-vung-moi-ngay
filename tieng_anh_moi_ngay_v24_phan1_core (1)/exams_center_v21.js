/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v21.0 — TRUNG TÂM THI THỬ QUỐC TẾ (SPLIT-PANE 50/50)
 * Đủ 5 kỳ thi Tiếng Anh không trùng lặp: IELTS Academic • IELTS General • TOEIC • Digital SAT (R&W) • THPT Tiếng Anh
 * - Hub theo bộ sưu tập (thu gọn/mở rộng) + Lọc Kỳ thi + Kỹ năng + Tìm kiếm
 * - Trang Intro Test: Test Mode (Exam / Practice), Show answer right after choosing,
 *   Practice Time (Default / ∞ / 15'..120'), Choose sections to take (Select all / Clear), START THE TEST
 * - Split-Pane Exam Room 50/50 + Mobile Switcher + Highlight & Note + Audio (.m4a & AI TTS) + Question Palette
 * - Chấm Band chuẩn + Làm lại câu sai + Review đầy đủ giải thích tiếng Việt
 * ========================================================================== */

(function () {
  const EX_HISTORY_KEY = 'tamn_exam_attempts_v19';

  function jsStrAttr(v) {
    return JSON.stringify(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  const I8_BAND_TABLE = {
    ac_reading: [[39, 9.0], [37, 8.5], [35, 8.0], [33, 7.5], [30, 7.0], [27, 6.5], [23, 6.0], [19, 5.5], [15, 5.0], [13, 4.5], [10, 4.0], [8, 3.5], [6, 3.0]],
    gt_reading: [[40, 9.0], [39, 8.5], [37, 8.0], [36, 7.5], [34, 7.0], [32, 6.5], [30, 6.0], [27, 5.5], [23, 5.0], [19, 4.5], [15, 4.0], [12, 3.5], [9, 3.0]],
    listening:  [[39, 9.0], [37, 8.5], [35, 8.0], [32, 7.5], [30, 7.0], [26, 6.5], [23, 6.0], [18, 5.5], [16, 5.0], [13, 4.5], [10, 4.0], [8, 3.5], [6, 3.0]]
  };

  const _ex = {
    timerId: null,
    audioEl: null,
    speakingRec: null,
    speakingQNum: 0,
    ttsPlaying: false,
    openCollections: {}
  };

  function safeLoadAttemptsV19() {
    try {
      let raw;
      if (typeof loadJson === 'function') raw = loadJson(EX_HISTORY_KEY, []);
      else {
        const s = localStorage.getItem(EX_HISTORY_KEY);
        raw = s ? JSON.parse(s) : [];
      }
      if (Array.isArray(raw)) {
        const map = {};
        for (const rec of raw) {
          if (!rec || typeof rec !== 'object' || !rec.examId) continue;
          if (!Array.isArray(map[rec.examId])) map[rec.examId] = [];
          if (map[rec.examId].length < 8) map[rec.examId].push(rec);
        }
        return map;
      }
      if (raw && typeof raw === 'object') return raw;
      return {};
    } catch { return {}; }
  }

  function safeSaveAttemptsV19(map) {
    try {
      const flat = [];
      for (const [examId, list] of Object.entries(map || {})) {
        if (!Array.isArray(list)) continue;
        for (const rec of list.slice(0, 8)) {
          if (rec && typeof rec === 'object') {
            flat.push(Object.assign({ examId }, rec));
          }
        }
      }
      if (typeof saveJson === 'function') saveJson(EX_HISTORY_KEY, flat);
      else localStorage.setItem(EX_HISTORY_KEY, JSON.stringify(flat));
    } catch {}
  }

  function ensureExamStateV19() {
    if (!state.exView) state.exView = 'hub'; // 'hub' | 'intro' | 'room' | 'result'
    if (!state.exProgram) state.exProgram = 'ALL'; // 'ALL' | 'IELTS_AC' | 'IELTS_GT' | 'TOEIC' | 'SAT' | 'THPT'
    if (!state.exSkill) state.exSkill = 'ALL';     // 'ALL' | 'listening' | 'reading' | 'writing' | 'speaking'
    if (typeof state.exQuery !== 'string') state.exQuery = '';
    if (!state.exAttemptsMap) state.exAttemptsMap = safeLoadAttemptsV19();
    if (!state.exIntroCfg) {
      state.exIntroCfg = {
        mode: 'exam',          // 'exam' | 'practice'
        instantCheck: false,
        timeMin: 'default',    // 'default' | 0 (unlimited) | 15 | 30 | 45 | 60 | 90 | 120
        selectedSecIds: []
      };
    }
    if (!state.exMobPane) state.exMobPane = 'both'; // 'both' | 'passage' | 'questions'
    if (typeof state.exNotesText !== 'string') state.exNotesText = '';
    if (typeof state.exShowNotePad !== 'boolean') state.exShowNotePad = false;
  }

  function getCatalogV19() {
    return Array.isArray(window.EXAMS_CATALOG_V19) ? window.EXAMS_CATALOG_V19 : [];
  }

  function getExamByIdV19(id) {
    return getCatalogV19().find(e => e.id === id) || null;
  }

  function fmtSecClockV19(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    return h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function stopExamMediaAndTimersV19() {
    if (_ex.timerId) {
      clearInterval(_ex.timerId);
      _ex.timerId = null;
    }
    if (_ex.audioEl) {
      try { _ex.audioEl.pause(); } catch {}
    }
    if (_ex.ttsPlaying) {
      _ex.ttsPlaying = false;
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch {}
    }
    if (_ex.speakingRec) {
      _ex.speakingManualStop = true;
      try { _ex.speakingRec.onend = null; _ex.speakingRec.onerror = null; _ex.speakingRec.stop(); } catch {}
      _ex.speakingRec = null;
      _ex.speakingQNum = 0;
    } else {
      _ex.speakingManualStop = true;
      _ex.speakingQNum = 0;
    }
  }

  window.cleanupExamRoomV19 = function () {
    stopExamMediaAndTimersV19();
    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') {
      window.TamnAviation.setFocusMode(false);
    }
  };

  function normAnswerTextV19(s) {
    return String(s ?? '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.,;!]+$/, '')
      .trim();
  }

  function isQuestionCorrectV19(grp, q, userAns) {
    if (userAns === undefined || userAns === null || String(userAns).trim() === '') return false;
    const tp = String((grp && grp.type) || 'mc').toLowerCase();
    if (tp === 'writing' || tp === 'speaking') {
      const wc = String(userAns).trim().split(/\s+/).filter(Boolean).length;
      return wc >= Math.min(20, (q.minWords || 30) / 3);
    }
    if (tp === 'gap') {
      const v = normAnswerTextV19(userAns);
      if (!v) return false;
      const vg = v.replace(/[\s\-‐―]+/g, '');
      const acceptList = Array.isArray(q.a) ? q.a : [q.a];
      return acceptList.some(a => {
        const ca = normAnswerTextV19(a);
        return ca === v || (vg && ca.replace(/[\s\-‐―]+/g, '') === vg);
      });
    }
    return String(userAns).trim().toUpperCase() === String(q.a ?? '').trim().toUpperCase();
  }

  function fmtCorrectKeyDisplayV19(grp, q) {
    const tp = String((grp && grp.type) || 'mc').toLowerCase();
    if (tp === 'heading') {
      const idx = Number(q.a);
      const hb = (grp && grp.hb) || [];
      return (!isNaN(idx) && hb[idx]) ? `${idx + 1}. ${hb[idx]}` : String(q.a);
    }
    if (Array.isArray(q.a)) return q.a.join(' / ');
    return String(q.a || '—');
  }

  function computeExamScoreSummaryV19(exam, rawCorrect, totalObj, subjectiveWords) {
    const prog = exam.program || 'IELTS_AC';
    const sk = exam.skill || 'reading';
    if (sk === 'writing' || sk === 'speaking') {
      const bandNum = subjectiveWords >= 320 ? 7.5 : subjectiveWords >= 200 ? 7.0 : subjectiveWords >= 120 ? 6.5 : subjectiveWords >= 50 ? 6.0 : subjectiveWords > 0 ? 5.0 : 3.5;
      return {
        primaryLabel: `Band ${bandNum.toFixed(1)}`,
        subLabel: `${subjectiveWords} từ đã viết/nói`,
        badgeCls: 'bg-indigo-600 text-white'
      };
    }
    if (prog === 'SAT') {
      const scaled = 200 + Math.round(((rawCorrect / Math.max(1, totalObj)) * 600) / 10) * 10;
      return {
        primaryLabel: `${scaled} / 800`,
        subLabel: `SAT R&W (${rawCorrect}/${totalObj} câu)`,
        badgeCls: 'bg-orange-600 text-white'
      };
    }
    if (prog === 'TOEIC') {
      const scaled = Math.max(10, Math.min(990, 10 + Math.round(((rawCorrect / Math.max(1, totalObj)) * 980) / 5) * 5));
      return {
        primaryLabel: `${scaled} / 990`,
        subLabel: `TOEIC Scaled (${rawCorrect}/${totalObj} câu)`,
        badgeCls: 'bg-amber-600 text-white'
      };
    }
    if (prog === 'THPT') {
      const sc10 = ((rawCorrect / Math.max(1, totalObj)) * 10).toFixed(2);
      return {
        primaryLabel: `${sc10} điểm`,
        subLabel: `THPT Quốc Gia (${rawCorrect}/${totalObj} câu)`,
        badgeCls: 'bg-rose-600 text-white'
      };
    }
    // IELTS Reading / Listening scaled to 40
    const scaled40 = Math.round((rawCorrect / Math.max(1, totalObj)) * 40);
    const tblKey = sk === 'listening' ? 'listening' : (prog === 'IELTS_GT' ? 'gt_reading' : 'ac_reading');
    const tbl = I8_BAND_TABLE[tblKey];
    let band = '2.5';
    for (const [minRaw, bVal] of tbl) {
      if (scaled40 >= minRaw) {
        band = bVal.toFixed(1);
        break;
      }
    }
    return {
      primaryLabel: `Band ${band}`,
      subLabel: `${rawCorrect}/${totalObj} câu đúng (quy đổi ${scaled40}/40)`,
      badgeCls: 'bg-teal-600 text-white'
    };
  }

  // =========================================================================
  // MỞ INTRO / CHỌN SECTION / BẮT ĐẦU PHÒNG THI SPLIT-PANE QUỐC TẾ
  // =========================================================================
  window.openExamIntroV19 = function (examId) {
    if (typeof window.requireAuthForLearningV20 === 'function' && !window.requireAuthForLearningV20('Phòng Thi Thử Quốc Tế')) return;
    ensureExamStateV19();
    stopExamMediaAndTimersV19();
    const exam = getExamByIdV19(examId);
    if (!exam) return;
    state.nav = 'exams';
    state.exActiveId = exam.id;
    state.exIntroCfg = {
      mode: 'exam',
      instantCheck: false,
      timeMin: 'default',
      selectedSecIds: (exam.sections || []).map(s => s.id)
    };
    state.exView = 'intro';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.setExamIntroModeV19 = function (mode) {
    ensureExamStateV19();
    state.exIntroCfg.mode = mode === 'practice' ? 'practice' : 'exam';
    if (state.exIntroCfg.mode === 'exam') {
      state.exIntroCfg.instantCheck = false;
      state.exIntroCfg.timeMin = 'default';
    }
    render();
  };

  window.toggleExamSectionPickV19 = function (secId) {
    ensureExamStateV19();
    const list = state.exIntroCfg.selectedSecIds || [];
    const idx = list.indexOf(secId);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(secId);
    render();
  };

  window.selectAllExamSectionsV19 = function (pickAll) {
    ensureExamStateV19();
    const exam = getExamByIdV19(state.exActiveId);
    if (!exam) return;
    state.exIntroCfg.selectedSecIds = pickAll ? (exam.sections || []).map(s => s.id) : [];
    render();
  };

  function launchExamSessionInternalV19(exam, selectedSecs, cfg, wrongNumsFilter) {
    ensureExamStateV19();
    stopExamMediaAndTimersV19();

    const filteredSecs = [];
    selectedSecs.forEach(sec => {
      if (!wrongNumsFilter) {
        filteredSecs.push(sec);
        return;
      }
      const nextGrps = [];
      (sec.groups || []).forEach(g => {
        const subQs = (g.questions || []).filter(q => wrongNumsFilter.has(q.num));
        if (subQs.length) nextGrps.push({ ...g, questions: subQs });
      });
      if (nextGrps.length) filteredSecs.push({ ...sec, groups: nextGrps });
    });

    if (!filteredSecs.length) {
      if (typeof notify === 'function') notify('✅ Không còn câu nào bị sai để làm lại!');
      return;
    }

    const allNums = [];
    filteredSecs.forEach(s => (s.groups || []).forEach(g => (g.questions || []).forEach(q => allNums.push(q.num))));

    let timeLimitSec = 0;
    if (cfg.timeMin === 'default') {
      const ratio = allNums.length / Math.max(1, exam.totalQuestions || allNums.length);
      timeLimitSec = Math.max(300, Math.round((exam.minutes || 40) * 60 * ratio));
    } else if (Number(cfg.timeMin) > 0) {
      timeLimitSec = Math.round(Number(cfg.timeMin) * 60);
    }

    state.exSession = {
      examId: exam.id,
      title: exam.title,
      program: exam.program,
      skill: exam.skill,
      mode: cfg.mode,
      instantCheck: Boolean(cfg.mode === 'practice' && cfg.instantCheck),
      isRetryWrong: Boolean(wrongNumsFilter),
      sections: filteredSecs,
      activeSecId: filteredSecs[0].id,
      totalQ: allNums.length,
      answers: {},
      flagged: {},
      checkedNums: {},
      audioUrl: exam.audioUrl || '',
      startedAtMs: Date.now(),
      timeLimitSec,
      remainingSec: timeLimitSec,
      elapsedSec: 0
    };
    state.exMobPane = 'both';
    state.exView = 'room';
    render();
    startExamClockV19();
  }

  window.startActiveExamAttemptV19 = function () {
    ensureExamStateV19();
    const exam = getExamByIdV19(state.exActiveId);
    if (!exam) return;
    const pickedIds = new Set(state.exIntroCfg.selectedSecIds || []);
    const selectedSecs = (exam.sections || []).filter(s => pickedIds.has(s.id));
    if (!selectedSecs.length) {
      if (typeof notify === 'function') notify('⚠️ Vui lòng chọn ít nhất 1 Section / Passage trước khi bắt đầu!');
      return;
    }
    launchExamSessionInternalV19(exam, selectedSecs, state.exIntroCfg, null);
  };

  window.retryExamWrongQuestionsV19 = function () {
    ensureExamStateV19();
    const res = state.exLastResult;
    if (!res) return;
    const exam = getExamByIdV19(res.examId);
    if (!exam) return;
    const wrongSet = new Set(res.wrongNums || []);
    if (!wrongSet.size) return;
    const usedSecIds = new Set((res.sections || []).map(s => s.id));
    const secs = (exam.sections || []).filter(s => usedSecIds.has(s.id));
    launchExamSessionInternalV19(
      exam,
      secs.length ? secs : exam.sections,
      { mode: 'practice', instantCheck: true, timeMin: 0 },
      wrongSet
    );
  };

  function startExamClockV19() {
    clearInterval(_ex.timerId);
    _ex.timerId = setInterval(() => {
      const sess = state.exSession;
      if (!sess || state.exView !== 'room' || state.nav !== 'exams') {
        clearInterval(_ex.timerId);
        _ex.timerId = null;
        return;
      }
      sess.elapsedSec = (sess.elapsedSec || 0) + 1;
      const el = document.getElementById('ex-timer-lbl');
      if (sess.timeLimitSec > 0) {
        sess.remainingSec = Math.max(0, (sess.remainingSec || 0) - 1);
        if (el) {
          el.textContent = fmtSecClockV19(sess.remainingSec);
          el.classList.toggle('text-rose-600', sess.remainingSec <= 60);
        }
        if (sess.remainingSec <= 0) {
          clearInterval(_ex.timerId);
          _ex.timerId = null;
          if (typeof notify === 'function') notify('⏰ Đã hết thời gian làm bài! Hệ thống tự động nộp bài & chấm điểm.');
          window.submitActiveExamV19(true);
        }
      } else if (el) {
        el.textContent = fmtSecClockV19(sess.elapsedSec);
      }
    }, 1000);
  }

  function updateExamPaletteAndCounterSurgicalV19(qNum) {
    const sess = state.exSession;
    if (!sess) return;
    const ans = sess.answers[qNum];
    const isAns = ans !== undefined && ans !== null && String(ans).trim() !== '';
    const isFlag = Boolean(sess.flagged[qNum]);

    const palBtn = document.getElementById(`ex-pal-${qNum}`);
    if (palBtn) {
      palBtn.className = `w-8 h-8 rounded-lg font-mono text-xs font-extrabold cursor-pointer transition border flex items-center justify-center relative ${
        isAns
          ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
          : 'bg-white text-slate-700 border-slate-300 hover:border-teal-500'
      } ${isFlag ? 'ring-2 ring-amber-400' : ''}`;
    }

    const answeredCount = Object.values(sess.answers).filter(v => v !== undefined && v !== null && String(v).trim() !== '').length;
    const cntEl = document.getElementById('ex-ans-counter');
    if (cntEl) cntEl.textContent = `${answeredCount}/${sess.totalQ}`;

    const progBar = document.getElementById('ex-progress-bar');
    if (progBar) progBar.style.width = `${Math.round((answeredCount / Math.max(1, sess.totalQ)) * 100)}%`;
  }

  function renderInstantQuestionFeedbackV19(qNum) {
    const sess = state.exSession;
    if (!sess || !sess.instantCheck) return;
    const fb = document.getElementById(`ex-fb-${qNum}`);
    if (!fb) return;

    let targetGrp = null;
    let targetQ = null;
    for (const sec of (sess.sections || [])) {
      for (const g of (sec.groups || [])) {
        const hit = (g.questions || []).find(x => x.num === qNum);
        if (hit) { targetGrp = g; targetQ = hit; break; }
      }
      if (targetQ) break;
    }
    if (!targetQ) return;

    const userAns = sess.answers[qNum];
    if (userAns === undefined || String(userAns).trim() === '') {
      fb.classList.add('hidden');
      return;
    }
    const ok = isQuestionCorrectV19(targetGrp, targetQ, userAns);
    const keyText = fmtCorrectKeyDisplayV19(targetGrp, targetQ);
    fb.className = `mt-2 p-2.5 rounded-xl border text-xs space-y-1 ${ok ? 'bg-emerald-50 border-emerald-200 text-emerald-950' : 'bg-rose-50 border-rose-200 text-rose-950'}`;
    fb.innerHTML = `
      <div class="font-extrabold flex items-center justify-between gap-2">
        <span>${ok ? '✅ Chính xác!' : '❌ Chưa đúng'}</span>
        <span>Đáp án chuẩn: <strong class="font-mono">${escapeHtml(keyText)}</strong></span>
      </div>
      ${targetQ.exp ? `<div class="text-[11px] leading-relaxed opacity-90">${targetQ.exp}</div>` : ''}
    `;
    fb.classList.remove('hidden');
  }

  window.setExamAnswerV19 = function (qNum, val, rerenderRadios = false) {
    const sess = state.exSession;
    if (!sess) return;
    sess.answers[qNum] = val;
    sess.checkedNums[qNum] = true;
    updateExamPaletteAndCounterSurgicalV19(qNum);

    if (rerenderRadios) {
      document.querySelectorAll(`[data-ex-opt="${qNum}"]`).forEach(btn => {
        const picked = btn.getAttribute('data-val') === String(val);
        btn.className = `w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition flex items-start gap-2 ${
          picked ? 'bg-teal-600 text-white border-teal-700 shadow-xs' : 'bg-white hover:bg-teal-50/70 border-slate-200 text-slate-800'
        }`;
      });
    }

    if (sess.instantCheck) renderInstantQuestionFeedbackV19(qNum);
  };

  window.toggleExamFlagV19 = function (qNum) {
    const sess = state.exSession;
    if (!sess) return;
    sess.flagged[qNum] = !sess.flagged[qNum];
    const flagBtn = document.getElementById(`ex-flag-btn-${qNum}`);
    if (flagBtn) {
      flagBtn.className = `px-2 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer border ${
        sess.flagged[qNum] ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-slate-50 text-slate-500 border-slate-200'
      }`;
      flagBtn.textContent = sess.flagged[qNum] ? '🚩 Đã đánh dấu' : '🏳️ Đánh dấu';
    }
    updateExamPaletteAndCounterSurgicalV19(qNum);
  };

  window.switchExamSectionV19 = function (secId, scrollToNum = null) {
    const sess = state.exSession;
    if (!sess) return;
    const prevAud = document.getElementById('ex-room-audio');
    const prevSrc = prevAud ? (prevAud.currentSrc || prevAud.getAttribute('src') || '') : '';
    const savedTime = prevAud ? Number(prevAud.currentTime || 0) : 0;
    const wasPlaying = prevAud ? !prevAud.paused : false;

    sess.activeSecId = secId;
    render();

    if (savedTime > 0 || wasPlaying) {
      const nextAud = document.getElementById('ex-room-audio');
      const nextSrc = nextAud ? (nextAud.currentSrc || nextAud.getAttribute('src') || '') : '';
      if (nextAud && prevSrc && nextSrc === prevSrc) {
        try {
          if (savedTime > 0) nextAud.currentTime = savedTime;
          if (wasPlaying) nextAud.play().catch(() => {});
        } catch {}
      }
    }

    if (scrollToNum) {
      setTimeout(() => {
        if (window.innerWidth < 768 && state.exMobPane === 'passage') {
          window.setExamMobilePaneV19('both');
        }
        const card = document.getElementById(`ex-qcard-${scrollToNum}`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
    }
  };

  window.jumpToExamQuestionV19 = function (qNum) {
    const sess = state.exSession;
    if (!sess) return;
    for (const sec of sess.sections) {
      const hasQ = (sec.groups || []).some(g => (g.questions || []).some(q => q.num === qNum));
      if (hasQ) {
        if (sess.activeSecId !== sec.id) {
          window.switchExamSectionV19(sec.id, qNum);
        } else {
          if (window.innerWidth < 768 && state.exMobPane === 'passage') {
            window.setExamMobilePaneV19('both');
          }
          document.getElementById(`ex-qcard-${qNum}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        break;
      }
    }
  };

  window.setExamMobilePaneV19 = function (pane) {
    state.exMobPane = (pane === 'passage' || pane === 'questions') ? pane : 'both';
    const left = document.getElementById('ex-left-pane');
    const right = document.getElementById('ex-right-pane');
    const bBoth = document.getElementById('ex-mob-btn-both');
    const bPass = document.getElementById('ex-mob-btn-pass');
    const bQues = document.getElementById('ex-mob-btn-ques');
    if (left && right) {
      if (state.exMobPane === 'both') {
        left.classList.remove('hidden');
        left.classList.add('max-h-[44vh]', 'overflow-y-auto', 'md:block');
        right.classList.remove('hidden');
        right.classList.add('md:block');
      } else if (state.exMobPane === 'passage') {
        left.classList.remove('hidden', 'max-h-[44vh]');
        left.classList.add('md:block');
        right.classList.add('hidden', 'md:block');
      } else {
        left.classList.add('hidden', 'md:block');
        left.classList.remove('max-h-[44vh]');
        right.classList.remove('hidden');
        right.classList.add('md:block');
      }
    }
    const cls = (active) => `flex-1 py-2 px-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${active ? 'bg-teal-600 text-white shadow-xs' : 'bg-white text-slate-700'}`;
    if (bBoth) bBoth.className = cls(state.exMobPane === 'both');
    if (bPass) bPass.className = cls(state.exMobPane === 'passage');
    if (bQues) bQues.className = cls(state.exMobPane === 'questions');
  };

  window.highlightSelectedExamTextV19 = function () {
    const pane = document.getElementById('ex-passage-body');
    const sel = window.getSelection ? window.getSelection() : null;
    if (!pane || !sel || sel.isCollapsed || !sel.rangeCount) {
      if (typeof notify === 'function') notify('🖍️ Bôi đen một đoạn chữ trong bài đọc bên trái rồi bấm Highlight để tô vàng ghi nhớ!');
      return;
    }
    const range = sel.getRangeAt(0);
    if (!pane.contains(range.commonAncestorContainer)) {
      if (typeof notify === 'function') notify('🖍️ Hãy bôi đen văn bản nằm trong khung Bài đọc bên trái.');
      return;
    }
    try {
      const mark = document.createElement('mark');
      mark.className = 'bg-amber-200/95 text-slate-900 px-0.5 rounded-xs';
      mark.appendChild(range.extractContents());
      range.insertNode(mark);
      sel.removeAllRanges();
    } catch {
      if (typeof notify === 'function') notify('ℹ️ Vui lòng chọn đoạn chữ trong cùng một đoạn văn để tô màu.');
    }
  };

  window.playExamTtsAudioV19 = function (textStr) {
    if (!('speechSynthesis' in window)) return;
    if (_ex.ttsPlaying) {
      _ex.ttsPlaying = false;
      try { window.speechSynthesis.cancel(); } catch {}
      const b = document.getElementById('ex-tts-play-btn');
      if (b) b.textContent = '▶ Nghe Hội Thoại AI';
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(textStr || '').replace(/<[^>]+>/g, ' ').replace(/^[MW]:\s*/gm, '').replace(/\s+/g, ' ').trim());
      u.lang = 'en-US';
      u.rate = 0.94;
      _ex.ttsPlaying = true;
      const b = document.getElementById('ex-tts-play-btn');
      if (b) b.textContent = '⏹️ Dừng Audio AI';
      u.onend = u.onerror = () => {
        _ex.ttsPlaying = false;
        const b2 = document.getElementById('ex-tts-play-btn');
        if (b2) b2.textContent = '▶ Nghe Hội Thoại AI';
      };
      window.speechSynthesis.speak(u);
    } catch {}
  };

  window.playExamSectionFallbackAudioV21 = function () {
    const sess = state.exSession;
    if (!sess) return;
    const sec = (sess.sections || []).find(s => s.id === sess.activeSecId) || sess.sections[0];
    if (!sec) return;
    const raw = sec.ttsScript || sec.transcriptHtml || sec.passageHtml || sec.title || '';
    const plain = String(raw).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (plain) window.playExamTtsAudioV19(plain.slice(0, 2400));
  };

  window.toggleExamSpeakingMicV19 = function (qNum) {
    if (_ex.speakingQNum === qNum && (_ex.speakingRec || !_ex.speakingManualStop)) {
      _ex.speakingManualStop = true;
      if (_ex.speakingRec) {
        try { _ex.speakingRec.onend = null; _ex.speakingRec.onerror = null; _ex.speakingRec.stop(); } catch {}
      }
      _ex.speakingRec = null;
      _ex.speakingQNum = 0;
      const mb = document.getElementById(`ex-mic-btn-${qNum}`);
      if (mb) mb.textContent = '🎙️ Thu âm câu trả lời';
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      if (typeof notify === 'function') notify('🎙️ Trình duyệt hiện tại chưa hỗ trợ Micro trực tiếp — bạn hãy nhập câu trả lời vào ô văn bản ngay bên dưới!');
      return;
    }
    _ex.speakingManualStop = false;
    _ex.speakingQNum = qNum;
    const launchExamSr = () => {
      if (_ex.speakingManualStop || _ex.speakingQNum !== qNum) return;
      try {
        const rec = new SR();
        rec.lang = 'en-US';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 2;
        _ex.speakingRec = rec;
        const baseExisting = String((state.exSession && state.exSession.answers[qNum]) || '').trim();
        rec.onresult = (ev) => {
          if (_ex.speakingManualStop || _ex.speakingRec !== rec) return;
          let turnMerged = '';
          for (let i = 0; i < ev.results.length; i++) {
            const resItem = ev.results[i];
            const piece = String((resItem && resItem[0] && resItem[0].transcript) || '').trim();
            if (!piece) continue;
            turnMerged = typeof window.mergeSpeechTranscriptV23 === 'function'
              ? window.mergeSpeechTranscriptV23(turnMerged, piece, Boolean(resItem && resItem.isFinal))
              : [turnMerged, piece].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          }
          const merged = typeof window.mergeSpeechTranscriptV23 === 'function'
            ? window.mergeSpeechTranscriptV23(baseExisting, turnMerged, true)
            : [baseExisting, turnMerged].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          window.setExamAnswerV19(qNum, merged, false);
          const ta = document.getElementById(`ex-ta-${qNum}`);
          if (ta) ta.value = merged;
        };
        rec.onerror = (ev) => {
          const code = String((ev && ev.error) || '');
          if (code === 'no-speech' || code === 'aborted') return;
          _ex.speakingManualStop = true;
          if (_ex.speakingRec === rec) _ex.speakingRec = null;
          _ex.speakingQNum = 0;
          const mb = document.getElementById(`ex-mic-btn-${qNum}`);
          if (mb) mb.textContent = '🎙️ Thu âm câu trả lời';
        };
        rec.onend = () => {
          if (_ex.speakingRec !== rec) return;
          _ex.speakingRec = null;
          if (!_ex.speakingManualStop && state.nav === 'exams' && state.exView === 'room' && _ex.speakingQNum === qNum) {
            setTimeout(() => {
              if (!_ex.speakingManualStop && state.nav === 'exams' && state.exView === 'room' && _ex.speakingQNum === qNum) {
                launchExamSr();
              }
            }, 80);
            return;
          }
          _ex.speakingQNum = 0;
          const mb = document.getElementById(`ex-mic-btn-${qNum}`);
          if (mb) mb.textContent = '🎙️ Thu âm câu trả lời';
        };
        rec.start();
        const mb = document.getElementById(`ex-mic-btn-${qNum}`);
        if (mb) mb.textContent = '⏹️ Đang nghe… Bấm để dừng';
      } catch {
        _ex.speakingRec = null;
        _ex.speakingQNum = 0;
        const mb = document.getElementById(`ex-mic-btn-${qNum}`);
        if (mb) mb.textContent = '🎙️ Thu âm câu trả lời';
      }
    };
    launchExamSr();
  };

  window.submitActiveExamV19 = function (autoTimed = false) {
    ensureExamStateV19();
    const sess = state.exSession;
    if (!sess) return;
    stopExamMediaAndTimersV19();

    const exam = getExamByIdV19(sess.examId) || { id: sess.examId, program: sess.program, skill: sess.skill, title: sess.title, minutes: 40 };
    let correct = 0;
    let totalObj = 0;
    let totalWordsSub = 0;
    const wrongNums = [];
    const details = [];

    (sess.sections || []).forEach(sec => {
      (sec.groups || []).forEach(grp => {
        (grp.questions || []).forEach(q => {
          const ua = sess.answers[q.num];
          const ok = isQuestionCorrectV19(grp, q, ua);
          const isSubj = grp.type === 'writing' || grp.type === 'speaking';
          if (isSubj) {
            totalWordsSub += String(ua || '').trim().split(/\s+/).filter(Boolean).length;
          } else {
            totalObj++;
            if (ok) correct++;
            else wrongNums.push(q.num);
          }
          details.push({
            secId: sec.id,
            secName: sec.name,
            num: q.num,
            type: grp.type,
            qText: q.q,
            isHtml: q.isHtml,
            userAns: ua || '—',
            correctKey: fmtCorrectKeyDisplayV19(grp, q),
            ok,
            exp: q.exp || ''
          });
        });
      });
    });

    const scoreSummary = computeExamScoreSummaryV19(exam, correct, totalObj, totalWordsSub);
    const resultObj = {
      examId: sess.examId,
      title: sess.title,
      program: sess.program,
      skill: sess.skill,
      mode: sess.mode,
      isRetryWrong: sess.isRetryWrong,
      sections: sess.sections,
      answers: { ...sess.answers },
      correct,
      totalObj,
      totalWordsSub,
      accuracyPct: totalObj > 0 ? Math.round((correct / totalObj) * 100) : Math.min(100, Math.round((totalWordsSub / 250) * 100)),
      scoreLabel: scoreSummary.primaryLabel,
      scoreSub: scoreSummary.subLabel,
      badgeCls: scoreSummary.badgeCls,
      elapsedSec: sess.elapsedSec || 0,
      wrongNums,
      details,
      submittedAt: new Date().toLocaleTimeString('vi-VN')
    };

    state.exLastResult = resultObj;
    const map = state.exAttemptsMap || {};
    if (!Array.isArray(map[exam.id])) map[exam.id] = [];
    map[exam.id].unshift({
      scoreLabel: resultObj.scoreLabel,
      correct,
      totalObj,
      accuracyPct: resultObj.accuracyPct,
      elapsedSec: resultObj.elapsedSec,
      date: new Date().toLocaleDateString('vi-VN')
    });
    map[exam.id] = map[exam.id].slice(0, 8);
    state.exAttemptsMap = map;
    safeSaveAttemptsV19(map);

    if (state.currentUser && !isAdmin()) {
      state.currentUser.coins = (state.currentUser.coins || 0) + 40;
      state.currentUser.grindPts = (state.currentUser.grindPts || 0) + 60;
      state.currentUser.streak = (state.currentUser.streak || 0) + 1;
      state.currentUser.updatedAt = Date.now();
      saveUsers();
      if (typeof pushSingleUserToCloud === 'function') pushSingleUserToCloud(state.currentUser);
      syncTopRankRewards();
    }

    state.exView = 'result';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!autoTimed && typeof notify === 'function') {
      notify(`🎉 Đã nộp bài thành công! Kết quả: ${resultObj.scoreLabel} (+40 xu & +60 điểm Top)`);
    }
  };

  window.confirmExamExitV19 = function () {
    stopExamMediaAndTimersV19();
    state.exSession = null;
    state.exView = 'intro';
    render();
  };

  // =========================================================================
  // RENDERERS: HUB / INTRO / SPLIT-PANE EXAM ROOM / RESULT & REVIEW
  // =========================================================================
  function renderExamsHubV19(v) {
    ensureExamStateV19();
    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(false);
    const all = getCatalogV19();
    const q = (state.exQuery || '').trim().toLowerCase();

    const filtered = all.filter(ex =>
      (state.exProgram === 'ALL' || ex.program === state.exProgram) &&
      (state.exSkill === 'ALL' || ex.skill === state.exSkill) &&
      (!q || (ex.title + ' ' + ex.collection + ' ' + ex.sourceTag + ' ' + ex.program).toLowerCase().includes(q))
    );

    const byCollection = new Map();
    filtered.forEach(ex => {
      const col = ex.collection || 'Mock Tests';
      if (!byCollection.has(col)) byCollection.set(col, []);
      byCollection.get(col).push(ex);
    });

    const progCounts = { ALL: all.length };
    all.forEach(e => { progCounts[e.program] = (progCounts[e.program] || 0) + 1; });

    const progTabs = [
      { id: 'ALL', label: `Tất cả đề (${progCounts.ALL || 0})` },
      { id: 'IELTS_AC', label: `🌍 IELTS Academic (${progCounts.IELTS_AC || 0})` },
      { id: 'IELTS_GT', label: `📘 IELTS General (${progCounts.IELTS_GT || 0})` },
      { id: 'SAT', label: `🚀 Digital SAT R&W (${progCounts.SAT || 0})` },
      { id: 'TOEIC', label: `💼 TOEIC ETS/YBM (${progCounts.TOEIC || 0})` },
      { id: 'THPT', label: `🎓 THPT Tiếng Anh (${progCounts.THPT || 0})` }
    ];

    const skillTabs = [
      { id: 'ALL', label: 'Tất cả kỹ năng' },
      { id: 'reading', label: '📖 Reading' },
      { id: 'listening', label: '🎧 Listening' },
      { id: 'writing', label: '✍️ Writing' },
      { id: 'speaking', label: '🗣️ Speaking' }
    ];

    const completedCount = Object.keys(state.exAttemptsMap || {}).length;

    v.innerHTML = `
      <div class="space-y-5 max-w-6xl mx-auto">
        <!-- Header Trung Tâm Thi Thử Quốc Tế -->
        <div class="rounded-3xl p-4 sm:p-7 text-white shadow-xl relative overflow-hidden" style="background-color:#064e3b;background:linear-gradient(135deg,#064e3b 0%,#0f766e 50%,#0369a1 100%);">
          ${window.TamnAviation ? `<div class="tamn-sky-header__art pointer-events-none opacity-25" aria-hidden="true">${window.TamnAviation.cloudSvg('cluster', 'tamn-header-cloud')}${window.TamnAviation.planeSvg('cruising', 'tamn-header-plane')}</div>` : ''}
          <div class="relative z-10 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div class="space-y-1.5 max-w-2xl">
              <div class="tamn-kicker text-[11px] font-extrabold text-amber-200">🎓 TRUNG TÂM THI THỬ QUỐC TẾ • 100% TIẾNG ANH</div>
              <h1 class="text-xl sm:text-3xl font-black tracking-tight">Trung Tâm Thi Thử Quốc Tế</h1>
              <p class="text-xs sm:text-sm text-teal-50/90">Chọn bộ đề <strong>IELTS Academic/General, Digital SAT (Reading &amp; Writing), TOEIC ETS/YBM, THPT Tiếng Anh</strong> — chọn chế độ <strong>Exam</strong> (thi thật) hoặc <strong>Practice</strong> (chọn Part &amp; xem đáp án ngay).</p>
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <span class="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">100% TIẾNG ANH • KHÔNG TRÙNG LẶP</span>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-2.5 text-center shrink-0">
              <div class="rounded-2xl bg-slate-950/35 border border-white/20 px-3 py-2 sm:px-4 sm:py-2.5">
                <div class="text-xl font-black text-amber-300">${all.length}</div>
                <div class="text-[10px] text-teal-100 font-bold">Đề Tiếng Anh</div>
              </div>
              <div class="rounded-2xl bg-slate-950/35 border border-white/20 px-3 py-2 sm:px-4 sm:py-2.5">
                <div class="text-xl font-black text-emerald-300">${completedCount}</div>
                <div class="text-[10px] text-teal-100 font-bold">Đề đã làm</div>
              </div>
            </div>
          </div>

          <div class="flex flex-nowrap sm:flex-wrap gap-2 mt-4 pt-4 border-t border-white/15 overflow-x-auto pb-1 tamn-no-scrollbar">
            ${progTabs.map(p => `
              <button type="button" onclick="state.exProgram='${p.id}';render()"
                class="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-extrabold cursor-pointer transition ${state.exProgram === p.id ? 'bg-amber-400 text-slate-950 shadow' : 'bg-white/15 border border-white/25 text-white hover:bg-white/25'}">${p.label}</button>
            `).join('')}
          </div>
        </div>

        <!-- Skill Filter & Search Bar -->
        <div class="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div class="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto pb-1 tamn-no-scrollbar max-w-full">
            ${skillTabs.map(sk => `
              <button type="button" onclick="state.exSkill='${sk.id}';render()"
                class="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${state.exSkill === sk.id ? 'bg-slate-900 text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'}">${sk.label}</button>
            `).join('')}
          </div>
          <input id="ex-hub-search" type="text" value="${escapeHtml(state.exQuery)}" oninput="state.exQuery=this.value;render()"
            placeholder="🔍 Tìm tên đề thi, IELTS VOL, SAT, TOEIC..."
            class="w-full sm:w-72 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-teal-500" />
        </div>

        <!-- Collapsible Collections Grid -->
        ${!filtered.length ? `
          <div class="bg-white rounded-3xl p-10 text-center border border-slate-200 space-y-2">
            <div class="text-3xl">🔍</div>
            <div class="font-bold text-slate-700">Không tìm thấy đề phù hợp với bộ lọc hiện tại.</div>
            <button type="button" onclick="state.exProgram='ALL';state.exSkill='ALL';state.exQuery='';render()" class="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer">Xem tất cả ${all.length} đề thi thử</button>
          </div>` : `
          <div class="space-y-4">
            ${Array.from(byCollection.entries()).map(([colName, list], colIdx) => {
              const isOpen = _ex.openCollections[colName] !== undefined ? _ex.openCollections[colName] : (colIdx < 4 || Boolean(q));
              return `
                <div class="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                  <button type="button" onclick="toggleExamColFolderV19(${jsStrAttr(colName)}, ${!isOpen})"
                    class="w-full px-5 py-3.5 bg-slate-50 hover:bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-left cursor-pointer">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <span class="w-8 h-8 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-black text-sm shrink-0">📁</span>
                      <div class="min-w-0">
                        <div class="font-black text-sm text-slate-900 truncate">${escapeHtml(colName)}</div>
                        <div class="text-[11px] text-slate-500">${list.length} đề tiếng Anh chuẩn quốc tế</div>
                      </div>
                    </div>
                    <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600 shrink-0">${isOpen ? '▲ Thu gọn' : `▼ Mở (${list.length})`}</span>
                  </button>
                  ${isOpen ? `
                    <div class="p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      ${list.map(ex => {
                        const hist = (state.exAttemptsMap && state.exAttemptsMap[ex.id]) || [];
                        const best = hist[0];
                        const skillTag = ex.skill === 'listening' ? '🎧 Listening' : ex.skill === 'writing' ? '✍️ Writing' : ex.skill === 'speaking' ? '🗣️ Speaking' : '📖 Reading';
                        return `
                          <div class="hover-box rounded-2xl border border-slate-200 p-4 bg-white flex flex-col justify-between gap-3 transition" style="--tile-c:#0d9488;">
                            <div class="space-y-1.5">
                              <div class="flex items-center justify-between gap-2 text-[10px] font-extrabold">
                                <span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">${skillTag}</span>
                                <span class="text-slate-400 font-mono">${escapeHtml(ex.level || '')}</span>
                              </div>
                              <div class="font-extrabold text-sm text-slate-900 leading-snug line-clamp-2">${escapeHtml(ex.title)}</div>
                              <div class="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                                <span>📝 ${ex.totalQuestions} câu</span>
                                <span>• ${(ex.sections || []).length} phần</span>
                                <span>• ⏱ ${ex.minutes}'</span>
                              </div>
                            </div>
                            <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                              ${best ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">✓ ${escapeHtml(best.scoreLabel)}</span>` : `<span class="text-[10px] text-slate-400 font-semibold">Chưa làm</span>`}
                              <button type="button" onclick="openExamIntroV19(${jsStrAttr(ex.id)})"
                                class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer shadow-xs">Start →</button>
                            </div>
                          </div>`;
                      }).join('')}
                    </div>` : ''}
                </div>`;
            }).join('')}
          </div>`}
      </div>`;
  }

  window.toggleExamColFolderV19 = function (colName, forceOpen) {
    _ex.openCollections[colName] = typeof forceOpen === 'boolean' ? forceOpen : !_ex.openCollections[colName];
    render();
  };

  function renderExamIntroV19(v) {
    ensureExamStateV19();
    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(false);
    const exam = getExamByIdV19(state.exActiveId);
    if (!exam) { state.exView = 'hub'; return renderExamsHubV19(v); }
    const cfg = state.exIntroCfg;
    const pickedIds = new Set(cfg.selectedSecIds || []);
    const secs = exam.sections || [];
    const hist = (state.exAttemptsMap && state.exAttemptsMap[exam.id]) || [];

    const selectedQuestionsCount = secs.reduce((s, sec) => {
      if (!pickedIds.has(sec.id)) return s;
      return s + (sec.groups || []).reduce((gs, g) => gs + (g.questions || []).length, 0);
    }, 0);

    v.innerHTML = `
      <div class="max-w-5xl mx-auto space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="state.exView='hub';render()" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-700 cursor-pointer hover:bg-slate-50">← Back to Exam Practice</button>
          <span class="px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-extrabold">${escapeHtml(exam.collection)} • ${escapeHtml(exam.sourceTag || '')}</span>
        </div>

        <!-- Test Intro Header Card -->
        <div class="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5">
          <div class="space-y-2">
            <div class="text-xs font-extrabold text-emerald-700 uppercase tracking-wider">${escapeHtml(exam.program)} • ${escapeHtml(exam.skill)}</div>
            <h1 class="text-xl sm:text-2xl font-black text-slate-900">${escapeHtml(exam.title)}</h1>
          </div>

          <div class="grid grid-cols-3 gap-3 max-w-xl">
            <div class="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-center">
              <div class="text-[10px] font-extrabold text-slate-400 uppercase">QUESTIONS</div>
              <div class="text-xl font-black text-slate-900 mt-0.5">${selectedQuestionsCount || exam.totalQuestions}</div>
            </div>
            <div class="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-center">
              <div class="text-[10px] font-extrabold text-slate-400 uppercase">SECTIONS</div>
              <div class="text-xl font-black text-slate-900 mt-0.5">${pickedIds.size} / ${secs.length}</div>
            </div>
            <div class="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-center">
              <div class="text-[10px] font-extrabold text-slate-400 uppercase">MINUTES</div>
              <div class="text-xl font-black text-emerald-700 mt-0.5">${cfg.timeMin === 0 ? '∞' : cfg.timeMin === 'default' ? exam.minutes : cfg.timeMin}</div>
            </div>
          </div>

          <div class="grid lg:grid-cols-12 gap-5 pt-2 border-t border-slate-100">
            <!-- Left: Sections Overview & Recent History -->
            <div class="lg:col-span-6 space-y-4">
              <div>
                <h2 class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Cấu trúc bài thi (${secs.length} phần)</h2>
                <div class="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                  ${secs.map(sec => {
                    const qCnt = (sec.groups || []).reduce((n, g) => n + (g.questions || []).length, 0);
                    return `
                      <div class="px-4 py-3 bg-white flex items-center justify-between gap-2 text-xs">
                        <div class="min-w-0">
                          <div class="font-extrabold text-slate-900">${escapeHtml(sec.name)}</div>
                          <div class="text-[11px] text-slate-500 truncate">${escapeHtml(sec.title || '')}</div>
                        </div>
                        <span class="px-2.5 py-0.5 rounded-full bg-slate-100 font-mono font-bold text-slate-700 shrink-0">${qCnt} câu</span>
                      </div>`;
                  }).join('')}
                </div>
              </div>

              ${hist.length ? `
                <div>
                  <h2 class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Lịch sử làm đề này</h2>
                  <div class="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/70">
                    ${hist.slice(0, 4).map(h => `
                      <div class="px-3.5 py-2 flex items-center justify-between text-xs">
                        <span class="font-black text-emerald-700">${escapeHtml(h.scoreLabel)} (${h.correct}/${h.totalObj})</span>
                        <span class="text-[11px] font-mono text-slate-500">⏱ ${fmtSecClockV19(h.elapsedSec)} • ${escapeHtml(h.date || '')}</span>
                      </div>`).join('')}
                  </div>
                </div>` : ''}
            </div>

            <!-- Right: Test Configuration Panel -->
            <div class="lg:col-span-6 bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
              <!-- TEST MODE -->
              <div class="space-y-2">
                <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">TEST MODE</div>
                <div class="grid grid-cols-2 gap-2.5">
                  <button type="button" onclick="setExamIntroModeV19('exam')"
                    class="text-left p-3 rounded-2xl border cursor-pointer transition ${cfg.mode === 'exam' ? 'bg-emerald-50 border-emerald-600' : 'bg-white border-slate-200 hover:border-slate-300'}">
                    <div class="font-black text-xs text-slate-900 flex items-center justify-between">
                      <span>🎯 Exam</span>
                      ${cfg.mode === 'exam' ? '<span class="text-emerald-600">✓</span>' : ''}
                    </div>
                    <div class="text-[11px] text-slate-600 mt-1">Thi thật, đồng hồ chuẩn & nộp bài mới xem đáp án.</div>
                  </button>
                  <button type="button" onclick="setExamIntroModeV19('practice')"
                    class="text-left p-3 rounded-2xl border cursor-pointer transition ${cfg.mode === 'practice' ? 'bg-emerald-50 border-emerald-600' : 'bg-white border-slate-200 hover:border-slate-300'}">
                    <div class="font-black text-xs text-slate-900 flex items-center justify-between">
                      <span>🌱 Practice</span>
                      ${cfg.mode === 'practice' ? '<span class="text-emerald-600">✓</span>' : ''}
                    </div>
                    <div class="text-[11px] text-slate-600 mt-1">Tùy chỉnh thời gian, xem đáp án & giải thích tức thì.</div>
                  </button>
                </div>

                ${cfg.mode === 'practice' ? `
                  <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-emerald-200 text-xs cursor-pointer">
                    <span class="font-bold text-slate-800">👁️ Show the answer right after choosing</span>
                    <input type="checkbox" ${cfg.instantCheck ? 'checked' : ''} onchange="state.exIntroCfg.instantCheck=this.checked;render()" class="w-4 h-4 accent-emerald-600 cursor-pointer" />
                  </label>` : ''}
              </div>

              <!-- PRACTICE TIME -->
              <div class="space-y-1.5">
                <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">PRACTICE TIME</div>
                <div class="flex flex-wrap gap-1.5">
                  ${[
                    ['default', `Mặc định (${exam.minutes}')`],
                    [0, 'Không giới hạn (∞)'],
                    [15, "15'"],
                    [30, "30'"],
                    [45, "45'"],
                    [60, "60'"],
                    [90, "90'"],
                    [120, "120'"]
                  ].map(([val, lbl]) => `
                    <button type="button" onclick="state.exIntroCfg.timeMin=${typeof val === 'string' ? `'${val}'` : val};render()"
                      class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${cfg.timeMin === val ? 'bg-slate-900 text-white border-transparent' : 'bg-white border-slate-200 text-slate-700'}">${lbl}</button>
                  `).join('')}
                </div>
              </div>

              <!-- CHOOSE SECTIONS TO TAKE -->
              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Choose sections to take</span>
                  <div class="flex gap-2 text-[11px] font-bold">
                    <button type="button" onclick="selectAllExamSectionsV19(true)" class="text-teal-700 hover:underline cursor-pointer">Select all</button>
                    <button type="button" onclick="selectAllExamSectionsV19(false)" class="text-rose-600 hover:underline cursor-pointer">Clear</button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  ${secs.map(sec => {
                    const checked = pickedIds.has(sec.id);
                    const qCnt = (sec.groups || []).reduce((n, g) => n + (g.questions || []).length, 0);
                    return `
                      <button type="button" onclick="toggleExamSectionPickV19(${jsStrAttr(sec.id)})"
                        class="px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer transition flex items-center gap-1.5 ${checked ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs' : 'bg-white text-slate-700 border-slate-200'}">
                        <span>${checked ? '✓' : '+'}</span>
                        <span>${escapeHtml(sec.name)} (${qCnt}c)</span>
                      </button>`;
                  }).join('')}
                </div>
              </div>

              <button id="ex-start-test-btn" type="button" onclick="startActiveExamAttemptV19()"
                class="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-lg cursor-pointer transition">
                ▶ START THE TEST (${selectedQuestionsCount} câu)
              </button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderExamRoomShellV19(v) {
    ensureExamStateV19();
    const sess = state.exSession;
    if (!sess || !sess.sections.length) { state.exView = 'hub'; return renderExamsHubV19(v); }
    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(true);
    const activeSec = sess.sections.find(s => s.id === sess.activeSecId) || sess.sections[0];
    const answeredCount = Object.values(sess.answers).filter(x => x !== undefined && x !== null && String(x).trim() !== '').length;

    const allPalNums = [];
    sess.sections.forEach(s => (s.groups || []).forEach(g => (g.questions || []).forEach(q => allPalNums.push({ num: q.num, secId: s.id }))));

    const timerText = sess.timeLimitSec > 0 ? fmtSecClockV19(sess.remainingSec) : fmtSecClockV19(sess.elapsedSec);

    v.innerHTML = `
      <div class="max-w-7xl mx-auto space-y-3">
        <!-- Top Sticky ExamRoomShell Bar -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm px-3.5 py-2.5 md:sticky md:top-14 z-20 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <button type="button" onclick="confirmExamExitV19()" class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-xs font-extrabold text-slate-700 cursor-pointer shrink-0">✕ Exit</button>
              <div class="min-w-0">
                <div class="font-black text-xs sm:text-sm text-slate-900 truncate">${escapeHtml(sess.title)}</div>
                <div class="text-[10px] font-bold text-slate-500">${sess.mode === 'practice' ? '🌱 Practice Mode' : '🎯 Exam Mode'}${sess.instantCheck ? ' • Hiện đáp án ngay' : ''}</div>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <span class="px-3 py-1 rounded-xl bg-slate-100 font-mono text-xs font-black text-slate-900">⏱ <span id="ex-timer-lbl">${timerText}</span></span>
              <button type="button" onclick="highlightSelectedExamTextV19()" class="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold cursor-pointer">🖍️ Highlight</button>
              <button type="button" onclick="state.exShowNotePad=!state.exShowNotePad;document.getElementById('ex-notepad-box')?.classList.toggle('hidden')" class="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold cursor-pointer">📝 Ghi chú</button>
              <span class="px-2.5 py-1 rounded-xl bg-teal-50 text-teal-800 text-xs font-mono font-black">Đã làm <span id="ex-ans-counter">${answeredCount}/${sess.totalQ}</span></span>
              <button id="ex-submit-btn" type="button" onclick="submitActiveExamV19(false)" class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer shadow">✓ Submit</button>
            </div>
          </div>

          ${(activeSec.audioUrl || sess.audioUrl || activeSec.ttsScript) ? (() => {
            const roomAudioUrl = activeSec.audioUrl || sess.audioUrl || '';
            return `
            <div class="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-100">
              ${roomAudioUrl ? `
                <span class="text-[11px] font-extrabold text-sky-800">🎧 Listening Audio:</span>
                <audio id="ex-room-audio" controls src="${escapeHtml(roomAudioUrl)}" class="h-8 flex-1 min-w-[200px]" preload="metadata" onerror="document.getElementById('ex-tts-fallback-btn')?.classList.remove('hidden')"></audio>
                <button id="ex-tts-fallback-btn" type="button" onclick="playExamSectionFallbackAudioV21()" class="hidden px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer">▶ Nghe Audio AI Dự Phòng</button>
              ` : ''}
              ${activeSec.ttsScript ? `
                <button id="ex-tts-play-btn" type="button" onclick="playExamTtsAudioV19(${jsStrAttr(activeSec.ttsScript)})"
                  class="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer">▶ Nghe Hội Thoại AI</button>
              ` : ''}
            </div>`;
          })() : ''}

          <div class="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
            <div id="ex-progress-bar" class="h-full bg-emerald-500 transition-all duration-300" style="width:${Math.round((answeredCount / Math.max(1, sess.totalQ)) * 100)}%"></div>
          </div>
        </div>

        <!-- Floating Scratchpad Note -->
        <div id="ex-notepad-box" class="${state.exShowNotePad ? '' : 'hidden '}bg-amber-50/95 border border-amber-300 rounded-2xl p-3 space-y-1.5">
          <div class="flex items-center justify-between text-xs font-extrabold text-amber-900">
            <span>📝 Ghi chú nháp trong phòng thi</span>
            <button type="button" onclick="state.exShowNotePad=false;document.getElementById('ex-notepad-box')?.classList.add('hidden')" class="text-xs font-bold cursor-pointer">✕ Đóng</button>
          </div>
          <textarea oninput="state.exNotesText=this.value" rows="3" placeholder="Ghi nhanh từ khóa, paraphrase hoặc note khi nghe..." class="w-full p-2.5 rounded-xl bg-white border border-amber-200 text-xs">${escapeHtml(state.exNotesText)}</textarea>
        </div>

        <!-- Mobile Passage/Questions Switcher -->
        <div class="md:hidden flex gap-1.5 bg-slate-100 p-1 rounded-2xl scroll-mt-16">
          <button id="ex-mob-btn-both" type="button" onclick="setExamMobilePaneV19('both')" class="flex-1 py-2 px-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${state.exMobPane === 'both' ? 'bg-teal-600 text-white shadow-xs' : 'bg-white text-slate-700'}">📄+✏️ Cả Đề &amp; Câu</button>
          <button id="ex-mob-btn-pass" type="button" onclick="setExamMobilePaneV19('passage')" class="flex-1 py-2 px-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${state.exMobPane === 'passage' ? 'bg-teal-600 text-white shadow-xs' : 'bg-white text-slate-700'}">📄 Đề bài</button>
          <button id="ex-mob-btn-ques" type="button" onclick="setExamMobilePaneV19('questions')" class="flex-1 py-2 px-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${state.exMobPane === 'questions' ? 'bg-teal-600 text-white shadow-xs' : 'bg-white text-slate-700'}">✏️ Câu hỏi (${sess.totalQ})</button>
        </div>

        <!-- 50/50 SPLIT PANE -->
        <div class="grid md:grid-cols-12 gap-4 items-start">
          <!-- Left Pane: Passage / Stimulus / Chart -->
          <div id="ex-left-pane" class="${state.exMobPane === 'questions' ? 'hidden ' : ''}${state.exMobPane === 'both' ? 'max-h-[44vh] overflow-y-auto ' : ''}md:block md:col-span-6 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs md:max-h-[calc(100vh-245px)] md:overflow-y-auto space-y-3" data-scroll-id="ex-left-scroll">
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <span class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[11px] font-black">${escapeHtml(activeSec.name)}</span>
              <span class="text-[11px] text-slate-400">Bôi đen chữ + bấm 🖍️ Highlight</span>
            </div>
            <h2 class="text-base sm:text-lg font-black text-slate-900">${escapeHtml(activeSec.title || '')}</h2>
            <div id="ex-passage-body" class="prose prose-sm max-w-none text-slate-800 leading-relaxed space-y-3 text-xs sm:text-[13.5px]">
              ${activeSec.passageHtml || ''}
            </div>
            ${sess.mode === 'practice' && activeSec.transcriptHtml ? `
              <details class="pt-3 border-t border-slate-100 text-xs">
                <summary class="font-extrabold text-indigo-700 cursor-pointer">📜 Xem Transcript / Gợi ý Practice</summary>
                <div class="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 leading-relaxed text-slate-700">${activeSec.transcriptHtml}</div>
              </details>` : ''}
          </div>

          <!-- Right Pane: Interactive Question Groups -->
          <div id="ex-right-pane" class="${state.exMobPane === 'passage' ? 'hidden ' : ''}md:block md:col-span-6 space-y-4 md:max-h-[calc(100vh-245px)] md:overflow-y-auto pr-0.5" data-scroll-id="ex-right-scroll">
            ${(activeSec.groups || []).map(grp => `
              <div class="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
                <div class="border-b border-slate-100 pb-2.5 space-y-1">
                  <div class="font-black text-xs sm:text-sm text-teal-900">${escapeHtml(grp.title || '')}</div>
                  ${grp.note ? `<div class="text-[11px] text-slate-600 font-semibold">${escapeHtml(grp.note)}</div>` : ''}
                </div>

                ${grp.type === 'heading' && Array.isArray(grp.hb) && grp.hb.length ? `
                  <div class="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-1">
                    <div class="font-extrabold text-indigo-900">List of Headings:</div>
                    ${grp.hb.map((h, hi) => `<div><strong class="font-mono">${hi + 1}.</strong> ${escapeHtml(h)}</div>`).join('')}
                  </div>` : ''}

                <div class="space-y-3.5">
                  ${(grp.questions || []).map(q => {
                    const curAns = sess.answers[q.num];
                    const isFlag = Boolean(sess.flagged[q.num]);
                    return `
                      <div id="ex-qcard-${q.num}" class="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/90 space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                          <span class="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-mono text-xs font-black">Câu ${q.num}</span>
                          <button id="ex-flag-btn-${q.num}" type="button" onclick="toggleExamFlagV19(${q.num})"
                            class="px-2 py-0.5 rounded-lg text-[11px] font-bold cursor-pointer border ${isFlag ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-slate-50 text-slate-500 border-slate-200'}">${isFlag ? '🚩 Đã đánh dấu' : '🏳️ Đánh dấu'}</button>
                        </div>

                        <div class="text-xs sm:text-[13px] font-semibold text-slate-900 leading-relaxed space-y-1.5">
                          ${q.isHtml ? q.q : escapeHtml(q.q)}
                        </div>

                        ${renderQuestionInputControlV19(grp, q, curAns)}

                        <div id="ex-fb-${q.num}" class="hidden"></div>
                      </div>`;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Bottom Section Tabs & Numbered Question Palette -->
        <div class="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">
              ${sess.sections.map(s => `
                <button type="button" onclick="switchExamSectionV19(${jsStrAttr(s.id)})"
                  class="px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer border ${s.id === activeSec.id ? 'bg-slate-900 text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'}">${escapeHtml(s.name)}</button>
              `).join('')}
            </div>
            <div class="text-[11px] text-slate-500 font-semibold">Xanh: Đã trả lời • Viền vàng: Đánh dấu</div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${allPalNums.map(item => {
              const a = sess.answers[item.num];
              const hasA = a !== undefined && a !== null && String(a).trim() !== '';
              const flg = Boolean(sess.flagged[item.num]);
              return `
                <button id="ex-pal-${item.num}" type="button" onclick="jumpToExamQuestionV19(${item.num})"
                  class="w-8 h-8 rounded-lg font-mono text-xs font-extrabold cursor-pointer transition border flex items-center justify-center relative ${hasA ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs' : 'bg-white text-slate-700 border-slate-300 hover:border-teal-500'} ${flg ? 'ring-2 ring-amber-400' : ''}">${item.num}</button>`;
            }).join('')}
          </div>
        </div>
      </div>`;

    if (sess.instantCheck) {
      Object.keys(sess.answers).forEach(k => renderInstantQuestionFeedbackV19(Number(k)));
    }
  }

  function renderQuestionInputControlV19(grp, q, curAns) {
    const tp = String((grp && grp.type) || 'mc').toLowerCase();
    if (tp === 'writing' || tp === 'speaking') {
      const wc = String(curAns || '').trim().split(/\s+/).filter(Boolean).length;
      return `
        <div class="space-y-2">
          ${tp === 'speaking' ? `
            <div class="flex items-center justify-between gap-2">
              <button id="ex-mic-btn-${q.num}" type="button" onclick="toggleExamSpeakingMicV19(${q.num})"
                class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer shadow-xs">${_ex.speakingQNum === q.num ? '⏹️ Đang nghe… Bấm để dừng' : '🎙️ Thu âm câu trả lời'}</button>
              <span class="text-[11px] font-mono text-slate-500">${wc} từ</span>
            </div>` : `
            <div class="flex justify-between text-[11px] font-mono text-slate-500">
              <span>Mục tiêu: ${q.minWords || 150}+ từ</span>
              <span id="ex-wc-${q.num}">${wc} từ</span>
            </div>`}
          <textarea id="ex-ta-${q.num}" rows="${tp === 'writing' ? 9 : 4}"
            oninput="setExamAnswerV19(${q.num},this.value,false);var el=document.getElementById('ex-wc-${q.num}');if(el)el.textContent=(this.value.trim().split(/\\s+/).filter(Boolean).length)+' từ';"
            placeholder="${tp === 'writing' ? 'Viết bài làm tiếng Anh của bạn tại đây...' : 'Nói qua Mic ở trên hoặc nhập câu trả lời Speaking tại đây...'}"
            class="w-full p-3 rounded-xl bg-white border border-slate-300 focus:border-teal-600 text-xs sm:text-sm leading-relaxed outline-none">${escapeHtml(curAns || '')}</textarea>
        </div>`;
    }

    if (tp === 'gap') {
      return `
        <input id="ex-inp-${q.num}" type="text" value="${escapeHtml(curAns || '')}"
          oninput="setExamAnswerV19(${q.num},this.value,false)"
          placeholder="Nhập từ / số chính xác..."
          class="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-300 focus:border-teal-600 text-xs sm:text-sm font-bold text-slate-900 outline-none" />`;
    }

    if (tp === 'heading') {
      const hb = (grp && grp.hb) || [];
      return `
        <select onchange="setExamAnswerV19(${q.num},this.value,false)"
          class="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold">
          <option value="">-- Chọn tiêu đề phù hợp (1–${hb.length}) --</option>
          ${hb.map((h, hi) => `<option value="${hi}" ${String(curAns) === String(hi) ? 'selected' : ''}>${hi + 1}. ${escapeHtml(h)}</option>`).join('')}
        </select>`;
    }

    const opts = q.opts || [];
    return `
      <div class="space-y-1.5">
        ${opts.map((optStr, oi) => {
          const val = (tp === 'tfng' || tp === 'ynng')
            ? String(optStr).trim().toUpperCase()
            : chr65(oi);
          const picked = String(curAns || '').trim().toUpperCase() === val;
          return `
            <button type="button" data-ex-opt="${q.num}" data-val="${escapeHtml(val)}"
              onclick="setExamAnswerV19(${q.num},${jsStrAttr(val)},true)"
              class="w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition flex items-start gap-2 ${picked ? 'bg-teal-600 text-white border-teal-700 shadow-xs' : 'bg-white hover:bg-teal-50/70 border-slate-200 text-slate-800'}">
              <span>${escapeHtml(optStr)}</span>
            </button>`;
        }).join('')}
      </div>`;
  }

  function chr65(idx) {
    return String.fromCharCode(65 + idx);
  }

  function renderExamResultV19(v) {
    ensureExamStateV19();
    if (window.TamnAviation && typeof window.TamnAviation.setFocusMode === 'function') window.TamnAviation.setFocusMode(false);
    const res = state.exLastResult;
    if (!res) { state.exView = 'hub'; return renderExamsHubV19(v); }

    v.innerHTML = `
      <div class="max-w-5xl mx-auto space-y-5">
        <!-- Result Hero Banner -->
        <div class="rounded-3xl p-6 sm:p-8 text-white shadow-2xl space-y-4" style="background-color:#0f172a;background:linear-gradient(135deg,#0f172a 0%,#064e3b 55%,#0369a1 100%);">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="tamn-kicker text-[11px] font-extrabold text-teal-200">🏁 KẾT QUẢ BÀI THI THỬ</div>
              <h1 class="text-xl sm:text-2xl font-black mt-1.5">${escapeHtml(res.title)}</h1>
            </div>
            <div class="px-5 py-3 rounded-2xl bg-white text-slate-950 text-center shadow-lg">
              <div class="text-[10px] font-extrabold uppercase text-slate-500">Điểm / Band Quy Đổi</div>
              <div class="text-2xl sm:text-3xl font-black text-teal-700">${escapeHtml(res.scoreLabel)}</div>
              <div class="text-[11px] font-bold text-slate-600">${escapeHtml(res.scoreSub)}</div>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-3 text-center">
            <div class="rounded-2xl bg-white/10 border border-white/15 p-3">
              <div class="text-lg font-black text-emerald-300">${res.accuracyPct}%</div>
              <div class="text-[11px] text-teal-100">Độ chính xác</div>
            </div>
            <div class="rounded-2xl bg-white/10 border border-white/15 p-3">
              <div class="text-lg font-black text-amber-300">⏱ ${fmtSecClockV19(res.elapsedSec)}</div>
              <div class="text-[11px] text-teal-100">Thời gian làm bài</div>
            </div>
            <div class="rounded-2xl bg-white/10 border border-white/15 p-3">
              <div class="text-lg font-black text-rose-300">${(res.wrongNums || []).length} câu</div>
              <div class="text-[11px] text-teal-100">Cần ôn lại</div>
            </div>
          </div>

          <div class="flex flex-wrap gap-2.5 pt-2">
            ${(res.wrongNums || []).length ? `
              <button type="button" onclick="retryExamWrongQuestionsV19()" class="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shadow-lg">🔄 Làm lại ${res.wrongNums.length} câu sai</button>` : ''}
            <button type="button" onclick="openExamIntroV19(${jsStrAttr(res.examId)})" class="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-extrabold text-xs cursor-pointer">🔁 Làm lại đề này</button>
            <button type="button" onclick="state.exView='hub';render()" class="px-4 py-2.5 rounded-2xl bg-white text-slate-900 font-extrabold text-xs cursor-pointer">← Danh sách đề Thi Thử</button>
          </div>
        </div>

        <!-- Question-by-Question Review & Explanations -->
        <div class="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-black text-sm text-slate-900">
            📖 Đáp Án & Giải Thích Chi Tiết Từng Câu (${res.details.length} câu)
          </div>
          <div class="divide-y divide-slate-100">
            ${res.details.map(d => `
              <div class="p-4 sm:p-5 space-y-2 text-xs ${d.ok ? 'bg-emerald-50/35' : 'bg-rose-50/35'}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-lg font-mono font-black ${d.ok ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}">Câu ${d.num}</span>
                    <span class="text-[11px] font-bold text-slate-500">${escapeHtml(d.secName)}</span>
                  </div>
                  <div class="flex items-center gap-2 font-mono">
                    <span class="px-2 py-0.5 rounded bg-white border border-slate-200">Bạn chọn: <strong>${escapeHtml(String(d.userAns).slice(0, 60))}</strong></span>
                    <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black">Đáp án: ${escapeHtml(String(d.correctKey).slice(0, 80))}</span>
                  </div>
                </div>
                <div class="font-semibold text-slate-900">${d.isHtml ? d.qText : escapeHtml(d.qText)}</div>
                ${d.exp ? `<div class="p-3 rounded-xl bg-white border border-slate-200/80 text-slate-700 leading-relaxed">${d.exp}</div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Listening Audio Scripts / Passages on Review -->
        ${(res.sections || []).some(s => s.transcriptHtml) ? `
          <div class="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h2 class="font-black text-sm text-slate-900">📜 Transcript / Hướng dẫn chi tiết</h2>
            ${(res.sections || []).filter(s => s.transcriptHtml).map(s => `
              <details class="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                <summary class="font-extrabold text-teal-800 cursor-pointer">${escapeHtml(s.name)} — ${escapeHtml(s.title || '')}</summary>
                <div class="mt-2 space-y-1.5 text-slate-700 leading-relaxed">${s.transcriptHtml}</div>
              </details>`).join('')}
          </div>` : ''}
      </div>`;
  }

  window.renderExamsCenterV19 = function (v) {
    ensureExamStateV19();
    if (state.exView === 'intro') return renderExamIntroV19(v);
    if (state.exView === 'room') return renderExamRoomShellV19(v);
    if (state.exView === 'result') return renderExamResultV19(v);
    return renderExamsHubV19(v);
  };
})();
