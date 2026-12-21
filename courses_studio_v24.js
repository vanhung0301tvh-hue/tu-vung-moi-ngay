/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v24.0 — ULTRA COURSES STUDIO (IELTS & TOEIC 2025)
 * Exclusive to ULTRA plan & Admin. Replaces legacy courses view completely.
 * Uses Google Drive file preview iframes + per-lesson auto-graded quizzes.
 * ========================================================================== */

(function () {
  const QUIZ_STORE_KEY = 'tamn_course_quiz_v24';
  const uiState = {
    filter: 'ALL',
    search: '',
    quizDraft: {}, // { [courseSlug_lessonId]: { [qIdx]: optIdx } }
    quizShowResult: {}, // { [courseSlug_lessonId]: boolean }
  };

  function getCoursesRaw() {
    return Array.isArray(window.COURSES_V24) ? window.COURSES_V24 : [];
  }

  function getStats() {
    const s = window.COURSES_STATS_V24;
    if (s && typeof s === 'object') return s;
    const list = getCoursesRaw();
    let lessons = 0, videos = 0, docs = 0, quizQuestions = 0;
    list.forEach(c => {
      (c.lessons || []).forEach(l => {
        lessons++;
        videos += (l.videos || []).length;
        docs += (l.docs || []).length;
        quizQuestions += (l.quiz || []).length;
      });
      docs += (c.docs || []).length;
    });
    return {
      programs: 2,
      courses: list.length,
      ieltsCourses: list.filter(c => c.program === 'IELTS').length,
      toeicCourses: list.filter(c => c.program === 'TOEIC').length,
      lessons,
      videos,
      docs,
      quizQuestions,
    };
  }

  function esc(val) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(val);
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function jsArg(val) {
    if (typeof window.jsStrAttr === 'function') return window.jsStrAttr(val);
    return JSON.stringify(String(val == null ? '' : val)).replace(/"/g, '&quot;');
  }

  function toastMsg(msg) {
    if (typeof window.notify === 'function') window.notify(msg);
  }

  function loadQuizStore() {
    try {
      const parsed = JSON.parse(localStorage.getItem(QUIZ_STORE_KEY) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveQuizStore(store) {
    try { localStorage.setItem(QUIZ_STORE_KEY, JSON.stringify(store)); } catch {}
  }

  function getLessonKey(slug, lessonId) {
    return `${slug}_${lessonId}`;
  }

  function getDoneMap() {
    if (!state.currentUser) return {};
    if (!state.currentUser.completedCourseLessons || typeof state.currentUser.completedCourseLessons !== 'object') {
      state.currentUser.completedCourseLessons = {};
    }
    return state.currentUser.completedCourseLessons;
  }

  window.hasUltraCourseAccessV24 = function () {
    if (typeof state === 'undefined' || !state.currentUser) return false;
    const isAdm = typeof window.isAdmin === 'function' && window.isAdmin();
    const plan = typeof window.getEffectivePlan === 'function' ? window.getEffectivePlan() : (state.currentUser.planTier || 'free');
    return Boolean(isAdm || plan === 'ultra');
  };

  function blockIfNotUltra() {
    if (window.hasUltraCourseAccessV24()) return false;
    toastMsg('👑 Mục Khóa học & Tiến độ chỉ dành riêng cho tài khoản gói ULTRA!');
    return true;
  }

  window.getCoursesCatalogV23 = function () {
    return getCoursesRaw().map(c => ({
      slug: c.slug,
      id: c.id || c.slug,
      program: c.program || 'IELTS',
      level: c.level || '',
      title: c.title,
      subtitle: c.subtitle || '',
      docs: Array.isArray(c.docs) ? c.docs : [],
      videoCount: Number(c.videoCount || 0),
      docCount: Number(c.docCount || 0),
      lessons: (Array.isArray(c.lessons) ? c.lessons : []).map((l, idx) => ({
        id: l.id || `l${idx + 1}`,
        title: l.title || `Bài ${idx + 1}`,
        summary: `${(l.videos || []).length} video • ${(l.docs || []).length} tài liệu • ${(l.quiz || []).length} bài tập`,
        videos: Array.isArray(l.videos) ? l.videos : [],
        docs: Array.isArray(l.docs) ? l.docs : [],
        folderId: l.folderId || '',
        quiz: Array.isArray(l.quiz) ? l.quiz : [],
      })),
    }));
  };

  function findCourse(slug) {
    return window.getCoursesCatalogV23().find(c => c.slug === slug || String(c.id) === String(slug)) || null;
  }

  function findLesson(course, lessonId) {
    if (!course || !course.lessons.length) return null;
    if (lessonId) {
      const hit = course.lessons.find(l => String(l.id) === String(lessonId));
      if (hit) return hit;
    }
    return course.lessons[0];
  }

  function rerenderCourses() {
    if (typeof window.render === 'function') window.render();
  }

  window.setCoursesFilterV24 = function (flt) {
    uiState.filter = flt || 'ALL';
    rerenderCourses();
  };

  window.setCoursesSearchV24 = function (val) {
    uiState.search = String(val || '');
    const v = document.getElementById('view');
    if (v && state.nav === 'courses' && !state.openCourseSlug) {
      renderCourseCatalogCardsInto(document.getElementById('courses-grid-v24'));
    }
  };

  window.openCourseDetailV20 = function (slug) {
    if (blockIfNotUltra()) return false;
    state._userHasInteractedV20 = true;
    state.openCourseSlug = slug;
    state.openCourseLessonId = null;
    state.openCourseMediaId = null;
    if (typeof window.scheduleProgressSave === 'function') window.scheduleProgressSave();
    rerenderCourses();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  };

  window.openCourseLessonV24 = function (slug, lessonId) {
    if (blockIfNotUltra()) return false;
    state.openCourseSlug = slug;
    state.openCourseLessonId = lessonId;
    state.openCourseMediaId = null;
    rerenderCourses();
    const stage = document.getElementById('course-lesson-stage');
    if (stage && window.innerWidth < 1024) {
      stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return true;
  };

  window.selectCourseVideoV24 = function (fileId, kind, title) {
    if (blockIfNotUltra()) return false;
    state.openCourseMediaId = fileId;
    state.openCourseMediaKind = kind || 'v';
    state.openCourseMediaTitle = title || '';
    const iframe = document.getElementById('course-media-iframe');
    const titleEl = document.getElementById('course-media-title');
    const extEl = document.getElementById('course-media-ext-link');
    if (iframe && fileId) {
      iframe.src = `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
      if (titleEl) titleEl.textContent = title || 'Đang phát bài học';
      if (extEl) extEl.href = `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
      document.querySelectorAll('[data-course-media-btn]').forEach(btn => {
        const active = btn.getAttribute('data-course-media-btn') === fileId;
        btn.className = active
          ? 'px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-700 text-white cursor-pointer shrink-0'
          : 'px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200 hover:border-teal-500 cursor-pointer shrink-0';
      });
      return true;
    }
    rerenderCourses();
    return true;
  };

  function markLessonComplete(courseSlug, lessonId, forceTrue) {
    const doneMap = getDoneMap();
    const key = getLessonKey(courseSlug, lessonId);
    const prev = Boolean(doneMap[key]);
    const next = forceTrue ? true : !prev;
    doneMap[key] = next;

    if (typeof window.isAdmin === 'function' && window.isAdmin()) {
      if (typeof window.saveJson === 'function') window.saveJson('tamn_admin_courses_v1', doneMap);
    } else if (state.currentUser) {
      if (!prev && next) {
        state.currentUser.coins = Number(state.currentUser.coins || 0) + 20;
        state.currentUser.streak = Number(state.currentUser.streak || 0) + 1;
      }
      if (typeof window.saveUsers === 'function') window.saveUsers();
      if (typeof window.syncTopRankRewards === 'function') window.syncTopRankRewards();
    }
    if (typeof window.syncChromeUi === 'function') window.syncChromeUi();
    if (typeof window.saveLearningProgressNow === 'function') window.saveLearningProgressNow();

    const c = findCourse(courseSlug);
    if (!prev && next && c && c.lessons.length > 0 && c.lessons.every(l => doneMap[getLessonKey(c.slug, l.id)])) {
      rerenderCourses();
      if (typeof window.openRoadmapCertificate === 'function') {
        window.openRoadmapCertificate(c.title, new Date().toLocaleDateString('vi-VN'));
      }
      return true;
    }
    return next;
  }

  window.toggleCourseLessonDone = function (courseSlug, lessonId) {
    if (blockIfNotUltra()) return false;
    const res = markLessonComplete(courseSlug, lessonId, false);
    if (res) toastMsg('🎉 Đã đánh dấu hoàn thành bài học (+20 🪙)!');
    rerenderCourses();
    return res;
  };

  window.pickCourseQuizOptionV24 = function (courseSlug, lessonId, qIdx, optIdx) {
    if (blockIfNotUltra()) return false;
    const key = getLessonKey(courseSlug, lessonId);
    if (!uiState.quizDraft[key]) uiState.quizDraft[key] = {};
    uiState.quizDraft[key][qIdx] = optIdx;
    uiState.quizShowResult[key] = false;
    rerenderCourses();
    return true;
  };

  window.resetCourseQuizV24 = function (courseSlug, lessonId) {
    if (blockIfNotUltra()) return false;
    const key = getLessonKey(courseSlug, lessonId);
    uiState.quizDraft[key] = {};
    uiState.quizShowResult[key] = false;
    rerenderCourses();
    return true;
  };

  window.submitCourseQuizV24 = function (courseSlug, lessonId) {
    if (blockIfNotUltra()) return false;
    const c = findCourse(courseSlug);
    const l = findLesson(c, lessonId);
    if (!c || !l || !l.quiz.length) return false;

    const key = getLessonKey(c.slug, l.id);
    const draft = uiState.quizDraft[key] || {};
    let correct = 0;
    l.quiz.forEach((q, idx) => {
      if (Number(draft[idx]) === Number(q.a)) correct++;
    });
    const total = l.quiz.length;
    const pct = Math.round((correct / Math.max(1, total)) * 100);
    const passed = pct >= 60;

    uiState.quizShowResult[key] = true;
    const store = loadQuizStore();
    store[key] = { correct, total, pct, passed, ts: Date.now(), answers: { ...draft } };
    saveQuizStore(store);

    if (passed) {
      const doneMap = getDoneMap();
      const alreadyDone = Boolean(doneMap[key]);
      markLessonComplete(c.slug, l.id, true);
      toastMsg(alreadyDone ? `✅ Đạt ${correct}/${total} (${pct}%) — Tuyệt vời!` : `🎉 Đạt ${correct}/${total} (${pct}%)! Tự động hoàn thành bài học (+20 🪙)!`);
    } else {
      toastMsg(`📘 Bạn đúng ${correct}/${total} (${pct}%). Xem giải thích và thử lại nhé!`);
    }
    rerenderCourses();
    return { correct, total, pct, passed };
  };

  function renderUltraGate(v) {
    const st = getStats();
    const isGuest = !state.currentUser;
    const curPlan = typeof window.getEffectivePlan === 'function' ? window.getEffectivePlan().toUpperCase() : 'FREE';
    v.innerHTML = `
      <div id="courses-ultra-gate" class="max-w-3xl mx-auto py-4 space-y-5">
        <div class="rounded-3xl p-6 sm:p-8 text-white shadow-lg space-y-4" data-astryx-media="dark" style="background:linear-gradient(135deg,#0b192c 0%,#0f3b5c 55%,#0f766e 100%);">
          <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300">👑 Quyền truy cập đặc quyền • Gói hiện tại: ${esc(isGuest ? 'KHÁCH' : curPlan)}</div>
          <h1 class="text-2xl sm:text-3xl font-black leading-tight">👑 Khóa Học Chuyên Sâu Độc Quyền ULTRA</h1>
          <p class="text-sm text-sky-100 leading-relaxed">
            Toàn bộ thư viện video bài giảng, tài liệu PDF/Ebook và bài tập tự chấm cho 2 chương trình <strong>IELTS Toàn Diện</strong> &amp; <strong>TOEIC 2025</strong> chỉ mở cho tài khoản gói <strong>ULTRA</strong>.
          </p>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div class="rounded-2xl p-3 bg-white/10 border border-white/15 text-center">
              <div class="text-xl font-black text-amber-300">${st.courses}</div>
              <div class="text-[11px] font-semibold text-sky-100">Khóa học chuyên sâu</div>
            </div>
            <div class="rounded-2xl p-3 bg-white/10 border border-white/15 text-center">
              <div class="text-xl font-black text-amber-300">${st.videos.toLocaleString('vi-VN')}</div>
              <div class="text-[11px] font-semibold text-sky-100">Video bài giảng</div>
            </div>
            <div class="rounded-2xl p-3 bg-white/10 border border-white/15 text-center">
              <div class="text-xl font-black text-amber-300">${st.docs.toLocaleString('vi-VN')}</div>
              <div class="text-[11px] font-semibold text-sky-100">Tài liệu &amp; Ebook</div>
            </div>
            <div class="rounded-2xl p-3 bg-white/10 border border-white/15 text-center">
              <div class="text-xl font-black text-amber-300">${st.quizQuestions.toLocaleString('vi-VN')}</div>
              <div class="text-[11px] font-semibold text-sky-100">Câu bài tập tự chấm</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-3 pt-2">
            <button type="button" onclick="go('pricing')" class="min-h-[44px] px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-black cursor-pointer shadow transition">👑 Nâng cấp gói ULTRA ngay</button>
            <button type="button" onclick="go('home')" class="min-h-[44px] px-5 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold cursor-pointer border border-white/25 transition">← Về Trang chủ</button>
          </div>
        </div>

        <div class="grid sm:grid-cols-2 gap-4">
          <div class="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 shadow-sm">
            <div class="text-xs font-black text-teal-700 uppercase">🎯 Chương trình 1</div>
            <h2 class="text-base font-black text-slate-900">IELTS Toàn Diện (${st.ieltsCourses} khóa)</h2>
            <p class="text-xs text-slate-600 leading-relaxed">Ngữ pháp nền tảng, Từ vựng học thuật, Listening cơ bản &amp; luyện đề 7.0+, Reading, Speaking Part 1–2–3 và Writing chuyên sâu cập nhật 2026.</p>
          </div>
          <div class="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 shadow-sm">
            <div class="text-xs font-black text-sky-700 uppercase">💼 Chương trình 2</div>
            <h2 class="text-base font-black text-slate-900">TOEIC 2025 Chuyên Sâu (${st.toeicCourses} khóa)</h2>
            <p class="text-xs text-slate-600 leading-relaxed">Lộ trình trọn gói từ Pre-TOEIC mất gốc, Intermediate 650+ đến Advanced 850+, kèm bài tập trắc nghiệm có giải thích từng bài.</p>
          </div>
        </div>
      </div>`;
  }

  function renderCourseCatalogCardsInto(gridEl) {
    if (!gridEl) return;
    const doneMap = getDoneMap();
    const quizStore = loadQuizStore();
    const q = uiState.search.trim().toLowerCase();
    const list = window.getCoursesCatalogV23().filter(c => {
      if (uiState.filter !== 'ALL' && c.program !== uiState.filter) return false;
      if (!q) return true;
      return (`${c.title} ${c.subtitle} ${c.level} ${c.program}`).toLowerCase().includes(q);
    });

    if (!list.length) {
      gridEl.innerHTML = `<div class="col-span-full bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-600 font-semibold">Không tìm thấy khóa học phù hợp với từ khóa "${esc(uiState.search)}".</div>`;
      return;
    }

    gridEl.innerHTML = list.map(c => {
      const doneCnt = c.lessons.filter(l => doneMap[getLessonKey(c.slug, l.id)]).length;
      const quizDoneCnt = c.lessons.filter(l => quizStore[getLessonKey(c.slug, l.id)] && quizStore[getLessonKey(c.slug, l.id)].passed).length;
      const pct = Math.round((doneCnt / Math.max(1, c.lessons.length)) * 100);
      const isIelts = c.program === 'IELTS';
      return `
        <div onclick="openCourseDetailV20(${jsArg(c.slug)})" class="bg-white rounded-3xl border border-slate-200 hover:border-teal-500 p-5 cursor-pointer shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black ${isIelts ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-sky-50 text-sky-800 border border-sky-200'}">${esc(c.program)}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">${esc(c.level)}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">👑 ULTRA</span>
            </div>
            <h2 class="font-black text-base text-slate-900 leading-snug">${esc(c.title)}</h2>
            <p class="text-xs text-slate-600 leading-relaxed">${esc(c.subtitle)}</p>
          </div>
          <div class="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <div class="flex flex-wrap justify-between gap-1 text-[11px] font-bold text-slate-600">
              <span>🎬 ${c.videoCount} video</span>
              <span>📄 ${c.docCount} tài liệu</span>
              <span>📝 ${quizDoneCnt}/${c.lessons.length} đạt</span>
            </div>
            <div class="flex justify-between font-extrabold">
              <span class="text-slate-700">Tiến độ: ${doneCnt}/${c.lessons.length} bài</span>
              <span class="text-teal-700">${pct}%</span>
            </div>
            <div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div style="width:${pct}%;height:100%;background:#0f766e;"></div></div>
          </div>
        </div>`;
    }).join('');
  }

  function renderCourseDetail(v, c) {
    const doneMap = getDoneMap();
    const quizStore = loadQuizStore();
    const activeLesson = findLesson(c, state.openCourseLessonId);
    const activeIdx = activeLesson ? c.lessons.findIndex(x => String(x.id) === String(activeLesson.id)) : 0;
    const prevLesson = activeIdx > 0 ? c.lessons[activeIdx - 1] : null;
    const nextLesson = activeIdx >= 0 && activeIdx < c.lessons.length - 1 ? c.lessons[activeIdx + 1] : null;

    const completedCount = c.lessons.filter(l => doneMap[getLessonKey(c.slug, l.id)]).length;
    const pct = Math.round((completedCount / Math.max(1, c.lessons.length)) * 100);

    // Resolve active media (video first, then lesson doc, then course doc)
    const allLessonMedia = [];
    if (activeLesson) {
      activeLesson.videos.forEach(m => allLessonMedia.push({ ...m, k: 'v' }));
      activeLesson.docs.forEach(m => allLessonMedia.push({ ...m, k: m.k || 'd' }));
    }
    let curMedia = null;
    if (state.openCourseMediaId) {
      curMedia = allLessonMedia.find(m => m.id === state.openCourseMediaId)
        || c.docs.find(d => d.id === state.openCourseMediaId)
        || { id: state.openCourseMediaId, t: state.openCourseMediaTitle || 'Đang mở tài liệu', k: state.openCourseMediaKind || 'd' };
    }
    if (!curMedia && allLessonMedia.length) curMedia = allLessonMedia[0];

    const lKey = activeLesson ? getLessonKey(c.slug, activeLesson.id) : '';
    const isLessonDone = activeLesson ? Boolean(doneMap[lKey]) : false;
    const savedQuiz = quizStore[lKey] || null;
    const draft = uiState.quizDraft[lKey] || (savedQuiz && savedQuiz.answers ? savedQuiz.answers : {});
    const showResult = uiState.quizShowResult[lKey] === true || (uiState.quizShowResult[lKey] === undefined && Boolean(savedQuiz));

    const docsStripHtml = c.docs.length ? `
      <div class="bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="font-black text-sm text-slate-900">📚 Tài liệu &amp; Ebook Khóa học (${c.docs.length})</div>
          <span class="text-[11px] font-semibold text-slate-600">Bấm để xem ngay hoặc mở Drive</span>
        </div>
        <div class="flex flex-wrap gap-2">
          ${c.docs.map(d => `
            <div class="inline-flex items-center gap-1 rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs">
              <button type="button" onclick="selectCourseVideoV24(${jsArg(d.id)},'d',${jsArg(d.t)})" class="font-bold text-slate-800 hover:text-teal-700 cursor-pointer text-left max-w-[230px] truncate">📄 ${esc(d.t)}</button>
              <a href="https://drive.google.com/file/d/${encodeURIComponent(d.id)}/view" target="_blank" rel="noopener noreferrer" class="text-sky-700 font-extrabold hover:underline shrink-0" aria-label="Mở tài liệu">↗</a>
            </div>
          `).join('')}
        </div>
      </div>` : '';

    const mediaStageHtml = curMedia ? `
      <div class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div id="course-media-title" class="font-extrabold text-sm text-slate-900 truncate">${esc(curMedia.t)}</div>
          <a id="course-media-ext-link" href="https://drive.google.com/file/d/${encodeURIComponent(curMedia.id)}/view" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold border border-slate-200 shrink-0">↗ Mở trên Google Drive</a>
        </div>
        <div class="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
          <iframe id="course-media-iframe" src="https://drive.google.com/file/d/${encodeURIComponent(curMedia.id)}/preview" title="${esc(curMedia.t)}" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>
        </div>
        ${allLessonMedia.length > 1 ? `
          <div class="flex gap-2 overflow-x-auto pb-1">
            ${allLessonMedia.map((m, mi) => `
              <button type="button" data-course-media-btn="${esc(m.id)}" onclick="selectCourseVideoV24(${jsArg(m.id)},${jsArg(m.k)},${jsArg(m.t)})" class="px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${m.id === curMedia.id ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-800 border border-slate-200 hover:border-teal-500'}">
                ${m.k === 'v' ? '🎬' : m.k === 'a' ? '🎧' : '📄'} ${mi + 1}. ${esc(m.t.length > 36 ? m.t.slice(0, 36) + '…' : m.t)}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>` : (activeLesson && activeLesson.folderId ? `
      <div class="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2">
        <div class="text-2xl">📂</div>
        <div class="font-bold text-sm text-slate-900">Bài học đang mở trên thư mục Drive</div>
        <a href="https://drive.google.com/drive/folders/${encodeURIComponent(activeLesson.folderId)}" target="_blank" rel="noopener noreferrer" class="inline-block px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold">↗ Mở thư mục bài học</a>
      </div>` : `
      <div class="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 font-semibold">Bài học này chưa có video đính kèm — hãy làm bài tập tự luyện bên dưới để hoàn thành.</div>`);

    const quizHtml = activeLesson && activeLesson.quiz.length ? `
      <div id="course-lesson-quiz" class="pt-4 border-t border-slate-200 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-base font-black text-slate-900">📝 Bài Tập Tự Luyện (${activeLesson.quiz.length} câu)</h3>
          ${savedQuiz ? `<span class="px-2.5 py-1 rounded-full text-xs font-extrabold ${savedQuiz.passed ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">Gần nhất: ${savedQuiz.correct}/${savedQuiz.total} (${savedQuiz.pct}%)</span>` : `<span class="text-xs font-semibold text-slate-600">Đạt ≥ 60% để tự động hoàn thành bài học</span>`}
        </div>
        <div class="space-y-3">
          ${activeLesson.quiz.map((q, qi) => {
            const picked = draft[qi] !== undefined ? Number(draft[qi]) : -1;
            const isCorrect = showResult && picked === Number(q.a);
            return `
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div class="font-extrabold text-sm text-slate-900">Câu ${qi + 1}: ${esc(q.q)}</div>
                <div class="grid sm:grid-cols-2 gap-2">
                  ${q.o.map((opt, oi) => {
                    let cls = 'bg-white text-slate-800 border-slate-200 hover:border-teal-500';
                    if (showResult) {
                      if (oi === Number(q.a)) cls = 'bg-emerald-50 text-emerald-900 border-emerald-500 font-extrabold';
                      else if (oi === picked) cls = 'bg-rose-50 text-rose-900 border-rose-500 font-bold';
                    } else if (oi === picked) {
                      cls = 'bg-teal-700 text-white border-teal-700 font-extrabold';
                    }
                    return `<button type="button" onclick="pickCourseQuizOptionV24(${jsArg(c.slug)},${jsArg(activeLesson.id)},${qi},${oi})" class="min-h-[40px] text-left px-3 py-2 rounded-xl border cursor-pointer transition ${cls}">${String.fromCharCode(65 + oi)}. ${esc(opt)}</button>`;
                  }).join('')}
                </div>
                ${showResult ? `<div class="p-2.5 rounded-xl text-xs font-semibold ${isCorrect ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}">${isCorrect ? '✓ Chính xác!' : `✗ Đáp án đúng: ${String.fromCharCode(65 + Number(q.a))}.`} ${esc(q.e)}</div>` : ''}
              </div>`;
          }).join('')}
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" onclick="submitCourseQuizV24(${jsArg(c.slug)},${jsArg(activeLesson.id)})" class="min-h-[42px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer transition">✅ Chấm bài tập</button>
          <button type="button" onclick="resetCourseQuizV24(${jsArg(c.slug)},${jsArg(activeLesson.id)})" class="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold cursor-pointer">🔄 Làm lại</button>
        </div>
      </div>` : '';

    v.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="state.openCourseSlug=null;state.openCourseLessonId=null;state.openCourseMediaId=null;render()" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer hover:border-teal-500">← Tất cả Khóa học</button>
          <span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-black">👑 ULTRA EXCLUSIVE</span>
        </div>

        <div class="rounded-3xl p-5 sm:p-6 text-white space-y-2.5 shadow-md" data-astryx-media="dark" style="background:linear-gradient(135deg,#0f766e 0%,#0369a1 100%);">
          <div class="flex flex-wrap justify-between items-center gap-2 text-xs font-bold">
            <span class="px-2.5 py-0.5 rounded-full bg-white/20">${esc(c.program)} • ${esc(c.level)}</span>
            <span class="font-mono">Hoàn thành: ${completedCount}/${c.lessons.length} bài (${pct}%)</span>
          </div>
          <h1 class="text-xl sm:text-2xl font-black leading-tight">${esc(c.title)}</h1>
          <p class="text-xs text-sky-50 opacity-95">${esc(c.subtitle)}</p>
          <div class="w-full h-2.5 rounded-full bg-white/25 overflow-hidden"><div style="width:${pct}%;height:100%;background:#fde047;"></div></div>
        </div>

        ${docsStripHtml}

        <div class="grid lg:grid-cols-12 gap-4 items-start">
          <div class="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-4 space-y-2.5">
            <div class="font-black text-sm text-slate-900">📋 Danh sách bài học (${c.lessons.length})</div>
            <div class="space-y-1.5 max-h-[560px] overflow-y-auto pr-1" data-scroll-id="course-lessons-list">
              ${c.lessons.map((l, idx) => {
                const k = getLessonKey(c.slug, l.id);
                const done = Boolean(doneMap[k]);
                const qRes = quizStore[k];
                const active = activeLesson && String(activeLesson.id) === String(l.id);
                return `
                  <button type="button" onclick="openCourseLessonV24(${jsArg(c.slug)},${jsArg(l.id)})" class="w-full text-left p-2.5 rounded-2xl border transition cursor-pointer flex items-start gap-2.5 ${active ? 'bg-teal-50 border-teal-600' : 'bg-slate-50 border-slate-200 hover:border-teal-400'}">
                    <span class="w-6 h-6 rounded-full shrink-0 inline-flex items-center justify-center text-[11px] font-black ${done ? 'bg-emerald-600 text-white' : active ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 border border-slate-300'}">${done ? '✓' : (idx + 1)}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block text-xs font-extrabold leading-snug ${done ? 'text-emerald-800' : 'text-slate-900'}">${esc(l.title)}</span>
                      <span class="block text-[10px] text-slate-600 mt-0.5">🎬 ${l.videos.length} • 📄 ${l.docs.length} • 📝 ${qRes && qRes.passed ? 'Đạt' : `${l.quiz.length} câu`}</span>
                    </span>
                  </button>`;
              }).join('')}
            </div>
          </div>

          <div id="course-lesson-stage" class="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
            ${activeLesson ? `
              <div class="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200">
                <div class="space-y-0.5 min-w-0">
                  <div class="text-[11px] font-extrabold text-teal-700 uppercase">Bài ${activeIdx + 1}/${c.lessons.length}</div>
                  <h2 class="text-base sm:text-lg font-black text-slate-900 leading-snug">${esc(activeLesson.title)}</h2>
                </div>
                <button type="button" onclick="toggleCourseLessonDone(${jsArg(c.slug)},${jsArg(activeLesson.id)})" class="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 ${isLessonDone ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-slate-900 text-white'}">${isLessonDone ? '✓ Đã học xong' : 'Đánh dấu đã học'}</button>
              </div>
              ${mediaStageHtml}
              ${quizHtml}
              <div class="flex flex-wrap justify-between gap-2 pt-3 border-t border-slate-200">
                ${prevLesson ? `<button type="button" onclick="openCourseLessonV24(${jsArg(c.slug)},${jsArg(prevLesson.id)})" class="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold cursor-pointer">← Bài trước</button>` : '<span></span>'}
                ${nextLesson ? `<button type="button" onclick="openCourseLessonV24(${jsArg(c.slug)},${jsArg(nextLesson.id)})" class="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold cursor-pointer">Bài tiếp theo →</button>` : '<span></span>'}
              </div>
            ` : `<div class="text-sm text-slate-600">Chưa có bài học nào trong khóa này.</div>`}
          </div>
        </div>
      </div>`;
  }

  window.renderCoursesV24 = function (v) {
    if (!window.hasUltraCourseAccessV24()) {
      renderUltraGate(v);
      return;
    }

    const catalog = window.getCoursesCatalogV23();
    if (state.openCourseSlug) {
      const c = findCourse(state.openCourseSlug);
      if (c) {
        renderCourseDetail(v, c);
        return;
      }
      state.openCourseSlug = null;
    }

    const st = getStats();
    const doneMap = getDoneMap();
    const totalLessons = catalog.reduce((s, c) => s + c.lessons.length, 0);
    const totalDone = catalog.reduce((s, c) => s + c.lessons.filter(l => doneMap[getLessonKey(c.slug, l.id)]).length, 0);
    const totalPct = Math.round((totalDone / Math.max(1, totalLessons)) * 100);

    const headHtml = (window.TamnAviation && typeof window.TamnAviation.skyHeaderHtml === 'function')
      ? window.TamnAviation.skyHeaderHtml({
          kicker: `ĐỘC QUYỀN ULTRA • ${catalog.length} KHÓA HỌC`,
          title: 'Khóa Học Chuyên Sâu IELTS & TOEIC 2025',
          subtitle: `${st.videos.toLocaleString('vi-VN')} video bài giảng • ${st.docs.toLocaleString('vi-VN')} tài liệu PDF/Ebook • ${st.quizQuestions.toLocaleString('vi-VN')} câu bài tập tự chấm.`,
          planeVariant: 'cruiser',
        })
      : `<div class="space-y-1"><h1 class="text-xl font-black text-slate-900">Khóa Học Chuyên Sâu IELTS &amp; TOEIC 2025</h1><p class="text-xs text-slate-600">${st.videos.toLocaleString('vi-VN')} video • ${st.docs.toLocaleString('vi-VN')} tài liệu • ${st.quizQuestions.toLocaleString('vi-VN')} câu bài tập tự chấm.</p></div>`;

    v.innerHTML = `
      <div class="space-y-4">
        ${headHtml}
        <div class="bg-white rounded-3xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div class="text-xs sm:text-sm font-extrabold text-slate-900">📊 Tổng tiến độ: <span class="text-teal-700">${totalDone}/${totalLessons} bài (${totalPct}%)</span></div>
          <div class="w-full sm:w-64 h-2.5 rounded-full bg-slate-100 overflow-hidden"><div style="width:${totalPct}%;height:100%;background:#0f766e;"></div></div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex gap-2 overflow-x-auto pb-0.5">
            ${[
              ['ALL', `Tất cả (${catalog.length})`],
              ['IELTS', `🎯 IELTS Toàn Diện (${st.ieltsCourses})`],
              ['TOEIC', `💼 TOEIC 2025 (${st.toeicCourses})`],
            ].map(([val, lbl]) => `
              <button type="button" onclick="setCoursesFilterV24('${val}')" class="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition ${uiState.filter === val ? 'bg-teal-700 text-white' : 'bg-white text-slate-800 border border-slate-200 hover:border-teal-500'}">${lbl}</button>
            `).join('')}
          </div>
          <input id="courses-search-inp" type="search" value="${esc(uiState.search)}" oninput="setCoursesSearchV24(this.value)" placeholder="Tìm khóa học..." class="w-full sm:w-64 min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-base sm:text-xs font-semibold text-slate-900" />
        </div>
        <div id="courses-grid-v24" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
      </div>`;

    renderCourseCatalogCardsInto(document.getElementById('courses-grid-v24'));
  };

  window.renderCourses = window.renderCoursesV24;
})();
