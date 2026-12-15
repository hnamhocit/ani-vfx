// Increase the version whenever the published release notes change.
export const RELEASE_NOTES_VERSION = "2026-12-15";

export const releaseNotesMarkdown = {
  vi: `- **Kệ "Tiếp tục xem" ngay trang chủ:** Quay lại đúng tập và đoạn đang xem dở chỉ với 1 chạm.
- **Tải trang nhanh & ổn định hơn:** Gom dữ liệu trong 1 lượt tải, chống nghẽn mạng khi chuyển phim liên tục.
- **Nguồn phát dự phòng & tự hồi phục:** Tự động chuyển nguồn OPhim khi server chính gián đoạn, nhớ server và tốc độ phát.
- **Trình phát thông minh hơn:** Tự bỏ qua OP/ED, chế độ Tắt đèn, hỗ trợ anime dài 1000+ tập dễ chọn hơn.
- **Thư viện & AniList 2 chiều:** Phân loại trạng thái phim, nhập danh sách từ AniList và sao lưu JSON.
- **Đăng nhập ngay** ở góc trên để đồng bộ trải nghiệm cá nhân hóa trên AniVFX!
`,
  en: `- **Continue Watching on Home:** Jump right back to the exact episode and timestamp you left off.
- **Faster & more reliable loading:** Single round-trip data fetching with built-in rate-limit protection.
- **Multi-provider fallback & recovery:** Automatic OPhim fallback, HLS error recovery, and remembered server/speed preferences.
- **Smarter video player:** Auto-skip OP/ED, Lights Off mode, and redesigned episode range picker for 1000+ episode series.
- **Upgraded Library & 2-way AniList Sync:** Watchlist statuses, 1-click AniList import, and JSON backup export/import.
- **Sign in** from the top bar to personalize your daily AniVFX experience!
`,
} as const;
