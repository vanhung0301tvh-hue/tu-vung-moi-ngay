/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v21.0 — LỘ TRÌNH NGỮ PHÁP TOÀN DIỆN (180K+ BANK),
 * REDESIGNED HOME DASHBOARD & ROYAL 3D LEADERBOARD
 * ========================================================================== */

(function () {
  function ensureGrammarV13State() {
    if (!state.completedItems) state.completedItems = {};
    if (!state.completedItems.grammar) state.completedItems.grammar = {};
    if (!state.grView) state.grView = 'hub'; // 'hub' | 'path' | 'lesson' | 'bank'
    if (!state.grGroupFilter) state.grGroupFilter = 'ALL';
    if (!state.grPathId) state.grPathId = '';
    if (!state.grLessonId) state.grLessonId = '';
    if (!state.grLessonTab) state.grLessonTab = 'theory'; // 'theory' | 'exercises' | 'extra_bank'
    if (!state.grExAnswers) state.grExAnswers = {};
    if (!state.grExChecked) state.grExChecked = {};
    if (!state.grLessonSubmitted) state.grLessonSubmitted = {};
    if (!state.grUnitQuery) state.grUnitQuery = '';
    if (!state.grExtraBankSet) state.grExtraBankSet = {};
    if (!state.grExtraAnswers) state.grExtraAnswers = {};
    if (!state.grExtraChecked) state.grExtraChecked = {};
  }

  function getLnpGrammarPaths() {
    return Array.isArray(window.LNP_GRAMMAR_PATHS) ? window.LNP_GRAMMAR_PATHS : [];
  }

  function normalizeGrAns(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .replace(/[’‘`]/g, "'")
      .replace(/\s+/g, ' ')
      .replace(/[.?!,;]+$/g, '')
      .trim();
  }

  function isGrAnswerCorrect(userRaw, ansRaw) {
    const u = normalizeGrAns(userRaw);
    if (!u) return false;
    const variants = String(ansRaw || '').split('|').map(x => normalizeGrAns(x)).filter(Boolean);
    if (variants.includes(u)) return true;
    const expandContractions = (txt) => txt
      .replace(/\bdon't\b/g, 'do not')
      .replace(/\bdoesn't\b/g, 'does not')
      .replace(/\bdidn't\b/g, 'did not')
      .replace(/\bisn't\b/g, 'is not')
      .replace(/\baren't\b/g, 'are not')
      .replace(/\bwasn't\b/g, 'was not')
      .replace(/\bweren't\b/g, 'were not')
      .replace(/\bwon't\b/g, 'will not')
      .replace(/\bcan't\b/g, 'cannot')
      .replace(/\bhaven't\b/g, 'have not')
      .replace(/\bhasn't\b/g, 'has not')
      .replace(/\bhadn't\b/g, 'had not')
      .replace(/\bit's\b/g, 'it is')
      .replace(/\bi'm\b/g, 'i am')
      .replace(/\bthey're\b/g, 'they are')
      .replace(/\bwe're\b/g, 'we are')
      .replace(/\byou're\b/g, 'you are');
    const uExp = expandContractions(u);
    return variants.some(v => expandContractions(v) === uExp);
  }

  function diffBarColor(diff) {
    const d = Number(diff) || 2;
    if (d <= 2) return '#10b981';
    if (d === 3) return '#f59e0b';
    if (d === 4) return '#f97316';
    return '#ef4444';
  }

  window.openLnpGrammarPath = function (pathId) {
    if (typeof window.requireAuthForLearningV20 === 'function' && !window.requireAuthForLearningV20('lộ trình Ngữ Pháp')) return;
    state._userHasInteractedV20 = true;
    ensureGrammarV13State();
    state.grPathId = pathId;
    state.grUnitQuery = '';
    state.grView = 'path';
    if (typeof scheduleProgressSave === 'function') scheduleProgressSave();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.openLnpGrammarLesson = function (pathId, lessonId, tab) {
    if (typeof window.requireAuthForLearningV20 === 'function' && !window.requireAuthForLearningV20('bài học Ngữ Pháp')) return;
    state._userHasInteractedV20 = true;
    ensureGrammarV13State();
    state.grPathId = pathId;
    state.grLessonId = lessonId;
    state.grLessonTab = tab || 'theory';
    state.grView = 'lesson';
    if (typeof scheduleProgressSave === 'function') scheduleProgressSave();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.pickGrMcq = function (exKey, val) {
    state._userHasInteractedV20 = true;
    ensureGrammarV13State();
    state.grExAnswers[exKey] = val;
    state.grExChecked[exKey] = true;
    if (typeof scheduleProgressSave === 'function') scheduleProgressSave();
    render();
  };

  window.onGrTextInput = function (exKey, val) {
    ensureGrammarV13State();
    state.grExAnswers[exKey] = val;
  };

  window.appendArrangeChip = function (exKey, chipText, inpId) {
    ensureGrammarV13State();
    const cur = String(state.grExAnswers[exKey] || '').trim();
    const next = cur ? (cur + ' ' + chipText) : chipText;
    state.grExAnswers[exKey] = next;
    const el = document.getElementById(inpId);
    if (el) el.value = next;
  };

  window.clearArrangeInput = function (exKey, inpId) {
    ensureGrammarV13State();
    state.grExAnswers[exKey] = '';
    delete state.grExChecked[exKey];
    const el = document.getElementById(inpId);
    if (el) el.value = '';
    render();
  };

  window.checkSingleGrEx = function (exKey) {
    ensureGrammarV13State();
    state.grExChecked[exKey] = true;
    render();
  };

  window.submitAllLnpLessonEx = function (lessonId) {
    ensureGrammarV13State();
    const paths = getLnpGrammarPaths();
    let ls = null;
    for (const p of paths) {
      const hit = (p.ls || []).find(x => x.id === lessonId);
      if (hit) { ls = hit; break; }
    }
    if (!ls) return;
    let right = 0;
    const total = (ls.e || []).length || 1;
    (ls.e || []).forEach((ex, idx) => {
      const k = `${lessonId}_${idx}`;
      state.grExChecked[k] = true;
      if (isGrAnswerCorrect(state.grExAnswers[k], ex.ans)) right++;
    });
    const pct = Math.round((right / total) * 100);
    const band = typeof pctToIeltsBand === 'function' ? pctToIeltsBand(pct) : (Math.round((4 + (pct / 100) * 5) * 2) / 2);
    state.grLessonSubmitted[lessonId] = { right, total, pct, band };
    state.completedItems.grammar[lessonId] = band;
    if (typeof saveLearningProgressNow === 'function') saveLearningProgressNow();
    if (typeof bumpExerciseCountV16 === 'function') bumpExerciseCountV16(1);
    if (state.currentUser && !isAdmin()) {
      state.currentUser.coins = (state.currentUser.coins || 0) + Math.max(8, right * 2);
      state.currentUser.grindPts = (state.currentUser.grindPts || 0) + Math.max(6, right);
      saveUsers();
      syncTopRankRewards();
    }
    notify(`🎉 Đã chấm xong bài học: Đúng ${right}/${total} câu (${pct}% • IELTS Band ${band})!`);
    render();
  };

  // Expanded 180,000+ Extra Grammar Question Bank Generator (MCQ + Fill + Error Correction)
  function buildExtraBankQuestions(seedKey, count = 25) {
    ensureGrammarV13State();
    const out = [];
    let h = 2166136261;
    const sStr = String(seedKey || 'default');
    for (let i = 0; i < sStr.length; i++) {
      h ^= sStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const baseSeed = (h >>> 0);
    for (let i = 0; i < count; i++) {
      const catNum = ((baseSeed + i * 7) % 24) + 1;
      const catId = `gr-${String(catNum).padStart(2, '0')}`;
      const qIdx = (baseSeed + i * 193) % 7500;
      const baseQ = typeof generateGrammarQuestion === 'function'
        ? generateGrammarQuestion(catId, qIdx)
        : null;
      if (!baseQ) continue;
      const rightOpt = baseQ.options[baseQ.answer];
      const mode = i % 3; // 0: MCQ, 1: Fill-in-blank, 2: Error identification
      if (mode === 0) {
        out.push({
          idx: i,
          tp: 'mcq',
          tag: `Trắc nghiệm • Chuyên đề #${catNum}`,
          q: baseQ.q,
          options: baseQ.options,
          ans: rightOpt,
          exp: baseQ.explain
        });
      } else if (mode === 1) {
        out.push({
          idx: i,
          tp: 'fill',
          tag: `Điền từ / Chia dạng đúng • Chuyên đề #${catNum}`,
          q: `${baseQ.q} <span class="text-teal-700 font-bold">(Gợi ý từ gốc/nhóm: ${baseQ.options.slice(0, 2).join(' / ')})</span>`,
          ans: rightOpt,
          exp: baseQ.explain
        });
      } else {
        const wrongOpt = baseQ.options.find((_, oi) => oi !== baseQ.answer) || baseQ.options[0];
        const errSentence = baseQ.q.replace('______', `<u class="text-rose-600 font-extrabold">${escapeHtml(wrongOpt)}</u>`);
        out.push({
          idx: i,
          tp: 'mcq',
          tag: `Tìm & sửa lỗi sai • Chuyên đề #${catNum}`,
          q: `Phần gạch chân trong câu sau đang sai ngữ pháp. Chọn phương án sửa đúng:<br>${errSentence}`,
          options: baseQ.options,
          ans: rightOpt,
          exp: `Lỗi sai "${wrongOpt}" cần sửa thành "${rightOpt}". ${baseQ.explain}`
        });
      }
    }
    return out;
  }

  window.rollNewExtraGrammarSet = function (key, count) {
    ensureGrammarV13State();
    const fallbackId = (typeof GRAMMAR_LESSONS !== 'undefined' && GRAMMAR_LESSONS.length)
      ? ((GRAMMAR_LESSONS.find(x => x.id === state.grammarId) || GRAMMAR_LESSONS[0]).id)
      : 'hub';
    const kKey = key || (state.grView === 'bank' ? fallbackId : (state.grLessonId ? `ls_${state.grLessonId}` : 'hub'));
    const nCount = count || 25;
    const salt = `${kKey}_${Date.now()}`;
    state.grExtraBankSet[kKey] = buildExtraBankQuestions(salt, nCount);
    Object.keys(state.grExtraAnswers).forEach(k => { if (k.startsWith(kKey + '_')) delete state.grExtraAnswers[k]; });
    Object.keys(state.grExtraChecked).forEach(k => { if (k.startsWith(kKey + '_')) delete state.grExtraChecked[k]; });
    notify(`🎲 Đã rút bộ ${nCount} câu hỏi mới từ Ngân hàng 180.000+ câu ngữ pháp!`);
    render();
  };

  window.gradeExtraGrammarSet = function (key) {
    ensureGrammarV13State();
    const fallbackId = (typeof GRAMMAR_LESSONS !== 'undefined' && GRAMMAR_LESSONS.length)
      ? ((GRAMMAR_LESSONS.find(x => x.id === state.grammarId) || GRAMMAR_LESSONS[0]).id)
      : 'hub';
    const kKey = key || (state.grView === 'bank' ? fallbackId : (state.grLessonId ? `ls_${state.grLessonId}` : 'hub'));
    const list = state.grExtraBankSet[kKey] || [];
    let right = 0;
    list.forEach(item => {
      const k = `${kKey}_${item.idx}`;
      state.grExtraChecked[k] = true;
      if (isGrAnswerCorrect(state.grExtraAnswers[k], item.ans)) right++;
    });
    const total = list.length || 1;
    const pct = Math.round((right / total) * 100);
    notify(`🏆 Ngân hàng mở rộng: Đúng ${right}/${total} câu (${pct}%)!`);
    render();
  };

  window.renderGrammarV13 = function (v) {
    ensureGrammarV13State();
    const paths = getLnpGrammarPaths();
    const totalLessons = paths.reduce((s, p) => s + (p.ls ? p.ls.length : 0), 0);
    const totalRealEx = paths.reduce((s, p) => s + (p.ls || []).reduce((ss, l) => ss + ((l.e || []).length), 0), 0);

    // 1. HUB VIEW
    if (state.grView === 'hub') {
      const groupsOrder = ['Ngữ pháp cơ bản', 'Destination', 'Ngữ pháp Toeic', 'Luyện thi THPT Quốc gia'];
      const filterTabs = ['ALL', ...groupsOrder, 'BANK_180K'];
      const qStr = (state.grammarQuery || '').trim().toLowerCase();

      v.innerHTML = `
        <div class="space-y-6">
          ${window.TamnAviation && typeof window.TamnAviation.skyHeaderHtml === 'function'
            ? window.TamnAviation.skyHeaderHtml({
                kicker: `LỘ TRÌNH NGỮ PHÁP TOÀN DIỆN • ${paths.length} LỘ TRÌNH • ${totalLessons} BÀI HỌC • ${totalRealEx.toLocaleString('vi-VN')} BÀI TẬP SÁCH + 180.000+ CÂU`,
                title: 'Lộ Trình Học Ngữ Pháp',
                subtitle: 'Chọn lộ trình phù hợp với trình độ của bạn — đầy đủ lý thuyết, công thức, bài tập trắc nghiệm, điền từ, sửa lỗi, sắp xếp câu và giải thích chi tiết từng câu.',
                planeVariant: 'paper'
              })
            : `<div class="space-y-1.5 pt-2"><div class="tamn-kicker text-[11px] font-extrabold text-teal-800">LỘ TRÌNH NGỮ PHÁP • ${paths.length} LỘ TRÌNH • ${totalLessons} BÀI HỌC</div><h1 class="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 uppercase">LỘ TRÌNH HỌC NGỮ PHÁP</h1></div>`}

          <!-- Filter Pills -->
          <div class="flex flex-wrap items-center justify-center gap-2">
            ${filterTabs.map(tab => {
              const active = state.grGroupFilter === tab;
              const label = tab === 'ALL' ? 'Tất cả' : tab === 'BANK_180K' ? '🎲 Ngân hàng 180.000+ câu & 24 Cấu trúc' : tab;
              return `<button onclick="state.grGroupFilter='${tab}';render()" class="px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer transition border ${active ? 'bg-slate-900 text-white border-slate-900 shadow-md' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'}">${escapeHtml(label)}</button>`;
            }).join('')}
          </div>

          <div class="max-w-md mx-auto">
            <input type="text" value="${escapeHtml(state.grammarQuery || '')}" oninput="state.grammarQuery=this.value;render()" placeholder="🔍 Tìm lộ trình hoặc chuyên đề ngữ pháp (VD: Destination B1, TOEIC, Mạo từ, Đảo ngữ)..." class="w-full px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs font-medium shadow-sm focus:outline-none focus:border-teal-500" />
          </div>

          ${state.grGroupFilter !== 'BANK_180K' ? groupsOrder.filter(g => state.grGroupFilter === 'ALL' || state.grGroupFilter === g).map(grp => {
            const grpPaths = paths.filter(p => p.grp === grp && (!qStr || (p.n + ' ' + (p.d || '') + ' ' + p.ls.map(l => l.n).join(' ')).toLowerCase().includes(qStr)));
            if (!grpPaths.length) return '';
            return `
              <section class="space-y-3.5">
                <div class="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h2 class="text-lg sm:text-xl font-black text-slate-900">${escapeHtml(grp)}</h2>
                  <span class="text-xs font-bold text-slate-500">${grpPaths.length} lộ trình</span>
                </div>
                <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  ${grpPaths.map(p => {
                    const lsCnt = (p.ls || []).length;
                    const exCnt = (p.ls || []).reduce((s, l) => s + ((l.e || []).length), 0);
                    const doneCnt = (p.ls || []).filter(l => state.completedItems.grammar[l.id]).length;
                    const diff = Number(p.diff) || 3;
                    const barCol = diffBarColor(diff);
                    return `
                      <div onclick="openLnpGrammarPath('${p.id}')" class="group bg-white rounded-3xl border border-slate-200 hover:border-teal-400 shadow-sm hover:shadow-xl transition-all duration-200 overflow-hidden cursor-pointer flex flex-col">
                        <div class="h-44 bg-slate-50 overflow-hidden relative flex items-center justify-center">
                          ${p.img ? `<img src="${p.img}" alt="${escapeHtml(p.n)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" />` : `<div class="text-4xl">📘</div>`}
                          <span class="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[10px] font-extrabold backdrop-blur-sm">${lsCnt} bài • ${exCnt} câu</span>
                        </div>
                        <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
                          <div>
                            <h3 class="font-black text-base text-slate-900 group-hover:text-teal-700 transition">${escapeHtml(p.n)}</h3>
                            ${p.d ? `<p class="text-xs text-slate-500 line-clamp-2 mt-1">${escapeHtml(p.d)}</p>` : `<p class="text-xs text-slate-500 mt-1">Trọn bộ ${lsCnt} chuyên đề lý thuyết & ${exCnt} câu hỏi thực hành có giải thích chi tiết.</p>`}
                          </div>
                          <div class="space-y-1.5 pt-1">
                            <div class="flex items-center justify-between text-[11px] font-extrabold text-slate-500">
                              <span>ĐỘ KHÓ</span>
                              <span style="color:${barCol}">${diff}/5 • Đã xong ${doneCnt}/${lsCnt}</span>
                            </div>
                            <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div class="h-full rounded-full transition-all" style="width:${Math.min(100, diff * 20)}%;background:${barCol};"></div>
                            </div>
                          </div>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              </section>`;
          }).join('') : ''}

          <!-- Extra 180,000+ Question Bank & 24 Core Grammar Structures Section -->
          <section class="bg-slate-900 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white rounded-3xl p-6 shadow-xl space-y-4" data-astryx-media="dark" style="background-color:#0f172a;">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span class="px-3 py-1 rounded-full bg-teal-400/20 border border-teal-400/40 text-teal-200 text-[11px] font-extrabold">🚀 MỞ RỘNG ĐỘC QUYỀN • 180.000+ CÂU HỎI & ĐÁP ÁN</span>
                <h2 class="text-xl font-black mt-1.5">Ngân Hàng Câu Hỏi Ngữ Pháp Khổng Lồ (24 Chuyên Đề A1 → C2)</h2>
                <p class="text-xs text-slate-300 mt-0.5">Kết hợp Trắc nghiệm A/B/C/D, Tự luận chia động từ/điền từ & Tìm sửa lỗi sai — rút đề ngẫu nhiên không bao giờ trùng lặp!</p>
              </div>
              <button onclick="state.grView='bank';if(!state.grExtraBankSet['hub'])state.grExtraBankSet['hub']=null;rollNewExtraGrammarSet('hub',30)" class="px-5 py-3 rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 font-black text-xs cursor-pointer shadow-lg hover:scale-105 transition">
                🎲 Luyện Ngay Ngân Hàng 180.000+ Câu →
              </button>
            </div>
            <div class="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              ${(typeof GRAMMAR_LESSONS !== 'undefined' ? GRAMMAR_LESSONS : []).map(g => `
                <button onclick="state.grammarId='${g.id}';state.grView='bank';rollNewExtraGrammarSet('${g.id}',25)" class="text-left p-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 transition cursor-pointer">
                  <div class="flex items-center justify-between text-[10px] font-extrabold text-teal-300">
                    <span>${escapeHtml(g.cefr)}</span>
                    <span>7.500+ câu</span>
                  </div>
                  <div class="font-bold text-xs text-white mt-0.5 line-clamp-1">${escapeHtml(g.title)}</div>
                </button>
              `).join('')}
            </div>
          </section>
        </div>`;
      return;
    }

    // 2. EXTRA 180,000+ BANK PRACTICE VIEW
    if (state.grView === 'bank') {
      const gr = (typeof GRAMMAR_LESSONS !== 'undefined' ? GRAMMAR_LESSONS.find(x => x.id === state.grammarId) || GRAMMAR_LESSONS[0] : null);
      const bankKey = gr ? gr.id : 'hub';
      if (!state.grExtraBankSet[bankKey]) {
        state.grExtraBankSet[bankKey] = buildExtraBankQuestions(bankKey, 25);
      }
      const list = state.grExtraBankSet[bankKey];
      v.innerHTML = `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button onclick="state.grView='hub';render()" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold cursor-pointer hover:border-teal-500">← Quay lại Lộ trình Ngữ pháp</button>
            <div class="flex flex-wrap gap-2">
              <button onclick="rollNewExtraGrammarSet('${bankKey}',25)" class="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer">🎲 Đổi bộ 25 câu mới</button>
              <button onclick="rollNewExtraGrammarSet('${bankKey}',50)" class="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold cursor-pointer">🔥 Rút đề 50 câu</button>
              <button onclick="gradeExtraGrammarSet('${bankKey}')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold cursor-pointer">✅ Chấm toàn bộ & Xem giải thích</button>
            </div>
          </div>

          ${gr ? `
            <div class="bg-white rounded-3xl border border-slate-200 p-5 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-extrabold">${escapeHtml(gr.cefr)} • ${escapeHtml(gr.group || 'Chuyên đề')}</span>
                <select onchange="state.grammarId=this.value;rollNewExtraGrammarSet(this.value,25)" class="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
                  ${GRAMMAR_LESSONS.map(item => `<option value="${item.id}" ${item.id === gr.id ? 'selected' : ''}>${escapeHtml(item.cefr)} — ${escapeHtml(item.title)}</option>`).join('')}
                </select>
              </div>
              <h2 class="text-lg font-black text-slate-900">${escapeHtml(gr.title)}</h2>
              <p class="text-xs text-slate-600">${escapeHtml(gr.summary || '')}</p>
              ${gr.formula ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-mono font-bold text-amber-950">📌 Công thức: ${escapeHtml(gr.formula)}</div>` : ''}
            </div>` : ''}

          <div class="space-y-3">
            ${list.map((item, idx) => {
              const k = `${bankKey}_${item.idx}`;
              const userVal = state.grExtraAnswers[k] || '';
              const checked = !!state.grExtraChecked[k];
              const ok = checked && isGrAnswerCorrect(userVal, item.ans);
              return `
                <div class="bg-white rounded-2xl border ${checked ? (ok ? 'border-emerald-400 bg-emerald-50/20' : 'border-rose-300 bg-rose-50/20') : 'border-slate-200'} p-4 space-y-2.5 text-xs">
                  <div class="flex justify-between items-center">
                    <span class="font-extrabold text-slate-500">Câu ${idx + 1} • ${escapeHtml(item.tag)}</span>
                    ${checked ? `<span class="px-2.5 py-0.5 rounded-full font-extrabold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${ok ? '✓ Chính xác' : '✕ Cần xem lại'}</span>` : ''}
                  </div>
                  <div class="text-sm font-bold text-slate-900 leading-relaxed">${item.q}</div>
                  ${item.tp === 'mcq' ? `
                    <div class="grid sm:grid-cols-2 gap-2">
                      ${item.options.map((opt, oi) => {
                        const picked = normalizeGrAns(userVal) === normalizeGrAns(opt);
                        const isRight = normalizeGrAns(opt) === normalizeGrAns(item.ans);
                        let cls = 'bg-slate-50 border-slate-200 hover:border-teal-400';
                        if (checked) {
                          if (isRight) cls = 'bg-emerald-100 border-emerald-500 text-emerald-950 font-extrabold';
                          else if (picked) cls = 'bg-rose-100 border-rose-500 text-rose-900';
                        } else if (picked) cls = 'bg-teal-50 border-teal-500 font-bold';
                        return `<button onclick="state.grExtraAnswers['${k}']=${JSON.stringify(opt).replace(/"/g, '&quot;')};state.grExtraChecked['${k}']=true;render()" class="text-left px-3.5 py-2.5 rounded-xl border cursor-pointer transition ${cls}"><span class="inline-flex w-6 h-6 items-center justify-center rounded-md bg-white border border-slate-200 font-black mr-2">${String.fromCharCode(65 + oi)}</span>${escapeHtml(opt)}</button>`;
                      }).join('')}
                    </div>` : `
                    <div class="flex gap-2">
                      <input type="text" value="${escapeHtml(userVal)}" oninput="state.grExtraAnswers['${k}']=this.value" placeholder="Nhập đáp án tiếng Anh của bạn..." class="flex-1 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold" />
                      <button onclick="state.grExtraChecked['${k}']=true;render()" class="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">Kiểm tra</button>
                    </div>`}
                  ${checked ? `
                    <div class="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 space-y-1">
                      <div><strong>Đáp án đúng:</strong> <span class="font-mono font-extrabold text-emerald-700">${escapeHtml(item.ans)}</span></div>
                      <div>💡 <strong>Giải thích:</strong> ${escapeHtml(item.exp)}</div>
                    </div>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>`;
      return;
    }

    // 3. PATH DETAIL VIEW (Danh sách các bài học trong 1 Lộ trình)
    const curPath = paths.find(p => p.id === state.grPathId) || paths[0];
    if (!curPath) { state.grView = 'hub'; renderGrammarV13(v); return; }

    if (state.grView === 'path') {
      const uq = (state.grUnitQuery || '').trim().toLowerCase();
      const lessons = (curPath.ls || []).filter(l => !uq || (l.n + ' ' + (l.d || '')).toLowerCase().includes(uq));
      const doneCnt = (curPath.ls || []).filter(l => state.completedItems.grammar[l.id]).length;

      v.innerHTML = `
        <div class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button onclick="state.grView='hub';render()" class="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold cursor-pointer hover:border-teal-500">← Tất cả Lộ trình học</button>
            <span class="text-xs font-extrabold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">Đã hoàn thành ${doneCnt}/${(curPath.ls || []).length} bài</span>
          </div>

          <div class="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row gap-5 items-center shadow-sm">
            ${curPath.img ? `<img src="${curPath.img}" alt="${escapeHtml(curPath.n)}" class="w-full md:w-64 h-40 object-cover rounded-2xl shrink-0 bg-slate-50" />` : ''}
            <div class="space-y-2 flex-1">
              <div class="tamn-kicker text-[11px] font-extrabold uppercase tracking-wider text-slate-600">${escapeHtml(curPath.grp || 'Lộ trình ngữ pháp')}</div>
              <h1 class="text-2xl font-black text-slate-900">${escapeHtml(curPath.n)}</h1>
              <p class="text-xs sm:text-sm text-slate-600">${escapeHtml(curPath.d || `Lộ trình gồm ${(curPath.ls || []).length} bài học từ cơ bản đến nâng cao kèm bài tập thực hành có đáp án và giải thích tiếng Việt chi tiết.`)}</p>
              <input type="text" value="${escapeHtml(state.grUnitQuery)}" oninput="state.grUnitQuery=this.value;render()" placeholder="🔍 Tìm bài học / Unit trong lộ trình này..." class="w-full max-w-md px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs" />
            </div>
          </div>

          <div class="grid md:grid-cols-2 gap-3.5">
            ${lessons.map((ls, idx) => {
              const rCnt = Array.isArray(ls.r) ? ls.r.length : 0;
              const eCnt = Array.isArray(ls.e) ? ls.e.length : 0;
              const doneBand = state.completedItems.grammar[ls.id];
              return `
                <div onclick="openLnpGrammarLesson('${curPath.id}','${ls.id}','theory')" class="bg-white rounded-2xl border ${doneBand ? 'border-emerald-400' : 'border-slate-200 hover:border-teal-400'} p-4 cursor-pointer shadow-sm hover:shadow-md transition flex items-start gap-3.5">
                  <div class="w-10 h-10 rounded-2xl ${doneBand ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'} font-black text-xs flex items-center justify-center shrink-0">${doneBand ? '✓' : idx + 1}</div>
                  <div class="min-w-0 flex-1 space-y-1">
                    <div class="font-extrabold text-sm text-slate-900 leading-snug">${escapeHtml(ls.n)}</div>
                    ${ls.d ? `<p class="text-xs text-slate-500 line-clamp-2">${escapeHtml(ls.d)}</p>` : ''}
                    <div class="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold">
                      <span class="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700">📘 ${rCnt} mục lý thuyết</span>
                      <span class="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800">✍️ ${eCnt} câu bài tập</span>
                      ${doneBand ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">🏆 Band ${doneBand}</span>` : ''}
                    </div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>`;
      return;
    }

    // 4. LESSON PRACTICE VIEW + Tab Ngân hàng mở rộng
    const lsList = curPath.ls || [];
    const lsIdx = Math.max(0, lsList.findIndex(x => x.id === state.grLessonId));
    const ls = lsList[lsIdx] || lsList[0];
    if (!ls) { state.grView = 'path'; renderGrammarV13(v); return; }

    const rules = Array.isArray(ls.r) ? ls.r : [];
    const exs = Array.isArray(ls.e) ? ls.e : [];
    const subInfo = state.grLessonSubmitted[ls.id];
    const extraKey = `ls_${ls.id}`;

    v.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <button onclick="state.grView='path';render()" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-extrabold cursor-pointer hover:border-teal-500">← ${escapeHtml(curPath.n)}</button>
            <button onclick="state.grView='hub';render()" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">Lộ trình</button>
          </div>
          <div class="flex items-center gap-1.5 text-xs">
            ${lsIdx > 0 ? `<button onclick="openLnpGrammarLesson('${curPath.id}','${lsList[lsIdx - 1].id}','${state.grLessonTab}')" class="px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-bold cursor-pointer">← Bài trước</button>` : ''}
            ${lsIdx < lsList.length - 1 ? `<button onclick="openLnpGrammarLesson('${curPath.id}','${lsList[lsIdx + 1].id}','${state.grLessonTab}')" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">Bài tiếp →</button>` : ''}
          </div>
        </div>

        <div class="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="tamn-kicker text-[11px] font-extrabold uppercase tracking-wider text-teal-800">${escapeHtml(curPath.n)} • Bài ${lsIdx + 1}/${lsList.length}</div>
            ${subInfo ? `<span class="px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-black">🏆 Đã chấm: ${subInfo.right}/${subInfo.total} câu (${subInfo.pct}% • Band ${subInfo.band})</span>` : ''}
          </div>
          <h1 class="text-xl sm:text-2xl font-black text-slate-900">${escapeHtml(ls.n)}</h1>
          ${ls.d ? `<p class="text-xs sm:text-sm text-slate-600">${escapeHtml(ls.d)}</p>` : ''}

          <div class="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
            <button onclick="state.grLessonTab='theory';render()" class="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${state.grLessonTab === 'theory' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}">📘 Lý thuyết & Công thức (${rules.length})</button>
            <button onclick="state.grLessonTab='exercises';render()" class="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${state.grLessonTab === 'exercises' ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}">✍️ Bài tập chuẩn sách (${exs.length} câu)</button>
            <button onclick="state.grLessonTab='extra_bank';if(!state.grExtraBankSet['${extraKey}'])rollNewExtraGrammarSet('${extraKey}',20);else render();" class="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${state.grLessonTab === 'extra_bank' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}">🎲 Luyện thêm Ngân hàng mở rộng (+20 câu/lần)</button>
          </div>
        </div>

        ${state.grLessonTab === 'theory' ? `
          <div class="space-y-4">
            ${rules.length ? rules.map((r, ri) => `
              <div class="bg-white rounded-3xl border border-slate-200 p-5 space-y-2.5 shadow-sm">
                <div class="flex items-center gap-2.5">
                  <span class="w-7 h-7 rounded-xl bg-teal-600 text-white font-black text-xs flex items-center justify-center">${ri + 1}</span>
                  <h3 class="text-base font-black text-slate-900">${escapeHtml(r.t || `Mục lý thuyết ${ri + 1}`)}</h3>
                </div>
                <div class="prose prose-sm max-w-none text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2">${r.c || ''}</div>
              </div>`).join('') : `<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-500">Bài học này tập trung thực hành trực tiếp qua ${exs.length} câu hỏi bên dưới.</div>`}
            <div class="flex justify-end">
              <button onclick="state.grLessonTab='exercises';render();window.scrollTo({top:0,behavior:'smooth'})" class="px-6 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black cursor-pointer shadow-lg">Chuyển sang Làm ${exs.length} Câu Bài Tập →</button>
            </div>
          </div>
        ` : state.grLessonTab === 'exercises' ? `
          <div class="space-y-3.5">
            <div class="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="font-bold text-amber-950">💡 Làm lần lượt từng câu (bấm <strong>Kiểm tra</strong> để xem giải thích ngay) hoặc làm hết rồi bấm <strong>Nộp cả bài</strong>.</span>
              <button onclick="submitAllLnpLessonEx('${ls.id}')" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold cursor-pointer shadow">✅ Nộp cả bài (${exs.length} câu)</button>
            </div>

            ${exs.map((ex, idx) => {
              const exKey = `${ls.id}_${idx}`;
              const userVal = state.grExAnswers[exKey] || '';
              const checked = !!state.grExChecked[exKey];
              const ok = checked && isGrAnswerCorrect(userVal, ex.ans);
              const isMcq = ex.tp === 'multiple_choice' && (ex.a || ex.b || ex.c || ex.d);
              const isArrange = ex.tp === 'arrange_words';
              const inpId = `gr-inp-${idx}`;

              // Extract word chips for arrange_words
              let chips = [];
              if (isArrange) {
                const rawAfterColon = String(ex.q || '').includes(':') ? String(ex.q).split(':').slice(1).join(':') : String(ex.q || '');
                chips = rawAfterColon.replace(/<[^>]+>/g, ' ').split('/').map(s => s.trim()).filter(Boolean);
              }

              return `
                <div class="bg-white rounded-2xl border ${checked ? (ok ? 'border-emerald-400 bg-emerald-50/20' : 'border-rose-300 bg-rose-50/20') : 'border-slate-200'} p-4 sm:p-5 space-y-3 text-xs shadow-sm">
                  <div class="flex items-center justify-between gap-2">
                    <span class="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-extrabold">Câu ${idx + 1}/${exs.length} • ${isMcq ? 'Trắc nghiệm' : isArrange ? 'Sắp xếp câu' : 'Điền từ / Viết lại câu'}</span>
                    ${checked ? `<span class="px-2.5 py-0.5 rounded-full font-extrabold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${ok ? '✓ Đúng' : '✕ Sai'}</span>` : ''}
                  </div>

                  <div class="text-sm font-bold text-slate-900 leading-relaxed">${ex.q || ''}</div>

                  ${isMcq ? `
                    <div class="grid sm:grid-cols-2 gap-2">
                      ${['a', 'b', 'c', 'd'].filter(k => ex[k] !== null && ex[k] !== undefined && String(ex[k]).trim() !== '').map((k, oi) => {
                        const optTxt = String(ex[k]);
                        const picked = normalizeGrAns(userVal) === normalizeGrAns(optTxt);
                        const isRight = isGrAnswerCorrect(optTxt, ex.ans);
                        let cls = 'bg-slate-50 border-slate-200 hover:border-teal-400';
                        if (checked) {
                          if (isRight) cls = 'bg-emerald-100 border-emerald-500 text-emerald-950 font-extrabold';
                          else if (picked) cls = 'bg-rose-100 border-rose-500 text-rose-900';
                        } else if (picked) {
                          cls = 'bg-teal-50 border-teal-500 font-bold';
                        }
                        return `<button onclick='pickGrMcq(${JSON.stringify(exKey)}, ${JSON.stringify(optTxt)})' class="text-left px-3.5 py-2.5 rounded-xl border cursor-pointer transition flex items-center gap-2.5 ${cls}">
                          <span class="w-6 h-6 rounded-md bg-white border border-slate-200 font-black flex items-center justify-center shrink-0">${String.fromCharCode(65 + oi)}</span>
                          <span>${escapeHtml(optTxt)}</span>
                        </button>`;
                      }).join('')}
                    </div>
                  ` : `
                    ${isArrange && chips.length ? `
                      <div class="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 border border-dashed border-slate-300">
                        ${chips.map(ch => `<button type="button" onclick='appendArrangeChip(${JSON.stringify(exKey)}, ${JSON.stringify(ch)}, ${JSON.stringify(inpId)})' class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-teal-500 font-bold text-slate-800 cursor-pointer shadow-sm">+ ${escapeHtml(ch)}</button>`).join('')}
                        <button type="button" onclick='clearArrangeInput(${JSON.stringify(exKey)}, ${JSON.stringify(inpId)})' class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold cursor-pointer">↺ Xóa</button>
                      </div>` : ''}
                    ${!isMcq && !isArrange && ex.a ? `<div class="text-[11px] text-amber-800 font-semibold">💡 Gợi ý / Từ cần chú ý: <strong>${escapeHtml(ex.a)}</strong></div>` : ''}
                    <div class="flex flex-wrap sm:flex-nowrap gap-2">
                      <input id="${inpId}" type="text" value="${escapeHtml(userVal)}" oninput='onGrTextInput(${JSON.stringify(exKey)}, this.value)' onkeydown="if(window.isImeKeyEvent&&window.isImeKeyEvent(event))return;if(event.key==='Enter'){event.preventDefault();checkSingleGrEx('${exKey}');}" placeholder="Nhập câu trả lời của bạn rồi nhấn Enter hoặc Kiểm tra..." class="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:border-teal-500" />
                      <button type="button" onclick="checkSingleGrEx('${exKey}')" class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-teal-700 text-white font-extrabold cursor-pointer shrink-0">Kiểm tra</button>
                    </div>
                  `}

                  ${checked ? `
                    <div class="p-3.5 rounded-xl bg-teal-50/90 border border-teal-200 text-slate-800 space-y-1">
                      <div>✅ <strong>Đáp án chuẩn:</strong> <span class="font-mono font-extrabold text-emerald-700">${escapeHtml(String(ex.ans || '').split('|').join('  HOẶC  '))}</span></div>
                      ${ex.exp ? `<div>📖 <strong>Giải thích chi tiết:</strong> ${escapeHtml(ex.exp)}</div>` : ''}
                    </div>` : ''}
                </div>`;
            }).join('')}

            <div class="flex justify-center pt-2">
              <button onclick="submitAllLnpLessonEx('${ls.id}')" class="px-7 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black cursor-pointer shadow-xl">🏆 Nộp Toàn Bộ ${exs.length} Câu & Chấm Điểm</button>
            </div>
          </div>
        ` : `
          <div class="space-y-3">
            <div class="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="font-bold text-slate-900">🎲 Bộ câu hỏi mở rộng bổ trợ thêm cho bài <strong>${escapeHtml(ls.n)}</strong>:</span>
              <div class="flex gap-2">
                <button onclick="rollNewExtraGrammarSet('${extraKey}',20)" class="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-extrabold cursor-pointer">🎲 Đổi 20 câu khác</button>
                <button onclick="gradeExtraGrammarSet('${extraKey}')" class="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-extrabold cursor-pointer">✅ Chấm bộ mở rộng</button>
              </div>
            </div>
            ${(state.grExtraBankSet[extraKey] || []).map((item, idx) => {
              const k = `${extraKey}_${item.idx}`;
              const userVal = state.grExtraAnswers[k] || '';
              const checked = !!state.grExtraChecked[k];
              const ok = checked && isGrAnswerCorrect(userVal, item.ans);
              return `
                <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
                  <div class="font-extrabold text-slate-500">Câu mở rộng ${idx + 1} • ${escapeHtml(item.tag)}</div>
                  <div class="text-sm font-bold text-slate-900">${item.q}</div>
                  ${item.tp === 'mcq' ? `
                    <div class="grid sm:grid-cols-2 gap-2">
                      ${item.options.map((opt, oi) => `<button onclick="state.grExtraAnswers['${k}']=${JSON.stringify(opt).replace(/"/g, '&quot;')};state.grExtraChecked['${k}']=true;render()" class="text-left px-3 py-2 rounded-xl border cursor-pointer ${checked && normalizeGrAns(opt) === normalizeGrAns(item.ans) ? 'bg-emerald-100 border-emerald-500 font-bold' : 'bg-slate-50 border-slate-200'}">${String.fromCharCode(65 + oi)}. ${escapeHtml(opt)}</button>`).join('')}
                    </div>` : `
                    <div class="flex gap-2">
                      <input type="text" value="${escapeHtml(userVal)}" oninput="state.grExtraAnswers['${k}']=this.value" placeholder="Nhập đáp án..." class="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
                      <button onclick="state.grExtraChecked['${k}']=true;render()" class="px-3 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">Chấm</button>
                    </div>`}
                  ${checked ? `<div class="p-2.5 rounded-xl ${ok ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}"><strong>Đáp án:</strong> ${escapeHtml(item.ans)} — ${escapeHtml(item.exp)}</div>` : ''}
                </div>`;
            }).join('')}
          </div>
        `}
      </div>`;
  };

  // ===========================================================================
  // DAILY QUESTS ENGINE V23 (3 AUTO-TRACKED QUESTS + COIN REWARDS + STREAK)
  // ===========================================================================
  const DQ_STORAGE_KEY_V23 = 'tamn_daily_quests_v23';

  function getTodayLocalKeyV23() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getStartOfDayMsV23() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function getDailyQuestCountsRawV23() {
    const u = state.currentUser || {};
    const personalWordsCount = Array.isArray(u.personalWords) ? u.personalWords.length : 0;
    const exercisesDone = Number(u.exercisesDone || 0);
    const ci = state.completedItems || {};
    const skillTotal =
      Object.keys(ci.listening || {}).length +
      Object.keys(ci.speaking || {}).length +
      Object.keys(ci.reading || {}).length +
      Object.keys(ci.writing || {}).length +
      Object.keys(state.exAttemptsMap || {}).length;
    return { personalWordsCount, exercisesDone, skillTotal };
  }

  function loadDailyQuestStoreV23() {
    const today = getTodayLocalKeyV23();
    const raw = getDailyQuestCountsRawV23();
    let store = null;
    try {
      const parsed = JSON.parse(localStorage.getItem(DQ_STORAGE_KEY_V23) || 'null');
      if (parsed && parsed.date === today) store = parsed;
    } catch {}
    if (!store) {
      store = {
        date: today,
        baseWords: raw.personalWordsCount,
        baseDone: raw.exercisesDone,
        baseStudy: raw.skillTotal,
        claimed: {}
      };
      try { localStorage.setItem(DQ_STORAGE_KEY_V23, JSON.stringify(store)); } catch {}
    }
    if (!store.claimed || typeof store.claimed !== 'object') store.claimed = {};
    return store;
  }

  function saveDailyQuestStoreV23(store) {
    try { localStorage.setItem(DQ_STORAGE_KEY_V23, JSON.stringify(store)); } catch {}
  }

  window.getDailyQuestsV23 = function () {
    const store = loadDailyQuestStoreV23();
    const raw = getDailyQuestCountsRawV23();
    const startOfDay = getStartOfDayMsV23();

    const srsToday = Object.values(state.gmSrsCards || {}).filter(c => c && Number(c.lastReviewedAt || 0) >= startOfDay).length;
    const wordsDelta = Math.max(0, raw.personalWordsCount - Number(store.baseWords || 0));
    const vocabProgress = wordsDelta + srsToday;

    const gamesToday = (Array.isArray(state.gmMatchHistory) ? state.gmMatchHistory : []).filter(h => h && Number(h.ts || 0) >= startOfDay).length;
    const doneDelta = Math.max(0, raw.exercisesDone - Number(store.baseDone || 0));
    const gameProgress = gamesToday + doneDelta;

    const skillProgress = Math.max(0, raw.skillTotal - Number(store.baseStudy || 0));

    const defs = [
      { id: 'q_vocab', icon: '📚', title: 'Học / Lưu 3 từ vựng', desc: 'Lưu từ mới hoặc ôn SRS hôm nay', target: 3, progress: vocabProgress, reward: 25, nav: 'vocab', goLabel: 'Học từ' },
      { id: 'q_game', icon: '🕹️', title: 'Hoàn thành 1 ván Game / SRS', desc: 'Chơi 1 ván Arcade hoặc bài luyện', target: 1, progress: gameProgress, reward: 30, nav: 'games', goLabel: 'Chơi ngay' },
      { id: 'q_skill', icon: '🎬', title: 'Nghe phim / Nói AI / Thi thử', desc: 'Hoàn thành 1 bài kỹ năng hoặc đề thi', target: 1, progress: skillProgress, reward: 35, nav: 'listening', goLabel: 'Vào học' }
    ];

    return defs.map(q => {
      const clamped = Math.min(q.target, Math.max(0, q.progress));
      const claimed = !!store.claimed[q.id];
      const done = q.progress >= q.target;
      return { ...q, clamped, pct: Math.round((clamped / q.target) * 100), done, claimed };
    });
  };

  window.claimDailyQuestV23 = function (qId) {
    if (!state.currentUser) {
      if (typeof openAuth === 'function') openAuth('login');
      if (typeof notify === 'function') notify('🔐 Vui lòng đăng nhập để nhận thưởng nhiệm vụ!');
      return false;
    }
    const quests = window.getDailyQuestsV23();
    const q = quests.find(x => x.id === qId);
    if (!q || !q.done || q.claimed) return false;

    const store = loadDailyQuestStoreV23();
    store.claimed[qId] = true;
    saveDailyQuestStoreV23(store);

    const u = state.currentUser;
    if (typeof isAdmin !== 'function' || !isAdmin()) {
      u.coins = Number(u.coins || 0) + Number(q.reward || 0);
    }
    u.streak = Math.max(1, Number(u.streak || 0));

    if (typeof saveUsers === 'function') saveUsers();
    if (typeof saveLearningProgressNow === 'function') saveLearningProgressNow();
    if (typeof syncChromeUi === 'function') syncChromeUi();
    if (typeof triggerStreakFx === 'function') triggerStreakFx();
    if (typeof notify === 'function') notify(`🎉 Đã nhận +${q.reward} Xu từ "${q.title}"!`);
    if (typeof render === 'function') render();
    return true;
  };

  // ===========================================================================
  // REDESIGNED HOME DASHBOARD V13 (BENTO HERO + 5 READING MASCOTS + 24 GAMES)
  // ===========================================================================
  window.renderHomeV13 = function (v) {
    const u = state.currentUser;
    const ranked = typeof getRankedRealUsers === 'function' ? getRankedRealUsers().slice(0, 3) : [];
    const totalWords = typeof ATLAS_TOPICS !== 'undefined' ? ATLAS_TOPICS.reduce((s, t) => s + (t.words || 0), 0) : 7075;
    const aiLabel = typeof getActiveAiEngineBadgeText === 'function' ? getActiveAiEngineBadgeText() : '⚡ Gemini 4 Hydrogen';

    const readingMascots = [
      { mode: 'article', title: 'Đọc báo song ngữ', count: '3.000 bài', bg: 'from-amber-50 to-orange-50 border-amber-200', badge: 'bg-amber-500', icon: '🦊📰' },
      { mode: 'thpt', title: 'Đề thi THPT Quốc Gia', count: '500 đề', bg: 'from-emerald-50 to-teal-50 border-emerald-200', badge: 'bg-emerald-600', icon: '🎓📘' },
      { mode: 'basic', title: 'Đọc hiểu A1 – A2', count: '500 đề', bg: 'from-pink-50 to-rose-50 border-pink-200', badge: 'bg-rose-500', icon: '🐰🌸' },
      { mode: 'toeic', title: 'TOEIC Part 5 – 7', count: '700 đề', bg: 'from-sky-50 to-blue-50 border-sky-200', badge: 'bg-sky-600', icon: '🦉💼' },
      { mode: 'ielts', title: 'Cambridge & IELTS Reading', count: '820+ đề', bg: 'from-red-50 to-orange-50 border-red-200', badge: 'bg-red-600', icon: '🦁🎯' }
    ];

    const coreSkills = [
      { nav: 'listening', icon: '🎧', name: 'Luyện Nghe Phim & Video', stat: '90+ Phim CEFR & Video', desc: '90+ Phim CEFR cắt 5–30p (A1→C2) • Phụ đề dịch trực tiếp • Shadowing', grad: 'from-teal-500 to-emerald-600', done: Object.keys(state.completedItems.listening || {}).length },
      { nav: 'speaking', icon: '🗣️', name: 'Luyện Nói Gia Sư AI', stat: '408+ Phòng hội thoại', desc: 'Mic trực tiếp • Sửa phát âm & ngữ pháp từng lượt', grad: 'from-sky-500 to-indigo-600', done: Object.keys(state.completedItems.speaking || {}).length },
      { nav: 'reading', icon: '📚', name: 'Luyện Đọc Toàn Diện', stat: '5.520+ Báo & Đề thi', desc: 'Song ngữ • THPT • A1-A2 • TOEIC • IELTS Split-Pane', grad: 'from-amber-500 to-orange-600', done: Object.keys(state.completedItems.reading || {}).length },
      { nav: 'writing', icon: '✍️', name: 'Luyện Viết IELTS & Dịch', stat: '540+ Đề + 120 Paraphrase', desc: 'Biểu đồ trực quan • Dịch theo Band • Viết từng đoạn', grad: 'from-sky-500 to-cyan-600', done: Object.keys(state.completedItems.writing || {}).length },
      { nav: 'grammar', icon: '📐', name: 'Lộ Trình Ngữ Pháp', stat: '18 Lộ trình • 180.000+ câu', desc: 'Destination B1/B2/C1 • TOEIC • THPT • Giải thích chi tiết', grad: 'from-rose-500 to-red-600', done: Object.keys(state.completedItems.grammar || {}).length },
      { nav: 'vocab', icon: '🌱', name: 'Từ Vựng & Lộ Trình Học Thuật', stat: `${typeof ATLAS_TOPICS !== 'undefined' ? ATLAS_TOPICS.length.toLocaleString('vi-VN') : 1599} Chủ đề (${totalWords.toLocaleString('vi-VN')} từ)`, desc: 'Kho từ vựng chuẩn quốc tế • Phát âm bản xứ • SRS & Sổ từ', grad: 'from-emerald-500 to-cyan-600', done: (state.learnedWords || []).length },
      { nav: 'exams', icon: '📝', name: 'Thi Thử IELTS • SAT • TOEIC • THPT', stat: `${Array.isArray(window.EXAMS_CATALOG_V19) ? window.EXAMS_CATALOG_V19.length : 124} Đề Tiếng Anh Chuẩn`, desc: 'Giao diện thi Split-Pane • Chế độ Exam & Practice • Chấm Band', grad: 'from-sky-600 to-teal-600', done: Object.keys(state.exAttemptsMap || {}).length }
    ];

    const uAv = u ? (typeof resolveUserAvatarUrlV19 === 'function' ? resolveUserAvatarUrlV19(u) : u.avatar) : '';
    const heroAvatarHtml = `<div class="astryx-avatar" data-size="lg" style="overflow:hidden;">${uAv ? `<img src="${uAv}" alt="${escapeHtml(u.name)}" class="w-full h-full object-cover" />` : (u ? escapeHtml(u.name.slice(0, 1).toUpperCase()) : '✈️')}</div>`;
    const planTag = u ? (isAdmin() ? 'Admin' : getEffectivePlan() === 'ultra' ? 'Ultra' : getEffectivePlan() === 'pro' ? 'Pro' : 'Free') : 'Khách';
    const heroHtml = (window.TamnAviation && typeof window.TamnAviation.flightHeroPassHtml === 'function')
      ? window.TamnAviation.flightHeroPassHtml({
          origin: 'HAN',
          dest: state.selectedExam || 'IELTS',
          callsign: u ? (u.accountCode || 'TAMN-VIP') : 'TAMN-SKY',
          userName: u ? u.name : 'Khách Du Lịch Học Tập',
          greeting: u ? `Chào mừng ${u.name} cất cánh cùng IELTS • SAT • TOEIC • THPT` : 'Chinh Phục IELTS • SAT • TOEIC • THPT Mỗi Ngày',
          subtitle: 'Kho từ vựng 56.000+ từ chuẩn quốc tế • Phòng Thi Thử IELTS/SAT/TOEIC/THPT • Luyện Nghe Phim CEFR & Nói AI siêu tốc • Đua Top nhận ULTRA.',
          streak: u ? (u.streak || 0) : 0,
          coins: u ? (u.coins || 0) : 0,
          grindPts: u ? (u.grindPts || 0) : 0,
          planBadge: planTag,
          avatarHtml: heroAvatarHtml,
          ctaHtml: `
            <button type="button" onclick="go('exams')" class="astryx-button tamn-btn-3d tamn-shine" data-variant="primary" data-size="lg">📝 Thi Thử IELTS • SAT • TOEIC</button>
            <button type="button" onclick="go('listening')" class="astryx-button" data-variant="secondary" data-size="lg">🎬 Luyện Nghe Phim</button>
            <button type="button" onclick="go('games')" class="astryx-button" data-variant="secondary" data-size="lg">🎮 Kho Game SRS</button>
            ${u ? `<button type="button" onclick="go('pricing')" class="astryx-button" data-variant="ghost" data-size="sm">👑 Nâng gói</button>` : `<button type="button" onclick="openAuth('login')" class="astryx-button" data-variant="ghost" data-size="sm">🔐 Đăng nhập</button>`}
          `,
          footerHtml: `<div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold"><span>🎯 Mục tiêu: <strong>${escapeHtml(state.selectedExam || 'IELTS')}</strong></span><button type="button" onclick="openHydrogenAiConfigModal()" class="underline font-bold cursor-pointer">${escapeHtml(aiLabel)} ⚙️</button></div>`
        })
      : `<div class="rounded-3xl p-6 text-white bg-slate-950" data-astryx-media="dark"><h1 class="text-2xl font-black">Chinh Phục IELTS • SAT • TOEIC • THPT</h1></div>`;

    const ribbonHtml = (window.TamnAviation && typeof window.TamnAviation.travelRibbonHtml === 'function')
      ? window.TamnAviation.travelRibbonHtml()
      : '';

    const dailyQuests = window.getDailyQuestsV23();
    const dqClaimedCount = dailyQuests.filter(q => q.claimed).length;
    const dailyQuestsHtml = `
      <section id="home-daily-quests" class="space-y-3" aria-label="Nhiệm vụ mỗi ngày">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-base sm:text-lg font-black text-slate-900">🎯 Nhiệm Vụ Mỗi Ngày</h2>
          <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-extrabold">${dqClaimedCount}/${dailyQuests.length} đã nhận • +90 🪙/ngày</span>
        </div>
        <div class="grid sm:grid-cols-3 gap-3">
          ${dailyQuests.map(q => `
            <div data-quest-id="${q.id}" class="bg-white rounded-3xl border ${q.claimed ? 'border-emerald-300' : q.done ? 'border-teal-500' : 'border-slate-200'} p-4 shadow-sm flex flex-col justify-between gap-3">
              <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xl" aria-hidden="true">${q.icon}</span>
                  <span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-extrabold">+${q.reward} 🪙</span>
                </div>
                <div class="font-black text-sm text-slate-900 leading-snug">${q.title}</div>
                <div class="text-xs text-slate-600">${q.desc}</div>
              </div>
              <div class="space-y-2">
                <div class="flex items-center justify-between text-[11px] font-bold text-slate-600">
                  <span>Tiến độ</span>
                  <span>${q.clamped}/${q.target}</span>
                </div>
                <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div class="h-full rounded-full ${q.claimed || q.done ? 'bg-emerald-600' : 'bg-teal-600'} transition-all" style="width:${q.pct}%"></div>
                </div>
                ${q.claimed
                  ? `<div class="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-extrabold flex items-center justify-center">✓ Đã nhận</div>`
                  : q.done
                    ? `<button type="button" onclick="claimDailyQuestV23('${q.id}')" class="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer transition">🎁 Nhận +${q.reward} 🪙</button>`
                    : `<button type="button" onclick="go('${q.nav}')" class="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer transition">${q.goLabel} →</button>`}
              </div>
            </div>
          `).join('')}
        </div>
      </section>`;

    v.innerHTML = `
      <div class="space-y-6">
        ${typeof renderAddHomeScreenCardV19 === 'function' ? renderAddHomeScreenCardV19(false) : ''}
        ${heroHtml}
        ${typeof window.renderSeasonHomeStripV24 === 'function' ? window.renderSeasonHomeStripV24() : ''}
        ${ribbonHtml}
        ${dailyQuestsHtml}

        <!-- 5 READING MASCOT QUICK HUBS -->
        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-base sm:text-lg font-black text-slate-900">📚 5 Chuyên Mục Luyện Đọc Chuẩn Quốc Tế (5.520+ Bài & Đề Thi)</h2>
            <button onclick="state.rdCatMode='home';go('reading')" class="text-xs font-extrabold text-teal-700 hover:underline cursor-pointer">Mở toàn bộ →</button>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            ${readingMascots.map(m => `
              <div onclick="if(typeof requireAuthForLearningV20==='function'&&!requireAuthForLearningV20('kho Luyện Đọc'))return;if(typeof selectReadingHubCategory==='function')selectReadingHubCategory('${m.mode}');go('reading');" class="tamn-t3 bg-gradient-to-br ${m.bg} border rounded-3xl p-4 cursor-pointer hover:-translate-y-1 hover:shadow-lg transition flex flex-col justify-between gap-2">
                <div class="flex items-center justify-between">
                  <span class="text-2xl tamn-3d-ico">${m.icon}</span>
                  <span class="px-2 py-0.5 rounded-full ${m.badge} text-white text-[10px] font-extrabold">${m.count}</span>
                </div>
                <div class="font-black text-xs sm:text-sm text-slate-900 leading-snug">${m.title}</div>
              </div>`).join('')}
          </div>
        </section>

        <!-- 6 CORE SKILLS BENTO GRID -->
        <section class="space-y-3">
          <h2 class="text-base sm:text-lg font-black text-slate-900">🚀 6 Trụ Cột Kỹ Năng Chấm Điểm Bằng AI</h2>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${coreSkills.map(s => `
              <div onclick="go('${s.nav}')" class="tamn-skill-card tamn-t3 group bg-white rounded-3xl border border-slate-200 hover:border-teal-400 p-5 cursor-pointer shadow-sm hover:shadow-xl transition flex flex-col justify-between gap-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="w-12 h-12 rounded-2xl bg-gradient-to-br ${s.grad} text-white text-2xl flex items-center justify-center shadow-md group-hover:scale-110 transition tamn-3d-ico">${s.icon}</div>
                  <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-extrabold">${s.stat}</span>
                </div>
                <div>
                  <h3 class="font-black text-base text-slate-900 group-hover:text-teal-700 transition">${s.name}</h3>
                  <p class="text-xs text-slate-600 mt-1 leading-relaxed">${s.desc}</p>
                </div>
                <span class="tamn-peek" aria-hidden="true">
                  <span class="tamn-peek-in">
                    <span class="block pt-2 mt-1 border-t border-dashed border-slate-200 text-[11px] text-slate-600 font-semibold">
                      ✈️ Lộ trình bay: Chặng A1-A2 → B1-B2 → C1-C2 • Tự động lưu tiến độ & cộng Xu đua Top ULTRA
                    </span>
                  </span>
                </span>
                <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] font-extrabold">
                  <span class="text-emerald-700">✓ Đã chinh phục: ${s.done}</span>
                  <span class="text-teal-700 group-hover:translate-x-1 transition">Vào học ngay →</span>
                </div>
              </div>`).join('')}
          </div>
        </section>

        <!-- FEATURED 5 STYLIZED 3D ROGUELIKE GAMES + TOP 3 PODIUM PREVIEW -->
        <div class="grid lg:grid-cols-12 gap-5 items-stretch">
          <div class="lg:col-span-7 text-white rounded-3xl p-6 flex flex-col justify-between gap-4 shadow-xl" data-astryx-media="dark" style="background-color:#0284c7;background-image:linear-gradient(135deg,#0369a1 0%,#0ea5e9 52%,#14b8a6 100%);">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="px-2.5 py-1 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black">✨ 5 GAME 3D STYLIZED ROGUELIKE MỚI</span>
                <h3 class="text-xl font-black mt-1">Vừa Chơi 3D Đã Tay Vừa Thuộc Từ Vựng</h3>
              </div>
              <button onclick="go('games')" class="tamn-btn-3d tamn-shine px-4 py-2 rounded-xl bg-white hover:bg-sky-50 text-sky-900 text-xs font-black cursor-pointer shadow">Mở Kho Game →</button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              ${[
                { id: 'boss_duel', icon: '⚔️', n: 'Đấu Boss Kiếm Khí 3D', tag: 'BOSS PARRY' },
                { id: 'hippo_survivors', icon: '🦛', n: 'Hà Mã Sinh Tồn 3D', tag: 'SINH TỒN' },
                { id: 'sky_citadel', icon: '🏰', n: 'Pháo Đài Mây 3D', tag: 'THỦ THÀNH' },
                { id: 'skyway_dash', icon: '✈️', n: 'Đường Đua Tầng Mây 3D', tag: '3 LÀN' },
                { id: 'arcane_deck', icon: '🃏', n: 'Đấu Thẻ Bài 3D', tag: 'THẺ BÀI' },
                { id: 'games', icon: '📚', n: 'Ôn Nhanh SRS', tag: '5 HỘP' }
              ].map(g => `
                <button onclick="${g.id === 'games' ? "state.gmHubTab='srs';go('games')" : `go('${g.id}')`}" class="p-3 rounded-2xl bg-white/18 hover:bg-white/28 border border-white/25 text-left cursor-pointer transition">
                  <div class="flex items-center justify-between"><span class="text-xl">${g.icon}</span><span class="text-[9px] font-black bg-black/20 px-1.5 py-0.5 rounded-full">${g.tag}</span></div>
                  <div class="font-extrabold text-[11px] mt-1.5 line-clamp-1">${g.n}</div>
                </button>`).join('')}
            </div>
          </div>

          <div class="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between gap-3 shadow-sm">
            <div class="flex items-center justify-between">
              <div>
                <span class="text-[10px] font-extrabold uppercase tracking-wider text-amber-600">🏆 ĐẤU TRƯỜNG XẾP HẠNG</span>
                <h3 class="text-lg font-black text-slate-900">Top 1 – 3 Nhận Đặc Quyền ULTRA</h3>
              </div>
              <button onclick="go('leaderboard')" class="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-extrabold cursor-pointer">Xem BXH →</button>
            </div>
            <div class="space-y-2">
              ${ranked.length ? ranked.map((ru, idx) => `
                <div class="p-3 rounded-2xl border ${idx === 0 ? 'bg-amber-50/70 border-amber-300' : 'bg-slate-50 border-slate-200'} flex items-center justify-between text-xs">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="text-lg">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}</span>
                    ${avatarHtml(ru, 34)}
                    <div class="min-w-0">
                      <div class="font-extrabold truncate">${nameWithBadge(ru)}</div>
                      <div class="text-[10px] text-slate-500">💎 Đặc quyền Top ${idx + 1}</div>
                    </div>
                  </div>
                  <div class="font-mono font-black text-slate-800 shrink-0">🔥 ${ru.streak || 0} • 🪙 ${(ru.coins || 0).toLocaleString('vi-VN')}</div>
                </div>`).join('') : `<div class="text-xs text-slate-500 py-6 text-center">Hãy đăng nhập & luyện tập để ghi danh lên Bục Vinh Quang!</div>`}
            </div>
          </div>
        </div>
      </div>`;
  };

  // ===========================================================================
  // REDESIGNED LEADERBOARD V13 (3D PODIUM + MULTI-CATEGORY TABS + MY POSITION)
  // ===========================================================================
  window.renderLeaderboardV13 = function (v) {
    syncTopRankRewards();
    if (typeof window.syncAvatarsWithCloudV19 === 'function' && !window._lbAvPulledOnce) {
      window._lbAvPulledOnce = true;
      window.syncAvatarsWithCloudV19().finally(() => { setTimeout(() => { window._lbAvPulledOnce = false; }, 8000); });
    }
    if (state.lbCat && state.lbCat !== state._lastLbCat) {
      state.lbTab = state.lbCat;
    } else if (state.lbTab && state.lbTab !== state._lastLbTab) {
      state.lbCat = state.lbTab;
    }
    if (!state.lbTab) state.lbTab = 'overall';
    state.lbCat = state.lbTab;
    state._lastLbTab = state.lbTab;
    state._lastLbCat = state.lbCat;
    const realUsers = (state.users || []).filter(u => u && u.status === 'active' && !u.isAdmin);

    const overallRankKey = (u) => (Number(u.streak || 0) * 1e9) + (Number(u.coins || 0) * 1e3) + Number(u.grindPts || 0);
    const scoreOf = (u, tab) => {
      if (tab === 'streak') return u.streak || 0;
      if (tab === 'coins') return u.coins || 0;
      if (tab === 'games') return (u.grindPts || 0) * 12 + Math.round((u.coins || 0) * 0.4);
      if (tab === 'duel') return 1000 + (u.grindPts || 0) * 8 + (u.streak || 0) * 15;
      // overall composite score matching getRankedRealUsers priority
      return (u.streak || 0) * 1000 + (u.coins || 0) + (u.grindPts || 0) * 25;
    };
    const chartBarVal = (u, tab) => tab === 'overall'
      ? Math.log10(1 + Math.max(0, overallRankKey(u)))
      : scoreOf(u, tab);

    const shortScoreLabel = (u) => {
      const sc = scoreOf(u, state.lbTab);
      if (state.lbTab === 'streak') return `🔥 ${u.streak || 0}N`;
      if (state.lbTab === 'coins') return `🪙 ${sc.toLocaleString('vi-VN')}`;
      if (state.lbTab === 'games') return `🕹️ ${sc.toLocaleString('vi-VN')}`;
      if (state.lbTab === 'duel') return `⚔️ ${sc.toLocaleString('vi-VN')}`;
      return `${sc.toLocaleString('vi-VN')} đ`;
    };

    const sorted = state.lbTab === 'overall'
      ? getRankedRealUsers()
      : [...realUsers].sort((a, b) => scoreOf(b, state.lbTab) - scoreOf(a, state.lbTab));

    const top30 = sorted.slice(0, 30);
    const chartBars = sorted.slice(0, 10);
    const maxScore = Math.max(1, ...chartBars.map(u => scoreOf(u, state.lbTab)));
    const maxBarVal = Math.max(1e-6, ...chartBars.map(u => chartBarVal(u, state.lbTab)));

    const me = state.currentUser && !state.currentUser.isAdmin ? state.currentUser : null;
    const myIdx = me ? sorted.findIndex(x => x.id === me.id) : -1;

    const tabs = [
      { id: 'overall', label: '📊 Tổng hợp (Xét cấp ULTRA)' },
      { id: 'streak', label: '🔥 Chuỗi Streak' },
      { id: 'games', label: '🕹️ Cao thủ Game' },
      { id: 'coins', label: '🪙 Phú hộ Kho Xu' },
      { id: 'duel', label: '⚔️ Điểm Đấu Trường' }
    ];

    const metricBadge = (u) => {
      if (state.lbTab === 'streak') return `🔥 ${u.streak || 0} ngày liên tiếp`;
      if (state.lbTab === 'coins') return `🪙 ${(u.coins || 0).toLocaleString('vi-VN')} xu`;
      if (state.lbTab === 'games') return `🕹️ ${scoreOf(u, 'games').toLocaleString('vi-VN')} điểm`;
      if (state.lbTab === 'duel') return `⚔️ ${scoreOf(u, 'duel').toLocaleString('vi-VN')} Elo`;
      return `🔥 ${u.streak || 0} ngày • 🪙 ${(u.coins || 0).toLocaleString('vi-VN')} xu`;
    };

    const barMetaForPos = (rank1Based, u) => {
      const active = ((u.streak || 0) > 0 || (u.coins || 0) > 0 || (u.grindPts || 0) > 0);
      if (active && rank1Based === 1) {
        return {
          tierLabel: '👑 TOP 1',
          subTag: '💎 ULTRA • Web cấp',
          barGrad: 'linear-gradient(180deg, var(--color-data-3, #fbbf24) 0%, #f59e0b 52%, #b45309 100%)',
          barShadow: '0 10px 28px -4px rgba(245, 158, 11, 0.55)',
          ringCls: 'ring-amber-400',
          pillCls: 'bg-amber-400 text-slate-950',
          ultraTagCls: 'bg-amber-400/20 text-amber-200 border-amber-300/50'
        };
      }
      if (active && (rank1Based === 2 || rank1Based === 3)) {
        return {
          tierLabel: '🥈 TOP 2',
          subTag: '💎 ULTRA • Web cấp',
          barGrad: 'linear-gradient(180deg, var(--color-data-1, #38bdf8) 0%, #0284c7 56%, #075985 100%)',
          barShadow: '0 10px 24px -4px rgba(56, 189, 248, 0.45)',
          ringCls: 'ring-sky-300',
          pillCls: 'bg-sky-200 text-slate-950',
          ultraTagCls: 'bg-sky-400/20 text-sky-200 border-sky-300/40'
        };
      }
      if (active && rank1Based >= 4 && rank1Based <= 8) {
        return {
          tierLabel: '🥉 TOP 3',
          subTag: '💎 ULTRA • Web cấp',
          barGrad: 'linear-gradient(180deg, var(--color-data-4, #fb923c) 0%, #ea580c 52%, #9a3412 100%)',
          barShadow: '0 10px 22px -4px rgba(234, 88, 12, 0.45)',
          ringCls: 'ring-orange-400',
          pillCls: 'bg-orange-400 text-slate-950',
          ultraTagCls: 'bg-orange-400/20 text-orange-200 border-orange-300/40'
        };
      }
      return {
        tierLabel: `#${rank1Based}`,
        subTag: 'Đang bám đuổi',
        barGrad: 'linear-gradient(180deg, var(--color-data-2, #2dd4bf) 0%, #0d9488 55%, #115e59 100%)',
        barShadow: '0 8px 18px -4px rgba(20, 184, 166, 0.35)',
        ringCls: 'ring-teal-400/70',
        pillCls: 'bg-teal-500/30 text-teal-100',
        ultraTagCls: 'bg-white/10 text-slate-300 border-white/15'
      };
    };

    const skyDecor = (window.TamnAviation && typeof window.TamnAviation.cloudSvg === 'function')
      ? `<div class="pointer-events-none absolute right-4 top-3 opacity-25 hidden sm:flex items-center gap-2" aria-hidden="true">${window.TamnAviation.cloudSvg('cumulus')}${window.TamnAviation.planeSvg('jetliner')}</div>`
      : '';

    v.innerHTML = `
      <div class="space-y-6">
        <!-- Header Bảng Xếp Hạng Biểu Đồ Cột + Cơ chế Web cấp Gói ULTRA -->
        <div class="rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden shadow-2xl bg-slate-950" data-astryx-media="dark" style="background-color:#0b1322;background-image:linear-gradient(135deg,#0b1322 0%,#0f2942 52%,#0369a1 100%);">
          ${skyDecor}
          <div class="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div class="space-y-2 max-w-2xl">
              <div class="tamn-kicker text-[11px] font-extrabold uppercase tracking-wider text-sky-300">📊 BIỂU ĐỒ CỘT XẾP HẠNG • 💎 WEB TỰ CẤP GÓI ULTRA</div>
              <h1 class="text-2xl sm:text-3xl font-black tracking-tight text-white">Bảng Xếp Hạng Đua Top Nhận Gói ULTRA</h1>
              <p class="text-xs sm:text-sm text-slate-200 leading-relaxed">
                Hệ thống tự động trao <strong>8 suất Gói 💎 ULTRA miễn phí do Web cấp</strong> trên bảng Tổng hợp gồm:
                <strong class="text-amber-300">1 giải TOP 1</strong> (Hạng #1),
                <strong class="text-sky-200">2 giải TOP 2</strong> (Hạng #2–#3) và
                <strong class="text-orange-300">5 giải TOP 3</strong> (Hạng #4–#8).
                <span class="text-rose-200 font-bold">Mất Top = Mất gói ngay lập tức!</span>
              </p>
            </div>
            ${me ? `
              <div class="bg-slate-900 border border-white/20 rounded-2xl p-4 text-xs space-y-1 min-w-56" style="background-color:#13233a;">
                <div class="text-sky-200 font-bold uppercase text-[10px]">Vị trí của bạn</div>
                <div class="flex items-center gap-2">
                  <span class="text-2xl font-black text-amber-300">${myIdx >= 0 ? `Hạng #${myIdx + 1}` : 'Chưa xếp hạng'}</span>
                  ${(me.topRank || 0) > 0 ? `<span class="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">💎 ULTRA Web cấp</span>` : ''}
                </div>
                <div class="font-mono text-white">${metricBadge(me)}</div>
              </div>` : `
              <button onclick="openAuth('register')" class="tamn-btn-3d tamn-shine px-5 py-3 rounded-2xl bg-amber-400 text-slate-950 font-black text-xs cursor-pointer shadow-lg">✨ Tạo tài khoản đua Top nhận ULTRA</button>
            `}
          </div>

          <!-- Thẻ tổng kết cơ cấu 8 giải ULTRA do Web cấp -->
          <div class="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4">
            <div class="tamn-t3 rounded-2xl bg-slate-900/90 border border-amber-300/35 px-3 py-2.5 flex items-center justify-between gap-2" style="background-color:#13233a;">
              <div>
                <div class="text-[11px] font-black text-amber-300">👑 TOP 1 (Quán Quân)</div>
                <div class="text-[10px] text-amber-100">Hạng #1 • Cấp 💎 ULTRA</div>
              </div>
              <span class="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shrink-0">1 suất</span>
            </div>
            <div class="tamn-t3 rounded-2xl bg-slate-900/90 border border-sky-300/35 px-3 py-2.5 flex items-center justify-between gap-2" style="background-color:#13233a;">
              <div>
                <div class="text-[11px] font-black text-sky-200">🥈 TOP 2 (Á Quân)</div>
                <div class="text-[10px] text-slate-200">Hạng #2, #3 • Cấp 💎 ULTRA</div>
              </div>
              <span class="px-2.5 py-1 rounded-xl bg-sky-200 text-slate-950 font-black text-xs shrink-0">2 suất</span>
            </div>
            <div class="tamn-t3 rounded-2xl bg-slate-900/90 border border-orange-300/35 px-3 py-2.5 flex items-center justify-between gap-2" style="background-color:#13233a;">
              <div>
                <div class="text-[11px] font-black text-orange-300">🥉 TOP 3 (Quý Quân)</div>
                <div class="text-[10px] text-orange-100">Hạng #4 → #8 • Cấp 💎 ULTRA</div>
              </div>
              <span class="px-2.5 py-1 rounded-xl bg-orange-400 text-slate-950 font-black text-xs shrink-0">5 suất</span>
            </div>
          </div>

          <div class="relative z-10 flex flex-wrap gap-2 mt-4 pt-4 border-t border-white/15">
            ${tabs.map(t => `<button onclick="state.lbTab='${t.id}';state.lbCat='${t.id}';render()" class="px-4 py-2 rounded-full text-xs font-extrabold cursor-pointer transition ${state.lbTab === t.id ? 'bg-amber-400 text-slate-950 shadow-lg' : 'bg-slate-800 text-white hover:bg-slate-700'}">${t.label}</button>`).join('')}
          </div>
        </div>

        ${!sorted.length ? `
          <div class="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
            <div class="text-4xl">📊</div>
            <h2 class="text-base font-extrabold">Chưa có dữ liệu trên biểu đồ xếp hạng</h2>
            <button onclick="openAuth('register')" class="px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-extrabold cursor-pointer">Đăng ký mở tài khoản đầu tiên</button>
          </div>` : `
          <!-- BIỂU ĐỒ CỘT ĐỨNG TƯƠNG TÁC (VERTICAL COLUMN BAR CHART) -->
          <div class="rounded-3xl p-4 sm:p-6 text-white shadow-xl border border-slate-800 bg-slate-950 relative overflow-hidden" data-astryx-media="dark" style="background-color:#0b1322;background-image:linear-gradient(180deg,#0f172a 0%,#0b1120 100%);">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 class="text-sm sm:text-base font-black flex items-center gap-2 text-white">
                  <span>📊 Biểu Đồ Cột Top Học Viên Dẫn Đầu</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-extrabold">8 Cột Đầu = Nhận Gói ULTRA</span>
                </h2>
                <p class="text-[11px] text-slate-300">Chiều cao mỗi cột phản ánh thứ hạng thực tế — chạm hoặc cuộn ngang trên điện thoại để xem chi tiết từng cột.</p>
              </div>
              <div class="flex items-center gap-3 text-[11px] font-bold">
                <span class="inline-flex items-center gap-1 text-amber-300"><span class="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block"></span>Top 1 (1)</span>
                <span class="inline-flex items-center gap-1 text-sky-200"><span class="w-2.5 h-2.5 rounded-xs bg-sky-300 inline-block"></span>Top 2 (2)</span>
                <span class="inline-flex items-center gap-1 text-orange-300"><span class="w-2.5 h-2.5 rounded-xs bg-orange-400 inline-block"></span>Top 3 (5)</span>
              </div>
            </div>

            <div class="overflow-x-auto pb-2">
              <div class="relative min-w-[680px] pt-8 pb-2 px-2">
                <!-- Đường lưới ngang trục tung Y-Axis (100% / 75% / 50% / 25% / 0%) -->
                <div class="pointer-events-none absolute inset-x-2 top-8 bottom-16 flex flex-col justify-between z-0">
                  ${[100, 75, 50, 25, 0].map(pct => `
                    <div class="w-full border-b border-dashed border-white/10 flex items-center">
                      <span class="text-[9px] font-mono text-slate-400 -mt-3 pr-2">${Math.round((maxScore * pct) / 100).toLocaleString('vi-VN')}</span>
                    </div>
                  `).join('')}
                </div>

                <!-- Dãy các Cột Đứng (Vertical Bars) -->
                <div class="relative z-10 grid gap-2.5 sm:gap-3.5 items-end" style="grid-template-columns: repeat(${Math.max(chartBars.length, 8)}, minmax(72px, 1fr)); min-height: 320px;">
                  ${Array.from({ length: Math.max(chartBars.length, 8) }, (_, idx) => {
                    const rankNo = idx + 1;
                    const u = chartBars[idx];
                    if (!u) {
                      const slotTier = rankNo === 1 ? '👑 TOP 1' : (rankNo <= 3 ? '🥈 TOP 2' : '🥉 TOP 3');
                      return `
                        <div class="flex flex-col items-center justify-end h-[300px] opacity-60">
                          <div class="text-[10px] font-extrabold text-slate-300 mb-1.5">${slotTier}</div>
                          <div class="w-full max-w-[64px] h-14 rounded-t-2xl border border-dashed border-slate-500 bg-slate-800 flex items-center justify-center text-[10px] text-slate-300 font-bold text-center px-1">Còn trống</div>
                          <div class="mt-2 text-center">
                            <div class="text-[11px] font-bold text-slate-300">Hạng #${rankNo}</div>
                            <div class="text-[9px] text-amber-300 font-bold">💎 Chờ cấp ULTRA</div>
                          </div>
                        </div>`;
                    }
                    const sc = scoreOf(u, state.lbTab);
                    const bVal = chartBarVal(u, state.lbTab);
                    const rawPct = maxBarVal > 0 ? (bVal / maxBarVal) * 100 : 18;
                    const barHeightPx = Math.round(Math.max(46, Math.min(205, (rawPct / 100) * 205)));
                    const meta = barMetaForPos(rankNo, u);
                    const isMe = me && u.id === me.id;
                    return `
                      <div class="flex flex-col items-center justify-end h-[305px] group">
                        <!-- Avatar + Huy hiệu trên đỉnh cột -->
                        <div class="flex flex-col items-center mb-1.5 transition-transform duration-200 group-hover:-translate-y-1">
                          <span class="px-2 py-0.5 rounded-full text-[10px] font-black shadow ${meta.pillCls} mb-1 whitespace-nowrap">${meta.tierLabel}</span>
                          <div class="ring-2 ${meta.ringCls} rounded-full shadow-lg bg-slate-900 relative">
                            ${avatarHtml(u, rankNo === 1 ? 48 : 40)}
                          </div>
                          <span class="mt-1 px-1.5 py-0.5 rounded-md bg-slate-900 border border-white/15 font-mono text-[10px] font-extrabold text-white whitespace-nowrap">${shortScoreLabel(u)}</span>
                        </div>

                        <!-- Thân Cột Biểu Đồ (3D Vertical Column) -->
                        <div class="w-full max-w-[64px] rounded-t-2xl relative flex flex-col items-center justify-between py-2 px-1 transition-all duration-500 ${isMe ? 'ring-2 ring-white' : ''}"
                             style="height:${barHeightPx}px; background:${meta.barGrad}; box-shadow:${meta.barShadow};">
                          <span class="text-[11px] font-black text-slate-950/90 drop-shadow-xs">#${rankNo}</span>
                          ${rankNo <= 8 && sc > 0 ? `<span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-black/35 text-white whitespace-nowrap">💎 ULTRA</span>` : ''}
                        </div>

                        <!-- Nhãn Trục Hoành X-Axis (Tên học viên & Trạng thái Gói) -->
                        <div class="w-full pt-2 border-t border-white/15 text-center space-y-0.5">
                          <div class="text-[11px] font-extrabold text-white truncate px-0.5" title="${escapeHtml(u.name)}">${escapeHtml(u.name)}</div>
                          <div class="inline-block px-1.5 py-0.5 rounded border text-[9px] font-extrabold ${meta.ultraTagCls} whitespace-nowrap">${meta.subTag}</div>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>

          <!-- DANH SÁCH CHI TIẾT TOÀN BỘ BẢNG XẾP HẠNG (#1 -> #30) -->
          <div class="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div class="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              <span>Thứ hạng • Học viên • Gói hiện tại</span>
              <span>Thành tích & Quyền lợi Top</span>
            </div>
            <div class="divide-y divide-slate-100">
              ${top30.map((u, idx) => {
                const rankNo = idx + 1;
                const isMe = me && u.id === me.id;
                const tier = u.topRank || 0;
                const rowBg = isMe
                  ? 'bg-teal-50/80'
                  : tier === 1
                  ? 'bg-amber-50/55'
                  : tier === 2
                  ? 'bg-slate-50/80'
                  : tier === 3
                  ? 'bg-orange-50/40'
                  : 'hover:bg-slate-50';
                const planLabel = u.ultraFromTop && tier > 0
                  ? `<span class="text-indigo-700 font-extrabold">💎 Gói ULTRA (Web cấp cho TOP ${tier} — mất Top mất gói)</span>`
                  : `<span class="text-slate-500">Gói ${escapeHtml((u.planTier || 'free').toUpperCase())}${u.adminGrantedPlan ? ' (Admin cấp)' : ''}</span>`;
                return `
                  <div class="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-xs ${rowBg} transition">
                    <div class="flex items-center gap-3 min-w-0">
                      <span class="w-9 h-9 rounded-xl ${tier === 1 ? 'bg-amber-400 text-slate-950' : tier === 2 ? 'bg-slate-300 text-slate-900' : tier === 3 ? 'bg-orange-300 text-slate-950' : 'bg-slate-100 text-slate-700'} font-mono font-black flex items-center justify-center shrink-0">#${rankNo}</span>
                      ${avatarHtml(u, 38)}
                      <div class="min-w-0">
                        <div class="font-extrabold text-slate-900 truncate">${nameWithBadge(u)} ${isMe ? '<span class="ml-1 px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px]">Bạn</span>' : ''}</div>
                        <div class="text-[11px] truncate">${planLabel}</div>
                      </div>
                    </div>
                    <div class="text-right shrink-0 space-y-0.5">
                      <div class="font-mono font-extrabold text-slate-900">${metricBadge(u)}</div>
                      ${tier > 0 ? `<div class="text-[10px] font-black text-emerald-700">✓ Đang hưởng ULTRA miễn phí</div>` : `<div class="text-[10px] text-slate-400">Vào Top 8 để nhận ULTRA</div>`}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>
        `}
      </div>`;
  };
})();
