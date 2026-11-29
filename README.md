# Tiếng Anh Mỗi Ngày (v15.6)

Nền tảng học tiếng Anh 5 kỹ năng (Nghe • Nói • Đọc • Viết • Ngữ pháp) có AI chấm bài, trò chơi, bảng xếp hạng, phòng **Giao lưu** video 1-1 và **Đối kháng 1 vs 1**.

## Công nghệ
- HTML + JavaScript thuần (không cần build), Tailwind CSS qua CDN
- PeerJS (WebRTC P2P) + MQTT over WSS (kênh dự phòng) cho phòng Giao lưu
- Đồng bộ tài khoản đa thiết bị qua các dịch vụ đám mây cấu hình trong `config.js`
- Triển khai tĩnh trên Netlify (`netlify.toml` publish thư mục gốc)

## Chạy trên máy
```bash
netlify dev --port 8889
# hoặc bất kỳ static server nào, ví dụ: npx serve .
```
Camera/Micro chỉ hoạt động qua HTTPS hoặc `localhost`.

## Tải mã nguồn (ZIP)
Mỗi lần triển khai, Netlify tự đóng gói toàn bộ mã nguồn web thành `tieng-anh-moi-ngay.zip` (nút **⬇️ Tải ZIP** trên thanh trên cùng, hoặc mở `/tieng-anh-moi-ngay.zip`). Giải nén rồi mở bằng static server bất kỳ là chạy được.

## Điểm mới v15.5
- **Giao lưu**: hình HD **720p 60FPS** mặc định, có nút chuyển **1080p 60FPS**; bitrate 3.5 / 6 Mbps, ưu tiên giữ khung hình.
- **Đối kháng 1 vs 1**: hệ thống tự ghép 100% — không ai (kể cả Admin) được chọn đối thủ. Ghép theo Chỉ số Ghép Trận từ giờ học, số bài đã làm, số lần đăng nhập và thứ hạng Top.
