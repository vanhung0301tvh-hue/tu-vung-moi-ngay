/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v23.0 — CEFR MOVIE ENGLISH LISTENING STUDIO + 16 CEFR MOVIES
 * - Nguồn metadata hợp lệ: PostgREST Supabase + fallback phimapi.com + offline 16 phim
 * - Tự động proxy img.nguonc.com qua wsrv.nl, bỏ /cdn-cgi/image/, mở rộng ảnh ophim
 * - Ưu tiên server Vietsub (âm thanh gốc tiếng Anh) ở vị trí #0; đánh dấu bản lồng tiếng/TM
 * - Phát video 3 tầng: HLS Video (#ls-hls-video) -> Failover Iframe (#ls-khophim-iframe) -> Audio/Dialogue
 * ========================================================================== */

(function () {
  const SUPABASE_URL = 'https://ceoxbhsdodllziyxmbqr.supabase.co/rest/v1';
  const SUPABASE_KEY = 'sb_publishable_Juh45t-R83dfgJI0O4_PQw_iYYoU-yh';
  const PHIMAPI_BASE = 'https://phimapi.com';

  function sanitizeExternalMediaUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    // Chặn tuyệt đối các endpoint hoặc origin bị cấm
    if (
      /khophim\.org\/(phim|xem-phim|api)\//i.test(raw) ||
      /supabase\.co\/functions\/v1\//i.test(raw) ||
      /embed[^/]*\.streamc\.xyz/i.test(raw)
    ) {
      return '';
    }
    return raw;
  }

  function resolveKhophimPosterUrl(url) {
    let s = String(url || '').trim();
    if (!s) return '';
    // Bóc tiền tố Cloudflare /cdn-cgi/image/.../
    const cgiMatch = s.match(/\/cdn-cgi\/image\/[^/]+\/(https?:\/\/.+)$/i);
    if (cgiMatch && cgiMatch[1]) {
      s = cgiMatch[1].trim();
    } else if (/\/cdn-cgi\/image\//i.test(s)) {
      s = s.replace(/^https?:\/\/[^/]+\/cdn-cgi\/image\/[^/]+\//i, '');
    }
    if (!/^(https?:\/\/|data:|\/)/i.test(s)) {
      s = `https://img.ophim.live/uploads/movies/${s.replace(/^\/+/, '')}`;
    }
    if (/^https?:\/\/img\.nguonc\.com\//i.test(s)) {
      return `https://wsrv.nl/?url=${encodeURIComponent(s)}&w=420&q=82&output=webp`;
    }
    return s;
  }

  function parseVttOrSrtTimeToSec(ts) {
    const parts = String(ts || '').trim().replace(',', '.').split(':');
    if (parts.length === 3) {
      return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
    }
    if (parts.length === 2) {
      return Number(parts[0]) * 60 + Number(parts[1]);
    }
    return Number(parts[0]) || 0;
  }

  function fmtCueClock(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function parseSubtitleCuesV23(rawText) {
    const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
    if (!text) return [];
    const blocks = text.split(/\n{2,}/);
    const cues = [];
    for (const blk of blocks) {
      const lines = blk.split('\n').map(l => l.trim()).filter(Boolean);
      if (!lines.length || /^WEBVTT/i.test(lines[0])) continue;
      const timeIdx = lines.findIndex(l => l.includes('-->'));
      if (timeIdx === -1) continue;
      const [startRaw, endRaw] = lines[timeIdx].split('-->').map(p => p.trim().split(/\s+/)[0]);
      const s = parseVttOrSrtTimeToSec(startRaw);
      const e = parseVttOrSrtTimeToSec(endRaw);
      const en = lines.slice(timeIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (!en) continue;
      cues.push({
        s,
        e: e > s ? e : s + 3,
        t: fmtCueClock(s),
        en,
        vi: '',
        ipa: ''
      });
    }
    return cues;
  }

  function buildPosterSvgFallback(title, lv) {
    const t = String(title || 'Movie').slice(0, 20).replace(/[<>&"]/g, '');
    const l = String(lv || 'B1').replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b1322"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><rect width="480" height="270" fill="url(#g)"/><text x="24" y="46" fill="#38bdf8" font-family="sans-serif" font-size="18" font-weight="bold">CEFR ${l}</text><text x="24" y="150" fill="#ffffff" font-family="sans-serif" font-size="28" font-weight="bold">${t}</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const RAW_16_MOVIES = [
    {
      id: 'kp-nemo',
      uuid: 'd2e2a12c-1ca4-4a3e-ba48-97c933493a53',
      slug: 'nguonc-di-tim-nemo',
      title: 'Finding Nemo',
      title_en: 'Finding Nemo',
      title_vi: 'Đi Tìm Nemo',
      lv: 'A1',
      levels: ['A1'],
      type: 'single',
      year: 2003,
      durationSeconds: 720,
      introSkipSec: 28,
      poster: 'https://img.nguonc.com/posters/finding-nemo.jpg',
      embed: 'https://v9.streamvsmov.com/video/d2e2a12c-1ca4-4a3e-ba48-97c933493a53',
      lines: [
        { t: '00:28', en: 'First day of school! Wake up, Nemo, it is time to go!', vi: 'Ngày đầu tiên đi học! Dậy đi con, Nemo, tới giờ rồi!', ipa: '/fɜːst deɪ əv skuːl weɪk ʌp ˈniːmoʊ/' },
        { t: '01:05', en: 'Remember to look both ways before crossing the ocean reef.', vi: 'Nhớ nhìn hai bên trước khi băng qua rạn san hô nhé.', ipa: '/rɪˈmembər tə lʊk boʊθ weɪz/' },
        { t: '02:14', en: 'Just keep swimming when the current gets strong.', vi: 'Cứ tiếp tục bơi khi dòng nước trở nên mạnh hơn.', ipa: '/dʒʌst kiːp ˈswɪmɪŋ/' },
        { t: '03:40', en: 'I am going to find my son across the sea.', vi: 'Bố nhất định sẽ tìm thấy con trai mình khắp đại dương.', ipa: '/aɪ æm ˈɡoʊɪŋ tə faɪnd maɪ sʌn/' }
      ]
    },
    {
      id: 'kp-toy-story',
      uuid: '53bdf06b-e700-4eab-858e-a703e7d07734',
      slug: 'vsmov-cau-chuyen-do-choi',
      title: 'Toy Story',
      title_en: 'Toy Story',
      title_vi: 'Câu Chuyện Đồ Chơi',
      lv: 'A2',
      levels: ['A2'],
      type: 'single',
      year: 1995,
      durationSeconds: 780,
      introSkipSec: 25,
      poster: 'https://img.vsmov.com/toy-story-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/53bdf06b-e700-4eab-858e-a703e7d07734',
      lines: [
        { t: '00:25', en: 'To infinity and beyond!', vi: 'Tới vô cực và hơn thế nữa!', ipa: '/tuː ɪnˈfɪnəti ənd bɪˈjɑːnd/' },
        { t: '01:18', en: 'You are not a space ranger, you are an action figure!', vi: 'Cậu không phải cảnh sát vũ trụ, cậu là đồ chơi mô hình!', ipa: '/juː ɑːr nɑːt ə speɪs ˈreɪndʒər/' },
        { t: '02:30', en: 'We have to work together to get back home before moving day.', vi: 'Chúng ta phải hợp tác để về nhà trước ngày chuyển nhà.', ipa: '/wiː hæv tə wɜːrk təˈɡeðər/' },
        { t: '04:05', en: 'You have got a friend in me, Woody.', vi: 'Cậu luôn có một người bạn ở bên mình, Woody.', ipa: '/juː həv ɡɑːt ə frend ɪn miː/' }
      ]
    },
    {
      id: 'kp-the-intern',
      uuid: 'dee6e7a1-0402-44f6-a755-fd81be1d24c8',
      slug: 'bo-gia-hoc-viec',
      title: 'The Intern',
      title_en: 'The Intern',
      title_vi: 'Bố Già Học Việc',
      lv: 'B1',
      levels: ['B1'],
      type: 'single',
      year: 2015,
      durationSeconds: 840,
      introSkipSec: 32,
      poster: 'https://img.vsmov.com/the-intern-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/dee6e7a1-0402-44f6-a755-fd81be1d24c8',
      lines: [
        { t: '00:32', en: 'Experience never gets old, and I still want to contribute every day.', vi: 'Kinh nghiệm không bao giờ lỗi thời, tôi vẫn muốn cống hiến mỗi ngày.', ipa: '/ɪkˈspɪriəns ˈnevər ɡets oʊld/' },
        { t: '01:44', en: 'Could you walk me through the spreadsheet before the afternoon meeting?', vi: 'Cháu hướng dẫn chú bảng tính trước cuộc họp chiều nay được không?', ipa: '/kʊd juː wɔːk miː θruː ðə ˈspredʃiːt/' },
        { t: '02:55', en: 'You always carry a clean handkerchief just in case someone cries.', vi: 'Chú luôn mang theo khăn tay sạch phòng khi có ai đó khóc.', ipa: '/juː ˈɔːlweɪz ˈkæri ə kliːn ˈhæŋkərtʃɪf/' },
        { t: '04:12', en: 'Thank you for keeping calm when everything at the office felt chaotic.', vi: 'Cảm ơn chú vì giữ bình tĩnh khi cả văn phòng rối tung lên.', ipa: '/θæŋk juː fɔːr ˈkiːpɪŋ kɑːm/' }
      ]
    },
    {
      id: 'kp-forrest-gump',
      uuid: 'a605035b-eafd-4405-afc3-c7e1eeb23dbe',
      slug: 'forrest-gump',
      title: 'Forrest Gump',
      title_en: 'Forrest Gump',
      title_vi: 'Cuộc Đời Forrest Gump',
      lv: 'B1',
      levels: ['B1'],
      type: 'single',
      year: 1994,
      durationSeconds: 900,
      introSkipSec: 20,
      poster: 'https://img.vsmov.com/forrest-gump-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/a605035b-eafd-4405-afc3-c7e1eeb23dbe',
      lines: [
        { t: '00:20', en: 'Mama always said life was like a box of chocolates.', vi: 'Mẹ tôi luôn nói cuộc sống giống như một hộp sô-cô-la.', ipa: '/ˈmɑːmə ˈɔːlweɪz sed laɪf wəz laɪk ə bɑːks/' },
        { t: '01:35', en: 'You never know what you are going to get until you open it.', vi: 'Bạn chẳng bao giờ biết mình nhận được gì cho đến khi mở ra.', ipa: '/juː ˈnevər noʊ wʌt juː ɑːr ˈɡoʊɪŋ tə ɡet/' },
        { t: '02:48', en: 'Jenny and I went together like peas and carrots.', vi: 'Tôi và Jenny gắn bó với nhau như hình với bóng.', ipa: '/ˈdʒeni ənd aɪ went təˈɡeðər/' },
        { t: '03:55', en: 'From that day on, I started running across the country.', vi: 'Từ ngày hôm đó, tôi bắt đầu chạy khắp đất nước.', ipa: '/frəm ðæt deɪ ɑːn aɪ ˈstɑːrtɪd ˈrʌnɪŋ/' }
      ]
    },
    {
      id: 'kp-enola-holmes',
      uuid: '66c3098c-38fa-4bf4-a46d-cbfc9ebd4fb5',
      slug: 'enola-holmes',
      title: 'Enola Holmes',
      title_en: 'Enola Holmes',
      title_vi: 'Nữ Thám Tử Enola Holmes',
      lv: 'B1',
      levels: ['B1'],
      type: 'single',
      year: 2020,
      durationSeconds: 820,
      introSkipSec: 26,
      poster: 'https://img.vsmov.com/enola-holmes-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/66c3098c-38fa-4bf4-a46d-cbfc9ebd4fb5',
      lines: [
        { t: '00:26', en: 'Look carefully at every tiny clue left behind in this room.', vi: 'Hãy quan sát kỹ từng manh mối nhỏ còn sót lại trong căn phòng này.', ipa: '/lʊk ˈkerfəli æt ˈevri ˈtaɪni kluː/' },
        { t: '01:30', en: 'Our future depends entirely on what we decide to do today.', vi: 'Tương lai của chúng ta phụ thuộc hoàn toàn vào quyết định hôm nay.', ipa: '/ˈaʊər ˈfjuːtʃər dɪˈpendz ɪnˈtaɪərli/' },
        { t: '02:45', en: 'If we decode these newspaper letters backwards, the address appears.', vi: 'Nếu giải mã ngược các chữ trên báo này, địa chỉ sẽ hiện ra.', ipa: '/ɪf wiː dɪˈkoʊd ðiːz ˈnuːzpeɪpər ˈletərz/' },
        { t: '03:50', en: 'My brothers underestimate how fast I can solve this mystery.', vi: 'Hai anh trai tôi đã đánh giá thấp tốc độ phá án của tôi.', ipa: '/maɪ ˈbrʌðərz ˌʌndərˈestɪmeɪt/' }
      ]
    },
    {
      id: 'kp-notting-hill',
      uuid: 'd42a33a7-677a-418e-b5bc-d0ea31c75e89',
      slug: 'notting-hill',
      title: 'Notting Hill',
      title_en: 'Notting Hill',
      title_vi: 'Đồi Notting',
      lv: 'B1',
      levels: ['B1'],
      type: 'single',
      year: 1999,
      durationSeconds: 860,
      introSkipSec: 22,
      poster: 'https://img.vsmov.com/notting-hill-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/d42a33a7-677a-418e-b5bc-d0ea31c75e89',
      lines: [
        { t: '00:22', en: 'I run a quiet travel bookshop right around the corner from here.', vi: 'Tôi điều hành một hiệu sách du lịch nhỏ ngay góc phố gần đây.', ipa: '/aɪ rʌn ə ˈkwaɪət ˈtrævəl ˈbʊkʃɑːp/' },
        { t: '01:15', en: 'Would you care for a cup of tea while the rain passes?', vi: 'Cô có muốn dùng một tách trà trong lúc chờ tạnh mưa không?', ipa: '/wʊd juː ker fɔːr ə kʌp əv tiː/' },
        { t: '02:32', en: 'Sometimes ordinary life turns extraordinary when someone walks in.', vi: 'Đôi khi cuộc sống bình thường hóa kỳ diệu khi có người bước vào.', ipa: '/ˈsʌmtaɪmz ˈɔːrdɪneri laɪf tɜːrnz ɪkˈstrɔːrdɪneri/' },
        { t: '03:48', en: 'Please tell the reporters waiting outside that she is staying longer.', vi: 'Nhờ anh báo với phóng viên bên ngoài rằng cô ấy sẽ ở lại lâu hơn.', ipa: '/pliːz tel ðə rɪˈpɔːrtərz ˈweɪtɪŋ/' }
      ]
    },
    {
      id: 'kp-friends',
      uuid: '8219525e-1a4d-44a9-9552-6a6ce12fa366',
      slug: 'nhung-nguoi-ban-phan-1',
      title: 'Friends',
      title_en: 'Friends',
      title_vi: 'Những Người Bạn (Phần 1)',
      lv: 'B1/B2',
      levels: ['B1', 'B2'],
      type: 'series',
      year: 1994,
      durationSeconds: 1320,
      introSkipSec: 42,
      poster: 'https://img.vsmov.com/friends-poster.jpg',
      embed: '',
      m3u8: 'https://s1.phim1280.tv/20231229/zx2qLYOu/index.m3u8',
      lines: [
        { t: '00:42', en: 'Welcome to the real world! It sucks, and you are gonna love it.', vi: 'Chào mừng đến với thế giới thực! Hơi khắc nghiệt nhưng cậu sẽ thích thôi.', ipa: '/ˈwelkəm tə ðə riːəl wɜːrld/' },
        { t: '01:28', en: 'Could this coffee shop conversation possibly get any funnier?', vi: 'Cuộc trò chuyện ở quán cà phê này có thể hài hước hơn nữa không?', ipa: '/kʊd ðɪs ˈkɑːfi ʃɑːp ˌkɑːnvərˈseɪʃən/' },
        { t: '02:40', en: 'Why does everybody keep asking what I am gonna do for a living?', vi: 'Sao ai cũng hỏi tớ định làm nghề gì để kiếm sống vậy?', ipa: '/waɪ dʌz ˈevribɑːdi kiːp ˈæskɪŋ/' },
        { t: '04:15', en: 'No matter how tough the week is, our friends always show up.', vi: 'Dù tuần qua có vất vả thế nào, nhóm bạn luôn ở bên cạnh nhau.', ipa: '/noʊ ˈmætər haʊ tʌf ðə wiːk ɪz/' }
      ]
    },
    {
      id: 'kp-the-crown',
      uuid: '8999a626-ed03-40dc-8048-5eb0999ae6d2',
      slug: 'hoang-quyen-phan-1',
      title: 'The Crown',
      title_en: 'The Crown',
      title_vi: 'Hoàng Quyền (Phần 1)',
      lv: 'B2',
      levels: ['B2'],
      type: 'series',
      year: 2016,
      durationSeconds: 1500,
      introSkipSec: 55,
      poster: 'https://img.vsmov.com/the-crown-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/8999a626-ed03-40dc-8048-5eb0999ae6d2',
      lines: [
        { t: '00:55', en: 'Duty must always take precedence over personal preference.', vi: 'Trách nhiệm phụng sự luôn phải đặt lên trên sở thích cá nhân.', ipa: '/ˈduːti mʌst ˈɔːlweɪz teɪk ˈpresɪdəns/' },
        { t: '02:10', en: 'Every constitutional crisis tests the resilience of our leadership.', vi: 'Mỗi cuộc khủng hoảng hiến pháp đều thử thách bản lĩnh lãnh đạo.', ipa: '/ˈevri ˌkɑːnstəˈtuːʃənəl ˈkraɪsɪs/' },
        { t: '03:25', en: 'History will judge us not by speeches, but by our steadfast composure.', vi: 'Lịch sử phán xét chúng ta qua sự điềm tĩnh vững vàng.', ipa: '/ˈhɪstəri wɪl dʒʌdʒ ʌs/' },
        { t: '04:40', en: 'Please brief the Prime Minister ahead of tomorrow morning’s audience.', vi: 'Hãy báo cáo ngắn gọn cho Thủ tướng trước buổi tiếp kiến sáng mai.', ipa: '/pliːz briːf ðə praɪm ˈmɪnɪstər/' }
      ]
    },
    {
      id: 'kp-sherlock',
      uuid: '3529eca8-5fae-4269-ad8c-8f469aa4e705',
      slug: 'tham-tu-sherlock-phan-1',
      title: 'Sherlock',
      title_en: 'Sherlock',
      title_vi: 'Thám Tử Sherlock (Phần 1)',
      lv: 'B2',
      levels: ['B2'],
      type: 'series',
      year: 2010,
      durationSeconds: 1440,
      introSkipSec: 36,
      poster: 'https://img.vsmov.com/sherlock-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/3529eca8-5fae-4269-ad8c-8f469aa4e705',
      lines: [
        { t: '00:36', en: 'You see, Watson, but you do not observe what is right in front of you.', vi: 'Anh nhìn thấy đấy, Watson, nhưng anh chưa thật sự quan sát.', ipa: '/juː siː ˈwɑːtsən bʌt juː duː nɑːt əbˈzɜːrv/' },
        { t: '01:52', en: 'Notice the mud stains on the left cuff—they come from rural Oxfordshire.', vi: 'Hãy nhìn vết bùn ở tay áo trái — nó đến từ vùng quê Oxfordshire.', ipa: '/ˈnoʊtɪs ðə mʌd steɪnz/' },
        { t: '03:08', en: 'Once you eliminate the impossible, whatever remains must be the truth.', vi: 'Khi đã loại bỏ điều phi lý, phần còn lại chính là sự thật.', ipa: '/wʌns juː ɪˈlɪmɪneɪt ði ɪmˈpɑːsəbəl/' },
        { t: '04:22', en: 'Come at once, the game is afoot across Baker Street!', vi: 'Đến ngay lập tức, cuộc truy tìm đã bắt đầu dọc phố Baker!', ipa: '/ðə ɡeɪm ɪz əˈfʊt/' }
      ]
    },
    {
      id: 'kp-devil-prada',
      uuid: '1b7661f6-2a46-4f12-8e09-7ad14381bbea',
      slug: 'yeu-nu-mac-do-prada-yeu-nu-thich-hang-hieu',
      title: 'The Devil Wears Prada',
      title_en: 'The Devil Wears Prada',
      title_vi: 'Yêu Nữ Hàng Hiệu',
      lv: 'B2',
      levels: ['B2'],
      type: 'single',
      year: 2006,
      durationSeconds: 960,
      introSkipSec: 30,
      poster: 'https://img.vsmov.com/prada-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/1b7661f6-2a46-4f12-8e09-7ad14381bbea',
      lines: [
        { t: '00:30', en: 'A million girls would kill for this assistant editor position.', vi: 'Hàng triệu cô gái sẵn sàng đánh đổi để có vị trí trợ lý biên tập này.', ipa: '/ə ˈmɪljən ɡɜːrlz wʊd kɪl fɔːr ðɪs/' },
        { t: '01:40', en: 'That blue sweater represents decades of global fashion industry decisions.', vi: 'Chiếc áo xanh đó là kết quả hàng thập kỷ xu hướng thời trang toàn cầu.', ipa: '/ˈdekedz əv ˈɡloʊbəl ˈfæʃən ˈɪndəstri/' },
        { t: '02:58', en: 'Have the layout sketches and flight itinerary on my desk by noon.', vi: 'Đặt bản phác thảo trang báo và lịch bay lên bàn tôi trước trưa.', ipa: '/hæv ðə ˈleɪaʊt ˈsketʃɪz/' },
        { t: '04:10', en: 'I realized my personal integrity mattered more than climbing higher.', vi: 'Tôi nhận ra giá trị bản thân quan trọng hơn việc leo cao mù quáng.', ipa: '/maɪ ˈpɜːrsənəl ɪnˈteɡrəti/' }
      ]
    },
    {
      id: 'kp-harry-potter',
      uuid: 'b90abce5-d743-4058-983d-ec76d2138d47',
      slug: 'harry-potter-va-hon-da-phu-thuy',
      title: 'Harry Potter',
      title_en: 'Harry Potter',
      title_vi: 'Harry Potter và Hòn Đá Phù Thủy',
      lv: 'B2',
      levels: ['B2'],
      type: 'single',
      year: 2001,
      durationSeconds: 1080,
      introSkipSec: 38,
      poster: 'harry-potter-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/b90abce5-d743-4058-983d-ec76d2138d47',
      lines: [
        { t: '00:38', en: 'It is our choices, Harry, that show what we truly are, far more than our abilities.', vi: 'Chính lựa chọn của chúng ta, Harry, mới thể hiện bản chất thật sự.', ipa: '/ɪt ɪz ˈaʊər ˈtʃɔɪsɪz ðæt ʃoʊ/' },
        { t: '01:55', en: 'It takes a great deal of bravery to stand up to our enemies.', vi: 'Cần rất nhiều dũng cảm để đứng lên trước kẻ thù.', ipa: '/ɪt teɪks ə ɡreɪt diːl əv ˈbreɪvəri/' },
        { t: '03:12', en: 'Follow the glowing instructions inside the ancient Hogwarts library.', vi: 'Hãy làm theo hướng dẫn phát sáng trong thư viện cổ Hogwarts.', ipa: '/ˈfɑːloʊ ðə ˈɡloʊɪŋ ɪnˈstrʌkʃənz/' },
        { t: '04:30', en: 'We board the express train at Platform Nine and Three-Quarters.', vi: 'Chúng ta lên chuyến tàu tốc hành ở Sân ga Chín Ba Phần Tư.', ipa: '/ˈplætfɔːrm naɪn ənd θriː ˈkwɔːrtərz/' }
      ]
    },
    {
      id: 'kp-inception',
      uuid: '8ba8ee32-42ae-4f50-8006-91fc56ae26b2',
      slug: 'ke-danh-cap-giac-mo',
      title: 'Inception',
      title_en: 'Inception',
      title_vi: 'Kẻ Đánh Cắp Giấc Mơ',
      lv: 'C1',
      levels: ['C1'],
      type: 'single',
      year: 2010,
      durationSeconds: 1140,
      introSkipSec: 45,
      poster: 'https://img.vsmov.com/inception-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/8ba8ee32-42ae-4f50-8006-91fc56ae26b2',
      m3u8: 'https://s1.phim1280.tv/20231229/inception/index.m3u8',
      lines: [
        { t: '00:45', en: 'What is the most resilient parasite in human cognition? An idea.', vi: 'Thứ ký sinh bền bỉ nhất trong nhận thức con người là gì? Một ý tưởng.', ipa: '/wʌt ɪz ðə moʊst rɪˈzɪliənt ˈpærəsaɪt/' },
        { t: '01:58', en: 'Our subconscious builds entire metropolises out of fragmented memories.', vi: 'Tiềm thức của chúng ta dựng nên cả đô thị từ ký ức vụn vỡ.', ipa: '/ˈaʊər ˌsʌbˈkɑːnʃəs bɪldz/' },
        { t: '03:20', en: 'Synchronize the countdown across all three dream layers simultaneously.', vi: 'Đồng bộ hóa đếm ngược qua cả ba tầng giấc mơ cùng lúc.', ipa: '/ˈsɪŋkrənaɪz ðə ˈkaʊntdaʊn/' },
        { t: '04:48', en: 'You must never allow the spinning totem to lose its physical balance.', vi: 'Không bao giờ được để con quay mất đi trọng tâm vật lý của nó.', ipa: '/ðə ˈspɪnɪŋ ˈtoʊtəm/' }
      ]
    },
    {
      id: 'kp-house-of-cards',
      uuid: 'e82d9230-1ec0-497e-8773-02c3104124df',
      slug: 'van-bai-chinh-tri-phan-1',
      title: 'House of Cards',
      title_en: 'House of Cards',
      title_vi: 'Ván Bài Chính Trị',
      lv: 'C1',
      levels: ['C1'],
      type: 'series',
      year: 2013,
      durationSeconds: 1380,
      introSkipSec: 50,
      poster: 'https://img.nguonc.com/posters/house-of-cards.jpg',
      embed: 'https://v9.streamvsmov.com/video/e82d9230-1ec0-497e-8773-02c3104124df',
      lines: [
        { t: '00:50', en: 'Power is far more durable than fleeting political applause.', vi: 'Quyền lực bền vững hơn nhiều so với những tràng pháo tay thoáng qua.', ipa: '/ˈpaʊər ɪz fɑːr mɔːr ˈdʊrəbəl/' },
        { t: '02:05', en: 'Read every single legislative amendment before signing the compromise bill.', vi: 'Đọc kỹ từng điều khoản sửa đổi trước khi ký dự luật thỏa hiệp.', ipa: '/ˈledʒɪsleɪtɪv əˈmendmənt/' },
        { t: '03:18', en: 'Negotiations behind closed doors require disciplined strategic patience.', vi: 'Đàm phán kín đòi hỏi sự kiên nhẫn chiến lược đầy kỷ luật.', ipa: '/nɪˌɡoʊʃiˈeɪʃənz ˈdɪsəplɪnd/' },
        { t: '04:35', en: 'Never confuse temporary leverage with enduring institutional authority.', vi: 'Đừng bao giờ nhầm đòn bẩy tạm thời với thẩm quyền dài lâu.', ipa: '/ɪnˈdʊrɪŋ ˌɪnstɪˈtuːʃənəl ɔːˈθɔːrəti/' }
      ]
    },
    {
      id: 'kp-suits',
      uuid: '9404fb22-7574-4ca0-b008-161a4ed3e045',
      slug: 'to-tung-phan-1',
      title: 'Suits',
      title_en: 'Suits',
      title_vi: 'Tố Tụng (Phần 1)',
      lv: 'C1',
      levels: ['C1'],
      type: 'series',
      year: 2011,
      durationSeconds: 1260,
      introSkipSec: 34,
      poster: 'https://img.vsmov.com/suits-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/9404fb22-7574-4ca0-b008-161a4ed3e045',
      lines: [
        { t: '00:34', en: 'When someone points a legal precedent at you, change the terms of debate.', vi: 'Khi đối thủ viện án lệ chống lại bạn, hãy xoay chuyển khung tranh luận.', ipa: '/ˈliːɡəl ˈpresɪdənt/' },
        { t: '01:48', en: 'I expect an airtight settlement brief on opposing counsel’s desk by eight.', vi: 'Tôi cần bản thỏa thuận kín kẽ nằm trên bàn luật sư đối phương trước 8 giờ.', ipa: '/ˈertaɪt ˈsetəlmənt briːf/' },
        { t: '03:04', en: 'Loyalty in a corporate law firm is earned through decisive execution.', vi: 'Lòng trung thành ở công ty luật được chứng minh bằng hành động dứt khoát.', ipa: '/dɪˈsaɪsɪv ˌeksɪˈkjuːʃən/' },
        { t: '04:19', en: 'Read between the clauses before our client signs this merger agreement.', vi: 'Đọc kỹ từng điều khoản ngầm trước khi khách hàng ký hợp đồng sáp nhập.', ipa: '/ˈmɜːrdʒər əˈɡriːmənt/' }
      ]
    },
    {
      id: 'kp-social-network',
      uuid: '4bfc444e-4172-40af-8b97-b5aa781f3292',
      slug: 'mang-xa-hoi',
      title: 'The Social Network',
      title_en: 'The Social Network',
      title_vi: 'Mạng Xã Hội',
      lv: 'C1',
      levels: ['C1'],
      type: 'single',
      year: 2010,
      durationSeconds: 980,
      introSkipSec: 25,
      poster: 'https://img.vsmov.com/social-network-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/4bfc444e-4172-40af-8b97-b5aa781f3292',
      lines: [
        { t: '00:25', en: 'You do not build a global campus network without scaling server architecture.', vi: 'Không thể xây mạng toàn cầu nếu không mở rộng kiến trúc máy chủ.', ipa: '/ˈskeɪlɪŋ ˈsɜːrvər ˈɑːrkətektʃər/' },
        { t: '01:36', en: 'Every millisecond of latency decides whether users return tomorrow.', vi: 'Từng mili-giây độ trễ quyết định người dùng có quay lại ngày mai hay không.', ipa: '/ˈmɪləsekənd əv ˈleɪtənsi/' },
        { t: '02:50', en: 'A million dollars is not cool; you know what is cool? A billion users.', vi: 'Một triệu đô chưa ngầu đâu — biết gì mới ngầu không? Một tỷ người dùng.', ipa: '/ə ˈbɪljən ˈjuːzərz/' },
        { t: '04:08', en: 'Ship clean software fast before competitors even finish drafting plans.', vi: 'Phát hành phần mềm mượt thật nhanh trước khi đối thủ viết xong kế hoạch.', ipa: '/ʃɪp kliːn ˈsɔːftwer fæst/' }
      ]
    },
    {
      id: 'kp-peaky-blinders',
      uuid: '9448fc32-c826-40bc-b249-29d45148fa76',
      slug: 'vsmov-bong-ma-anh-quoc-phan-1',
      title: 'Peaky Blinders',
      title_en: 'Peaky Blinders',
      title_vi: 'Bóng Ma Anh Quốc (Phần 1)',
      lv: 'C1-C2',
      levels: ['C1', 'C2'],
      type: 'series',
      year: 2013,
      durationSeconds: 1560,
      introSkipSec: 48,
      poster: 'https://img.vsmov.com/peaky-blinders-poster.jpg',
      embed: 'https://v9.streamvsmov.com/video/9448fc32-c826-40bc-b249-29d45148fa76',
      lines: [
        { t: '00:48', en: 'Ambition in Birmingham demands unshakeable nerve under pressure.', vi: 'Tham vọng ở Birmingham đòi hỏi thần kinh thép trước mọi áp lực.', ipa: '/æmˈbɪʃən dɪˈmændz ʌnˈʃeɪkəbəl nɜːrv/' },
        { t: '02:02', en: 'By order of the Shelby Company, inspect every shipping manifest tonight.', vi: 'Theo lệnh tập đoàn Shelby, kiểm tra toàn bộ vận đơn tàu tối nay.', ipa: '/ˈʃɪpɪŋ ˈmænɪfest/' },
        { t: '03:28', en: 'When rivals underestimate your strategic discipline, the leverage is yours.', vi: 'Khi đối thủ xem nhẹ kỷ luật chiến lược của bạn, thế chủ động thuộc về bạn.', ipa: '/strəˈtiːdʒɪk ˈdɪsəplɪn/' },
        { t: '04:50', en: 'Legitimate commerce outlasts every back-alley truce in the industrial north.', vi: 'Kinh doanh chính danh sẽ trường tồn hơn mọi thỏa hiệp ngầm ở miền Bắc công nghiệp.', ipa: '/ləˈdʒɪtɪmət ˈkɑːmərs aʊtˈlæsts/' }
      ]
    }
  ];

  const KHOPHIM_CURATED_16_V23 = RAW_16_MOVIES.map((m, idx) => {
    const posterSafe = resolveKhophimPosterUrl(m.poster) || buildPosterSvgFallback(m.title, m.lv);
    const embedSafe = sanitizeExternalMediaUrl(m.embed);
    const defaultEp = m.type === 'series'
      ? [
          { episode_number: 1, episode_name: 'Tập 1', slug: 'tap-01', link_m3u8: m.m3u8 || '', link_embed: embedSafe, audio_type: 'vietsub', server_name: 'VSMOV Vietsub #1' },
          { episode_number: 2, episode_name: 'Tập 2', slug: 'tap-02', link_m3u8: '', link_embed: embedSafe, audio_type: 'vietsub', server_name: 'VSMOV Vietsub #1' }
        ]
      : [
          { episode_number: 1, episode_name: 'Tập 1 (Full)', slug: 'tap-01', link_m3u8: m.m3u8 || '', link_embed: embedSafe, audio_type: 'vietsub', server_name: 'VSMOV Vietsub #1' }
        ];
    return {
      id: m.id,
      movieUuid: m.uuid,
      khophimUuid: m.uuid,
      khophimSlug: m.slug,
      slug: m.slug,
      title: `${m.title} — ${m.title_vi}`,
      title_en: m.title_en,
      title_vi: m.title_vi,
      origin_name: m.title_en,
      name: m.title_vi,
      lv: m.lv,
      cefr: m.lv,
      level: m.lv,
      levels: m.levels,
      type: m.type,
      year: m.year,
      category: 'Rạp Phim CEFR',
      uploader: `🎬 Phim CEFR ${m.lv}`,
      sourceOrigin: 'khophim_v23',
      verifiedByAi: true,
      difficulty: (idx + 1) * 100,
      durationSeconds: m.durationSeconds,
      introSkipSec: m.introSkipSec,
      img: posterSafe,
      poster_url: posterSafe,
      thumb_url: posterSafe,
      episodes: defaultEp,
      lines: m.lines.map(l => ({ ...l }))
    };
  });

  function classifyServer(item) {
    const rawName = `${item.audio_type || ''} ${item.audioType || ''} ${item.server_name || ''} ${item.serverName || ''} ${item.lang || ''}`.toLowerCase();
    const isDub = /thuyet|minh|long|tieng|dub/i.test(rawName);
    const isVietsub = !isDub && (/vietsub|sub|eng/i.test(rawName) || !rawName.trim());
    const audioType = item.audio_type || item.audioType || (isDub ? (rawName.includes('long') ? 'longtieng' : 'thuyetminh') : 'vietsub');
    const serverName = item.server_name || item.serverName || (isDub ? 'Thuyết Minh / Lồng Tiếng' : 'Vietsub (Gốc Tiếng Anh)');
    const src = String(item.source || item.provider_key || '').toLowerCase();
    const srcBonus = src.includes('vsmov') ? 30 : src.includes('ophim') ? 20 : src.includes('kkphim') ? 10 : 0;
    const score = (isVietsub ? 1000 : -1000) + Number(item.playback_score || 0) + srcBonus;
    return {
      movie_id: item.movie_id || '',
      episode_number: Number(item.episode_number || 1) || 1,
      episode_name: item.episode_name || `Tập ${item.episode_number || 1}`,
      slug: item.episode_slug || item.slug || 'tap-01',
      server_name: serverName,
      audio_type: audioType,
      isDubbed: isDub,
      isVietsub,
      stream_url: sanitizeExternalMediaUrl(item.stream_url || item.link_m3u8 || ''),
      link_m3u8: sanitizeExternalMediaUrl(item.stream_url || item.link_m3u8 || ''),
      embed_url: sanitizeExternalMediaUrl(item.embed_url || item.link_embed || ''),
      link_embed: sanitizeExternalMediaUrl(item.embed_url || item.link_embed || ''),
      subtitle_url: sanitizeExternalMediaUrl(item.subtitle_url || ''),
      playback_score: score,
      source: item.source || item.provider_key || 'vsmov'
    };
  }

  function rankServers(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter(Boolean)
      .map(classifyServer)
      .sort((a, b) => b.playback_score - a.playback_score);
  }

  function sbHeaders() {
    return {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      Accept: 'application/json',
      'Content-Type': 'application/json'
    };
  }

  function normalizeRemoteMovie(row, idx) {
    const poster = resolveKhophimPosterUrl(row.poster_url || row.thumb_url || '');
    const titleEn = row.origin_name || row.title_en || row.name || row.title || `Movie ${idx + 1}`;
    const titleVi = row.title_vi || row.name || titleEn;
    const idStr = String(row.id || row._id || row.slug || `kp-remote-${idx}`);
    return {
      id: idStr,
      movieUuid: row.id || row._id || idStr,
      khophimSlug: row.slug || idStr,
      slug: row.slug || idStr,
      title: `${titleEn} — ${titleVi}`,
      title_en: titleEn,
      title_vi: titleVi,
      origin_name: titleEn,
      name: titleVi,
      lv: row.cefr || row.lv || 'B1/B2',
      cefr: row.cefr || row.lv || 'B1/B2',
      level: row.cefr || row.lv || 'B1/B2',
      type: row.type || 'single',
      year: row.year || 2020,
      category: 'Tìm Kiếm Phim',
      uploader: '🎬 Phim Trực Tuyến',
      sourceOrigin: 'khophim_v23',
      verifiedByAi: true,
      durationSeconds: 900,
      introSkipSec: 30,
      img: poster || buildPosterSvgFallback(titleEn, 'B1/B2'),
      poster_url: poster,
      lines: [
        { t: '00:30', en: `Welcome to "${titleEn}". Listen carefully and practice each line.`, vi: `Chào mừng tới phim "${titleVi}". Hãy nghe kỹ và luyện từng câu.`, ipa: '/ˈlɪsən ˈkerfəli/' },
        { t: '01:15', en: 'Focus on stress, linking sounds, and natural English intonation.', vi: 'Chú ý trọng âm, nối âm và ngữ điệu tiếng Anh tự nhiên.', ipa: '/ˈfoʊkəs ɑːn stres/' }
      ]
    };
  }

  async function searchMovies(query) {
    const q = String(query || '').trim();
    // Tầng 1: PostgREST Supabase RPC
    try {
      const resp = await fetch(`${SUPABASE_URL}/rpc/search_movies_fast`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify({ q, limit: 24 })
      });
      if (resp.ok) {
        const rows = await resp.json();
        if (Array.isArray(rows) && rows.length) {
          const filtered = q
            ? rows.filter(r => `${r.origin_name || ''} ${r.name || ''} ${r.title_en || ''} ${r.title_vi || ''} ${r.slug || ''}`.toLowerCase().includes(q.toLowerCase()))
            : rows;
          return (filtered.length ? filtered : rows).map(normalizeRemoteMovie);
        }
      }
    } catch {}

    // Tầng 2: Fallback công khai phimapi.com (khi Supabase bị 503/gián đoạn)
    try {
      const resp2 = await fetch(`${PHIMAPI_BASE}/v1/api/tim-kiem?keyword=${encodeURIComponent(q || 'english')}&limit=20`);
      if (resp2.ok) {
        const payload = await resp2.json();
        const items = (payload && payload.data && Array.isArray(payload.data.items)) ? payload.data.items : [];
        if (items.length) {
          return items.map((it, idx) => normalizeRemoteMovie(it, idx));
        }
      }
    } catch {}

    // Tầng 3: Dự phòng offline 16 phim tinh tuyển
    const low = q.toLowerCase();
    return low
      ? KHOPHIM_CURATED_16_V23.filter(m => `${m.title} ${m.title_en} ${m.title_vi} ${m.lv}`.toLowerCase().includes(low))
      : [...KHOPHIM_CURATED_16_V23];
  }

  function hasPlayableStreamUrl(row) {
    if (!row || typeof row !== 'object') return false;
    return Boolean(
      sanitizeExternalMediaUrl(row.stream_url || row.link_m3u8 || '') ||
      sanitizeExternalMediaUrl(row.embed_url || row.link_embed || '')
    );
  }

  function normalizeTitleKey(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  async function fetchPhimApiBySlug(targetSlug) {
    const s = String(targetSlug || '').trim();
    if (!s) return [];
    const out = [];
    try {
      const r = await fetch(`${PHIMAPI_BASE}/phim/${encodeURIComponent(s)}`);
      if (!r.ok) return out;
      const data = await r.json();
      if (data && data.status === false) return out;
      const packs = Array.isArray(data && data.episodes) ? data.episodes : [];
      for (const pack of packs) {
        const sName = pack.server_name || 'Vietsub';
        const serverData = Array.isArray(pack.server_data) ? pack.server_data : [];
        serverData.forEach((ep, i) => {
          const row = {
            episode_number: i + 1,
            episode_name: ep.name || `Tập ${i + 1}`,
            episode_slug: ep.slug || `tap-0${i + 1}`,
            server_name: sName,
            link_m3u8: ep.link_m3u8 || '',
            link_embed: ep.link_embed || '',
            audio_type: /thuyet|long/i.test(sName) ? 'thuyetminh' : 'vietsub'
          };
          if (hasPlayableStreamUrl(row)) out.push(row);
        });
      }
    } catch {}
    return out;
  }

  async function searchBestPhimApiSlug(titleEn, fallbackSlug, year) {
    const kw = String(titleEn || fallbackSlug || '').trim();
    if (!kw) return '';
    const targetTitle = normalizeTitleKey(titleEn || fallbackSlug);
    const targetYear = Number(year) || 0;
    try {
      const r = await fetch(`${PHIMAPI_BASE}/v1/api/tim-kiem?keyword=${encodeURIComponent(kw)}&limit=10`);
      if (!r.ok) return '';
      const payload = await r.json();
      const items = (payload && payload.data && Array.isArray(payload.data.items)) ? payload.data.items : [];
      let bestSlug = '';
      let bestScore = -1;
      for (const it of items) {
        if (!it || !it.slug) continue;
        const orig = normalizeTitleKey(it.origin_name);
        const name = normalizeTitleKey(it.name);
        const itYear = Number(it.year) || 0;
        let score = 0;
        if (targetTitle && orig === targetTitle) score += 100;
        else if (targetTitle && name === targetTitle) score += 90;
        else if (targetTitle && (orig.startsWith(targetTitle + ' ') || name.startsWith(targetTitle + ' '))) score += 45;
        else if (targetTitle && (orig.includes(targetTitle) || name.includes(targetTitle))) score += 20;
        if (score < 45) continue; // bắt buộc khớp sát tên phim, tránh phát nhầm phim khác
        if (targetYear && itYear === targetYear) score += 50;
        else if (targetYear && itYear && Math.abs(itYear - targetYear) === 1) score += 20;
        else if (targetYear && itYear && Math.abs(itYear - targetYear) >= 3) score -= 25;
        if (score > bestScore) {
          bestScore = score;
          bestSlug = String(it.slug);
        }
      }
      return bestScore >= 45 ? bestSlug : '';
    } catch {
      return '';
    }
  }

  async function fetchEpisodesAndStreams(movieId, slug, titleEn = '', year = 0) {
    const mid = String(movieId || '').trim();
    const s = String(slug || '').trim();
    let collected = [];

    // 1. Ưu tiên stream có sẵn hợp lệ trong catalog cục bộ của đúng phim (tức thì, không nhầm phim)
    const extraCatalog = Array.isArray(window.TAMN_MOVIE_SCENES_V14) ? window.TAMN_MOVIE_SCENES_V14 : [];
    const exactLocal = [...KHOPHIM_CURATED_16_V23, ...extraCatalog].find(m =>
      m && (m.id === mid || m.movieUuid === mid || m.khophimSlug === s || m.slug === s)
    );
    if (exactLocal && Array.isArray(exactLocal.episodes)) {
      collected = collected.concat(exactLocal.episodes.filter(hasPlayableStreamUrl));
    }

    // 2. Query song song movie_episodes & streams từ PostgREST (chỉ giữ link phát hợp lệ!)
    if (!collected.length && mid) {
      try {
        const [epResp, stResp] = await Promise.all([
          fetch(`${SUPABASE_URL}/movie_episodes?movie_id=eq.${encodeURIComponent(mid)}&order=episode_number.asc`, { headers: sbHeaders() }).catch(() => null),
          fetch(`${SUPABASE_URL}/streams?movie_id=eq.${encodeURIComponent(mid)}&order=playback_score.desc`, { headers: sbHeaders() }).catch(() => null)
        ]);
        if (epResp && epResp.ok) {
          const epRows = await epResp.json();
          if (Array.isArray(epRows)) collected = collected.concat(epRows.filter(hasPlayableStreamUrl));
        }
        if (stResp && stResp.ok) {
          const stRows = await stResp.json();
          if (Array.isArray(stRows)) collected = collected.concat(stRows.filter(hasPlayableStreamUrl));
        }
      } catch {}
    }

    // 3. Fallback phimapi.com theo slug gốc -> nếu 404/status:false thì tìm đúng theo tên tiếng Anh + năm
    if (!collected.length && s) {
      collected = await fetchPhimApiBySlug(s);
    }
    if (!collected.length) {
      const refTitle = titleEn || (exactLocal && (exactLocal.title_en || exactLocal.origin_name)) || '';
      const refYear = year || (exactLocal && exactLocal.year) || 0;
      const matchedSlug = await searchBestPhimApiSlug(refTitle, s, refYear);
      if (matchedSlug) {
        collected = await fetchPhimApiBySlug(matchedSlug);
      }
    }

    const rankedAll = rankServers(collected);
    const epMap = new Map();
    rankedAll.forEach(sv => {
      const k = sv.slug || `ep-${sv.episode_number}`;
      if (!epMap.has(k)) {
        epMap.set(k, { slug: k, episode_number: sv.episode_number, episode_name: sv.episode_name, servers: [] });
      }
      epMap.get(k).servers.push(sv);
    });
    const episodes = Array.from(epMap.values()).sort((a, b) => a.episode_number - b.episode_number);
    const firstEp = episodes[0];
    const epServers = firstEp ? rankServers(firstEp.servers) : rankedAll;

    return {
      episodes,
      servers: epServers,
      streams: epServers,
      activeEpisodeSlug: firstEp ? firstEp.slug : 'tap-01',
      activeServerIdx: 0,
      activeServer: epServers[0] || null
    };
  }

  function destroyHlsInstanceOnly() {
    if (typeof state !== 'undefined' && state.lsHlsInstance) {
      try { state.lsHlsInstance.destroy(); } catch {}
      state.lsHlsInstance = null;
    }
    if (typeof state !== 'undefined' && state.lsSubClockTimer) {
      clearInterval(state.lsSubClockTimer);
      state.lsSubClockTimer = null;
    }
  }

  const SUB_VI_CACHE_KEY = 'tamn_sub_vi_cache_v23';

  function loadSubViCache() {
    try { return JSON.parse(localStorage.getItem(SUB_VI_CACHE_KEY) || '{}') || {}; } catch { return {}; }
  }

  function saveSubViCache(cache) {
    try {
      const keys = Object.keys(cache);
      if (keys.length > 600) {
        keys.slice(0, keys.length - 600).forEach(k => delete cache[k]);
      }
      localStorage.setItem(SUB_VI_CACHE_KEY, JSON.stringify(cache));
    } catch {}
  }

  function ensureCueTimings(lines, segStart, segEnd) {
    if (!Array.isArray(lines) || !lines.length) return [];
    const span = Math.max(30, (Number(segEnd) || 600) - (Number(segStart) || 0));
    return lines.map((l, idx) => {
      let s = (l.s !== undefined && l.s !== null && !Number.isNaN(Number(l.s))) ? Number(l.s) : null;
      if (s === null && l.t) s = parseVttOrSrtTimeToSec(l.t);
      if (s === null || (idx > 0 && s <= 0)) {
        s = (Number(segStart) || 0) + Math.floor((span / Math.max(1, lines.length)) * idx);
      }
      const e = (l.e && Number(l.e) > s) ? Number(l.e) : (s + 6);
      return { ...l, s, e, t: l.t || fmtCueClock(s) };
    });
  }

  const VIDEO_SUB_OVERLAY_KEY = 'tamn_ls_sub_overlay_v25';

  function isVideoSubOverlayEnabled() {
    try { return localStorage.getItem(VIDEO_SUB_OVERLAY_KEY) === '1'; } catch { return false; }
  }

  function stripLeadingBracketTag(text) {
    return String(text || '').replace(/^\s*\[[^\]]{1,60}\]\s*/, '').trim();
  }

  function syncSubOverlayToggleBtn() {
    const btn = document.getElementById('kp23-sub-overlay-btn');
    if (!btn) return;
    const on = isVideoSubOverlayEnabled();
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '💬 Chữ nổi: Bật' : '💬 Chữ nổi: Tắt';
    btn.className = `px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${on ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-800 border-slate-300'}`;
  }

  function toggleVideoSubOverlayV25() {
    const next = !isVideoSubOverlayEnabled();
    try { localStorage.setItem(VIDEO_SUB_OVERLAY_KEY, next ? '1' : '0'); } catch {}
    syncSubOverlayToggleBtn();
    const sess = state.khophimSession;
    if (sess) sess.lastActiveCueIdx = -1;
    updateLiveSubtitleOverlayV23((sess && (sess.iframeClockSec || sess.segStart)) || 0);
    if (typeof notify === 'function') {
      notify(next ? '💬 Đã bật thanh phụ đề bên dưới khung phim.' : '🙈 Đã tắt thanh phụ đề nổi.');
    }
    return next;
  }

  // Không bao giờ chèn hộp chữ đè lên mặt video hay nút play/tua!
  function buildSubOverlayHtml() {
    return '';
  }

  function updateLiveSubtitleOverlayV23(currentSec) {
    const sess = state.khophimSession;
    const vid = (state.listeningVideos || []).find(x => x.id === state.listeningId);
    const segStart = Number((sess && sess.segStart) || 0);
    const segDur = Number((sess && sess.segDur) || 600);
    const segEnd = Number((sess && sess.segEnd) || (segStart + segDur));
    const offset = Number((sess && sess.subOffsetSec) || 0);
    const t = Math.max(0, Number(currentSec || 0) + offset);

    const clockEl = document.getElementById('kp23-seg-clock');
    if (clockEl) {
      clockEl.textContent = `${fmtCueClock(currentSec)} / ${fmtCueClock(segEnd)}`;
    }

    // Dọn nếu có overlay cũ bên trong khung video
    const legacyOverlay = document.getElementById('ls-live-sub-overlay');
    if (legacyOverlay) legacyOverlay.innerHTML = '';

    const bar = document.getElementById('ls-live-sub-bar');
    if (!bar) return;
    if (!isVideoSubOverlayEnabled() || !vid || !Array.isArray(vid.lines) || !vid.lines.length) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }

    const timed = ensureCueTimings(vid.lines, segStart, segEnd);
    let activeIdx = timed.findIndex(c => t >= c.s && t <= c.e);
    if (activeIdx === -1) {
      for (let i = timed.length - 1; i >= 0; i--) {
        if (t >= timed[i].s) { activeIdx = i; break; }
      }
    }
    if (activeIdx === -1) activeIdx = 0;
    const cue = timed[activeIdx];
    const cleanEn = stripLeadingBracketTag(cue && cue.en);
    if (!cue || !cleanEn) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }

    if (sess && sess.lastActiveCueIdx === activeIdx && bar.dataset.cueText === cleanEn && bar.dataset.cueVi === (cue.vi || '') && !bar.classList.contains('hidden')) {
      return;
    }
    if (sess) sess.lastActiveCueIdx = activeIdx;
    bar.dataset.cueText = cleanEn;
    bar.dataset.cueVi = cue.vi || '';

    const showIpa = Boolean(state.listeningShowIpa && cue.ipa);
    const showVi = Boolean(state.listeningShowVi !== false && cue.vi);
    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || '').replace(/[<>&"]/g, ''));
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div class="text-xs sm:text-sm font-extrabold leading-snug text-slate-900">${esc(cleanEn)}</div>
      ${showIpa ? `<div class="text-[11px] font-mono text-sky-700 mt-0.5">${esc(cue.ipa)}</div>` : ''}
      ${showVi ? `<div class="text-[11px] font-semibold text-amber-700 mt-0.5">${esc(cue.vi)}</div>` : ''}`;
  }

  async function autoTranslateCuesViV23(cues) {
    if (!Array.isArray(cues) || !cues.length) return cues;
    const cache = loadSubViCache();
    let changed = false;
    const targets = [];
    for (const c of cues) {
      if (!c || !c.en || c.vi) continue;
      const key = c.en.trim().toLowerCase().slice(0, 140);
      if (cache[key]) {
        c.vi = cache[key];
        changed = true;
      } else if (targets.length < 30) {
        targets.push({ c, key });
      }
    }
    if (targets.length) {
      for (const item of targets.slice(0, 12)) {
        try {
          const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encodeURIComponent(item.c.en)}`;
          const r = await fetch(url);
          if (!r.ok) break;
          const data = await r.json();
          const vi = Array.isArray(data && data[0]) ? data[0].map(p => (p && p[0]) || '').join('').trim() : '';
          if (vi) {
            item.c.vi = vi;
            cache[item.key] = vi;
            changed = true;
          }
        } catch {
          break;
        }
      }
      if (changed) saveSubViCache(cache);
    }
    return cues;
  }

  function startIframeSubClockV23() {
    if (state.lsSubClockTimer) {
      clearInterval(state.lsSubClockTimer);
      state.lsSubClockTimer = null;
    }
    const sess = state.khophimSession;
    if (!sess) return;
    sess.iframeClockRunning = true;
    state.lsSubClockTimer = setInterval(() => {
      if (state.nav !== 'listening' || !state.khophimSession || !state.khophimSession.iframeClockRunning) {
        clearInterval(state.lsSubClockTimer);
        state.lsSubClockTimer = null;
        return;
      }
      const s = state.khophimSession;
      const end = Number(s.segEnd || ((s.segStart || 0) + (s.segDur || 600)));
      s.iframeClockSec = (Number(s.iframeClockSec || s.segStart || 0) + 0.25);
      if (s.iframeClockSec >= end) {
        if (s.segLoop) {
          s.iframeClockSec = Number(s.segStart || 0);
        } else {
          s.iframeClockSec = end;
          s.iframeClockRunning = false;
          clearInterval(state.lsSubClockTimer);
          state.lsSubClockTimer = null;
          if (typeof notify === 'function') notify(`✓ Hoàn thành đoạn ${Math.round((s.segDur || 600) / 60)} phút!`);
        }
      }
      updateLiveSubtitleOverlayV23(s.iframeClockSec);
    }, 250);
    updateLiveSubtitleOverlayV23(sess.iframeClockSec || sess.segStart || 0);
  }

  function toggleIframeSubClockV23() {
    const sess = state.khophimSession;
    if (!sess) return;
    const vEl = document.getElementById('ls-hls-video');
    if (vEl) {
      if (vEl.paused) vEl.play().catch(() => {});
      else vEl.pause();
      return;
    }
    if (sess.iframeClockRunning) {
      sess.iframeClockRunning = false;
      if (state.lsSubClockTimer) {
        clearInterval(state.lsSubClockTimer);
        state.lsSubClockTimer = null;
      }
    } else {
      startIframeSubClockV23();
    }
    const btn = document.getElementById('kp23-clock-btn');
    if (btn) btn.textContent = sess.iframeClockRunning ? '⏸ Tạm dừng phụ đề' : '▶ Chạy phụ đề';
  }

  function setMovieSegmentV23(startSec, durSec) {
    const sess = state.khophimSession;
    if (!sess) return;
    const st = Math.max(0, Number(startSec) || 0);
    const du = Math.max(300, Math.min(1800, Number(durSec) || Number(sess.segDur) || 600));
    sess.segStart = st;
    sess.segDur = du;
    sess.segEnd = st + du;
    sess.iframeClockSec = st;
    sess.lastActiveCueIdx = -1;

    const vEl = document.getElementById('ls-hls-video');
    if (vEl) {
      try {
        vEl.currentTime = st;
        vEl.play().catch(() => {});
      } catch {}
    }
    updateLiveSubtitleOverlayV23(st);
    const bar = document.getElementById('kp14-controls-bar');
    if (bar) {
      bar.querySelectorAll('button').forEach(b => {
        const oc = b.getAttribute('onclick') || '';
        const mDur = oc.match(/setMovieSegmentV23\([^,]+,\s*(\d+)\)/);
        if (mDur && /^\d+p$/.test(b.textContent.trim())) {
          const isAct = Number(mDur[1]) === du;
          b.className = `px-2 py-1 rounded-lg border font-extrabold cursor-pointer ${isAct ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-slate-800 border-slate-300 hover:border-sky-500'}`;
        }
        if (/^Đoạn \d+$/.test(b.textContent.trim())) {
          const ci = Number(b.textContent.trim().replace(/\D+/g, '')) - 1;
          const isAct = st === ci * du;
          b.className = `px-2 py-1 rounded-lg border font-bold cursor-pointer ${isAct ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'}`;
        }
      });
    }
    if (typeof notify === 'function') {
      notify(`✂️ Đã cắt đoạn ${Math.round(du / 60)} phút (${fmtCueClock(st)} → ${fmtCueClock(st + du)})`);
    }
  }

  function toggleSegmentLoopV23() {
    const sess = state.khophimSession;
    if (!sess) return;
    sess.segLoop = !sess.segLoop;
    const btn = document.getElementById('kp23-loop-btn');
    if (btn) {
      btn.textContent = sess.segLoop ? '🔁 Đang lặp đoạn' : '🔁 Lặp đoạn';
      btn.className = `px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${sess.segLoop ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-800 border-slate-300'}`;
    }
  }

  function nudgeSubtitleOffsetV23(deltaSec) {
    const sess = state.khophimSession;
    if (!sess) return;
    sess.subOffsetSec = Math.round(((Number(sess.subOffsetSec) || 0) + (Number(deltaSec) || 0)) * 10) / 10;
    sess.lastActiveCueIdx = -1;
    const vEl = document.getElementById('ls-hls-video');
    const cur = vEl ? vEl.currentTime : (sess.iframeClockSec || sess.segStart || 0);
    updateLiveSubtitleOverlayV23(cur);
    if (typeof notify === 'function') notify(`⏱ Đồng bộ phụ đề: ${sess.subOffsetSec >= 0 ? '+' : ''}${sess.subOffsetSec}s`);
  }

  async function loadLocalSubtitleFileV23(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const text = await file.text();
    const cues = parseSubtitleCuesV23(text);
    if (!cues.length) {
      if (typeof notify === 'function') notify('Không đọc được dòng phụ đề .SRT/.VTT hợp lệ.');
      return;
    }
    const vid = (state.listeningVideos || []).find(x => x.id === state.listeningId);
    if (vid) {
      vid.lines = cues;
      if (typeof render === 'function') render();
      updateLiveSubtitleOverlayV23((state.khophimSession && state.khophimSession.segStart) || 0);
      if (typeof notify === 'function') notify(`✓ Đã nạp ${cues.length} câu phụ đề — đang tự dịch tiếng Việt...`);
      await autoTranslateCuesViV23(cues);
      if (state.khophimSession) state.khophimSession.lastActiveCueIdx = -1;
      updateLiveSubtitleOverlayV23((state.khophimSession && state.khophimSession.segStart) || 0);
    }
  }

  function buildSafeIframeSrc(srv) {
    const rawEmbed = sanitizeExternalMediaUrl(srv && (srv.embed_url || srv.link_embed));
    if (rawEmbed) return rawEmbed;
    const rawM3u8 = sanitizeExternalMediaUrl(srv && (srv.stream_url || srv.link_m3u8));
    if (rawM3u8) return `https://player.phimapi.com/player/?url=${encodeURIComponent(rawM3u8)}`;
    return '';
  }

  function renderIframeFallbackInto(slot, srv) {
    destroyHlsInstanceOnly();
    const safeSrc = buildSafeIframeSrc(srv);
    if (!safeSrc) {
      const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || '').replace(/[<>&"']/g, ''));
      const curId = esc((typeof state !== 'undefined' && state.listeningId) || '');
      slot.innerHTML = `<div class="w-full h-full min-h-[220px] rounded-2xl bg-slate-950 text-white flex flex-col items-center justify-center gap-3 p-6 text-center border border-white/10">
        <div class="text-3xl">🎬</div>
        <div class="text-sm font-black">Không tìm thấy nguồn phát hợp lệ cho phim này</div>
        <div class="text-xs text-slate-300 max-w-sm">Hệ thống đã chặn phát nhầm sang phim khác. Hãy bấm tải lại hoặc chọn phim khác trong danh sách.</div>
        <button type="button" onclick="if(window.openKhophimMovieLesson)window.openKhophimMovieLesson('${curId}')" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer">🔄 Tải lại nguồn phim</button>
      </div>`;
      return;
    }
    slot.innerHTML = `<div class="relative w-full h-full"><iframe id="ls-khophim-iframe" src="${safeSrc}" class="w-full h-full border-0 rounded-2xl" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture"></iframe></div>`;
    const sess = state.khophimSession;
    updateLiveSubtitleOverlayV23((sess && (sess.iframeClockSec || sess.segStart)) || 0);
  }

  async function mountKhophimPlayerV23(srvOverride) {
    const slot = document.getElementById('ls-khophim-player-slot');
    if (!slot) return;
    const sess = state.khophimSession;
    const srv = srvOverride || (sess && sess.servers && sess.servers[sess.activeServerIdx]) || null;
    if (!srv) {
      renderIframeFallbackInto(slot, null);
      return;
    }

    const m3u8 = sanitizeExternalMediaUrl(srv.stream_url || srv.link_m3u8);
    if (!m3u8) {
      renderIframeFallbackInto(slot, srv);
      return;
    }

    // Kiểm tra khả năng truy cập luồng HLS (tự động chuyển sang Iframe nếu 404/geo-block)
    let hlsReachable = true;
    try {
      const probe = await fetch(m3u8, { method: 'GET' });
      if (!probe.ok) hlsReachable = false;
    } catch {
      hlsReachable = false;
    }

    const liveSlot = document.getElementById('ls-khophim-player-slot');
    if (!liveSlot) return;

    if (!hlsReachable) {
      renderIframeFallbackInto(liveSlot, srv);
      return;
    }

    destroyHlsInstanceOnly();
    liveSlot.innerHTML = `<div class="relative w-full h-full"><video id="ls-hls-video" controls playsinline class="w-full h-full object-contain rounded-2xl bg-slate-950"></video>${buildSubOverlayHtml()}</div>`;
    const videoEl = document.getElementById('ls-hls-video');
    if (!videoEl) return;

    const segStart = Number((sess && sess.segStart) || 0);
    const segDur = Number((sess && sess.segDur) || 600);
    const segEnd = Number((sess && sess.segEnd) || (segStart + segDur));
    updateLiveSubtitleOverlayV23(segStart);

    videoEl.addEventListener('loadedmetadata', () => {
      if (segStart > 0 && videoEl.duration > segStart) {
        try { videoEl.currentTime = segStart; } catch {}
      }
      updateLiveSubtitleOverlayV23(videoEl.currentTime || segStart);
    });

    videoEl.addEventListener('timeupdate', () => {
      const cur = videoEl.currentTime || 0;
      const s = state.khophimSession;
      const end = Number((s && s.segEnd) || segEnd);
      const start = Number((s && s.segStart) || segStart);
      if (end > start && cur >= end) {
        if (s && s.segLoop) {
          videoEl.currentTime = start;
        } else {
          videoEl.pause();
          if (typeof notify === 'function') notify(`✓ Hoàn thành đoạn ${Math.round((end - start) / 60)} phút!`);
        }
      }
      updateLiveSubtitleOverlayV23(cur);
    });

    videoEl.onerror = () => {
      const s = document.getElementById('ls-khophim-player-slot');
      if (s) renderIframeFallbackInto(s, srv);
    };

    if (window.Hls && typeof window.Hls.isSupported === 'function' && window.Hls.isSupported()) {
      const hls = new window.Hls({ enableWorker: false, lowLatencyMode: true });
      state.lsHlsInstance = hls;
      hls.on(window.Hls.Events.ERROR, (_ev, data) => {
        if (data && data.fatal) {
          const s = document.getElementById('ls-khophim-player-slot');
          if (s) renderIframeFallbackInto(s, srv);
        }
      });
      hls.loadSource(m3u8);
      hls.attachMedia(videoEl);
    } else if (videoEl.canPlayType && videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      videoEl.src = m3u8;
    } else {
      // Chromium Desktop không có Hls.js -> dự phòng sang Iframe hợp lệ nếu native video không decode HLS
      renderIframeFallbackInto(liveSlot, srv);
    }

    // Nạp phụ đề rời VTT/SRT nếu server cung cấp + tự dịch tiếng Việt & cache
    const subUrl = sanitizeExternalMediaUrl(srv.subtitle_url);
    if (subUrl && state.khophimSession) {
      try {
        const subRes = await fetch(subUrl);
        if (subRes.ok) {
          const cues = parseSubtitleCuesV23(await subRes.text());
          if (cues.length) {
            await autoTranslateCuesViV23(cues);
            const vidObj = (state.listeningVideos || []).find(x => x.id === state.listeningId);
            if (vidObj) {
              vidObj.lines = cues;
              if (typeof render === 'function') render();
            }
          }
        }
      } catch {}
    }
  }

  function findMovieRecord(idOrSlug) {
    const key = String(idOrSlug || '').trim().toLowerCase();
    const extraCatalog = Array.isArray(window.TAMN_MOVIE_SCENES_V14) ? window.TAMN_MOVIE_SCENES_V14 : [];
    const pool = [...KHOPHIM_CURATED_16_V23, ...extraCatalog, ...(state.khophimSearchResults || []), ...(state.listeningVideos || [])];
    return pool.find(m =>
      m && (
        String(m.id || '').toLowerCase() === key ||
        String(m.movieUuid || '').toLowerCase() === key ||
        String(m.khophimSlug || '').toLowerCase() === key ||
        String(m.slug || '').toLowerCase() === key ||
        String(m.title_en || '').toLowerCase() === key
      )
    ) || KHOPHIM_CURATED_16_V23[0];
  }

  async function openKhophimMovieLesson(idOrSlug) {
    const movie = findMovieRecord(idOrSlug);
    if (!movie) return;
    if (!Array.isArray(state.listeningVideos)) state.listeningVideos = [];
    if (!state.listeningVideos.some(v => v.id === movie.id)) {
      state.listeningVideos.unshift(movie);
    }
    state.listeningId = movie.id;
    state.listeningView = 'practice';
    state.listeningMode = state.listeningMode || 'dictation';
    state.listeningLineIdx = 0;
    state.listeningHideVideo = false;
    state.dictationInput = '';
    state.dictationResult = null;
    state.pronResult = null;

    const loaded = await fetchEpisodesAndStreams(
      movie.movieUuid || movie.id,
      movie.khophimSlug || movie.slug,
      movie.title_en || movie.origin_name || '',
      movie.year || 0
    );
    state.khophimSession = {
      movieId: movie.id,
      movieUuid: movie.movieUuid || movie.id,
      slug: movie.khophimSlug || movie.slug,
      title: movie.title_en || movie.title,
      episodes: loaded.episodes,
      servers: loaded.servers,
      activeEpisodeSlug: loaded.activeEpisodeSlug,
      activeServerIdx: 0,
      segStart: 0,
      segDur: 600,
      segEnd: 600,
      segLoop: false,
      subOffsetSec: 0,
      iframeClockSec: 0,
      iframeClockRunning: false,
      lastActiveCueIdx: -1
    };

    if (typeof render === 'function') render();
    await mountKhophimPlayerV23(loaded.activeServer);
  }

  async function openMovieShadowingV23(idOrSlug) {
    state.listeningMode = 'pronunciation';
    state.nav = 'listening';
    await openKhophimMovieLesson(idOrSlug);
  }

  async function selectKhophimEpisode(epSlug) {
    const sess = state.khophimSession;
    if (!sess) return;
    const ep = (sess.episodes || []).find(e => e.slug === epSlug) || sess.episodes[0];
    if (!ep) return;
    sess.activeEpisodeSlug = ep.slug;
    sess.servers = rankServers(ep.servers || []);
    sess.activeServerIdx = 0;
    sess.segStart = 0;
    sess.segEnd = sess.segDur || 600;
    sess.iframeClockSec = 0;
    sess.lastActiveCueIdx = -1;
    if (typeof render === 'function') render();
    await mountKhophimPlayerV23(sess.servers[0]);
  }

  async function selectKhophimServer(idx) {
    const sess = state.khophimSession;
    if (!sess || !Array.isArray(sess.servers)) return;
    const safeIdx = Math.max(0, Math.min(sess.servers.length - 1, Number(idx) || 0));
    sess.activeServerIdx = safeIdx;
    if (typeof render === 'function') render();
    await mountKhophimPlayerV23(sess.servers[safeIdx]);
  }

  function skipKhophimIntro() {
    const vid = (state.listeningVideos || []).find(x => x.id === state.listeningId);
    const skipSec = Number((vid && vid.introSkipSec) || 35);
    const vEl = document.getElementById('ls-hls-video');
    if (vEl && typeof vEl.currentTime === 'number') {
      try {
        vEl.currentTime = skipSec;
        vEl.play().catch(() => {});
      } catch {}
    }
    if (state.khophimSession) {
      state.khophimSession.skippedIntro = true;
      state.khophimSession.iframeClockSec = skipSec;
    }
    updateLiveSubtitleOverlayV23(skipSec);
    if (typeof window.selectListeningLine === 'function') {
      window.selectListeningLine(0, false);
    }
    if (typeof notify === 'function') {
      notify(`⏩ Đã bỏ qua phần giới thiệu (${skipSec}s) — vào thẳng lời thoại tiếng Anh!`);
    }
  }

  async function searchKhophimUiV23(ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const inp = document.getElementById('kp-search-inp');
    const q = (inp ? inp.value : state.khophimSearchQuery || '').trim();
    state.khophimSearchQuery = q;
    state.khophimSearching = true;
    if (typeof render === 'function') render();
    try {
      const results = await searchMovies(q);
      state.khophimSearchResults = Array.isArray(results) ? results : [];
    } finally {
      state.khophimSearching = false;
      if (typeof render === 'function') render();
    }
  }

  const api = {
    SUPABASE_URL,
    PHIMAPI_BASE,
    CURATED_16_MOVIES: KHOPHIM_CURATED_16_V23,
    resolveKhophimPosterUrl,
    parseSubtitleCuesV23,
    rankServers,
    searchMovies,
    searchKhophim: searchMovies,
    search: searchMovies,
    fetchEpisodesAndStreams,
    getMovieStreams: fetchEpisodesAndStreams,
    loadMoviePlayback: fetchEpisodesAndStreams,
    fetchEpisodes: fetchEpisodesAndStreams,
    openKhophimMovieLesson,
    openMovieShadowingV23,
    selectKhophimEpisode,
    selectKhophimServer,
    skipKhophimIntro,
    mountKhophimPlayerV23,
    searchKhophimUiV23,
    setMovieSegmentV23,
    toggleSegmentLoopV23,
    nudgeSubtitleOffsetV23,
    toggleIframeSubClockV23,
    loadLocalSubtitleFileV23,
    updateLiveSubtitleOverlayV23,
    isVideoSubOverlayEnabledV25: isVideoSubOverlayEnabled,
    toggleVideoSubOverlayV25,
    autoTranslateCuesViV23
  };

  window.KHOPHIM_CURATED_16_V23 = KHOPHIM_CURATED_16_V23;
  window.TamnKhophim = api;
  window.resolveKhophimPosterUrl = resolveKhophimPosterUrl;
  window.parseSubtitleCuesV23 = parseSubtitleCuesV23;
  window.openKhophimMovieLesson = openKhophimMovieLesson;
  window.openMovieShadowingV23 = openMovieShadowingV23;
  window.selectKhophimEpisode = selectKhophimEpisode;
  window.selectKhophimServer = selectKhophimServer;
  window.skipKhophimIntro = skipKhophimIntro;
  window.mountKhophimPlayerV23 = mountKhophimPlayerV23;
  window.searchKhophimUiV23 = searchKhophimUiV23;
  window.setMovieSegmentV23 = setMovieSegmentV23;
  window.toggleSegmentLoopV23 = toggleSegmentLoopV23;
  window.nudgeSubtitleOffsetV23 = nudgeSubtitleOffsetV23;
  window.toggleIframeSubClockV23 = toggleIframeSubClockV23;
  window.loadLocalSubtitleFileV23 = loadLocalSubtitleFileV23;
  window.updateLiveSubtitleOverlayV23 = updateLiveSubtitleOverlayV23;
  window.isVideoSubOverlayEnabledV25 = isVideoSubOverlayEnabled;
  window.toggleVideoSubOverlayV25 = toggleVideoSubOverlayV25;
})();
