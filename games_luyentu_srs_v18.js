/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v18.0 — BỘ ĐIỀU KHIỂN LUYỆN TỪ & TRÒ CHƠI CHUẨN LUYENTU.COM
 * - Khung cấu hình 2×2 chuẩn luyentu.com/practice:
 *     1. Bộ từ vựng (Chủ đề 25 từ/phần • Từ đã học • Sổ từ cá nhân • Từ đến hạn SRS)
 *     2. Bộ lọc (Chưa xong trong bộ [Không lặp lại] • Chưa thuộc • Tất cả • Đã thuộc • Hay sai)
 *     3. Thứ tự (Ngẫu nhiên • Mặc định 1→25 • A→Z • Z→A • Từ khó trước)
 *     4. Số lượng (5 từ • 10 từ • 15 từ • 20 từ • 25 từ • Tất cả)
 * - CƠ CHẾ KẾT THÚC GAME DỨT ĐIỂM — KHÔNG LẶP LẠI TỪ CŨ:
 *     Ví dụ bộ đề Thể thao có 25 từ, chọn 10 từ -> Ván 1 chơi đúng hết 10 từ là KẾT THÚC GAME!
 *     Bấm chơi ván 2 tự động lấy 10 từ KHÁC trong 15 từ còn lại; đúng hết 10 từ mới lại kết thúc!
 *     Ván 3 lấy nốt 5 từ cuối cùng -> Chinh phục trọn vẹn 25/25 từ!
 * - Hệ thống Ôn Tập Ngắt Quãng (SRS — Leitner / SM-2 5 Hộp trí nhớ) + Lịch Sử Đấu chi tiết!
 * ========================================================================== */

