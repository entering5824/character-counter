export const origin = "https://gacha-entering5824.onrender.com";
export const games = "Genshin Impact, Honkai: Star Rail, Zenless Zone Zero & Wuthering Waves";
export const paths = ["/", "/showcase", "/privacy", "/terms", "/takedown"];

export function publicCopy(language) {
  const en = language !== "vi";
  const t = (vi, english) => en ? english : vi;
  return {
    pages: {
      "/": [t("Bộ đếm gacha và overlay OBS cho streamer", "Gacha counter and OBS overlays for streamers"),
        t("Tự ghi kết quả nhân vật và trang bị, theo dõi tỷ lệ thắng và hiển thị trực tiếp trên OBS.", "Log characters and equipment manually, track your win rate and display results live in OBS.")],
      "/showcase": [t("Thống kê gacha cộng đồng", "Community gacha statistics"),
        t("Xem tổng giá trị bộ đếm theo trò chơi và số tài khoản cập nhật trong 7 ngày qua.", "Explore counter totals by game and accounts with updates in the last seven days.")],
      "/privacy": [t("Quyền riêng tư","Privacy"), t("Dữ liệu công khai, lưu trữ và cách tải hoặc xóa dữ liệu cá nhân.", "Public data, retention and how to export or delete your records.")],
      "/terms": [t("Điều khoản sử dụng","Terms of use"), t("Quy định sử dụng bộ đếm, hình ảnh game và đóng góp tự nguyện.", "Rules for using counters, game artwork and voluntary contributions.")],
      "/takedown": [t("Yêu cầu gỡ nội dung","Takedown requests"), t("Cách gửi bằng chứng về quyền sở hữu và yêu cầu xem xét lại.", "How to submit ownership evidence and request a review.")],
    },
    start: t("Tạo tài khoản","Create account"),
    login: t("Đăng nhập","Sign in"),
    guide: t("Đưa bộ đếm lên OBS","Add your counter to OBS"),
    steps: [
      t("Đăng nhập và chọn trò chơi trên bảng đếm.", "Sign in and select your game on the dashboard."),
      t("Chọn mẫu để sao chép liên kết. Nếu đã bỏ qua, mở mẫu trong Công cụ và sao chép URL.", "Choose a layout to copy its link. If you skipped this step, open a layout under Tools and copy the page address."),
      t("Trong OBS Studio, chọn Sources → + → Browser. Dán liên kết và đặt kích thước 1920 × 1080.", "In OBS Studio, choose Sources → + → Browser. Paste the link and set the size to 1920 × 1080."),
      t("Tăng thử một bộ đếm, kiểm tra kết quả trên OBS rồi hoàn tác.", "Increase a counter, check OBS and undo the change."),
    ],
    faq: t("Câu hỏi thường gặp","Frequently asked questions"),
    answers: [
      [t("Có cần kết nối tài khoản game?", "Do I need a game account?"),t("Bạn chỉ cần tài khoản Character Counter. Bạn tự nhập kết quả sau mỗi lần quay.", "Only a Character Counter account is needed. Enter your results manually after each pull.")],
      [t("Ai xem được kết quả?", "Who can see my results?"),t("Người biết tên đăng nhập có thể xem số liệu công khai. Hãy dùng biệt danh.", "Anyone who knows your username can view your public counts. Use a nickname.")],
      [t("Vì sao số trên OBS chưa thay đổi?", "Why are my OBS counts unchanged?"),t("Kiểm tra kết nối, trạng thái đồng bộ trên bảng đếm và liên kết đúng trò chơi trong Browser Source.", "Check connectivity, dashboard sync status and the game link in your Browser Source.")],
    ],
  };
}
