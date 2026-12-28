// =========================================================================
// CẤU HÌNH ĐỒNG BỘ ĐÁM MÂY ĐA TẦNG TỰ ĐỘNG GIỮA MỌI THIẾT BỊ (CLOUD V25.5)
// =========================================================================
// - Tầng 0 (Ưu tiên số 1 nếu gắn): Firebase Realtime Database riêng (đọc/ghi + SSE tức thì)
// - Tầng 1: Restful-API Smart Vault (đọc khi mở/đăng nhập/lưu thay đổi — tránh giới hạn lượt)
// - Tầng 2: Immanuel KeyValue Cloud (POST simple-CORS không lỗi 411 — lưu chủ đề mùa + user index)
// - Tầng 3: Ntfy Realtime Event Stream (<350B/gói) + SSE Push tức thì tự nối lại trên iOS Safari
// =========================================================================
window.TAMN_CLOUD_CONFIG = {
  autoCloudEnabled: true,
  // Tầng 0: Dán URL Firebase Realtime Database riêng của bạn vào đây (ưu tiên số 1 khi có giá trị)
  firebaseDbUrl: "",
  // Tầng 1: Smart Vault dự phòng (đã tạo mới, có CORS đầy đủ cho mọi trình duyệt/iOS)
  autoCloudApiBase: "https://api.restful-api.dev/objects",
  autoCloudVaultId: "ff808181a2289a8e01a2ba495e0d26cd",
  autoCloudAvatarsId: "ff808181a2289a8e01a2ba49616726ce",
  autoCloudMasterId: "ff808181a2289a8e01a2ba495e0d26cd",
  // Tầng 2: Đám mây KV độc lập dự phòng (simple-CORS POST body: '')
  kvAppKey: "hx947m1m",
  // Tầng 3: Luồng sự kiện thời gian thực & SSE Push
  ntfyUserStreamTopic: "tamn_u13_reg_1939eb1958fd",
  realtimePushTopic: "tamn_v12_live_1939eb1958fd",
  snapshotTopic: "tamn_v12_state_1939eb1958fd",
  // Chu kỳ đồng bộ nền nhẹ (chỉ kiểm tra KV + Ntfy + Firebase nếu có; không poll Restful Vault!)
  syncIntervalMs: 25000,
  // AI Engine: Ưu tiên Google Gemini 4 Hydrogen (gemini-4-hydrogen) + tự động dự phòng
  aiPrimaryModel: "gemini-4-hydrogen",
  aiFallbackModel: "gemini-2.5-flash",
  geminiApiKey: "",
  // Kho media Khóa học IELTS/TOEIC (để trống = tải local ./courses_media/, hoặc dán URL CDN/R2/VPS trung lập)
  coursesMediaBase: ""
};