(function () {
  const LT_SETTINGS_KEY = 'tamn_lt_settings_v18';
  const LT_SET_DONE_KEY = 'tamn_lt_set_conquered_v18';
  const LT_SRS_KEY = 'tamn_lt_srs_cards_v18';
  const LT_HISTORY_KEY = 'tamn_lt_match_history_v18';

  const SRS_INTERVALS_MS = {
    1: 10 * 60 * 1000,           // Hộp 1: 10 phút
    2: 24 * 60 * 60 * 1000,      // Hộp 2: 1 ngày
    3: 3 * 24 * 60 * 60 * 1000,  // Hộp 3: 3 ngày
    4: 7 * 24 * 60 * 60 * 1000,  // Hộp 4: 7 ngày
    5: 14 * 24 * 60 * 60 * 1000  // Hộp 5: 14 ngày
  };

  function safeLoadV18(key, fb) {
    try {
      if (typeof loadJson === 'function') return loadJson(key, fb);
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fb;
    } catch {
      return fb;
    }
  }

  function safeSaveV18(key, val) {
    try {
      if (typeof saveJson === 'function') saveJson(key, val);
      else localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function normWordKeyV18(w) {
    return String((w && w.word) || w || '').trim().toLowerCase();
  }

  function ensureLtStateV18() {
    if (!state._ltV18Inited) {
      const saved = safeLoadV18(LT_SETTINGS_KEY, {});
      state.gmLtFilter = saved.filter || 'unplayed_set'; // 'unplayed_set' | 'unlearned' | 'all' | 'learned' | 'wrong'
      state.gmLtOrder = saved.order || 'random';         // 'random' | 'default' | 'az' | 'za' | 'hard_first'
      state.gmLtCount = Number(saved.count) || 10;       // 5 | 10 | 15 | 20 | 25 | 9999
      state.gmLtVoicePct = Number(saved.voicePct) || 90; // 70 | 80 | 90 | 100
      state.gmLtTopicSearch = '';
      state.gmSetConquered = safeLoadV18(LT_SET_DONE_KEY, {}) || {};
      state.gmSrsCards = safeLoadV18(LT_SRS_KEY, {}) || {};
      state.gmMatchHistory = safeLoadV18(LT_HISTORY_KEY, []) || [];
      state._ltV18Inited = true;
    }
  }

  function saveLtSettingsV18() {
    ensureLtStateV18();
    safeSaveV18(LT_SETTINGS_KEY, {
      filter: state.gmLtFilter,
      order: state.gmLtOrder,
      count: state.gmLtCount,
      voicePct: state.gmLtVoicePct
    });
  }

  function saveSetConqueredV18() {
    ensureLtStateV18();
    safeSaveV18(LT_SET_DONE_KEY, state.gmSetConquered);
  }

  function saveSrsCardsV18() {
    ensureLtStateV18();
    safeSaveV18(LT_SRS_KEY, state.gmSrsCards);
  }

  function saveMatchHistoryV18() {
    ensureLtStateV18();
    safeSaveV18(LT_HISTORY_KEY, state.gmMatchHistory);
  }

  // =========================================================================
  // 1. ĐỘNG CƠ ÔN TẬP NGẮT QUÃNG (SPACED REPETITION SYSTEM — SRS SM-2 / LEITNER)
  // =========================================================================
  window.updateSrsWordV18 = function (wordObj, isCorrect, explicitQuality) {
    ensureLtStateV18();
    const k = normWordKeyV18(wordObj);
    if (!k) return null;
    const now = Date.now();
    const prev = state.gmSrsCards[k] || {
      word: wordObj.word,
      meaning: wordObj.meaning || '',
      ipa: wordObj.ipa || '',
      pos: wordObj.pos || '',
      ex: wordObj.ex || '',
      box: 0,
      ef: 2.5,
      reps: 0,
      wrongCount: 0,
      correctCount: 0,
      lastReviewedAt: 0,
      nextReviewAt: 0
    };

    if (wordObj && wordObj.meaning) prev.meaning = wordObj.meaning;
    if (wordObj && wordObj.ipa) prev.ipa = wordObj.ipa;
    if (wordObj && wordObj.ex) prev.ex = wordObj.ex;

    const q = typeof explicitQuality === 'number' ? explicitQuality : (isCorrect ? 4 : 1);
    prev.lastReviewedAt = now;

    if (q < 3) {
      prev.box = 1;
      prev.reps = 0;
      prev.wrongCount = (prev.wrongCount || 0) + 1;
      prev.ef = Math.max(1.3, (prev.ef || 2.5) - 0.2);
      prev.nextReviewAt = now + SRS_INTERVALS_MS[1];
    } else {
      prev.reps = (prev.reps || 0) + 1;
      prev.correctCount = (prev.correctCount || 0) + 1;
      const stepUp = q >= 5 ? 2 : 1;
      prev.box = Math.min(5, Math.max(2, (prev.box || 1) + stepUp));
      prev.ef = Math.min(3.0, Math.max(1.3, (prev.ef || 2.5) + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))));
      const baseMs = SRS_INTERVALS_MS[prev.box] || SRS_INTERVALS_MS[2];
      const mult = q === 3 ? 0.65 : (q >= 5 ? 1.35 : 1.0);
      prev.nextReviewAt = now + Math.round(baseMs * mult);
    }

    state.gmSrsCards[k] = prev;
    saveSrsCardsV18();
    return prev;
  };

  window.getSrsStatsV18 = function () {
    ensureLtStateV18();
    const now = Date.now();
    const cards = Object.values(state.gmSrsCards || {});
    let dueCount = 0;
    let masteredCount = 0;
    let hardCount = 0;
    const boxes = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const c of cards) {
      const b = Math.min(5, Math.max(1, Number(c.box) || 1));
      boxes[b] = (boxes[b] || 0) + 1;
      if (!c.nextReviewAt || c.nextReviewAt <= now) dueCount++;
      if (b >= 4) masteredCount++;
      if ((c.wrongCount || 0) > 0) hardCount++;
    }
    return {
      totalTracked: cards.length,
      dueCount,
      masteredCount,
      hardCount,
      boxes
    };
  };

  window.getDueSrsWordListV18 = function () {
    ensureLtStateV18();
    const now = Date.now();
    const cards = Object.values(state.gmSrsCards || {})
      .filter(c => c && c.word && (!c.nextReviewAt || c.nextReviewAt <= now))
      .sort((a, b) => ((b.wrongCount || 0) - (a.wrongCount || 0)) || ((a.nextReviewAt || 0) - (b.nextReviewAt || 0)));
    return cards;
  };

  // =========================================================================
  // 2. NGUỒN TỪ, BỘ LỌC, THỨ TỰ & CHIA LÔ KHÔNG LẶP LẠI (FINITE BATCH BUILDER)
  // =========================================================================
  function dedupeWordsV18(arr) {
    const seen = new Set();
    const out = [];
    for (const w of (arr || [])) {
      const k = normWordKeyV18(w);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(w);
    }
    return out;
  }

  window.getRawSetWordsUniqueV18 = function (sourceKey) {
    ensureLtStateV18();
    const sk = sourceKey || state.gameSourceKey;
    if (sk === 'srs_due') {
      const due = window.getDueSrsWordListV18();
      if (due.length > 0) return dedupeWordsV18(due);
      const tracked = Object.values(state.gmSrsCards || {}).sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
      if (tracked.length > 0) return dedupeWordsV18(tracked);
      // Nếu chưa có từ SRS nào, lấy bộ chủ đề hiện tại để khởi tạo SRS ngay!
      const fallbackKey = `atlas:${state.gmTopicSlug || ATLAS_TOPICS[0].slug}:${state.gmPart || 1}`;
      return dedupeWordsV18(getRawSourceWords(fallbackKey));
    }
    let raw = dedupeWordsV18(getRawSourceWords(sk));
    // Nếu là phần chủ đề 25 từ mà có từ trùng khiến < 25 từ, bù thêm từ cùng CEFR để đủ đúng 25 từ khác nhau!
    if (String(sk).startsWith('atlas:') && raw.length < 25 && typeof ATLAS_TOPICS !== 'undefined') {
      const slug = String(sk).split(':')[1];
      const topic = ATLAS_TOPICS.find(t => t.slug === slug);
      const pool = (topic && REAL_WORDS_BY_CEFR && REAL_WORDS_BY_CEFR[topic.cefr]) || [];
      const seen = new Set(raw.map(normWordKeyV18));
      for (const entry of pool) {
        if (raw.length >= 25) break;
        const wk = String(entry[0] || '').trim().toLowerCase();
        if (!wk || seen.has(wk)) continue;
        seen.add(wk);
        raw.push({
          word: entry[0],
          ipa: entry[1],
          pos: entry[2],
          meaning: entry[3],
          ex: `Example with "${entry[0]}" (${(topic && topic.name) || 'Vocabulary'}).`
        });
      }
    }
    if (state.excludeMemorized && state.excludedWords) {
      const nonEx = raw.filter(w => !state.excludedWords[normWordKeyV18(w)]);
      if (nonEx.length >= 1) raw = nonEx;
    }
    return raw;
  };

  window.getSetProgressInfoV18 = function (sourceKey) {
    ensureLtStateV18();
    const sk = sourceKey || state.gameSourceKey;
    const raw = window.getRawSetWordsUniqueV18(sk);
    const doneMap = state.gmSetConquered[sk] || {};
    let conqueredInSet = 0;
    for (const w of raw) {
      if (doneMap[normWordKeyV18(w)]) conqueredInSet++;
    }
    return {
      sourceKey: sk,
      totalInSet: raw.length,
      conqueredInSet,
      remainingInSet: Math.max(0, raw.length - conqueredInSet)
    };
  };

  window.resetCurrentSetProgressV18 = function (silent) {
    ensureLtStateV18();
    const sk = state.gameSourceKey;
    delete state.gmSetConquered[sk];
    saveSetConqueredV18();
    if (!silent && typeof notify === 'function') {
      notify('🔄 Đã làm mới tiến độ bộ từ vựng về 0 — sẵn sàng chơi lại trọn bộ từ đầu!');
    }
    if (!silent && typeof render === 'function') render();
  };

  function sortWordsByOrderV18(words, orderMode) {
    const list = [...words];
    if (orderMode === 'az') {
      return list.sort((a, b) => String(a.word || '').localeCompare(String(b.word || '')));
    }
    if (orderMode === 'za') {
      return list.sort((a, b) => String(b.word || '').localeCompare(String(a.word || '')));
    }
    if (orderMode === 'hard_first') {
      return list.sort((a, b) => {
        const ca = state.gmSrsCards[normWordKeyV18(a)] || {};
        const cb = state.gmSrsCards[normWordKeyV18(b)] || {};
        const wa = ca.wrongCount || 0;
        const wb = cb.wrongCount || 0;
        if (wb !== wa) return wb - wa;
        const ba = ca.box || 0;
        const bb = cb.box || 0;
        if (ba !== bb) return ba - bb;
        return String(b.word || '').length - String(a.word || '').length;
      });
    }
    if (orderMode === 'random') {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    }
    // 'default' -> giữ nguyên thứ tự gốc trong bài (1 -> 25)
    return list;
  }

  // Trả về danh sách ứng viên sẵn sàng theo Bộ lọc + Thứ tự + Số lượng
  window.previewReadyBatchWordsV18 = function (opts = {}) {
    ensureLtStateV18();
    const sk = opts.sourceKey || state.gameSourceKey;
    const raw = window.getRawSetWordsUniqueV18(sk);
    if (!raw.length) return { batch: [], rawTotal: 0, autoResetTriggered: false, filterNote: '' };

    const doneMap = state.gmSetConquered[sk] || {};
    const filter = opts.filter || state.gmLtFilter || 'unplayed_set';
    const order = opts.order || state.gmLtOrder || 'random';
    const countLimit = Math.max(1, Number(opts.count || state.gmLtCount) || 10);

    let candidates = [];
    let autoResetTriggered = false;
    let filterNote = '';

    if (filter === 'unplayed_set') {
      candidates = raw.filter(w => !doneMap[normWordKeyV18(w)]);
      if (candidates.length === 0 && opts.allowAutoResetCycle) {
        delete state.gmSetConquered[sk];
        saveSetConqueredV18();
        candidates = [...raw];
        autoResetTriggered = true;
      } else if (candidates.length === 0) {
        // Khi xem trước ở màn hình Hub mà đã xong 25/25 từ: báo sẵn sàng vòng mới!
        candidates = [...raw];
        filterNote = 'Đã xong trọn bộ — bấm chơi sẽ bắt đầu vòng mới!';
      }
    } else if (filter === 'unlearned') {
      candidates = raw.filter(w => {
        const k = normWordKeyV18(w);
        const c = state.gmSrsCards[k];
        return (!c || (c.box || 0) < 3) && !doneMap[k];
      });
      if (!candidates.length) {
        candidates = raw.filter(w => {
          const c = state.gmSrsCards[normWordKeyV18(w)];
          return !c || (c.box || 0) < 4;
        });
      }
      if (!candidates.length) {
        candidates = [...raw];
        filterNote = 'Tất cả từ trong bộ đã thuộc — ôn tổng hợp!';
      }
    } else if (filter === 'learned') {
      candidates = raw.filter(w => {
        const k = normWordKeyV18(w);
        const c = state.gmSrsCards[k];
        return Boolean(doneMap[k] || (c && (c.box || 0) >= 3));
      });
      if (!candidates.length) {
        candidates = [...raw];
        filterNote = 'Chưa có từ Đã thuộc — nạp từ trong bộ để học!';
      }
    } else if (filter === 'wrong') {
      candidates = raw.filter(w => {
        const c = state.gmSrsCards[normWordKeyV18(w)];
        return Boolean(c && (c.wrongCount || 0) > 0);
      });
      if (!candidates.length) {
        candidates = raw.filter(w => !doneMap[normWordKeyV18(w)]);
        if (!candidates.length) candidates = [...raw];
        filterNote = 'Chưa có từ làm sai — nạp từ mới trong bộ!';
      }
    } else {
      // 'all'
      candidates = [...raw];
    }

    const ordered = sortWordsByOrderV18(candidates, order);
    const batch = ordered.slice(0, Math.min(countLimit, ordered.length));
    return {
      batch,
      candidatesCount: candidates.length,
      rawTotal: raw.length,
      autoResetTriggered,
      filterNote
    };
  };

  // =========================================================================
  // 3. BỘ ĐIỀU KHIỂN PHIÊN CHƠI DỨT ĐIỂM (GAME BATCH SESSION V18)
  // =========================================================================
  window._activeBatchSessV18 = null;

  function recordMatchHistoryEntryV18(entry) {
    ensureLtStateV18();
    state.gmMatchHistory.unshift(entry);
    if (state.gmMatchHistory.length > 40) state.gmMatchHistory = state.gmMatchHistory.slice(0, 40);
    saveMatchHistoryV18();
  }

  window.clearMatchHistoryV18 = function () {
    ensureLtStateV18();
    state.gmMatchHistory = [];
    saveMatchHistoryV18();
    if (typeof notify === 'function') notify('🗑️ Đã xóa lịch sử đấu!');
    if (typeof render === 'function') render();
  };

  window.playLtWordAudioV18 = function (text, slow) {
    ensureLtStateV18();
    const baseRate = ((Number(state.gmLtVoicePct) || 90) / 100) * 1.02;
    const rate = slow ? 0.68 : Math.max(0.65, Math.min(1.15, baseRate));
    if (typeof speak === 'function') speak(text, 'en-US', rate);
  };

  window.GameBatchV18 = {
    start(v, cfg = {}) {
      ensureLtStateV18();
      if (typeof syncGmSource === 'function' && state.gameSourceKey !== 'srs_due') {
        syncGmSource();
      }
      if (window._activeBatchSessV18 && typeof window._activeBatchSessV18.cleanup === 'function') {
        window._activeBatchSessV18.cleanup();
      }

      const sk = state.gameSourceKey;
      let batchWords = [];
      if (Array.isArray(state._replayExactBatchWordsV18) && state._replayExactBatchWordsV18.length) {
        batchWords = sortWordsByOrderV18(state._replayExactBatchWordsV18, state.gmLtOrder || 'random');
        state._replayExactBatchWordsV18 = null;
      } else {
        const built = window.previewReadyBatchWordsV18({ sourceKey: sk, allowAutoResetCycle: true });
        batchWords = built.batch;
        if (built.autoResetTriggered && typeof notify === 'function') {
          notify('🔄 Bạn đã hoàn thành hết cả bộ trước đó — bắt đầu vòng mới không trùng từ!');
        }
      }

      if (!batchWords.length) {
        batchWords = [{ word: 'champion', ipa: '/ˈtʃæm.pi.ən/', pos: 'n', meaning: 'nhà vô địch', ex: 'She became the world champion.' }];
      }

      const sess = {
        id: 'gb18-' + Date.now(),
        v,
        gameId: cfg.gameId || state.nav || 'quiz_lt',
        gameName: cfg.gameName || 'Luyện Từ Vựng',
        icon: cfg.icon || '🎮',
        rewardCoins: Number(cfg.rewardCoins) || 10,
        sourceKey: sk,
        sourceTitle: getActiveGameTitleV18(),
        words: [...batchWords],
        total: batchWords.length,
        queue: [...batchWords],
        masteredSet: new Set(),
        conqueredWordsList: [],
        attempts: 0,
        correctHits: 0,
        wrongHits: 0,
        extraPts: 0,
        startedAt: Date.now(),
        finished: false,
        intervals: [],

        registerInterval(id) {
          this.intervals.push(id);
          return id;
        },

        cleanup() {
          this.intervals.forEach(id => clearInterval(id));
          this.intervals = [];
          if (state && Array.isArray(state.rafs)) {
            state.rafs.forEach(r => cancelAnimationFrame(r));
            state.rafs = [];
          }
        },

        currentWord() {
          return this.queue[0] || this.words[0];
        },

        peekSlice(maxCount) {
          return this.queue.slice(0, Math.max(1, maxCount || 5));
        },

        updateBadgeDom() {
          const el = document.getElementById('gm18-batch-prog');
          if (el) {
            el.textContent = `🎯 Đúng ${this.masteredSet.size}/${this.total} từ`;
          }
        },

        recordResult(wordObj, isCorrect, ptsEarned = 0, explicitSrsQ) {
          if (this.finished) return { finished: true };
          const w = wordObj || this.currentWord();
          const k = normWordKeyV18(w);
          this.attempts++;

          window.updateSrsWordV18(w, Boolean(isCorrect), explicitSrsQ);

          if (isCorrect) {
            this.correctHits++;
            this.extraPts += Number(ptsEarned) || 0;
            if (k && !this.masteredSet.has(k)) {
              this.masteredSet.add(k);
              this.conqueredWordsList.push(w);
              if (!state.gmSetConquered[this.sourceKey]) state.gmSetConquered[this.sourceKey] = {};
              state.gmSetConquered[this.sourceKey][k] = true;
              saveSetConqueredV18();
            }
            const qIdx = this.queue.findIndex(x => normWordKeyV18(x) === k);
            if (qIdx >= 0) this.queue.splice(qIdx, 1);
            this.updateBadgeDom();

            if (this.queue.length === 0 || this.masteredSet.size >= this.total) {
              this.finishVictory();
              return { finished: true };
            }
            return { finished: false };
          } else {
            this.wrongHits++;
            // Đưa từ làm sai xuống cuối hàng đợi của lô hiện tại để học viên làm lại cho tới khi đúng đủ 100% lô!
            const qIdx = this.queue.findIndex(x => normWordKeyV18(x) === k);
            if (qIdx >= 0 && this.queue.length > 1) {
              const [missed] = this.queue.splice(qIdx, 1);
              this.queue.push(missed);
            }
            this.updateBadgeDom();
            return { finished: false };
          }
        },

        finishVictory() {
          if (this.finished) return;
          this.finished = true;
          this.cleanup();

          const elapsedSec = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
          const acc = Math.round((this.correctHits / Math.max(1, this.attempts)) * 100);
          const coinsBonus = this.rewardCoins + Math.round(this.total * 1.2);
          const totalPts = Math.max(this.total * 20, this.extraPts);

          if (state.currentUser && typeof isAdmin === 'function' && !isAdmin()) {
            state.currentUser.coins = (state.currentUser.coins || 0) + coinsBonus;
            state.currentUser.exercisesDone = (state.currentUser.exercisesDone || 0) + 1;
            if (typeof saveUsers === 'function') saveUsers();
            if (typeof syncTopRankRewards === 'function') syncTopRankRewards();
            if (typeof syncChromeUi === 'function') syncChromeUi();
          }
          if (typeof saveLearningProgressNow === 'function') saveLearningProgressNow();

          recordMatchHistoryEntryV18({
            id: this.id,
            ts: Date.now(),
            gameId: this.gameId,
            gameName: this.gameName,
            icon: this.icon,
            sourceTitle: this.sourceTitle,
            batchCount: this.total,
            accuracy: acc,
            elapsedSec,
            pts: totalPts,
            coins: coinsBonus
          });

          if (typeof triggerStreakFx === 'function') {
            triggerStreakFx(Math.max(3, Math.min(6, Math.ceil(this.total / 3))), `Hoàn thành ${this.total}/${this.total} từ • +${coinsBonus} 🪙!`);
          }

          renderBatchVictoryViewV18(this.v, this, { elapsedSec, acc, coinsBonus, totalPts });
        }
      };

      window._activeBatchSessV18 = sess;
      return sess;
    }
  };

  function getActiveGameTitleV18() {
    if (state.gameSourceKey === 'srs_due') {
      return `Ôn tập ngắt quãng (SRS)`;
    }
    return typeof getActiveGameTitle === 'function' ? getActiveGameTitle() : 'Bộ từ vựng';
  }

  function renderBatchVictoryViewV18(v, sess, stats) {
    if (!v) return;
    const prog = window.getSetProgressInfoV18(sess.sourceKey);
    const nextCount = Math.min(Number(state.gmLtCount) || 10, prog.remainingInSet);
    const pctSet = prog.totalInSet > 0 ? Math.round((prog.conqueredInSet / prog.totalInSet) * 100) : 100;
    const isAtlas = String(sess.sourceKey).startsWith('atlas:');
    let hasNextPart = false;
    let nextPartNo = (Number(state.gmPart) || 1) + 1;
    if (isAtlas && typeof ATLAS_TOPICS !== 'undefined') {
      const slug = String(sess.sourceKey).split(':')[1];
      const tp = ATLAS_TOPICS.find(t => t.slug === slug);
      if (tp && nextPartNo <= tp.parts) hasNextPart = true;
    }

    window._lastCompletedBatchWordsV18 = [...sess.words];

    v.innerHTML = `
      <div class="max-w-2xl mx-auto space-y-4 py-2">
        <div class="rounded-3xl p-6 sm:p-8 bg-white border-2 border-emerald-400 shadow-2xl text-center space-y-5 relative overflow-hidden">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-black">
            <span>🏆 KẾT THÚC MÀN CHƠI • KHÔNG LẶP LẠI TỪ</span>
          </div>

          <div class="space-y-1.5">
            <div class="text-4xl sm:text-5xl">${sess.icon} 🎉</div>
            <h2 class="text-xl sm:text-2xl font-black text-slate-900">Chúc mừng! Bạn đã chọn đúng hết ${sess.total}/${sess.total} từ!</h2>
            <p class="text-xs sm:text-sm text-slate-600 font-semibold">${escapeHtml(sess.gameName)} • Nguồn: <strong class="text-teal-700">${escapeHtml(sess.sourceTitle)}</strong></p>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div class="text-slate-500 font-bold">Từ hoàn thành</div>
              <div class="text-lg font-black text-emerald-700 mt-0.5">${sess.total}/${sess.total}</div>
            </div>
            <div class="p-3 rounded-2xl bg-sky-50 border border-sky-200">
              <div class="text-slate-500 font-bold">Độ chính xác</div>
              <div class="text-lg font-black text-sky-700 mt-0.5">${stats.acc}%</div>
            </div>
            <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200">
              <div class="text-slate-500 font-bold">Thưởng Xu</div>
              <div class="text-lg font-black text-amber-700 mt-0.5">+${stats.coinsBonus} 🪙</div>
            </div>
            <div class="p-3 rounded-2xl bg-purple-50 border border-purple-200">
              <div class="text-slate-500 font-bold">Thời gian</div>
              <div class="text-lg font-black text-purple-700 mt-0.5">${stats.elapsedSec}s</div>
            </div>
          </div>

          <!-- Tiến độ toàn bộ 25 từ của Chủ đề -->
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2">
            <div class="flex flex-wrap justify-between items-center gap-2 text-xs font-extrabold">
              <span class="text-slate-800">📦 Tiến độ bộ đề hiện tại: <span class="text-teal-700">${prog.conqueredInSet} / ${prog.totalInSet} từ</span> đã hoàn thành</span>
              <span class="px-2.5 py-0.5 rounded-full ${prog.remainingInSet > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}">
                ${prog.remainingInSet > 0 ? `Còn ${prog.remainingInSet} từ khác chưa chơi` : `✓ Đã hoàn thành sạch 100% bộ từ!`}
              </span>
            </div>
            <div class="h-3 rounded-full bg-slate-200 overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500" style="width:${pctSet}%;background:linear-gradient(90deg,#10b981,#0d9488);"></div>
            </div>
            <div class="text-[11px] text-slate-500 font-medium">
              🔄 Toàn bộ ${sess.total} từ vừa chơi cũng đã được đưa vào lịch <strong>Ôn tập ngắt quãng (SRS)</strong> để nhắc lại đúng thời điểm vàng!
            </div>
          </div>

          <!-- Danh sách từ vừa chinh phục -->
          <div class="text-left space-y-1.5">
            <div class="text-xs font-extrabold text-slate-700">📋 ${sess.total} từ vựng vừa chinh phục trong ván này:</div>
            <div class="grid sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
              ${sess.words.map(w => `
                <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200">
                  <div class="truncate"><strong class="text-slate-900">${escapeHtml(w.word)}</strong> — <span class="text-slate-600">${escapeHtml(w.meaning)}</span></div>
                  <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)})" class="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-700 font-bold shrink-0 cursor-pointer">🔊</button>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Các nút hành động tiếp theo -->
          <div class="flex flex-wrap justify-center gap-2.5 pt-1">
            ${prog.remainingInSet > 0 ? `
              <button type="button" onclick="continueNextUnplayedBatchV18('${sess.gameId}')"
                class="px-5 py-3 rounded-2xl text-white text-xs sm:text-sm font-black cursor-pointer shadow-lg transition transform hover:scale-102"
                style="background:linear-gradient(135deg,#059669,#0d9488);">
                ▶ Chơi tiếp ${nextCount} từ khác trong bộ (Còn ${prog.remainingInSet}/${prog.totalInSet} từ)
              </button>
            ` : `
              ${hasNextPart ? `
                <button type="button" onclick="advanceNextTopicPartV18('${sess.gameId}')"
                  class="px-5 py-3 rounded-2xl text-white text-xs sm:text-sm font-black cursor-pointer shadow-lg"
                  style="background:linear-gradient(135deg,#059669,#0284c7);">
                  ⏭️ Sang Phần ${nextPartNo} (25 từ mới tiếp theo)
                </button>
              ` : ''}
              <button type="button" onclick="resetCurrentSetProgressV18(true);go('${sess.gameId}')"
                class="px-5 py-3 rounded-2xl text-white text-xs sm:text-sm font-black cursor-pointer shadow-lg"
                style="background:linear-gradient(135deg,#7c3aed,#ec4899);">
                🔁 Bắt đầu vòng ôn mới cho bộ ${prog.totalInSet} từ này
              </button>
            `}

            <button type="button" onclick="replayLastExactBatchV18('${sess.gameId}')"
              class="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">
              🔄 Ôn lại đúng ${sess.total} từ vừa rồi
            </button>

            <button type="button" onclick="go('games')"
              class="px-4 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer">
              ← Về Kho Game & Luyện Từ
            </button>
          </div>
        </div>
      </div>`;
  }

  window.continueNextUnplayedBatchV18 = function (gameId) {
    ensureLtStateV18();
    state.gmLtFilter = 'unplayed_set';
    saveLtSettingsV18();
    state.nav = gameId || 'games';
    render();
  };

  window.replayLastExactBatchV18 = function (gameId) {
    if (Array.isArray(window._lastCompletedBatchWordsV18) && window._lastCompletedBatchWordsV18.length) {
      state._replayExactBatchWordsV18 = [...window._lastCompletedBatchWordsV18];
    }
    state.nav = gameId || 'games';
    render();
  };

  window.advanceNextTopicPartV18 = function (gameId) {
    ensureLtStateV18();
    state.gmPart = (Number(state.gmPart) || 1) + 1;
    if (typeof syncGmSource === 'function') syncGmSource();
    state.nav = gameId || 'games';
    render();
  };

  // =========================================================================
  // 4. GIAO DIỆN KHO LUYỆN TỪ & 30 TRÒ CHƠI CHUẨN LUYENTU.COM/PRACTICE
  // =========================================================================
  window.changeLtSourceSelectV18 = function (val) {
    ensureLtStateV18();
    if (val === 'roadmap') {
      state.gmMode = 'roadmap';
      if (typeof syncGmSource === 'function') syncGmSource();
    } else if (val === 'learned') {
      state.gmMode = 'learned';
      state.gameSourceKey = 'learned';
    } else if (val === 'myvocab') {
      state.gmMode = 'learned';
      state.gameSourceKey = 'myvocab';
    } else if (val === 'srs_due') {
      state.gmMode = 'srs_due';
      state.gameSourceKey = 'srs_due';
    }
    render();
  };

  window.changeLtFilterV18 = function (val) {
    ensureLtStateV18();
    state.gmLtFilter = val;
    saveLtSettingsV18();
    render();
  };

  window.changeLtOrderV18 = function (val) {
    ensureLtStateV18();
    state.gmLtOrder = val;
    saveLtSettingsV18();
    render();
  };

  window.changeLtCountV18 = function (val) {
    ensureLtStateV18();
    state.gmLtCount = Number(val) || 10;
    saveLtSettingsV18();
    render();
  };

  window.cycleLtVoicePctV18 = function () {
    ensureLtStateV18();
    const steps = [70, 85, 100];
    const curIdx = steps.indexOf(Number(state.gmLtVoicePct) || 90);
    state.gmLtVoicePct = steps[(curIdx + 1) % steps.length];
    saveLtSettingsV18();
    render();
  };

  window.quickSelectSportOrSearchTopicV18 = function (q) {
    ensureLtStateV18();
    state.gmLtTopicSearch = q;
    const clean = String(q || '').trim().toLowerCase();
    if (clean && typeof ATLAS_TOPICS !== 'undefined') {
      const hit = ATLAS_TOPICS.find(t => (t.name + ' ' + t.slug).toLowerCase().includes(clean));
      if (hit) {
        state.gmMode = 'roadmap';
        state.gmTrack = hit.track;
        state.gmCefr = 'ALL';
        state.gmTopicSlug = hit.slug;
        state.gmPart = 1;
        if (typeof syncGmSource === 'function') syncGmSource();
      }
    }
    render();
  };

  const FEATURED_LUYENTU_CARDS_V18 = [
    {
      id: 'flashcard_lt',
      name: 'Flashcard',
      coins: '+5 🪙',
      desc: 'Lật thẻ 2 mặt kèm phát âm chuẩn & ví dụ ngữ cảnh',
      bgIcon: 'linear-gradient(135deg,#3b82f6,#6366f1)',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="14" height="15" rx="2.5"/><path d="M7 3h11a3 3 0 0 1 3 3v11"/></svg>`
    },
    {
      id: 'quiz_lt',
      name: 'Trắc nghiệm',
      coins: '+10 🪙',
      desc: 'Chọn đáp án đúng 4 lựa chọn phản xạ siêu tốc',
      bgIcon: 'linear-gradient(135deg,#10b981,#059669)',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>`
    },
    {
      id: 'match',
      name: 'Nối từ với nghĩa',
      coins: '+10 🪙',
      desc: 'Ghép các cặp từ tiếng Anh và nghĩa tiếng Việt tương ứng',
      bgIcon: 'linear-gradient(135deg,#a855f7,#7c3aed)',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4 9 9"/></svg>`
    },
    {
      id: 'typing',
      name: 'Gõ từ vựng',
      coins: '+12 🪙',
      desc: 'Nhìn nghĩa tiếng Việt và gõ chính xác từ tiếng Anh',
      bgIcon: 'linear-gradient(135deg,#f97316,#ea580c)',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M8 13h.01M12 13h.01M16 13h.01M7 16h10"/></svg>`
    },
    {
      id: 'dictation_lt',
      name: 'Nghe viết',
      coins: '+15 🪙',
      desc: 'Nghe phát âm bản xứ (1.0x / 0.7x) và viết lại chính tả từ',
      bgIcon: 'linear-gradient(135deg,#06b6d4,#0284c7)',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`
    },
    {
      id: 'special_lt',
      name: 'Đặc biệt',
      coins: '+20 🪙',
      desc: 'Kết hợp tất cả dạng bài: Trắc nghiệm + Nghe viết + Gõ từ',
      bgIcon: 'linear-gradient(135deg,#f43f5e,#e11d48)',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`
    }
  ];

  window.renderGamesHubV18 = function (v) {
    ensureLtStateV18();
    if (state.gmMode !== 'learned' && state.gmMode !== 'srs_due' && typeof syncGmSource === 'function') {
      state.gmMode = 'roadmap';
      syncGmSource();
    }

    const curCat = state.gmHubCat || 'all';
    const searchQ = (state.gmHubSearch || '').trim().toLowerCase();
    const shownGames = (typeof ALL_ARCADE_GAMES_V13 !== 'undefined' ? ALL_ARCADE_GAMES_V13 : []).filter(g =>
      (curCat === 'all' || g.cat === curCat) &&
      (!searchQ || (g.name + ' ' + g.desc).toLowerCase().includes(searchQ))
    );

    const cefrMap = { IELTS: ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'], TOEIC: ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1'], THPT: ['ALL', 'A1', 'A2', 'B1', 'B2'], GENERAL: ['ALL', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] };
    const cefrs = cefrMap[state.gmTrack] || ['ALL'];
    const topicFilterQ = (state.gmLtTopicSearch || '').trim().toLowerCase();
    let topicList = ATLAS_TOPICS.filter(t => t.track === state.gmTrack && (state.gmCefr === 'ALL' || t.cefr === state.gmCefr));
    if (topicFilterQ) {
      const qHits = ATLAS_TOPICS.filter(t => (t.name + ' ' + t.slug).toLowerCase().includes(topicFilterQ));
      if (qHits.length > 0) topicList = qHits;
    }
    const curTopic = ATLAS_TOPICS.find(t => t.slug === state.gmTopicSlug) || topicList[0] || ATLAS_TOPICS[0];

    const srsStats = window.getSrsStatsV18();
    const setProg = window.getSetProgressInfoV18(state.gameSourceKey);
    const preview = window.previewReadyBatchWordsV18({ sourceKey: state.gameSourceKey, allowAutoResetCycle: false });
    const rawWords = window.getRawSetWordsUniqueV18(state.gameSourceKey);
    const curSourceMode = state.gameSourceKey === 'learned' ? 'learned'
      : state.gameSourceKey === 'myvocab' ? 'myvocab'
      : state.gameSourceKey === 'srs_due' ? 'srs_due'
      : 'roadmap';

    const doneMap = state.gmSetConquered[state.gameSourceKey] || {};

    v.innerHTML = `
      <div class="space-y-5 max-w-6xl mx-auto">
        <!-- KHUNG ĐIỀU KHIỂN 2×2 CHUẨN LUYENTU.COM/PRACTICE -->
        <div class="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            <!-- Ô 1: Bộ từ vựng -->
            <div class="space-y-1.5 min-w-0">
              <label class="block text-xs sm:text-[13px] font-bold text-slate-600">Bộ từ vựng</label>
              <select onchange="changeLtSourceSelectV18(this.value)"
                class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 focus:border-teal-500 text-xs sm:text-sm font-extrabold text-slate-900 outline-none transition">
                <option value="roadmap" ${curSourceMode === 'roadmap' ? 'selected' : ''}>📚 Chủ đề Lộ trình (${curTopic ? curTopic.name : '25 từ/phần'})</option>
                <option value="learned" ${curSourceMode === 'learned' ? 'selected' : ''}>✅ Toàn bộ từ đã học (${getLearnedWordsList().length} từ)</option>
                <option value="myvocab" ${curSourceMode === 'myvocab' ? 'selected' : ''}>⭐ Sổ từ cá nhân (${getPersonalWordsList().length} từ)</option>
                <option value="srs_due" ${curSourceMode === 'srs_due' ? 'selected' : ''}>🔄 Từ cần Ôn ngắt quãng SRS (${srsStats.dueCount} từ đến hạn)</option>
              </select>
            </div>

            <!-- Ô 2: Bộ lọc -->
            <div class="space-y-1.5 min-w-0">
              <label class="block text-xs sm:text-[13px] font-bold text-slate-600">Bộ lọc</label>
              <select onchange="changeLtFilterV18(this.value)"
                class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 focus:border-teal-500 text-xs sm:text-sm font-extrabold text-slate-900 outline-none transition">
                <option value="unplayed_set" ${state.gmLtFilter === 'unplayed_set' ? 'selected' : ''}>Chưa thuộc / Chưa chơi trong bộ (Không lặp từ)</option>
                <option value="unlearned" ${state.gmLtFilter === 'unlearned' ? 'selected' : ''}>Chưa thuộc (SRS)</option>
                <option value="all" ${state.gmLtFilter === 'all' ? 'selected' : ''}>Tất cả từ trong bộ</option>
                <option value="learned" ${state.gmLtFilter === 'learned' ? 'selected' : ''}>Đã thuộc</option>
                <option value="wrong" ${state.gmLtFilter === 'wrong' ? 'selected' : ''}>Từ hay sai (${srsStats.hardCount})</option>
              </select>
            </div>

            <!-- Ô 3: Thứ tự -->
            <div class="space-y-1.5 min-w-0">
              <label class="block text-xs sm:text-[13px] font-bold text-slate-600">Thứ tự</label>
              <select onchange="changeLtOrderV18(this.value)"
                class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 focus:border-teal-500 text-xs sm:text-sm font-extrabold text-slate-900 outline-none transition">
                <option value="random" ${state.gmLtOrder === 'random' ? 'selected' : ''}>Ngẫu nhiên</option>
                <option value="default" ${state.gmLtOrder === 'default' ? 'selected' : ''}>Mặc định (1 → ${setProg.totalInSet || 25})</option>
                <option value="az" ${state.gmLtOrder === 'az' ? 'selected' : ''}>Bảng chữ cái (A → Z)</option>
                <option value="za" ${state.gmLtOrder === 'za' ? 'selected' : ''}>Bảng chữ cái (Z → A)</option>
                <option value="hard_first" ${state.gmLtOrder === 'hard_first' ? 'selected' : ''}>Từ khó / hay sai trước</option>
              </select>
            </div>

            <!-- Ô 4: Số lượng từ để chơi -->
            <div class="space-y-1.5 min-w-0">
              <label class="block text-xs sm:text-[13px] font-bold text-slate-600">Số lượng</label>
              <select onchange="changeLtCountV18(this.value)"
                class="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-white border border-slate-200 focus:border-teal-500 text-xs sm:text-sm font-extrabold text-slate-900 outline-none transition">
                ${[
                  [5, '5 từ'],
                  [10, '10 từ'],
                  [15, '15 từ'],
                  [20, '20 từ'],
                  [25, '25 từ'],
                  [9999, `Tất cả (${setProg.totalInSet} từ)`]
                ].map(([n, lbl]) => `<option value="${n}" ${Number(state.gmLtCount) === n ? 'selected' : ''}>${lbl}</option>`).join('')}
              </select>
            </div>
          </div>

          <!-- Bộ chọn chi tiết Chủ đề Lộ trình (283 chủ đề × 25 từ/phần, có ô tìm nhanh "Thể thao"...) -->
          ${curSourceMode === 'roadmap' ? `
            <div class="pt-3 border-t border-slate-100 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] font-bold text-slate-500">Level:</span>
                  ${cefrs.map(lv => `<button type="button" onclick="state.gmCefr='${lv}';syncGmSource();render()" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${state.gmCefr === lv ? 'bg-slate-900 text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700'}">${lv === 'ALL' ? 'Tất cả' : lv}</button>`).join('')}
                </div>
                <input type="text" value="${escapeHtml(state.gmLtTopicSearch || '')}"
                  oninput="quickSelectSportOrSearchTopicV18(this.value)"
                  placeholder="🔍 Gõ tìm nhanh chủ đề (VD: Thể thao, Du lịch, Công nghệ...)"
                  class="w-full sm:w-72 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-teal-500" />
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 mb-1">1️⃣ Lộ trình</label>
                  <select onchange="state.gmTrack=this.value;state.gmCefr='ALL';state.gmLtTopicSearch='';syncGmSource();render()" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
                    <option value="IELTS" ${state.gmTrack === 'IELTS' ? 'selected' : ''}>🌍 IELTS A1–C2 (108 Chủ đề)</option>
                    <option value="TOEIC" ${state.gmTrack === 'TOEIC' ? 'selected' : ''}>💼 TOEIC A1–C1 (55 Chủ đề)</option>
                    <option value="THPT" ${state.gmTrack === 'THPT' ? 'selected' : ''}>🎓 THPT A1–B2 (84 Chủ đề)</option>
                    <option value="GENERAL" ${state.gmTrack === 'GENERAL' ? 'selected' : ''}>📚 Đa lĩnh vực (36 Chủ đề)</option>
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 mb-1">2️⃣ Chủ đề (${topicList.length} chủ đề)</label>
                  <select onchange="state.gmTopicSlug=this.value;state.gmPart=1;syncGmSource();render()" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold">
                    ${topicList.map(t => `<option value="${t.slug}" ${t.slug === state.gmTopicSlug ? 'selected' : ''}>${escapeHtml(t.name)} (${t.parts} phần)</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 mb-1">3️⃣ Phần bài học (25 từ/phần)</label>
                  <select onchange="state.gmPart=Number(this.value)||1;syncGmSource();render()" class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-bold">
                    ${Array.from({ length: Math.min((curTopic && curTopic.parts) || 1, 60) }, (_, i) => {
                      const p = i + 1;
                      return `<option value="${p}" ${state.gmPart === p ? 'selected' : ''}>Phần ${p} (25 từ vựng)</option>`;
                    }).join('')}
                  </select>
                </div>
              </div>
            </div>
          ` : ''}

          <!-- Thanh trạng thái tiến độ không lặp lại trong bộ 25 từ -->
          <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-extrabold">
                📦 Đã chơi xong: ${setProg.conqueredInSet}/${setProg.totalInSet} từ • Còn ${setProg.remainingInSet} từ chưa chơi
              </span>
              ${setProg.conqueredInSet > 0 ? `
                <button type="button" onclick="resetCurrentSetProgressV18(false)" class="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold cursor-pointer">
                  ↺ Đặt lại bộ ${setProg.totalInSet} từ
                </button>
              ` : ''}
            </div>
            <button type="button" onclick="state.gmChecklistOpen=!state.gmChecklistOpen;render()" class="text-slate-600 hover:text-teal-700 font-bold cursor-pointer">
              ${state.gmChecklistOpen ? '▲ Ẩn danh sách từ trong bộ' : `📋 Xem ${rawWords.length} từ trong bộ`}
            </button>
          </div>

          ${state.gmChecklistOpen ? `
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
              ${rawWords.map((w, wi) => {
                const wk = normWordKeyV18(w);
                const isDone = Boolean(doneMap[wk]);
                const ex = Boolean(state.excludedWords && state.excludedWords[wk]);
                return `
                  <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border ${isDone ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'} text-xs ${ex ? 'opacity-50 line-through' : ''}">
                    <div class="truncate">
                      <span class="text-slate-400 font-mono mr-1">${wi + 1}.</span>
                      <strong>${escapeHtml(w.word)}</strong> — ${escapeHtml(w.meaning)}
                      ${isDone ? '<span class="ml-1 text-[10px] font-black text-emerald-700">✓ ĐÃ XONG</span>' : ''}
                    </div>
                    <button type="button" onclick="toggleExcludeWord('${String(w.word || '').replace(/'/g, "\\'")}')" class="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-[11px] shrink-0 cursor-pointer">${ex ? '↩ Học' : 'Bỏ'}</button>
                  </div>`;
              }).join('')}
            </div>
          ` : ''}
        </div>

        <!-- THANH CHỌN DẠNG BÀI + ÂM LƯỢNG + X TỪ SẴN SÀNG (CHUẨN HÌNH 2 LUYENTU.COM) -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 class="text-base sm:text-lg font-black text-slate-900">Chọn dạng bài:</h2>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="state.gmChecklistOpen=!state.gmChecklistOpen;render()" title="Quản lý danh sách từ"
              class="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:border-teal-500 cursor-pointer shadow-2xs">
              ⚙️
            </button>
            <button type="button" onclick="cycleLtVoicePctV18()" title="Đổi tốc độ / âm lượng giọng đọc"
              class="px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-extrabold text-slate-700 hover:border-teal-500 cursor-pointer shadow-2xs">
              🔊 ${state.gmLtVoicePct}%
            </button>
            <span class="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-black tracking-wide">
              ${preview.batch.length} TỪ SẴN SÀNG
            </span>
          </div>
        </div>

        <!-- 6 THẺ LUYỆN TẬP NHANH CHUẨN LUYENTU.COM (FLASHCARD • TRẮC NGHIỆM • NỐI TỪ • GÕ TỪ • NGHE VIẾT • ĐẶC BIỆT) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          ${FEATURED_LUYENTU_CARDS_V18.map(card => `
            <div onclick="go('${card.id}')"
              class="bg-white hover:bg-slate-50/60 rounded-3xl p-4 sm:p-5 border border-slate-200/90 hover:border-teal-400 shadow-xs hover:shadow-md transition cursor-pointer flex items-center gap-4 group">
              <div class="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-md transform group-hover:scale-105 transition" style="background:${card.bgIcon};">
                ${card.svg}
              </div>
              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-black text-base text-slate-900 truncate">${escapeHtml(card.name)}</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-black shrink-0">${card.coins}</span>
                </div>
                <p class="text-xs text-slate-500 leading-snug line-clamp-2">${escapeHtml(card.desc)}</p>
              </div>
            </div>
          `).join('')}
        </div>

        <!-- THẺ HỒNG-TÍM ÔN TẬP NGẮT QUÃNG (SRS) CHUẨN HÌNH 3 LUYENTU.COM -->
        <div class="rounded-3xl p-5 sm:p-7 text-white shadow-xl relative overflow-hidden"
          style="background:linear-gradient(130deg,#ec4899 0%,#a855f7 52%,#7c3aed 100%);">
          <div class="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="space-y-2 max-w-2xl">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-lg sm:text-xl font-black flex items-center gap-2">🔄 Ôn tập ngắt quãng (SRS)</span>
                <span class="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold">
                  ${srsStats.dueCount > 0 ? `🔥 ${srsStats.dueCount} từ cần ôn ngay` : `Đang theo dõi ${srsStats.totalTracked} từ`}
                </span>
              </div>
              <p class="text-xs sm:text-sm text-white/95 leading-relaxed">
                Hệ thống tự động nhắc lại các từ vựng bạn sắp quên theo đường cong trí nhớ Ebbinghaus (5 Hộp: 10p → 1 ngày → 3 ngày → 7 ngày → 14 ngày). Học ít, nhớ lâu!
              </p>
              <div class="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-bold">
                <span class="px-2.5 py-0.5 rounded-full bg-black/15">Hộp 1 (Mới/Hay quên): ${srsStats.boxes[1]}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-black/15">Hộp 2 (1 ngày): ${srsStats.boxes[2]}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-black/15">Hộp 3 (3 ngày): ${srsStats.boxes[3]}</span>
                <span class="px-2.5 py-0.5 rounded-full bg-black/15">Hộp 4–5 (Nhớ sâu): ${srsStats.boxes[4] + srsStats.boxes[5]}</span>
              </div>
            </div>

            <button type="button" onclick="go('srs_review')"
              class="self-start sm:self-center px-6 py-3 rounded-2xl bg-white hover:bg-pink-50 text-pink-600 font-black text-sm cursor-pointer shadow-lg shrink-0 flex items-center gap-2 transition transform hover:scale-103">
              <span>▷</span>
              <span>Bắt đầu ôn tập${srsStats.dueCount > 0 ? ` (${srsStats.dueCount})` : ''}</span>
            </button>
          </div>
        </div>

        <!-- KHO 24 TRÒ CHƠI ĐỒ HỌA HD CANVAS (ĐỒNG BỘ CÙNG SỐ LƯỢNG TỪ & KẾT THÚC DỨT ĐIỂM!) -->
        <div class="space-y-3 pt-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-base sm:text-xl font-black text-slate-900">🕹️ Kho 24 Game Giải Trí Học Từ Vựng HD (${preview.batch.length} từ / ván — đúng hết kết thúc ngay!)</h2>
              <p class="text-xs text-slate-500">Mọi trò chơi bên dưới đều lấy đúng <strong>${preview.batch.length} từ</strong> theo bộ lọc & thứ tự bạn chọn ở trên và tự kết thúc khi bạn chinh phục đủ!</p>
            </div>
            <input type="text" value="${escapeHtml(state.gmHubSearch || '')}" oninput="state.gmHubSearch=this.value;render()" placeholder="🔍 Tìm trò chơi..." class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold w-full sm:w-56" />
          </div>

          <div class="flex flex-wrap gap-1.5 text-xs">
            ${[
              ['all', `🔥 Tất cả (${shownGames.length})`],
              ['action', '⚔️ Hành Động 60FPS'],
              ['puzzle', '🧠 Giải Đố Trí Tuệ'],
              ['reflex', '⚡ Phản Xạ Tốc Độ']
            ].map(([k, lbl]) => `
              <button type="button" onclick="state.gmHubCat='${k}';render()" class="px-3.5 py-1.5 rounded-full font-extrabold cursor-pointer border ${curCat === k ? 'bg-slate-900 text-white border-transparent shadow' : 'bg-white border-slate-200 text-slate-700 hover:border-teal-500'}">${lbl}</button>`).join('')}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            ${shownGames.map((m, idx) => `
              <div onclick="go('${m.id}')" class="hover-box travel-card overflow-hidden cursor-pointer flex flex-col justify-between group" style="--tile-c:${m.col};">
                <div>
                  <div class="p-4 text-white flex items-start justify-between gap-2 relative overflow-hidden" style="background:linear-gradient(135deg,${m.col},#0f172a);">
                    <span class="text-3xl transform group-hover:scale-115 transition duration-200">${m.icon}</span>
                    <div class="text-right">
                      <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-white/20 text-white">${preview.batch.length} TỪ / VÁN</span>
                      <div class="text-[10px] font-mono opacity-85 mt-1">${m.diff}</div>
                    </div>
                  </div>
                  <div class="p-4 space-y-1.5">
                    <div class="font-extrabold text-sm text-slate-900 group-hover:text-teal-700 transition">${idx + 1}. ${escapeHtml(m.name)}</div>
                    <p class="text-xs text-slate-500 leading-relaxed">${escapeHtml(m.desc)}</p>
                  </div>
                </div>
                <div class="px-4 pb-3.5 pt-2 border-t border-slate-100 flex justify-between items-center text-xs font-extrabold" style="color:${m.col};">
                  <span>🎮 Chơi ${preview.batch.length} từ ngay</span>
                  <span class="group-hover:translate-x-1 transition">→</span>
                </div>
              </div>`).join('')}
          </div>
        </div>

        <!-- THẺ LỊCH SỬ ĐẤU CHUẨN HÌNH 3 LUYENTU.COM -->
        <div class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <span>📅</span><span>Lịch sử đấu</span>
            </h3>
            ${state.gmMatchHistory.length > 0 ? `
              <button type="button" onclick="clearMatchHistoryV18()" class="text-xs font-bold text-slate-400 hover:text-rose-600 cursor-pointer">Xóa lịch sử</button>
            ` : ''}
          </div>

          ${state.gmMatchHistory.length === 0 ? `
            <div class="py-6 text-center text-xs sm:text-sm text-slate-400 font-semibold">
              Chưa có ván đấu nào được ghi nhận. Hãy chọn số lượng từ (VD: 10 từ) và bắt đầu 1 trò chơi bất kỳ ở trên nhé!
            </div>
          ` : `
            <div class="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              ${state.gmMatchHistory.slice(0, 15).map(h => {
                const dt = new Date(h.ts || Date.now());
                const timeStr = dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' • ' + dt.toLocaleDateString('vi-VN');
                return `
                  <div class="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="flex items-center gap-3 min-w-0">
                      <span class="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-lg shrink-0">${h.icon || '🎮'}</span>
                      <div class="min-w-0">
                        <div class="font-extrabold text-slate-900 truncate">${escapeHtml(h.gameName)}</div>
                        <div class="text-[11px] text-slate-500 truncate">${escapeHtml(h.sourceTitle)} • ${timeStr}</div>
                      </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0 font-extrabold">
                      <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">✓ ${h.batchCount}/${h.batchCount} từ (${h.accuracy}%)</span>
                      <span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">+${h.coins || 10} 🪙</span>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          `}
        </div>
      </div>`;
  };

  // =========================================================================
  // 5. CÁC DẠNG BÀI ĐẶC TRƯNG LUYENTU.COM (FLASHCARD • TRẮC NGHIỆM • NGHE VIẾT • ĐẶC BIỆT • SRS)
  // =========================================================================
  window.renderLtFlashcardV18 = function (v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'flashcard_lt', gameName: 'Flashcard Lật Thẻ', icon: '🃏', rewardCoins: 5 });
    let flipped = false;

    function draw() {
      const w = sess.currentWord();
      v.innerHTML = `
        <div class="max-w-xl mx-auto space-y-4">
          ${arcadeTopBarHtml('🃏', 'Flashcard Lật Thẻ 2 Mặt', `<span class="text-indigo-600">Lật thẻ để kiểm tra trí nhớ</span>`)}
          <div class="bg-white rounded-3xl p-6 sm:p-8 border-2 border-indigo-200 shadow-xl text-center space-y-5">
            <div class="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>Còn ${sess.queue.length} thẻ trong lượt này</span>
              <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)})" class="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 font-extrabold cursor-pointer">🔊 Nghe phát âm</button>
            </div>

            <div id="fc18-card" class="min-h-52 rounded-3xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition select-none border-2 ${flipped ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200 hover:border-indigo-400'}">
              ${!flipped ? `
                <div class="text-3xl sm:text-4xl font-black text-slate-900 font-mono">${escapeHtml(w.word)}</div>
                <div class="text-sm font-mono text-indigo-600">${escapeHtml(w.ipa || '')} ${w.pos ? `(${escapeHtml(w.pos)})` : ''}</div>
                <div class="text-xs text-slate-400 pt-3 font-semibold">👆 Bấm vào thẻ để lật xem nghĩa tiếng Việt</div>
              ` : `
                <div class="text-xs font-extrabold uppercase tracking-wider text-emerald-700">${escapeHtml(w.word)} ${escapeHtml(w.ipa || '')}</div>
                <div class="text-2xl sm:text-3xl font-black text-emerald-900">${escapeHtml(w.meaning)}</div>
                ${w.ex ? `<div class="text-xs text-slate-600 italic max-w-md pt-2">"${escapeHtml(w.ex)}"</div>` : ''}
              `}
            </div>

            <div class="grid grid-cols-2 gap-3 pt-1">
              <button type="button" id="fc18-again" class="py-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-700 font-black text-xs sm:text-sm cursor-pointer">
                ✗ Chưa nhớ (Hỏi lại)
              </button>
              <button type="button" id="fc18-know" class="py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm cursor-pointer shadow-md">
                ✓ Đã thuộc từ này
              </button>
            </div>
          </div>
        </div>`;

      window.playLtWordAudioV18(w.word);
      document.getElementById('fc18-card').onclick = () => { flipped = !flipped; draw(); };
      document.getElementById('fc18-again').onclick = () => {
        flipped = false;
        if (sess.recordResult(w, false, 0).finished) return;
        draw();
      };
      document.getElementById('fc18-know').onclick = () => {
        if (typeof addUserGamePts === 'function') addUserGamePts(10);
        flipped = false;
        if (sess.recordResult(w, true, 15).finished) return;
        draw();
      };
    }
    draw();
  };

  window.renderLtQuizV18 = function (v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'quiz_lt', gameName: 'Trắc Nghiệm Tốc Độ', icon: '✅', rewardCoins: 10 });
    let combo = 0, score = 0;

    function draw() {
      const w = sess.currentWord();
      const askEnToVi = (sess.attempts % 2 === 0);
      const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);

      v.innerHTML = `
        <div class="max-w-xl mx-auto space-y-4">
          ${arcadeTopBarHtml('✅', 'Trắc Nghiệm Từ Vựng Chuẩn Luyentu', `<span class="text-orange-600">🔥 x${combo}</span><span class="text-emerald-700">${score} PTS</span>`)}
          <div class="bg-white rounded-3xl p-6 border-2 border-emerald-200 shadow-lg space-y-5 text-center">
            <div class="space-y-1.5">
              <span class="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-black">
                ${askEnToVi ? '🇬🇧 → 🇻🇳 CHỌN NGHĨA TIẾNG VIỆT ĐÚNG' : '🇻🇳 → 🇬🇧 CHỌN TỪ TIẾNG ANH ĐÚNG'}
              </span>
              <div class="text-2xl sm:text-3xl font-black text-slate-900 pt-1">
                ${askEnToVi ? escapeHtml(w.word) : escapeHtml(w.meaning)}
              </div>
              ${askEnToVi ? `<div class="text-xs font-mono text-slate-500">${escapeHtml(w.ipa || '')} <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)})" class="ml-1 px-2 py-0.5 rounded-full bg-slate-100 text-teal-700 font-bold cursor-pointer">🔊 Nghe</button></div>` : ''}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              ${opts.map((o, i) => `
                <button type="button" data-ok="${o.word === w.word ? '1' : '0'}"
                  class="ltq-o p-3.5 rounded-2xl bg-slate-50 hover:bg-emerald-50 border-2 border-slate-200 hover:border-emerald-500 text-xs sm:text-sm font-extrabold text-slate-800 cursor-pointer transition">
                  <span class="inline-block w-6 h-6 rounded-lg bg-white border border-slate-200 text-center leading-6 mr-1.5 font-mono text-xs">${String.fromCharCode(65 + i)}</span>
                  ${escapeHtml(askEnToVi ? o.meaning : o.word)}
                </button>`).join('')}
            </div>
          </div>
        </div>`;

      if (askEnToVi) window.playLtWordAudioV18(w.word);
      v.querySelectorAll('.ltq-o').forEach(b => b.onclick = () => {
        const ok = b.dataset.ok === '1';
        window.playLtWordAudioV18(w.word);
        if (ok) {
          combo++;
          const pts = 20 * combo;
          score += pts;
          if (typeof addUserGamePts === 'function') addUserGamePts(15);
        } else {
          combo = 0;
          notify(`✕ Đáp án đúng: "${w.word}" = ${w.meaning}`);
        }
        if (sess.recordResult(w, ok, ok ? 20 : 0).finished) return;
        draw();
      });
    }
    draw();
  };

  window.renderLtDictationV18 = function (v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'dictation_lt', gameName: 'Nghe Viết Chính Tả', icon: '🎧', rewardCoins: 15 });
    let combo = 0, score = 0, showHint = false;

    function draw() {
      const w = sess.currentWord();
      const mask = String(w.word || '').split('').map((ch, i) => (ch === ' ' ? '   ' : (showHint && i === 0 ? ch : '_'))).join(' ');

      v.innerHTML = `
        <div class="max-w-xl mx-auto space-y-4">
          ${arcadeTopBarHtml('🎧', 'Nghe Viết Chính Tả (Dictation)', `<span class="text-orange-600">🔥 x${combo}</span><span class="text-sky-700">${score} PTS</span>`)}
          <div class="bg-white rounded-3xl p-6 border-2 border-sky-200 shadow-lg space-y-5 text-center">
            <div class="text-xs font-extrabold text-sky-700 uppercase">🎧 Nghe phát âm và gõ lại chính xác từ tiếng Anh</div>
            <div class="flex justify-center gap-2.5">
              <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)}, false)" class="px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-black cursor-pointer shadow">
                🔊 Nghe chuẩn (1.0×)
              </button>
              <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)}, true)" class="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">
                🐢 Nghe chậm (0.7×)
              </button>
            </div>

            <div class="font-mono text-xl font-black tracking-widest text-slate-700">${escapeHtml(mask)} <span class="text-xs font-sans text-slate-400">(${w.word.length} ký tự)</span></div>
            ${showHint ? `<div class="text-xs font-bold text-teal-700">💡 Nghĩa: ${escapeHtml(w.meaning)} ${escapeHtml(w.ipa || '')}</div>` : `<button type="button" id="dt18-hint" class="text-xs font-bold text-indigo-600 hover:underline cursor-pointer">💡 Xem gợi ý nghĩa & chữ cái đầu</button>`}

            <form id="dt18-form" class="flex flex-wrap gap-2 justify-center">
              <input id="dt18-inp" autocomplete="off" autofocus placeholder="Nhập từ bạn vừa nghe được..."
                class="flex-1 min-w-52 px-4 py-3 rounded-2xl bg-slate-50 border-2 border-sky-300 focus:border-sky-600 outline-none font-mono font-bold text-sm text-center" />
              <button type="submit" class="px-6 py-3 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-black cursor-pointer shadow">
                Kiểm tra
              </button>
            </form>
          </div>
        </div>`;

      window.playLtWordAudioV18(w.word, false);
      const hb = document.getElementById('dt18-hint');
      if (hb) hb.onclick = () => { showHint = true; draw(); };

      document.getElementById('dt18-form').onsubmit = (e) => {
        e.preventDefault();
        const val = String(document.getElementById('dt18-inp').value || '').trim().toLowerCase();
        const ok = val === String(w.word || '').trim().toLowerCase();
        showHint = false;
        if (ok) {
          combo++; score += 25 * combo;
          if (typeof addUserGamePts === 'function') addUserGamePts(20);
          notify(`🎧 Nghe chuẩn: "${w.word}" (${w.meaning})!`);
        } else {
          combo = 0;
          notify(`✕ Từ vừa đọc là "${w.word}" (${w.meaning}) — sẽ nhắc lại ở cuối lượt!`);
        }
        if (sess.recordResult(w, ok, ok ? 25 : 0).finished) return;
        draw();
      };
    }
    draw();
  };

  window.renderLtSpecialMixedV18 = function (v) {
    const sess = window.GameBatchV18.start(v, { gameId: 'special_lt', gameName: 'Đặc Biệt Tổng Hợp (3 Trong 1)', icon: '⚡', rewardCoins: 20 });
    let combo = 0, score = 0;

    function draw() {
      const w = sess.currentWord();
      const modeIdx = sess.attempts % 3; // 0: VI->EN MCQ, 1: Audio Dictation, 2: ENContext Typed

      if (modeIdx === 0) {
        const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
        v.innerHTML = `
          <div class="max-w-xl mx-auto space-y-4">
            ${arcadeTopBarHtml('⚡', 'Đặc Biệt Tổng Hợp • Chặng Phản Xạ', `<span class="text-orange-600">🔥 x${combo}</span><span class="text-rose-600">${score} PTS</span>`)}
            <div class="bg-white rounded-3xl p-6 border-2 border-rose-200 shadow-lg space-y-4 text-center">
              <span class="px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-black">1/3 • CHỌN TỪ TIẾNG ANH TƯƠNG ỨNG</span>
              <div class="text-2xl font-black text-slate-900">${escapeHtml(w.meaning)}</div>
              <div class="grid sm:grid-cols-2 gap-2.5 text-left">
                ${opts.map(o => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="sp18-o p-3.5 rounded-2xl bg-slate-50 hover:bg-rose-50 border-2 border-slate-200 hover:border-rose-500 font-mono font-extrabold text-xs cursor-pointer">${escapeHtml(o.word)} <span class="font-normal text-slate-400">${escapeHtml(o.ipa || '')}</span></button>`).join('')}
              </div>
            </div>
          </div>`;
        v.querySelectorAll('.sp18-o').forEach(b => b.onclick = () => {
          const ok = b.dataset.ok === '1';
          window.playLtWordAudioV18(w.word);
          if (ok) { combo++; score += 30 * combo; if (typeof addUserGamePts === 'function') addUserGamePts(20); }
          else { combo = 0; notify(`✕ Đáp án đúng: "${w.word}"`); }
          if (sess.recordResult(w, ok, ok ? 30 : 0).finished) return;
          draw();
        });
      } else if (modeIdx === 1) {
        const opts = [w, ...getGameDistractors(w, 3)].sort(() => Math.random() - 0.5);
        v.innerHTML = `
          <div class="max-w-xl mx-auto space-y-4">
            ${arcadeTopBarHtml('⚡', 'Đặc Biệt Tổng Hợp • Chặng Nghe Bắt Nghĩa', `<span class="text-orange-600">🔥 x${combo}</span><span class="text-rose-600">${score} PTS</span>`)}
            <div class="bg-white rounded-3xl p-6 border-2 border-rose-200 shadow-lg space-y-4 text-center">
              <span class="px-3 py-1 rounded-full bg-sky-50 text-sky-700 text-[11px] font-black">2/3 • NGHE ÂM THANH CHỌN NGHĨA</span>
              <div>
                <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)})" class="px-5 py-3 rounded-2xl bg-rose-600 text-white text-xs font-black cursor-pointer shadow">🔊 Nghe lại từ vựng</button>
              </div>
              <div class="grid sm:grid-cols-2 gap-2.5 text-left">
                ${opts.map(o => `<button type="button" data-ok="${o.word === w.word ? '1' : '0'}" class="sp18-o p-3.5 rounded-2xl bg-slate-50 hover:bg-rose-50 border-2 border-slate-200 hover:border-rose-500 font-extrabold text-xs cursor-pointer">${escapeHtml(o.meaning)}</button>`).join('')}
              </div>
            </div>
          </div>`;
        window.playLtWordAudioV18(w.word);
        v.querySelectorAll('.sp18-o').forEach(b => b.onclick = () => {
          const ok = b.dataset.ok === '1';
          if (ok) { combo++; score += 30 * combo; if (typeof addUserGamePts === 'function') addUserGamePts(20); }
          else { combo = 0; notify(`✕ Từ vừa phát âm là "${w.word}" (${w.meaning})`); }
          if (sess.recordResult(w, ok, ok ? 30 : 0).finished) return;
          draw();
        });
      } else {
        v.innerHTML = `
          <div class="max-w-xl mx-auto space-y-4">
            ${arcadeTopBarHtml('⚡', 'Đặc Biệt Tổng Hợp • Chặng Gõ Chính Tả', `<span class="text-orange-600">🔥 x${combo}</span><span class="text-rose-600">${score} PTS</span>`)}
            <div class="bg-white rounded-3xl p-6 border-2 border-rose-200 shadow-lg space-y-4 text-center">
              <span class="px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-[11px] font-black">3/3 • GÕ TỪ TIẾNG ANH (${w.word.length} KÝ TỰ • BẮT ĐẦU BẰNG "${escapeHtml(w.word[0])}")</span>
              <div class="text-xl font-black text-slate-900">${escapeHtml(w.meaning)}</div>
              <form id="sp18-f" class="flex gap-2 justify-center">
                <input id="sp18-inp" autocomplete="off" autofocus placeholder="Gõ từ tiếng Anh..." class="flex-1 px-4 py-3 rounded-2xl bg-slate-50 border-2 border-rose-300 font-mono font-bold text-sm text-center outline-none" />
                <button type="submit" class="px-5 py-3 rounded-2xl bg-rose-600 text-white text-xs font-black cursor-pointer">Gửi</button>
              </form>
            </div>
          </div>`;
        document.getElementById('sp18-f').onsubmit = (e) => {
          e.preventDefault();
          const val = String(document.getElementById('sp18-inp').value || '').trim().toLowerCase();
          const ok = val === String(w.word || '').trim().toLowerCase();
          window.playLtWordAudioV18(w.word);
          if (ok) { combo++; score += 35 * combo; if (typeof addUserGamePts === 'function') addUserGamePts(25); }
          else { combo = 0; notify(`✕ Chính tả đúng là "${w.word}"!`); }
          if (sess.recordResult(w, ok, ok ? 35 : 0).finished) return;
          draw();
        };
      }
    }
    draw();
  };

  // PHÒNG ÔN TẬP NGẮT QUÃNG (SRS — 5 HỘP TRÍ NHỚ EBBINGHAUS)
  window.renderSrsReviewSessionV18 = function (v) {
    ensureLtStateV18();
    const prevSource = state.gameSourceKey;
    state.gameSourceKey = 'srs_due';
    const sess = window.GameBatchV18.start(v, {
      gameId: 'srs_review',
      gameName: 'Ôn Tập Ngắt Quãng (SRS)',
      icon: '🔄',
      rewardCoins: 18
    });
    state.gameSourceKey = prevSource;
    let revealed = false;

    function draw() {
      const w = sess.currentWord();
      const srsCard = state.gmSrsCards[normWordKeyV18(w)] || { box: 1, wrongCount: 0 };

      v.innerHTML = `
        <div class="max-w-xl mx-auto space-y-4">
          ${arcadeTopBarHtml('🔄', 'Ôn Tập Ngắt Quãng (SRS — Ebbinghaus)', `<span class="text-pink-600">📦 Hộp trí nhớ ${srsCard.box || 1}/5</span>`)}
          <div class="bg-white rounded-3xl p-6 sm:p-7 border-2 border-purple-300 shadow-xl space-y-5 text-center">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                📦 Đang ở Hộp ${srsCard.box || 1}/5 ${srsCard.wrongCount ? `• Từng sai ${srsCard.wrongCount} lần` : ''}
              </span>
              <button type="button" onclick="playLtWordAudioV18(${JSON.stringify(w.word)})" class="px-3 py-1 rounded-full bg-pink-50 text-pink-700 font-extrabold cursor-pointer">🔊 Phát âm</button>
            </div>

            <div class="py-6 px-4 rounded-3xl bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 space-y-2">
              <div class="text-3xl sm:text-4xl font-black text-slate-900 font-mono">${escapeHtml(w.word)}</div>
              <div class="text-sm font-mono text-purple-700">${escapeHtml(w.ipa || '')} ${w.pos ? `(${escapeHtml(w.pos)})` : ''}</div>

              ${revealed ? `
                <div class="pt-3 mt-3 border-t border-purple-200/80 space-y-1.5">
                  <div class="text-2xl font-black text-emerald-700">${escapeHtml(w.meaning)}</div>
                  ${w.ex ? `<div class="text-xs text-slate-600 italic">"${escapeHtml(w.ex)}"</div>` : ''}
                </div>
              ` : `
                <div class="pt-4">
                  <button type="button" id="srs18-reveal" class="px-6 py-3 rounded-2xl text-white font-black text-xs sm:text-sm cursor-pointer shadow-md"
                    style="background:linear-gradient(135deg,#ec4899,#7c3aed);">
                    👁️ Hiện đáp án & Tự đánh giá mức nhớ
                  </button>
                </div>
              `}
            </div>

            ${revealed ? `
              <div class="space-y-2">
                <div class="text-xs font-bold text-slate-500">Bạn nhớ từ này dễ hay khó? Hệ thống sẽ hẹn lịch nhắc lại tối ưu:</div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <button type="button" data-q="1" class="srs18-q p-3 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-700 font-black cursor-pointer">
                    <div>🔁 Quên</div>
                    <div class="text-[10px] font-semibold opacity-80 mt-0.5">Hỏi lại ngay</div>
                  </button>
                  <button type="button" data-q="3" class="srs18-q p-3 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 text-amber-800 font-black cursor-pointer">
                    <div>😓 Hơi khó</div>
                    <div class="text-[10px] font-semibold opacity-80 mt-0.5">Nhắc sau 16h</div>
                  </button>
                  <button type="button" data-q="4" class="srs18-q p-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-300 text-emerald-800 font-black cursor-pointer">
                    <div>😊 Nhớ tốt</div>
                    <div class="text-[10px] font-semibold opacity-80 mt-0.5">Nhắc sau 3 ngày</div>
                  </button>
                  <button type="button" data-q="5" class="srs18-q p-3 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-300 text-sky-800 font-black cursor-pointer">
                    <div>⚡ Quá dễ</div>
                    <div class="text-[10px] font-semibold opacity-80 mt-0.5">Nhắc sau 7–14 ngày</div>
                  </button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>`;

      window.playLtWordAudioV18(w.word);
      const revBtn = document.getElementById('srs18-reveal');
      if (revBtn) revBtn.onclick = () => { revealed = true; draw(); };
      v.querySelectorAll('.srs18-q').forEach(b => b.onclick = () => {
        const q = Number(b.dataset.q) || 4;
        const ok = q >= 3;
        revealed = false;
        if (ok && typeof addUserGamePts === 'function') addUserGamePts(15);
        if (sess.recordResult(w, ok, ok ? 20 : 0, q).finished) return;
        draw();
      });
    }
    draw();
  };
})();
