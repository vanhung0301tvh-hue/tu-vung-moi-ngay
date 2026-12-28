// =========================================================================
// CẤU HÌNH ĐỒNG BỘ ĐÁM MÂY ĐA TẦNG TỰ ĐỘNG GIỮA MỌI THIẾT BỊ (CLOUD V25.7)
// =========================================================================
// - Tầng 0 (Ưu tiên số 1 nếu gắn): Firebase Realtime Database riêng (đọc/ghi + SSE tức thì)
// - Tầng 1: TextDB Simple-CORS Cloud (0 preflight OPTIONS, 200KB/khóa, tương thích tuyệt đối iOS Safari)
// - Tầng 2: Restful-API Smart Vault (kho dự phòng có circuit breaker tránh lỗi 405/429)
// - Tầng 3: Immanuel KeyValue Cloud (hàng đợi tuần tự chống 503 — lưu chủ đề mùa + user index cũ)
// - Tầng 4A: Ntfy Realtime Event Stream (<350B/gói) + SSE Push tức thì
// - Tầng 4B: MQTT over WSS (0 CORS, nhận chủ đề mùa retained <0.3s trên iOS Safari)
// =========================================================================
window.TAMN_CLOUD_CONFIG = {
  autoCloudEnabled: true,
  // Tầng 0: Dán URL Firebase Realtime Database riêng của bạn vào đây (ưu tiên số 1 khi có giá trị)
  firebaseDbUrl: "",
  // Tầng 1: Kho Chính Tự Động (Simple-CORS, hoạt động mượt trên iOS Safari / Android / Laptop)
  textDbReadBase: "https://textdb.online",
  textDbWriteUrl: "https://api.textdb.online/update/",
  textDbVaultKey: "tamn_v257_vault_1939eb1958fd_a7c4e9",
  textDbSeasonKey: "tamn_v257_season_1939eb1958fd_a7c4e9",
  textDbAvatarsKey: "tamn_v257_avatars_1939eb1958fd_a7c4e9",
  // Tầng 2: Smart Vault dự phòng (có ngắt mạch tự động khi hết lượt 405/429)
  autoCloudApiBase: "https://api.restful-api.dev/objects",
  autoCloudVaultId: "ff808181a2289a8e01a2ba495e0d26cd",
  autoCloudAvatarsId: "ff808181a2289a8e01a2ba49616726ce",
  autoCloudMasterId: "ff808181a2289a8e01a2ba495e0d26cd",
  // Tầng 3: Đám mây KV độc lập dự phòng (tuần tự có retry chống 503)
  kvAppKey: "hx947m1m",
  // Tầng 4A: Luồng sự kiện thời gian thực & SSE Push
  ntfyUserStreamTopic: "tamn_u13_reg_1939eb1958fd",
  realtimePushTopic: "tamn_v12_live_1939eb1958fd",
  snapshotTopic: "tamn_v12_state_1939eb1958fd",
  // Tầng 4B: Kênh đẩy thời gian thực MQTT over WSS (không bị chặn CORS trên iOS Safari)
  mqttBrokers: ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"],
  mqttSeasonTopic: "tamn/v257/1939eb1958fd/season",
  mqttLiveTopic: "tamn/v257/1939eb1958fd/live",
  // Chu kỳ đồng bộ nền nhẹ
  syncIntervalMs: 30000,
  // AI Engine: Ưu tiên Google Gemini 4 Hydrogen (gemini-4-hydrogen) + tự động dự phòng
  aiPrimaryModel: "gemini-4-hydrogen",
  aiFallbackModel: "gemini-2.5-flash",
  geminiApiKey: "",
  // Kho media Khóa học IELTS/TOEIC (để trống = tải local ./courses_media/, hoặc dán URL CDN/R2/VPS trung lập)
  coursesMediaBase: ""
};
