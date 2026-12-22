// =========================================================================
// CẤU HÌNH ĐỒNG BỘ ĐÁM MÂY ĐA TẦNG TỰ ĐỘNG GIỮA MỌI THIẾT BỊ (CLOUD V13.2)
// =========================================================================
// - Tạo tài khoản trên Thiết bị 1 (Laptop / PC / Điện thoại) -> Đăng nhập được
//   NGAY LẬP TỨC trên Thiết bị 2, 3, 4... (Điện thoại iPhone/Android, iPad,
//   Trình duyệt ẩn danh, mạng 4G/5G hoặc Wi-Fi khác nhau) mà KHÔNG cần cấu hình!
// - Kiến trúc 4 tầng Đám mây độc lập dự phòng chéo:
//   1. TextDB Cloud Vault + Khóa riêng từng tài khoản O(1) (vĩnh viễn, không giới hạn lượt)
//   2. Immanuel KeyValue Cloud (nhà cung cấp đám mây độc lập thứ 2)
//   3. Ntfy Realtime Event Stream (<350B/gói) + SSE Push tức thì (<0.4s)
//   4. Restful-API Cold Backup (bảo vệ chống giới hạn 100 lượt/ngày)
// =========================================================================
window.TAMN_CLOUD_CONFIG = {
  autoCloudEnabled: true,
  // Tầng 1: Đám mây chính vĩnh viễn tốc độ cao (lưu cả Vault tổng + từng user riêng biệt)
  textDbBase: "https://textdb.dev/api/data",
  textDbVaultKey: "tamn-vault13-1939eb1958fd",
  // Tầng 2: Đám mây KV độc lập dự phòng
  kvAppKey: "hx947m1m",
  // Tầng 3: Luồng sự kiện thời gian thực & SSE Push
  ntfyUserStreamTopic: "tamn_u13_reg_1939eb1958fd",
  realtimePushTopic: "tamn_v12_live_1939eb1958fd",
  snapshotTopic: "tamn_v12_state_1939eb1958fd",
  // Tầng 4: Cold Backup
  autoCloudApiBase: "https://api.restful-api.dev/objects",
  autoCloudMasterId: "ff808181a09d98f701a21939eb1958fd",
  firebaseDbUrl: "",
  // Chu kỳ đồng bộ nền êm ái (kết hợp SSE thời gian thực nên không bao giờ bị chặn IP)
  syncIntervalMs: 35000,
  // AI Engine: Ưu tiên Google Gemini 4 Hydrogen (gemini-4-hydrogen) + tự động dự phòng
  aiPrimaryModel: "gemini-4-hydrogen",
  aiFallbackModel: "gemini-2.5-flash",
  geminiApiKey: "",
  // Kho media Khóa học IELTS/TOEIC (để trống = tải local ./courses_media/, hoặc dán URL CDN/R2/VPS trung lập)
  coursesMediaBase: ""
};
