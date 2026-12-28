/* ============================================================================
 * TIẾNG ANH MỖI NGÀY v25.0 — GIAO DIỆN DU LỊCH 14 CHỦ ĐỀ (VIỆT NAM & PHƯƠNG TÂY)
 * - Bé Hà Mã Bò Sữa tự động thay 14 bộ trang phục SVG theo chủ đề / sự kiện.
 * - Sân khấu tương tác linh vật + máy bay bay ngang trên Trang Chủ (EN–VI + âm thanh).
 * - Admin chọn 1 chạm -> đồng bộ toàn bộ thiết bị qua Cloud + Ntfy SSE realtime.
 * ========================================================================== */
(function () {
  'use strict';

  var STORAGE_KEY = 'tamn_global_season_theme_v24';
  var PARTICLES_OFF_KEY = 'tamn_season_particles_off_v25';
  var _defaultCrestText = null;
  var _activeActorIdx = 0;

  function isSeasonParticlesMuted() {
    try { return localStorage.getItem(PARTICLES_OFF_KEY) === '1'; } catch (e) { return false; }
  }
  function applyParticlesPref() {
    var muted = isSeasonParticlesMuted();
    document.documentElement.setAttribute('data-season-fx', muted ? 'off' : 'on');
    var btn = document.getElementById('tamn-fx-toggle-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', muted ? 'false' : 'true');
      btn.textContent = muted ? '🚫 Hạt rơi: Tắt' : '❄️ Hạt rơi: Bật';
    }
    return muted;
  }

  var SEASONAL_THEMES_V24 = [
    {
      id: 'default', group: 'default', name: 'Hàng Không Chuẩn', shortName: 'Mặc định',
      flightCode: 'VN-01', travelRoute: 'HAN ✈️ SGN • SKY PASS',
      costumeLabel: 'Cơ trưởng Hàng không',
      tagline: 'Tầng bình lưu xanh trong & mây trắng chuẩn hàng không.',
      greeting: 'Chào mừng bạn lên chuyến bay học tập Tiếng Anh Mỗi Ngày!',
      icon: '✈️', icons: ['✈️', '☁️', '🧳', '🛂', '🧭', '🌍'],
      burstGlyphs: ['✈️', '☁️', '🛂', '🧳', '🌍', '⭐', '🧭', '🎫'],
      fxKind: 'none', fxLabel: 'Mây bay chuẩn', particles: [], cornerIcons: [],
      swatch: 'linear-gradient(135deg, #0A1A2F 0%, #0064E0 60%, #38BDF8 100%)',
      companions: [
        { name: 'Cơ trưởng Hà Mã', role: 'Trưởng chuyến', isHippo: true, enLine: 'Welcome aboard! Ready for takeoff to Band 8.0?', viLine: 'Chào mừng lên máy bay! Sẵn sàng cất cánh tới Band 8.0 chưa?', fx: ['✈️', '☁️', '⭐', '🎫'] },
        { name: 'Phi công Chim Én', role: 'Dẫn đường', emoji: '🕊️', enLine: 'Fasten your seatbelt and learn 10 new words today!', viLine: 'Thắt dây an toàn và chinh phục 10 từ mới hôm nay nhé!', fx: ['🕊️', '☁️', '🧭', '✨'] },
        { name: 'Hành lý Thông minh', role: 'Trợ thủ từ vựng', emoji: '🧳', enLine: 'Pack your vocabulary before the next exam gate!', viLine: 'Chuẩn bị hành trang từ vựng trước giờ vào phòng thi!', fx: ['🧳', '🛂', '🌍', '✨'] }
      ]
    },
    {
      id: 'spring', group: 'season', name: 'Mùa Xuân Du Xuân', shortName: 'Xuân',
      flightCode: '🌸 SPR-26', travelRoute: 'SGN ✈️ NRT • DU XUÂN',
      costumeLabel: 'Vòng hoa anh đào du xuân',
      tagline: 'Cánh hoa anh đào & đào phai rơi nhẹ cùng gió xuân.',
      greeting: 'Du xuân ngàn hoa — Khởi đầu hành trình tiếng Anh rực rỡ!',
      icon: '🌸', icons: ['🌸', '🌷', '🦋', '✈️', '🧳', '🍵'],
      burstGlyphs: ['🌸', '🌺', '🌷', '🦋', '✈️', '✨', '🌿', '🎫'],
      fxKind: 'fall', fxLabel: 'Hoa đào & bướm rơi', particles: ['🌸', '🌺', '🌸', '🌷', '🦋', '🍃'], cornerIcons: ['🌸', '🦋'],
      swatch: 'linear-gradient(135deg, #4C0D26 0%, #BE123C 58%, #FDA4AF 100%)',
      companions: [
        { name: 'Hà Mã Du Xuân', role: 'Vòng hoa đào', isHippo: true, enLine: 'Spring is in the air — time to bloom your English!', viLine: 'Mùa xuân tràn ngập — lúc để tiếng Anh của bạn nở rộ!', fx: ['🌸', '🌺', '✨', '🦋'] },
        { name: 'Bướm Xuân Tokyo', role: 'Bạn đồng hành', emoji: '🦋', enLine: 'Every blossom starts from one small seed.', viLine: 'Mỗi bông hoa đều lớn lên từ một hạt giống nhỏ.', fx: ['🦋', '🌷', '🌸', '✨'] },
        { name: 'Mèo May Mắn', role: 'Sứ giả Kyoto', emoji: '🐱', enLine: 'Let us explore cherry blossom festivals together!', viLine: 'Cùng bay khám phá lễ hội hoa anh đào nhé!', fx: ['🐱', '🌸', '🍵', '✈️'] }
      ]
    },
    {
      id: 'summer', group: 'season', name: 'Mùa Hè Biển Xanh', shortName: 'Hè',
      flightCode: '🏖️ SUM-26', travelRoute: 'HAN ✈️ DAD • BIỂN XANH',
      costumeLabel: 'Mũ cói & Kính râm biển',
      tagline: 'Nắng vàng nhiệt đới, sóng biển ngọc & đảo xa vẫy gọi.',
      greeting: 'Bay ra biển lớn — Tự tin giao tiếp quốc tế suốt mùa hè!',
      icon: '🏖️', icons: ['🏖️', '☀️', '🌊', '🌴', '⛵', '✈️'],
      burstGlyphs: ['🏖️', '☀️', '🌊', '🐚', '🌴', '⛵', '✈️', '😎'],
      fxKind: 'fall', fxLabel: 'Nắng hạ & sóng biển', particles: ['☀️', '🐚', '🌊', '🌴', '✨', '🕊️'], cornerIcons: ['🌴', '☀️'],
      swatch: 'linear-gradient(135deg, #082433 0%, #0E7490 58%, #22D3EE 100%)',
      companions: [
        { name: 'Hà Mã Đi Biển', role: 'Mũ cói kính râm', isHippo: true, enLine: 'Catch the waves and practice speaking like a traveler!', viLine: 'Đón sóng biển xanh và luyện nói tự tin như phượt thủ!', fx: ['🏖️', '🌊', '☀️', '✨'] },
        { name: 'Cua Đỏ Nhiệt Đới', role: 'Hướng dẫn viên', emoji: '🦀', enLine: 'No sunburn today, only hot vocabulary streaks!', viLine: 'Hôm nay không sợ cháy nắng, chỉ cháy chuỗi Streak từ vựng!', fx: ['🦀', '🐚', '🌊', '🔥'] },
        { name: 'Cá Heo Lướt Sóng', role: 'Đội trưởng biển', emoji: '🐬', enLine: 'Dive into movies to sharpen your listening skill.', viLine: 'Lặn vào rạp phim song ngữ để luyện tai nghe cực bén.', fx: ['🐬', '🌊', '⛵', '✨'] }
      ]
    },
    {
      id: 'autumn', group: 'season', name: 'Mùa Thu Lá Vàng', shortName: 'Thu',
      flightCode: '🍁 AUT-26', travelRoute: 'SGN ✈️ ICN • LÁ VÀNG',
      costumeLabel: 'Mũ beret & Khăn choàng thu',
      tagline: 'Lá phong hổ phách bay chầm chậm giữa trời thu ấm áp.',
      greeting: 'Mùa thu lá bay — Luyện nghe đọc chill như dạo phố Seoul!',
      icon: '🍁', icons: ['🍁', '🍂', '🎈', '☕', '📷', '✈️'],
      burstGlyphs: ['🍁', '🍂', '🎈', '☕', '✨', '🧭', '✈️', '🧣'],
      fxKind: 'fall', fxLabel: 'Lá phong rơi nhẹ', particles: ['🍁', '🍂', '🍁', '🍃', '🎈', '✨'], cornerIcons: ['🍁', '🎈'],
      swatch: 'linear-gradient(135deg, #2B1406 0%, #B45309 58%, #FBBF24 100%)',
      companions: [
        { name: 'Hà Mã Mùa Thu', role: 'Beret & Khăn len', isHippo: true, enLine: 'Grab a warm coffee and review your flashcards.', viLine: 'Cầm ly cà phê ấm và ôn nhanh bộ thẻ từ vựng nhé.', fx: ['🍁', '🍂', '☕', '✨'] },
        { name: 'Cáo Rừng Lá Đỏ', role: 'Bạn du lịch', emoji: '🦊', enLine: 'Autumn leaves fall, but your score keeps rising!', viLine: 'Lá thu rơi xuống, còn điểm thi của bạn cứ tăng vút!', fx: ['🦊', '🍁', '🍂', '📈'] },
        { name: 'Khinh Khí Cầu', role: 'Cappadocia', emoji: '🎈', enLine: 'Float above the golden valley with new idioms.', viLine: 'Bay trên thung lũng vàng cùng các thành ngữ hay.', fx: ['🎈', '✨', '📷', '✈️'] }
      ]
    },
    {
      id: 'winter', group: 'season', name: 'Mùa Đông Tuyết Trắng', shortName: 'Đông',
      flightCode: '❄️ WIN-26', travelRoute: 'HAN ✈️ ZRH • TUYẾT TRẮNG',
      costumeLabel: 'Mũ len & Quả bông Alps',
      tagline: 'Tuyết rơi dịu mắt, bầu trời băng xanh thanh lịch vùng Alps.',
      greeting: 'Mùa đông ấm áp — Giữ vững chuỗi Streak mỗi ngày trên đỉnh Alps!',
      icon: '❄️', icons: ['❄️', '⛄', '🏔️', '🎿', '☕', '✈️'],
      burstGlyphs: ['❄️', '⛄', '🏔️', '✨', '💙', '☕', '✈️', '🧊'],
      fxKind: 'fall', fxLabel: 'Bông tuyết rơi chậm', particles: ['❄️', '❅', '❄️', '✨', '❆', '☃️'], cornerIcons: ['❄️', '🏔️'],
      swatch: 'linear-gradient(135deg, #081C30 0%, #0369A1 58%, #BAE6FD 100%)',
      companions: [
        { name: 'Hà Mã Mùa Đông', role: 'Mũ len bông', isHippo: true, enLine: 'Stay cozy indoors and conquer one grammar unit!', viLine: 'Giữ ấm trong nhà và chinh phục trọn một bài ngữ pháp!', fx: ['❄️', '☕', '✨', '💙'] },
        { name: 'Người Tuyết Alps', role: 'Thủ thành tuyết', emoji: '⛄', enLine: 'Freeze your excuses and keep your streak alive.', viLine: 'Đóng băng sự lười biếng để giữ vững chuỗi học!', fx: ['⛄', '❄️', '🧊', '✨'] },
        { name: 'Chim Cánh Cụt', role: 'Khám phá Bắc Cực', emoji: '🐧', enLine: 'Step by step, even penguins reach great goals.', viLine: 'Từng bước nhỏ mỗi ngày đều đưa bạn tới đích lớn.', fx: ['🐧', '🏔️', '❄️', '✨'] }
      ]
    },
    {
      id: 'tet', group: 'vn', name: 'Tết Nguyên Đán Du Xuân', shortName: 'Tết VN',
      flightCode: '🧧 TET-26', travelRoute: 'SGN ✈️ HAN • ĐOÀN VIÊN',
      costumeLabel: 'Khăn đóng & Cổ áo dài Tết',
      tagline: 'Lì xì đỏ, hoa mai hoa đào & pháo hoa vàng khai xuân Việt.',
      greeting: 'Chúc Mừng Năm Mới — An Khang Thịnh Vượng • Chinh phục Band 8.0!',
      icon: '🧧', icons: ['🧧', '🏮', '🎆', '🌼', '🌸', '✈️'],
      burstGlyphs: ['🧧', '🎆', '🌼', '🌸', '🏮', '💰', '✨', '🎉'],
      fxKind: 'fall', fxLabel: 'Hoa mai, lì xì & pháo', particles: ['🧧', '🌼', '🌸', '✨', '🏮', '🎆'], cornerIcons: ['🏮', '🧧'],
      swatch: 'linear-gradient(135deg, #3B0707 0%, #B91C1C 58%, #FACC15 100%)',
      companions: [
        { name: 'Hà Mã Áo Dài', role: 'Khăn đóng đỏ', isHippo: true, enLine: 'Happy Lunar New Year! Wishing you a Band 8.0 year!', viLine: 'Chúc Mừng Năm Mới! Chúc bạn năm nay rinh IELTS 8.0!', fx: ['🧧', '🌼', '🎆', '✨'] },
        { name: 'Lân Đỏ Tài Lộc', role: 'Múa lân khai xuân', emoji: '🦁', enLine: 'Open a lucky envelope full of golden idioms!', viLine: 'Mở bao lì xì đỏ chứa đầy thành ngữ vàng may mắn!', fx: ['🦁', '🏮', '💰', '🎉'] },
        { name: 'Rồng Vàng Thịnh Vượng', role: 'Sứ giả Việt Nam', emoji: '🐉', enLine: 'Soar high like a golden dragon in your exams!', viLine: 'Bay cao như rồng vàng trong mọi kỳ thi năm mới!', fx: ['🐉', '🎆', '⭐', '🧧'] }
      ]
    },
    {
      id: 'midautumn', group: 'vn', name: 'Trung Thu Trăng Rằm', shortName: 'Trung Thu',
      flightCode: '🏮 MOON-26', travelRoute: 'HAN ✈️ DAD • PHỐ ĐÈN',
      costumeLabel: 'Băng đô Trăng Rằm & Đèn lồng',
      tagline: 'Đèn lồng hoa đăng bay lên trời đêm cùng vầng trăng vàng.',
      greeting: 'Đêm Hội Trăng Rằm — Thắp sáng ước mơ dưới ánh đèn lồng!',
      icon: '🏮', icons: ['🏮', '🌕', '🐇', '🥮', '⭐', '✈️'],
      burstGlyphs: ['🏮', '🌕', '⭐', '🥮', '🐇', '✨', '🪔', '✈️'],
      fxKind: 'up', fxLabel: 'Đèn lồng bay lên cao', particles: ['🏮', '✨', '🌕', '⭐', '🪔', '✨'], cornerIcons: ['🏮', '🌕'],
      swatch: 'linear-gradient(135deg, #0B1A33 0%, #1E3A5F 52%, #F59E0B 100%)',
      companions: [
        { name: 'Hà Mã Phá Cỗ', role: 'Băng đô trăng', isHippo: true, enLine: 'Release a glowing lantern for every goal you set!', viLine: 'Thả một chiếc đèn lồng sáng cho mỗi mục tiêu của bạn!', fx: ['🏮', '🌕', '✨', '⭐'] },
        { name: 'Thỏ Ngọc Cung Trăng', role: 'Người kể chuyện', emoji: '🐇', enLine: 'Under the full moon, stories make words stick!', viLine: 'Dưới ánh trăng rằm, học qua câu chuyện nhớ cực lâu!', fx: ['🐇', '🌕', '🥮', '✨'] },
        { name: 'Chú Cuội Đèn Sao', role: 'Rước đèn Hội An', emoji: '🪔', enLine: 'Follow the lanterns through ancient streets tonight.', viLine: 'Cùng rước đèn qua phố cổ Hội An lung linh tối nay.', fx: ['🪔', '🏮', '⭐', '✈️'] }
      ]
    },
    {
      id: 'national', group: 'vn', name: 'Lễ Lớn & Quốc Khánh', shortName: 'Quốc Khánh',
      flightCode: '🇻🇳 VN-0209', travelRoute: 'HAN ✈️ HUE • TỰ HÀO',
      costumeLabel: 'Băng đô Cờ Đỏ Sao Vàng',
      tagline: 'Cờ đỏ sao vàng, pháo hoa lễ hội & hành trình xuyên Việt.',
      greeting: 'Chào Mừng Đại Lễ — Tự tin đưa tiếng Anh Việt vươn tầm thế giới!',
      icon: '🇻🇳', icons: ['🇻🇳', '⭐', '🎆', '🎉', '🏛️', '✈️'],
      burstGlyphs: ['🇻🇳', '⭐', '🎆', '🎉', '✨', '🏆', '✈️', '🎊'],
      fxKind: 'up', fxLabel: 'Sao vàng & pháo hoa bay', particles: ['⭐', '✨', '🎆', '🎊', '🇻🇳', '⭐'], cornerIcons: ['🇻🇳', '⭐'],
      swatch: 'linear-gradient(135deg, #450A0A 0%, #B91C1C 62%, #FACC15 100%)',
      companions: [
        { name: 'Hà Mã Tự Hào', role: 'Sao vàng trên trán', isHippo: true, enLine: 'Proud to fly our voice to the whole world!', viLine: 'Tự hào mang tiếng nói Việt Nam bay khắp năm châu!', fx: ['🇻🇳', '⭐', '🎆', '✨'] },
        { name: 'Chim Lạc Trống Đồng', role: 'Hồn thiêng đất Việt', emoji: '🦅', enLine: 'Strong wings grow from daily discipline.', viLine: 'Đôi cánh mạnh mẽ được rèn từ kỷ luật mỗi ngày.', fx: ['🦅', '⭐', '🏛️', '✨'] },
        { name: 'Pháo Hoa Ba Đình', role: 'Kỷ niệm đại lễ', emoji: '🎆', enLine: 'Celebrate every milestone on your learning flight.', viLine: 'Ăn mừng từng cột mốc trong chuyến bay học tập của bạn.', fx: ['🎆', '🎊', '⭐', '🏆'] }
      ]
    },
    {
      id: 'hungkings', group: 'vn', name: 'Giỗ Tổ Hùng Vương', shortName: 'Hùng Vương',
      flightCode: '🏯 HV-1003', travelRoute: 'SGN ✈️ VII • ĐẤT TỔ',
      costumeLabel: 'Nón lá Việt họa tiết vàng',
      tagline: 'Âm hưởng đất Tổ, nón lá truyền thống & màu đất nung ấm áp.',
      greeting: 'Uống nước nhớ nguồn — Kiên trì vun đắp nền tảng kiến thức vững bền!',
      icon: '🏯', icons: ['🏯', '🪘', '🌿', '🇻🇳', '🌾', '✈️'],
      burstGlyphs: ['🏯', '🌿', '🌾', '⭐', '🇻🇳', '✨', '🪘', '✈️'],
      fxKind: 'up', fxLabel: 'Lá trúc & ánh vàng bay', particles: ['🌾', '✨', '🌿', '⭐', '🏯', '✨'], cornerIcons: ['🏯', '🌾'],
      swatch: 'linear-gradient(135deg, #2A1205 0%, #9A3412 58%, #F59E0B 100%)',
      companions: [
        { name: 'Hà Mã Nón Lá', role: 'Hành trình Đất Tổ', isHippo: true, enLine: 'Remember our roots while reaching global horizons!', viLine: 'Nhớ về cội nguồn trong hành trình vươn ra thế giới!', fx: ['🏯', '🌾', '✨', '⭐'] },
        { name: 'Trống Đồng Lạc Việt', role: 'Nhịp trống nguồn cội', emoji: '🪘', enLine: 'Keep a steady study rhythm every single day.', viLine: 'Giữ nhịp học đều đặn mỗi ngày như tiếng trống đồng.', fx: ['🪘', '✨', '🌾', '🇻🇳'] },
        { name: 'Chim Hạc Bay Cao', role: 'Dẫn lối tri thức', emoji: '🦢', enLine: 'Great heritage inspires bold future dreams.', viLine: 'Di sản lớn lao truyền cảm hứng cho ước mơ bay xa.', fx: ['🦢', '🌿', '⭐', '✈️'] }
      ]
    },
    {
      id: 'teachersday', group: 'vn', name: 'Nhà Giáo Việt Nam 20/11', shortName: '20/11',
      flightCode: '💐 EDU-2011', travelRoute: 'SGN ✈️ HPH • TRI ÂN',
      costumeLabel: 'Mũ cử nhân tri thức',
      tagline: 'Tông xanh ngọc thanh lịch, hoa tri ân & cuốn sách mở lối.',
      greeting: 'Chúc Mừng Ngày Nhà Giáo 20/11 — Tri ân những người lái đò tri thức!',
      icon: '💐', icons: ['💐', '🎓', '📚', '✒️', '🌟', '✈️'],
      burstGlyphs: ['💐', '🎓', '📚', '✨', '🌟', '✒️', '💚', '✈️'],
      fxKind: 'fall', fxLabel: 'Hoa tươi & ánh sao rơi', particles: ['💐', '🌸', '✨', '📚', '🌟', '🍃'], cornerIcons: ['🎓', '💐'],
      swatch: 'linear-gradient(135deg, #062422 0%, #0F766E 58%, #5EEAD4 100%)',
      companions: [
        { name: 'Hà Mã Cử Nhân', role: 'Mũ tốt nghiệp', isHippo: true, enLine: 'Thank you, teachers, for lighting the way!', viLine: 'Tri ân thầy cô đã thắp sáng con đường tri thức!', fx: ['🎓', '💐', '✨', '📚'] },
        { name: 'Cú Mèo Thông Thái', role: 'Thư viện trưởng', emoji: '🦉', enLine: 'Read deeply and ask curious questions today.', viLine: 'Đọc sâu hiểu kỹ và luôn giữ tinh thần ham học hỏi.', fx: ['🦉', '📚', '✒️', '✨'] },
        { name: 'Bó Hoa Tri Ân', role: 'Lời chúc 20/11', emoji: '💐', enLine: 'Knowledge is the finest gift that grows when shared.', viLine: 'Tri thức là món quà đẹp nhất càng sẻ chia càng lớn.', fx: ['💐', '🌟', '✨', '💚'] }
      ]
    },
    {
      id: 'christmas', group: 'west', name: 'Giáng Sinh Bắc Cực (Noel)', shortName: 'Noel',
      flightCode: '🎄 NOEL-26', travelRoute: 'SGN ✈️ HEL • BẮC CỰC',
      costumeLabel: 'Mũ Ông Già Noel bông trắng',
      tagline: 'Tuyết rơi đêm Noel, cây thông xanh, quà đỏ & cỗ xe tuần lộc.',
      greeting: 'Giáng Sinh An Lành — Mở quà kiến thức & bay tới Làng Ông Già Tuyết!',
      icon: '🎄', icons: ['🎄', '🎅', '🎁', '🔔', '🦌', '❄️'],
      burstGlyphs: ['🎄', '🎁', '🎅', '🔔', '❄️', '⭐', '🦌', '✨'],
      fxKind: 'fall', fxLabel: 'Tuyết, chuông & quà Noel', particles: ['❄️', '🎄', '🎁', '🔔', '⭐', '❄️'], cornerIcons: ['🎄', '🎁'],
      swatch: 'linear-gradient(135deg, #06241B 0%, #15803D 58%, #DC2626 100%)',
      companions: [
        { name: 'Hà Mã Noel', role: 'Mũ Ông Già Tuyết', isHippo: true, enLine: 'Merry Christmas! Unwrap a new English phrase!', viLine: 'Giáng Sinh An Lành! Mở ngay món quà từ vựng mới!', fx: ['🎄', '🎁', '❄️', '⭐'] },
        { name: 'Tuần Lộc Rudolph', role: 'Phi công xe trượt', emoji: '🦌', enLine: 'Follow the red nose straight to the top rank!', viLine: 'Theo chân tuần lộc bay thẳng lên bảng xếp hạng Top!', fx: ['🦌', '🔔', '❄️', '✨'] },
        { name: 'Ông Già Tuyết', role: 'Quà học bổng', emoji: '🎅', enLine: 'Ho ho ho! Hard workers get Ultra gifts!', viLine: 'Ho ho ho! Học viên chăm chỉ luôn có phần thưởng lớn!', fx: ['🎅', '🎁', '🎄', '🎉'] }
      ]
    },
    {
      id: 'halloween', group: 'west', name: 'Halloween Huyền Bí', shortName: 'Halloween',
      flightCode: '🎃 HAL-3110', travelRoute: 'HAN ✈️ DUB • BÍ NGÔ',
      costumeLabel: 'Mũ phù thủy cam bí ngô',
      tagline: 'Đêm đèn bí ngô cam ấm trên nền xanh đêm than (không chói tím).',
      greeting: 'Trick or Treat — Đánh bại bài thi thử không sợ câu hỏi hóc búa!',
      icon: '🎃', icons: ['🎃', '🦇', '🕯️', '🦉', '🍬', '✈️'],
      burstGlyphs: ['🎃', '🦇', '🕯️', '🍬', '⭐', '✨', '🦉', '✈️'],
      fxKind: 'fall', fxLabel: 'Bí ngô, dơi & kẹo rơi', particles: ['🎃', '🦇', '✨', '🍬', '🕯️', '🍂'], cornerIcons: ['🎃', '🦇'],
      swatch: 'linear-gradient(135deg, #0A161D 0%, #1C2D36 48%, #C2410C 100%)',
      companions: [
        { name: 'Hà Mã Phù Thủy', role: 'Mũ bí ngô cam', isHippo: true, enLine: 'Trick or treat! Give me five new idioms to eat!', viLine: 'Cho kẹo hay bị ghẹo! Mau thưởng 5 thành ngữ mới đi!', fx: ['🎃', '🍬', '✨', '🦇'] },
        { name: 'Dơi Nhỏ Đêm Trăng', role: 'Trinh sát Dublin', emoji: '🦇', enLine: 'Even spooky essays are easy with a clear outline.', viLine: 'Đề bài khó mấy có dàn ý rõ ràng cũng vượt qua ngon ơ!', fx: ['🦇', '🕯️', '✨', '🎃'] },
        { name: 'Mèo Đen May Mắn', role: 'Người gác cổng', emoji: '🐈‍⬛', enLine: 'Stay sharp tonight — bonus coins await explorers!', viLine: 'Giữ tinh thần sắc bén — phần thưởng đang chờ bạn!', fx: ['🐈‍⬛', '🍬', '⭐', '✨'] }
      ]
    },
    {
      id: 'valentine', group: 'west', name: 'Valentine Paris Lãng Mạn', shortName: 'Valentine',
      flightCode: '💝 VAL-1402', travelRoute: 'SGN ✈️ CDG • PARIS',
      costumeLabel: 'Mũ beret đỏ thắm Paris',
      tagline: 'Sắc đỏ rượu vang sang trọng, tháp Eiffel & hoa hồng bay.',
      greeting: 'Mùa yêu thương — Nuôi dưỡng đam mê tiếng Anh mỗi ngày tại Paris!',
      icon: '💝', icons: ['💝', '🌹', '🗼', '💌', '☕', '✈️'],
      burstGlyphs: ['💝', '🌹', '🗼', '💌', '✨', '❤️', '☕', '✈️'],
      fxKind: 'fall', fxLabel: 'Hoa hồng & trái tim rơi', particles: ['🌹', '💝', '✨', '💌', '❤️', '🌸'], cornerIcons: ['🌹', '🗼'],
      swatch: 'linear-gradient(135deg, #2E0916 0%, #9F1239 58%, #FB7185 100%)',
      companions: [
        { name: 'Hà Mã Paris', role: 'Mũ beret đỏ', isHippo: true, enLine: 'Fall in love with learning a little every day!', viLine: 'Hãy yêu việc học mỗi ngày một chút như dạo phố Paris!', fx: ['💝', '🌹', '✨', '🗼'] },
        { name: 'Thư Tình Song Ngữ', role: 'Bưu thiếp Pháp', emoji: '💌', enLine: 'Write one kind sentence in English to a friend.', viLine: 'Thử viết một câu chúc tiếng Anh gửi người bạn quý nhé.', fx: ['💌', '🌹', '❤️', '✨'] },
        { name: 'Tháp Eiffel Đêm', role: 'Biểu tượng châu Âu', emoji: '🗼', enLine: 'Big dreams glow brightest when you practice daily.', viLine: 'Ước mơ lớn sáng nhất khi bạn kiên trì mỗi ngày.', fx: ['🗼', '✨', '☕', '✈️'] }
      ]
    },
    {
      id: 'newyear', group: 'west', name: 'Countdown Năm Mới Quốc Tế', shortName: 'Năm Mới',
      flightCode: '🎆 NY-2027', travelRoute: 'HAN ✈️ SYD • COUNTDOWN',
      costumeLabel: 'Vương miện & Kính tiệc 2027',
      tagline: 'Bầu trời xanh đêm Sydney, pháo hoa vàng & khởi đầu bứt phá.',
      greeting: 'Happy New Year 2027 — Đặt mục tiêu mới, bứt phá mọi giới hạn!',
      icon: '🎆', icons: ['🎆', '🥂', '🎉', '⏰', '🌟', '✈️'],
      burstGlyphs: ['🎆', '🎉', '🌟', '✨', '🥂', '🎊', '⏰', '✈️'],
      fxKind: 'up', fxLabel: 'Pháo hoa & sao vàng bay', particles: ['🎆', '✨', '🌟', '🎉', '🎊', '⭐'], cornerIcons: ['🎆', '🌟'],
      swatch: 'linear-gradient(135deg, #07152B 0%, #0D2D57 52%, #F59E0B 100%)',
      companions: [
        { name: 'Hà Mã Countdown', role: 'Vương miện vàng', isHippo: true, enLine: 'Three, two, one — launch your best year yet!', viLine: 'Ba, hai, một — khai hỏa năm học rực rỡ nhất nhé!', fx: ['🎆', '🌟', '🎉', '✨'] },
        { name: 'Đồng Hồ Đếm Ngược', role: 'Mốc 00:00', emoji: '⏰', enLine: 'New resolutions start with just 15 minutes today.', viLine: 'Mục tiêu năm mới bắt đầu từ 15 phút học hôm nay.', fx: ['⏰', '✨', '🎊', '🌟'] },
        { name: 'Pháo Hoa Cảng Sydney', role: 'Lễ hội toàn cầu', emoji: '🎉', enLine: 'Cheers to consistency, confidence, and joy!', viLine: 'Chúc mừng sự bền bỉ, tự tin và niềm vui học tập!', fx: ['🎉', '🎆', '🥂', '✨'] }
      ]
    }
  ];

  function escHtml(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function findTheme(id) {
    var key = String(id || '').trim().toLowerCase();
    for (var i = 0; i < SEASONAL_THEMES_V24.length; i += 1) {
      if (SEASONAL_THEMES_V24[i].id === key) return SEASONAL_THEMES_V24[i];
    }
    return SEASONAL_THEMES_V24[0];
  }

  var _memorySeasonRec = null;

  function readStoredRecord() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object' && obj.id) {
          var rec = { id: findTheme(obj.id).id, updatedAt: Number(obj.updatedAt) || 0, updatedBy: String(obj.updatedBy || 'admin') };
          _memorySeasonRec = rec;
          return rec;
        }
      }
    } catch (e) {}
    if (_memorySeasonRec && _memorySeasonRec.id) return _memorySeasonRec;
    return { id: 'default', updatedAt: 0, updatedBy: 'system' };
  }

  function writeStoredRecord(rec) {
    _memorySeasonRec = rec;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rec)); } catch (e) {}
  }

  function getActiveTheme() { return findTheme(readStoredRecord().id); }
  function getAppState() {
    if (typeof state !== 'undefined' && state) return state;
    return (typeof window.state === 'object' && window.state) ? window.state : null;
  }
  function canAdminSwitch() { return typeof window.isAdmin === 'function' && window.isAdmin(); }
  function toast(msg) { if (typeof window.notify === 'function') window.notify(msg); }
  function isMotionReduced() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch (e) {}
    return Boolean(document.body && document.body.classList.contains('reduce-motion'));
  }

  /* === 14 Distinct SVG Costumes Overlaid on Bé Hà Mã Bò Sữa === */
  function hippoCostumeSvgMarkup(themeId) {
    switch (themeId) {
      case 'spring':
        return '<g><path d="M18 30 Q50 10 82 30" stroke="#15803D" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="28" cy="24" r="7" fill="#FB7185"/><circle cx="50" cy="15" r="8" fill="#FDA4AF"/><circle cx="72" cy="24" r="7" fill="#FB7185"/><circle cx="50" cy="15" r="3" fill="#FDE047"/></g>';
      case 'summer':
        return '<g><ellipse cx="50" cy="24" rx="40" ry="9" fill="#F59E0B" stroke="#92400E" stroke-width="2"/><path d="M26 24 Q50 -2 74 24 Z" fill="#FBBF24" stroke="#92400E" stroke-width="2"/><path d="M26 21 Q50 25 74 21" stroke="#0E7490" stroke-width="5" fill="none"/><rect x="24" y="42" width="21" height="12" rx="4" fill="#0F172A" stroke="#38BDF8" stroke-width="2"/><rect x="55" y="42" width="21" height="12" rx="4" fill="#0F172A" stroke="#38BDF8" stroke-width="2"/><path d="M45 47 H55" stroke="#38BDF8" stroke-width="2.5"/></g>';
      case 'autumn':
        return '<g><path d="M16 26 Q52 2 84 22 Q70 32 16 26 Z" fill="#B45309" stroke="#78350F" stroke-width="2"/><circle cx="48" cy="10" r="4" fill="#78350F"/><path d="M22 76 Q50 88 78 76 L82 88 Q50 99 18 88 Z" fill="#EA580C" stroke="#7C2D12" stroke-width="1.5"/></g>';
      case 'winter':
        return '<g><path d="M20 30 Q50 -2 80 30 Z" fill="#0369A1" stroke="#0C4A6E" stroke-width="2"/><rect x="17" y="26" width="66" height="11" rx="5" fill="#E0F2FE" stroke="#0369A1" stroke-width="1.5"/><circle cx="50" cy="6" r="8" fill="#FFFFFF" stroke="#7DD3FC" stroke-width="1.5"/><path d="M24 78 Q50 88 76 78 L78 89 Q50 99 22 89 Z" fill="#38BDF8"/></g>';
      case 'tet':
        return '<g><path d="M20 29 Q50 4 80 29 Z" fill="#B91C1C" stroke="#7F1D1D" stroke-width="2"/><path d="M22 23 Q50 14 78 23" stroke="#FACC15" stroke-width="4" fill="none"/><circle cx="50" cy="18" r="6" fill="#FACC15"/><path d="M22 78 Q50 90 78 78 L80 90 Q50 100 20 90 Z" fill="#B91C1C" stroke="#FACC15" stroke-width="2"/></g>';
      case 'midautumn':
        return '<g><path d="M18 32 Q50 12 82 32" stroke="#F59E0B" stroke-width="5" fill="none"/><circle cx="50" cy="14" r="10" fill="#FACC15" stroke="#92400E" stroke-width="1.8"/><circle cx="78" cy="68" r="10" fill="#DC2626" stroke="#FACC15" stroke-width="2"/><path d="M78 78 V88" stroke="#FACC15" stroke-width="2"/></g>';
      case 'national':
        return '<g><rect x="18" y="20" width="64" height="13" rx="6" fill="#B91C1C" stroke="#7F1D1D" stroke-width="1.6"/><polygon points="50,18 52.4,24.6 59.4,24.6 53.8,28.7 55.9,35.4 50,31.3 44.1,35.4 46.2,28.7 40.6,24.6 47.6,24.6" fill="#FACC15" transform="scale(0.65) translate(27,14)"/></g>';
      case 'hungkings':
        return '<g><polygon points="50,4 8,32 92,32" fill="#E7C27D" stroke="#7C2D12" stroke-width="2.2"/><path d="M22 25 Q50 29 78 25" stroke="#B45309" stroke-width="2.5" fill="none"/><circle cx="50" cy="16" r="3.5" fill="#9A3412"/></g>';
      case 'teachersday':
        return '<g><polygon points="50,6 14,21 50,34 86,21" fill="#0F172A" stroke="#2DD4BF" stroke-width="2"/><path d="M32 28 V36 Q50 42 68 36 V28" fill="#115E59"/><path d="M84 21 V42" stroke="#FBBF24" stroke-width="2.5"/><circle cx="84" cy="44" r="3.5" fill="#FBBF24"/></g>';
      case 'christmas':
        return '<g><path d="M18 32 Q42 -2 82 22 L76 32 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.8"/><rect x="16" y="27" width="62" height="11" rx="5.5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/><circle cx="84" cy="24" r="7.5" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/></g>';
      case 'halloween':
        return '<g><ellipse cx="50" cy="28" rx="42" ry="8" fill="#1C2D36" stroke="#FB923C" stroke-width="2"/><polygon points="50,-2 24,28 76,28" fill="#1C2D36" stroke="#FB923C" stroke-width="2"/><rect x="28" y="21" width="44" height="6" fill="#EA580C"/><rect x="45" y="19" width="10" height="10" rx="2" fill="#FACC15"/></g>';
      case 'valentine':
        return '<g><path d="M18 27 Q52 4 82 23 Q66 34 18 27 Z" fill="#9F1239" stroke="#4C0519" stroke-width="2"/><path d="M50 22 C44 14 36 18 39 25 L50 35 L61 25 C64 18 56 14 50 22 Z" fill="#FDA4AF" transform="scale(0.85) translate(9,-11)"/></g>';
      case 'newyear':
        return '<g><polygon points="22,30 28,10 40,22 50,4 60,22 72,10 78,30" fill="#FBBF24" stroke="#92400E" stroke-width="2"/><rect x="24" y="42" width="21" height="11" rx="4" fill="#0F172A" stroke="#FBBF24" stroke-width="2"/><rect x="55" y="42" width="21" height="11" rx="4" fill="#0F172A" stroke="#FBBF24" stroke-width="2"/><path d="M45 47 H55" stroke="#FBBF24" stroke-width="2.5"/></g>';
      default:
        // Captain Aviation cap + gold wings emblem
        return '<g><path d="M18 26 Q50 4 82 26 L78 33 H22 Z" fill="#0A1A2F" stroke="#38BDF8" stroke-width="2"/><path d="M22 28 Q50 34 78 28" stroke="#0064E0" stroke-width="3" fill="none"/><ellipse cx="50" cy="33" rx="28" ry="5" fill="#020617"/><circle cx="50" cy="18" r="5" fill="#FBBF24"/></g>';
    }
  }

  function renderDressedHippoV24(cls, forcedThemeId) {
    var theme = forcedThemeId ? findTheme(forcedThemeId) : getActiveTheme();
    var c = cls || 'w-full h-full';
    return (
      '<span class="tamn-hippo-dressed ' + escHtml(c) + '" data-season-costume="' + escHtml(theme.id) + '" title="Bé Hà Mã — ' + escHtml(theme.costumeLabel) + '">' +
        '<img src="mascot-hippo-cow.webp?v=18.0" alt="Linh vật Bé Hà Mã (' + escHtml(theme.costumeLabel) + ')" class="tamn-hippo-dressed__img" draggable="false" />' +
        '<svg class="tamn-hippo-costume-svg" viewBox="0 0 100 100" aria-hidden="true">' + hippoCostumeSvgMarkup(theme.id) + '</svg>' +
      '</span>'
    );
  }

  function buildParticlesHtml(theme) {
    if (!theme || theme.id === 'default' || !theme.particles.length) return '';
    var parts = [];
    var count = 22;
    for (var i = 0; i < count; i += 1) {
      var glyph = theme.particles[i % theme.particles.length];
      var left = (2.5 + ((i * 4.45 + (i % 3) * 2.1) % 94)).toFixed(1);
      var size = 14 + ((i * 5) % 11);
      var dur = (theme.fxKind === 'up' ? 9.0 : 10.0) + ((i * 1.5) % 6.2);
      var delay = -((i * 1.15) % dur);
      var drift = ((i % 2 === 0 ? 1 : -1) * (18 + ((i * 7) % 24)));
      var cls = 'tamn-spx' + (theme.fxKind === 'up' ? ' tamn-spx--up' : '');
      parts.push('<span class="' + cls + '" style="--sx:' + left + '%;--ssz:' + size + 'px;--sdur:' + dur.toFixed(1) + 's;--sdel:' + delay.toFixed(1) + 's;--sdrift:' + drift + 'px;">' + glyph + '</span>');
    }
    if (theme.cornerIcons && theme.cornerIcons[0]) parts.push('<span class="tamn-season-corner tamn-season-corner--start">' + theme.cornerIcons[0] + '</span>');
    if (theme.cornerIcons && theme.cornerIcons[1]) parts.push('<span class="tamn-season-corner tamn-season-corner--end">' + theme.cornerIcons[1] + '</span>');
    return parts.join('');
  }

  function mountFxLayer(theme) {
    if (!document.body) return;
    var layer = document.getElementById('tamn-season-fx-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'tamn-season-fx-layer';
      layer.setAttribute('aria-hidden', 'true');
      var sky = document.getElementById('tamn-sky-backdrop');
      if (sky && sky.parentNode) sky.parentNode.insertBefore(layer, sky.nextSibling);
      else document.body.insertBefore(layer, document.body.firstChild);
    }
    applyParticlesPref();
    if (isSeasonParticlesMuted()) {
      layer.innerHTML = '';
      return;
    }
    layer.innerHTML = buildParticlesHtml(theme);
  }

  function refreshAllHippoSlots(theme) {
    var html = renderDressedHippoV24('w-full h-full', theme.id);
    ['brand-logo-slot', 'drawer-logo-slot', 'floating-mascot-slot', 'chat-mascot-header', 'device-gate-logo', 'tamn-pwa-mascot-slot'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = html;
    });
  }

  function updateChromeBadges(theme) {
    var crestSpan = document.querySelector('.tamn-flight-crest > span');
    if (crestSpan) {
      if (_defaultCrestText === null) _defaultCrestText = crestSpan.textContent || 'VN-01';
      crestSpan.textContent = theme.id === 'default' ? _defaultCrestText : theme.flightCode;
    }
    var hubIco = document.querySelector('#tamn-hub-main .tamn-hub-main__ico');
    if (hubIco) hubIco.textContent = theme.id === 'default' ? '✈️' : theme.icon;

    var drawerHdr = document.querySelector('.tamn-drawer-sky-hdr');
    if (drawerHdr) {
      var tag = document.getElementById('tamn-drawer-season-tag');
      if (theme.id === 'default') {
        if (tag) tag.remove();
      } else {
        if (!tag) {
          tag = document.createElement('div');
          tag.id = 'tamn-drawer-season-tag';
          tag.className = 'relative z-10 px-3 py-1.5 text-[11px] font-bold flex items-center justify-between gap-2 border-b border-[var(--border)]';
          tag.style.cssText = 'background:var(--color-accent-muted);color:var(--color-text-accent);';
          drawerHdr.insertAdjacentElement('afterend', tag);
        }
        tag.innerHTML = '<span class="truncate">' + escHtml(theme.icon + ' ' + theme.name) + '</span><span class="font-mono text-[10px] shrink-0">' + escHtml(theme.travelRoute.split('•')[0].trim()) + '</span>';
      }
    }
  }

  function burstAt(cx, cy, glyphs, count) {
    if (isMotionReduced() || !document.body || !Element.prototype.animate) return;
    var list = (glyphs && glyphs.length) ? glyphs : ['✈️', '⭐', '✨', '☁️'];
    var n = count || 12;
    for (var i = 0; i < n; i += 1) {
      (function (idx) {
        var el = document.createElement('span');
        el.textContent = list[idx % list.length];
        el.style.cssText = 'position:fixed;left:' + cx + 'px;top:' + cy + 'px;font-size:22px;line-height:1;pointer-events:none;z-index:80;';
        document.body.appendChild(el);
        var ang = (idx / n) * Math.PI * 2;
        var dist = 60 + Math.random() * 105;
        var dx = Math.cos(ang) * dist;
        var dy = Math.sin(ang) * dist - 18;
        var a = el.animate([
          { transform: 'translate(-50%,-50%) scale(0.3)', opacity: 0 },
          { transform: 'translate(calc(-50% + ' + (dx * 0.6) + 'px),calc(-50% + ' + (dy * 0.6) + 'px)) scale(1.2)', opacity: 1, offset: 0.3 },
          { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + (dy + 55) + 'px)) scale(0.8)', opacity: 0 }
        ], { duration: 860 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' });
        a.onfinish = function () { el.remove(); };
      })(i);
    }
  }

  function speakMascotLine(text) {
    if (!text) return;
    try {
      if (typeof window.playLtWordAudioV18 === 'function' && text.split(/\s+/).length <= 3) {
        window.playLtWordAudioV18(text);
        return;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = 0.96;
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  function applyGlobalSeasonThemeV24(themeId) {
    var theme = findTheme(themeId);
    document.documentElement.setAttribute('data-season', theme.id);
    mountFxLayer(theme);
    updateChromeBadges(theme);
    refreshAllHippoSlots(theme);
    return theme;
  }

  function setGlobalSeasonThemeV24(themeId) {
    if (!canAdminSwitch()) {
      toast('⛔ Chỉ tài khoản Admin mới có quyền đổi chủ đề toàn hệ thống!');
      return false;
    }
    var theme = findTheme(themeId);
    var prevTs = Number(readStoredRecord().updatedAt) || 0;
    var rec = { id: theme.id, updatedAt: Math.max(Date.now(), prevTs + 1), updatedBy: 'admin' };
    _activeActorIdx = 0;
    writeStoredRecord(rec);
    applyGlobalSeasonThemeV24(theme.id);
    if (!isSeasonParticlesMuted()) {
      burstAt(window.innerWidth * 0.5, Math.min(240, window.innerHeight * 0.35), theme.burstGlyphs, 14);
    }
    var isLocal = typeof window.isLocalSandboxHost === 'function' && window.isLocalSandboxHost();
    if (typeof window.pushGlobalSeasonToCloudV24 === 'function') {
      toast(theme.icon + ' Đang áp dụng "' + theme.name + '" & đồng bộ Cloud...');
      Promise.resolve(window.pushGlobalSeasonToCloudV24(rec)).then(function (ok) {
        if (ok) {
          toast('☁️ Đã đồng bộ chủ đề "' + theme.name + '" tới mọi thiết bị!');
        } else if (isLocal) {
          toast(theme.icon + ' Đã đổi cục bộ "' + theme.name + '" (bản xem trước localhost).');
        } else {
          toast('⚠️ Đã đổi trên máy này nhưng CHƯA lưu lên Cloud — kiểm tra mạng hoặc gắn Firebase trong Admin → Cloud!');
        }
      }).catch(function () {
        toast('⚠️ Đã đổi trên máy này nhưng CHƯA lưu lên Cloud — kiểm tra mạng hoặc gắn Firebase trong Admin → Cloud!');
      });
    } else {
      toast(theme.icon + ' Đã đổi "' + theme.name + '" trên máy này.');
    }
    var st = getAppState();
    if (st && (st.nav === 'admin' || st.nav === 'home') && typeof window.render === 'function') {
      window.render();
    }
    return true;
  }

  function onCloudSeasonSyncV24(remoteRec) {
    if (!remoteRec || typeof remoteRec !== 'object' || !remoteRec.id) return false;
    var remoteTheme = findTheme(remoteRec.id);
    var remoteTs = Number(remoteRec.updatedAt) || 0;
    var local = readStoredRecord();
    if (local.updatedAt > 0 && remoteTs < local.updatedAt) return false;
    var domSeason = document.documentElement.getAttribute('data-season') || 'default';
    if (remoteTheme.id === local.id && remoteTs <= local.updatedAt && local.updatedAt > 0 && domSeason === remoteTheme.id) return false;

    _activeActorIdx = 0;
    writeStoredRecord({ id: remoteTheme.id, updatedAt: remoteTs || Date.now(), updatedBy: String(remoteRec.updatedBy || 'admin') });
    applyGlobalSeasonThemeV24(remoteTheme.id);

    var existingStrip = document.getElementById('tamn-season-home-strip');
    var adminStudio = document.getElementById('admin-season-studio');
    var st = getAppState();
    if (existingStrip) existingStrip.outerHTML = renderSeasonHomeStripV24();
    else if (adminStudio && typeof renderAdminSeasonStudioV24 === 'function') adminStudio.outerHTML = renderAdminSeasonStudioV24();
    else if (st && st.nav === 'home' && typeof window.render === 'function') window.render();
    return true;
  }

  function interactSeasonMascotV24(idx) {
    var theme = getActiveTheme();
    var list = theme.companions || [];
    var safeIdx = Math.max(0, Math.min(list.length - 1, Number(idx) || 0));
    var actor = list[safeIdx];
    if (!actor) return;
    _activeActorIdx = safeIdx;

    var cards = document.querySelectorAll('#tamn-season-home-strip .tamn-mascot-actor');
    var targetCard = null;
    for (var i = 0; i < cards.length; i += 1) {
      var active = i === safeIdx;
      cards[i].setAttribute('data-active', active ? 'true' : 'false');
      if (active) targetCard = cards[i];
    }
    if (targetCard) {
      targetCard.classList.remove('is-cheering');
      void targetCard.offsetWidth;
      targetCard.classList.add('is-cheering');
      var rect = targetCard.getBoundingClientRect();
      burstAt(rect.left + rect.width * 0.5, rect.top + rect.height * 0.35, actor.fx || theme.burstGlyphs, 10);
    }

    var bubble = document.getElementById('tamn-mascot-speech');
    if (bubble) {
      bubble.innerHTML =
        '<div class="min-w-0 flex-1 space-y-0.5">' +
          '<div class="text-xs font-extrabold text-amber-300">' + escHtml(actor.name) + ' · ' + escHtml(actor.role) + '</div>' +
          '<div class="text-sm font-bold text-white leading-snug">' + escHtml(actor.enLine) + '</div>' +
          '<div class="text-xs text-white/85">' + escHtml(actor.viLine) + '</div>' +
        '</div>' +
        '<button type="button" onclick="window.speakActiveMascotV24(' + safeIdx + ')" class="shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer">🔊 Nghe câu</button>';
    }

    // One-time playful +2 coin cheer bonus per theme per session for logged-in users
    try {
      var st = getAppState();
      var rk = 'tamn_cheer_bonus_' + theme.id;
      if (st && st.currentUser && !st.currentUser.isAdmin && !sessionStorage.getItem(rk)) {
        sessionStorage.setItem(rk, '1');
        st.currentUser.coins = Number(st.currentUser.coins || 0) + 2;
        if (typeof window.saveUsers === 'function') window.saveUsers();
        toast('🎉 +2 Xu tương tác cùng ' + actor.name + '!');
      }
    } catch (e) {}
  }

  function renderSeasonHomeStripV24() {
    var theme = getActiveTheme();
    var list = theme.companions || [];
    var idx = Math.max(0, Math.min(list.length - 1, _activeActorIdx));
    var cur = list[idx] || list[0];

    return (
      '<section id="tamn-season-home-strip" class="tamn-mascot-stage" data-astryx-media="dark" aria-label="Sân khấu linh vật và chuyến bay chủ đề">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex flex-wrap items-center gap-2 min-w-0">' +
            '<span class="text-lg" aria-hidden="true">' + escHtml(theme.icon) + '</span>' +
            '<strong class="text-sm sm:text-base font-black tracking-tight">' + escHtml(theme.name) + '</strong>' +
            '<span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/15 border border-white/25">' + escHtml(theme.travelRoute) + '</span>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-1.5 shrink-0">' +
            '<button id="tamn-fx-toggle-btn" type="button" onclick="window.toggleSeasonParticlesV25()" aria-pressed="' + (isSeasonParticlesMuted() ? 'false' : 'true') + '" class="min-h-[36px] px-3 py-1 rounded-xl bg-black/25 hover:bg-black/35 border border-white/25 text-white text-xs font-bold cursor-pointer shrink-0">' + (isSeasonParticlesMuted() ? '🚫 Hạt rơi: Tắt' : '❄️ Hạt rơi: Bật') + '</button>' +
            '<button type="button" onclick="window.previewGlobalSeasonBurstV24()" class="min-h-[36px] px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer shrink-0">✨ Hiệu ứng bay</button>' +
          '</div>' +
        '</div>' +

        '<div class="tamn-stage-track" aria-hidden="true">' +
          '<span class="tamn-stage-jet">✈️ <span class="text-[11px] font-mono">' + escHtml(theme.flightCode) + '</span></span>' +
        '</div>' +

        '<div class="tamn-mascot-row" role="group" aria-label="Chọn linh vật tương tác">' +
          list.map(function (actor, i) {
            var avatar = actor.isHippo ? renderDressedHippoV24('w-full h-full', theme.id) : escHtml(actor.emoji || '✨');
            return (
              '<button type="button" class="tamn-mascot-actor" data-actor-idx="' + i + '" data-active="' + (i === idx ? 'true' : 'false') + '" onclick="window.interactSeasonMascotV24(' + i + ')">' +
                '<span class="tamn-mascot-actor__avatar">' + avatar + '</span>' +
                '<span class="text-[11px] sm:text-xs font-extrabold leading-tight truncate w-full">' + escHtml(actor.name) + '</span>' +
                '<span class="text-[10px] text-white/80 truncate w-full hidden sm:block">' + escHtml(actor.role) + '</span>' +
              '</button>'
            );
          }).join('') +
        '</div>' +

        '<div id="tamn-mascot-speech" class="tamn-mascot-bubble" aria-live="polite">' +
          '<div class="min-w-0 flex-1 space-y-0.5">' +
            '<div class="text-xs font-extrabold text-amber-300">' + escHtml(cur.name) + ' · ' + escHtml(cur.role) + '</div>' +
            '<div class="text-sm font-bold text-white leading-snug">' + escHtml(cur.enLine) + '</div>' +
            '<div class="text-xs text-white/85">' + escHtml(cur.viLine) + '</div>' +
          '</div>' +
          '<button type="button" onclick="window.speakActiveMascotV24(' + idx + ')" class="shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold cursor-pointer">🔊 Nghe câu</button>' +
        '</div>' +
      '</section>'
    );
  }

  function renderThemeCard(t, activeId) {
    var isActive = t.id === activeId;
    return (
      '<button type="button" onclick="setGlobalSeasonThemeV24(\'' + escHtml(t.id) + '\')" ' +
        'data-season-card="' + escHtml(t.id) + '" data-active="' + (isActive ? 'true' : 'false') + '" ' +
        'class="tamn-season-card text-left overflow-hidden flex flex-col cursor-pointer min-h-[44px] w-full">' +
        '<div class="h-24 p-3 flex flex-col justify-between text-white relative" style="background:' + escHtml(t.swatch) + ';">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<span class="w-11 h-11 shrink-0">' + renderDressedHippoV24('w-full h-full', t.id) + '</span>' +
            '<span class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-black/35 border border-white/25">' + escHtml(t.flightCode) + '</span>' +
          '</div>' +
          '<div class="flex items-center justify-between gap-1 text-sm" aria-hidden="true">' +
            '<span class="flex items-center gap-1 min-w-0 overflow-hidden">' + t.icons.slice(0, 3).map(function (ic) { return '<span>' + ic + '</span>'; }).join('') + '<span class="hidden 2xl:inline">' + (t.icons[3] || '') + '</span></span>' +
            '<span class="shrink-0 whitespace-nowrap text-[10px] font-bold bg-black/30 px-1.5 py-0.5 rounded-full">' + escHtml(t.shortName) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="p-3.5 space-y-2 flex-1 flex flex-col justify-between w-full">' +
          '<div class="space-y-1">' +
            '<div class="font-black text-sm text-[var(--color-text-primary)]">' + escHtml(t.name) + '</div>' +
            '<div class="text-[11px] font-mono font-bold text-[var(--color-text-accent)]">' + escHtml(t.travelRoute) + '</div>' +
            '<div class="text-[11px] font-semibold text-[var(--color-text-primary)]">🦛 ' + escHtml(t.costumeLabel) + '</div>' +
            '<p class="text-[11px] text-[var(--color-text-secondary)] leading-snug">' + escHtml(t.tagline) + '</p>' +
          '</div>' +
          '<div class="flex items-center justify-between gap-2 pt-1 text-[11px] font-bold">' +
            '<span class="text-[var(--color-text-secondary)] truncate min-w-0">✨ ' + escHtml(t.fxLabel) + '</span>' +
            (isActive
              ? '<span class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px]">✓ Đang bật</span>'
              : '<span class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-[var(--content)] text-[var(--color-text-primary)] border border-[var(--border)] text-[10px]">Áp dụng →</span>') +
          '</div>' +
        '</div>' +
      '</button>'
    );
  }

  function renderAdminSeasonStudioV24() {
    var cur = getActiveTheme();
    var rec = readStoredRecord();
    var seasons = SEASONAL_THEMES_V24.filter(function (t) { return t.group === 'season'; });
    var vnHolidays = SEASONAL_THEMES_V24.filter(function (t) { return t.group === 'vn'; });
    var westHolidays = SEASONAL_THEMES_V24.filter(function (t) { return t.group === 'west'; });
    var updatedLabel = rec.updatedAt ? new Date(rec.updatedAt).toLocaleString('vi-VN') : 'Chưa đổi lần nào';
    var cloudOn = typeof window.isCloudEnabled === 'function' && window.isCloudEnabled();

    return (
      '<section id="admin-season-studio" class="space-y-5">' +
        '<div class="rounded-2xl p-5 text-white border border-white/15 shadow-med space-y-3" data-astryx-media="dark" style="background:' + escHtml(cur.swatch) + ';">' +
          '<div class="flex flex-wrap items-center justify-between gap-3">' +
            '<div class="flex items-center gap-3.5 min-w-0">' +
              '<div class="w-16 h-16 shrink-0">' + renderDressedHippoV24('w-full h-full', cur.id) + '</div>' +
              '<div class="space-y-1 min-w-0">' +
                '<div class="text-[11px] font-extrabold uppercase tracking-wider opacity-90">TRUNG TÂM GIAO DIỆN &amp; LINH VẬT (CHỈ ADMIN)</div>' +
                '<h2 class="text-lg sm:text-xl font-black">' + escHtml(cur.icon + ' ' + cur.name) + '</h2>' +
                '<div class="text-xs opacity-90">Trang phục Hà Mã: <strong>' + escHtml(cur.costumeLabel) + '</strong> • ' + escHtml(cur.travelRoute) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" onclick="window.previewGlobalSeasonBurstV24()" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold cursor-pointer">✨ Xem hiệu ứng</button>' +
              '<button type="button" onclick="setGlobalSeasonThemeV24(\'default\')" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-black/35 hover:bg-black/50 border border-white/25 text-white text-xs font-bold cursor-pointer">✈️ Mặc định</button>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2 text-[11px] font-bold pt-1">' +
            '<span class="px-2.5 py-1 rounded-full bg-black/25 border border-white/20">' + (cloudOn ? '🟢 Đồng bộ tức thì tới mọi thiết bị' : '⚠️ Đang lưu cục bộ (chưa bật Cloud)') + '</span>' +
            '<span class="px-2.5 py-1 rounded-full bg-black/25 border border-white/20">🕒 Cập nhật: ' + escHtml(updatedLabel) + '</span>' +
            '<span class="px-2.5 py-1 rounded-full bg-black/25 border border-white/20">🎭 14 bộ trang phục Hà Mã</span>' +
          '</div>' +
        '</div>' +

        '<div class="space-y-2.5">' +
          '<h3 class="text-sm sm:text-base font-black text-[var(--color-text-primary)]">🌍 4 Mùa Du Lịch Trong Năm</h3>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">' + seasons.map(function (t) { return renderThemeCard(t, cur.id); }).join('') + '</div>' +
        '</div>' +

        '<div class="space-y-2.5">' +
          '<h3 class="text-sm sm:text-base font-black text-[var(--color-text-primary)]">🇻🇳 5 Lễ Hội &amp; Sự Kiện Việt Nam</h3>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">' + vnHolidays.map(function (t) { return renderThemeCard(t, cur.id); }).join('') + '</div>' +
        '</div>' +

        '<div class="space-y-2.5">' +
          '<h3 class="text-sm sm:text-base font-black text-[var(--color-text-primary)]">🌐 4 Lễ Hội &amp; Sự Kiện Phương Tây</h3>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">' + westHolidays.map(function (t) { return renderThemeCard(t, cur.id); }).join('') + '</div>' +
        '</div>' +
      '</section>'
    );
  }

  window.SEASONAL_THEMES_V24 = SEASONAL_THEMES_V24;
  window.getGlobalSeasonRecordV24 = readStoredRecord;
  window.getGlobalSeasonThemeV24 = getActiveTheme;
  window.getSeasonBurstGlyphsV24 = function () { var t = getActiveTheme(); return t && t.burstGlyphs ? t.burstGlyphs : null; };
  window.renderDressedHippoV24 = renderDressedHippoV24;
  window.applyGlobalSeasonThemeV24 = applyGlobalSeasonThemeV24;
  window.setGlobalSeasonThemeV24 = setGlobalSeasonThemeV24;
  window.onCloudSeasonSyncV24 = onCloudSeasonSyncV24;
  window.interactSeasonMascotV24 = interactSeasonMascotV24;
  window.speakActiveMascotV24 = function (idx) {
    var list = getActiveTheme().companions || [];
    var actor = list[Math.max(0, Math.min(list.length - 1, Number(idx) || 0))];
    if (actor) speakMascotLine(actor.enLine);
  };
  window.renderSeasonHomeStripV24 = renderSeasonHomeStripV24;
  window.renderAdminSeasonStudioV24 = renderAdminSeasonStudioV24;
  window.isSeasonParticlesMutedV25 = isSeasonParticlesMuted;
  window.toggleSeasonParticlesV25 = function () {
    var nextMuted = !isSeasonParticlesMuted();
    try { localStorage.setItem(PARTICLES_OFF_KEY, nextMuted ? '1' : '0'); } catch (e) {}
    applyParticlesPref();
    mountFxLayer(getActiveTheme());
    toast(nextMuted ? '🚫 Đã tắt hiệu ứng hạt rơi (vẫn giữ màu & linh vật theo Admin).' : '❄️ Đã bật lại hiệu ứng hạt rơi theo chủ đề!');
    var st = getAppState();
    if (st && st.nav === 'settings' && typeof window.render === 'function') window.render();
    return nextMuted;
  };
  window.previewGlobalSeasonBurstV24 = function () {
    var t = getActiveTheme();
    burstAt(window.innerWidth * 0.5, Math.min(260, window.innerHeight * 0.36), t.burstGlyphs, 14);
  };

  window.addEventListener('storage', function (ev) {
    if (ev && ev.key === STORAGE_KEY) applyGlobalSeasonThemeV24(readStoredRecord().id);
    if (ev && ev.key === PARTICLES_OFF_KEY) { applyParticlesPref(); mountFxLayer(getActiveTheme()); }
  });

  function boot() {
    applyParticlesPref();
    applyGlobalSeasonThemeV24(readStoredRecord().id);
    if (window.__TAMN_PENDING_SEASON_V24 && window.__TAMN_PENDING_SEASON_V24.id) {
      var pending = window.__TAMN_PENDING_SEASON_V24;
      window.__TAMN_PENDING_SEASON_V24 = null;
      onCloudSeasonSyncV24(pending);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
