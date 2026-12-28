import { GAMES } from "./games/ids.js";

export const gamePaths = Object.fromEntries(["gi", "hsr", "zzz", "ww"].map(id => ["/" + GAMES[id].folder, id]));
export const origin = "https://gacha-entering5824.onrender.com";
export const demoVideo = "https://youtu.be/jO1WVv4kI30";
export const games = "Genshin Impact, Honkai: Star Rail, Zenless Zone Zero & Wuthering Waves";
export const resources = [...Object.keys(gamePaths), "/guides/obs-overlay", "/guides/custom-counters", "/tools/50-50-calculator", "/about"];
export const paths = [...resources, "/", "/showcase", "/privacy", "/terms", "/takedown"];

export function publicCopy(language) {
  const en = language !== "vi";
  const t = (vi, english) => en ? english : vi;
  const examples = {
    gi: [
      t("Ghi lượt cầu nguyện của Furina và Arlecchino, theo dõi 50/50 và xem trước vũ khí trên overlay OBS.", "Log wishes for Furina and Arlecchino, track 50/50 results and preview weapons on your OBS overlay."),
      t("Tách nhân vật và vũ khí", "Separate wishes by banner"),
      t("Chọn Arlecchino rồi bấm Thắng. Số bản sao của cô tăng từ 12 lên 13, còn Crimson Moon’s Semblance vẫn là 1. Khi quay vũ khí, hãy cập nhật ô vũ khí riêng trên bảng đếm.", "Select Arlecchino and press Win. Her copies rise from 12 to 13 while Crimson Moon’s Semblance stays at 1. Record weapon wishes in the separate weapon counter on your dashboard."),
    ],
    hsr: [
      t("Theo dõi lượt Nhảy của Acheron và Aventurine. Xem số bản sao và Nón Ánh Sáng đi kèm trong bản thử OBS.", "Track Warps for Acheron and Aventurine. Preview their copies and Light Cones in OBS."),
      t("Đọc cặp nhân vật và Nón Ánh Sáng", "Read a character and Light Cone pair"),
      t("Acheron đi cùng Along the Passing Shore trong bản thử. Khi nhận thêm một Nón Ánh Sáng, chỉ tăng ô trang bị trên bảng đếm. Để kiểm tra đúng hàng trong OBS, thử tăng Aventurine rồi hoàn tác.", "The preview pairs Acheron with Along the Passing Shore. If you pull another Light Cone, increment only the equipment counter on the dashboard. To check row alignment in OBS, add a win for Aventurine and undo it."),
    ],
    zzz: [
      t("Thử đếm lần Tìm Kiếm Tín Hiệu cho Miyabi và Ellen. Hiển thị riêng số Người Đại Diện và W-Engine trên OBS.", "Try a Signal Search counter for Miyabi and Ellen. Show Agents and W-Engines separately in OBS."),
      t("Kiểm tra khi đổi Người Đại Diện", "Check counts when switching Agents"),
      t("Chọn Ellen, bấm Thắng hai lần rồi chọn lại Miyabi. Ellen có 14 bản sao và Miyabi vẫn có 12. Deep Sea Visitor được đếm riêng. Bấm Hoàn tác để bỏ lượt gần nhất của Ellen.", "Select Ellen, press Win twice, then switch back to Miyabi. Ellen has 14 copies and Miyabi still has 12. Deep Sea Visitor has a separate count. Undo removes the last result for Ellen."),
    ],
    ww: [
      t("Theo dõi kết quả Convene của Shorekeeper và Camellya. Thử cập nhật tỷ lệ thắng và kiểm tra bộ đếm vũ khí trên OBS.", "Track Convene results for Shorekeeper and Camellya. Test win rate changes and check weapon counters in OBS."),
      t("Thử ghi một lượt thua", "Record a loss in the preview"),
      t("Bấm Thua một lần. Số lần thua tăng từ 16 lên 17, tỷ lệ hiển thị giảm từ 60% xuống 59%. Số bản sao của Shorekeeper, Camellya và hai vũ khí vẫn giữ nguyên.", "Press Loss once. Losses rise from 16 to 17 and the displayed rate falls from 60% to 59%. Copies of Shorekeeper, Camellya and both weapons stay unchanged."),
    ],
  };
  const entries = Object.entries(gamePaths);
  const copy = {
    stats: {
      accounts: t("Tài khoản đã đăng ký", "Registered accounts"),
      active: t("Tài khoản cập nhật bộ đếm trong 7 ngày", "Accounts with updates in the last 7 days"),
      total: t("Tổng giá trị bộ đếm", "Combined counter totals"),
      note: t("Tổng gồm nhân vật, trang bị, thắng, thua, X2 và X3. Một lượt quay có thể đóng góp vào nhiều bộ đếm.", "Totals include characters, equipment, wins, losses, X2 and X3. One pull may count in several categories."),
    },
    pages: {
      ...Object.fromEntries(entries.map(([path, id]) => [path, [
        t("Bộ đếm " + GAMES[id].label + " cho OBS", GAMES[id].label + " counter for OBS"), examples[id][0],
      ]])),
      "/guides/custom-counters": [t("Cách tạo bộ đếm riêng cho livestream", "How to create custom counters for a stream"),
        t("Ghi số lần nổ ba bằng nhãn X3 hoặc theo dõi mục tiêu riêng như BONUS trên bảng đếm và OBS.", "Track triple pulls with X3 or count a personal goal such as BONUS on your dashboard and OBS.")],
      "/guides/obs-overlay": [t("Cách thêm bộ đếm gacha vào OBS", "How to add a gacha counter to OBS"),
        t("Dùng Browser Source để hiển thị kết quả từ bảng đếm. Hãy chạy thử trong một cảnh riêng trước khi lên sóng.", "Use a Browser Source to show dashboard results. Test in a separate scene before going live.")],
      "/tools/50-50-calculator": [t("Tính tỷ lệ thắng 50/50", "50/50 win rate calculator"),
        t("Nhập số lần thắng và thua để tính ngay trên thiết bị. Bạn không cần đăng nhập.", "Enter wins and losses to calculate your rate on this device. No sign-in required.")],
      "/about": [t("Giới thiệu Character Counter", "About Character Counter"),
        t("Entering5824 phát triển công cụ miễn phí này để người chơi ghi kết quả và streamer hiển thị bộ đếm trên OBS.", "Entering5824 built this free tool for players tracking pulls and streamers showing counters in OBS.")],
      "/": [t("Bộ đếm gacha 50/50 và overlay OBS", "Gacha 50/50 counter and OBS overlays"),
        t("Tự ghi nhân vật và trang bị, theo dõi tỷ lệ thắng và hiển thị trực tiếp trên OBS. Miễn phí, không cần liên kết tài khoản game.", "Log characters and gear manually, track your win rate and show results live in OBS. Free, with no game account connection required.")],
      "/showcase": [t("Thống kê gacha cộng đồng", "Community gacha statistics"),
        t("Xem tổng giá trị bộ đếm theo trò chơi và số tài khoản cập nhật trong 7 ngày qua.", "Explore counter totals by game and accounts with updates in the last seven days.")],
      "/privacy": [t("Quyền riêng tư","Privacy"), t("Dữ liệu công khai, lưu trữ và cách tải hoặc xóa dữ liệu cá nhân.", "Public data, retention and how to export or delete your records.")],
      "/terms": [t("Điều khoản sử dụng","Terms of use"), t("Quy định sử dụng bộ đếm, hình ảnh game và đóng góp tự nguyện.", "Rules for using counters, game artwork and voluntary contributions.")],
      "/takedown": [t("Yêu cầu gỡ nội dung","Takedown requests"), t("Cách gửi bằng chứng về quyền sở hữu và yêu cầu xem xét lại.", "How to submit ownership evidence and request a review.")],
    },
    start: t("Tạo tài khoản","Create account"),
    login: t("Đăng nhập","Sign in"),
    guide: t("Đưa bộ đếm lên OBS","Add your counter to OBS"),
    demoVideoLabel: t("Xem Entering dùng bộ đếm Genshin Impact trên YouTube", "Watch Entering use the Genshin Impact counter on YouTube"),
    steps: [
      t("Đăng nhập và chọn trò chơi trên bảng đếm.", "Sign in and select your game on the dashboard."),
      t("Trên bảng đếm, mở OBS Overlay, chọn mẫu rồi nhấn nút sao chép URL.", "Open OBS Overlay on the dashboard, choose a layout and copy its URL."),
      t("Trong OBS Studio, chọn Sources → + → Browser. Dán liên kết và đặt kích thước 1920 × 1080.", "In OBS Studio, choose Sources → + → Browser. Paste the link and set the size to 1920 × 1080."),
      t("Tăng thử một bộ đếm, kiểm tra kết quả trên OBS rồi hoàn tác.", "Increase a counter, check OBS and undo the change."),
    ],
    faq: t("Câu hỏi thường gặp","Frequently asked questions"),
    answers: [
      [t("Thắng và thua 50/50 là gì?", "What is a 50/50 win or loss?"), t("Khi lượt quay có cơ hội 50/50, nhận nhân vật giới hạn trên banner là thắng, nhận nhân vật thường là thua. Nếu muốn đo đúng 50/50, hãy bỏ qua lượt bảo đảm.", "On a 50/50, getting the featured character is a win. Getting a standard character is a loss. Exclude guaranteed pulls to track only 50/50 results.")],
      [t("Character Counter có miễn phí không?", "Is Character Counter free?"),t("Có. Bạn có thể ghi kết quả miễn phí, kể cả khi không dùng OBS.", "Yes. You can track results for free, with or without OBS.")],
      [t("Có cần kết nối tài khoản game?", "Do I need to connect my game account?"),t("Bạn chỉ cần tài khoản Character Counter. Bạn tự nhập kết quả sau mỗi lần quay.", "Only a Character Counter account is needed. Enter your results manually after each pull.")],
      [t("Ai xem được kết quả?", "Who can see my results?"),t("Người biết tên đăng nhập có thể xem số liệu công khai. Hãy dùng biệt danh.", "Anyone who knows your username can view your public counts. Use a nickname.")],
      [t("Vì sao số trên OBS chưa thay đổi?", "Why isn't my OBS overlay updating?"),t("Kiểm tra kết nối, trạng thái đồng bộ trên bảng đếm và liên kết đúng trò chơi trong Browser Source.", "Check connectivity, dashboard sync status and the game link in your Browser Source.")],
      [t("Vì sao overlay có chữ tiếng Anh và chữ ký?", "What do the labels and signature mean?"), t("WIN là số lần thắng, LOSS là số lần thua, RATE là tỷ lệ thắng. Các mẫu OBS dùng nhãn tiếng Anh ngắn để tiết kiệm chỗ. Entering5824 là chữ ký cố định của tác giả.", "WIN and LOSS count results. RATE is the percentage of wins. The overlays use short English labels to save space. Entering5824 is the creator’s fixed signature.")],
      [t("Tỷ lệ thắng được tính thế nào?", "How is the win rate calculated?"),t("Chia số lần thắng cho tổng số lần thắng và thua rồi nhân với 100%. Ví dụ, 24 thắng và 16 thua cho tỷ lệ 60%. Kết quả này không dự đoán lần quay tiếp theo.", "Divide wins by total wins and losses, then multiply by 100%. For example, 24 wins and 16 losses give 60%. This does not predict your next pull.")],
    ],
  };
  const [definition, , manual, privacy, sync, labels, formula] = copy.answers;
  return { ...copy, articles: {
    ...Object.fromEntries(entries.map(([path, id]) => [path, [
      examples[id].slice(1),
      [t("Lưu kết quả thật", "Save your results"), t("Số trên đây là dữ liệu mẫu. Khi bạn đăng ký, lựa chọn trò chơi được giữ trên thiết bị. Bạn tự nhập kết quả thật trên bảng đếm sau khi đăng nhập.", "These are sample counts. Your game selection stays on this device when you register. Sign in and enter your actual results on the dashboard.")],
    ]])),
    "/tools/50-50-calculator": [formula, definition,
      [t("Ví dụ có lượt bảo đảm", "Example with a guarantee"), t("Bạn thua, nhận nhân vật bảo đảm rồi thắng 50/50. Nhập 1 thắng và 1 thua. Tỷ lệ là 50% trên hai lượt đủ điều kiện.", "You lose, get a guaranteed character, then win a 50/50. Enter one win and one loss. The rate is 50% across two eligible pulls.")]],
    "/guides/custom-counters": [
      [t("Thêm X3 ở đâu?", "Where do I add X3?"), t("Đăng nhập, chọn trò chơi và tìm ô tên bộ đếm dưới X2 trong Tổng kết quả. Nhập X3 rồi nhấn Enter hoặc dấu cộng bên cạnh ô.", "Sign in, select your game and find the counter name field below X2 in the results panel. Type X3 and press Enter or select the plus button beside the field.")],
      [t("Khi nào cần tăng X3?", "When should I increment X3?"), t("Nếu bạn dùng X3 để đếm số lần nhận ba nhân vật trong một lượt quay mười, hãy tăng X3 một lần khi điều đó xảy ra. Ghi thắng và thua riêng để tính tỷ lệ 50/50.", "If X3 tracks how often you get three characters in a ten-pull, add one to X3 each time that happens. Record wins and losses separately for your 50/50 rate.")],
      [t("Vì sao tên bị từ chối?", "Why was a name rejected?"), t("Mỗi game có tối đa 5 bộ đếm riêng. Dùng tên khác nhau dài 1–10 ký tự, bắt đầu bằng A–Z hoặc số. Có thể thêm khoảng trắng và dấu gạch ngang ở giữa. Tránh các tên dành riêng như WIN, LOSS và X2.", "Each game supports up to 5 custom counters. Choose unique names of 1–10 characters starting with A–Z or a digit. Spaces and hyphens are allowed between words. Avoid reserved names such as WIN, LOSS and X2.")],
      [t("Vì sao chưa thấy X3 trên OBS?", "Why is X3 missing from OBS?"), t("Bộ đếm riêng có giá trị 0 sẽ ẩn trên overlay. Trước buổi phát, thử tăng X3 lên 1, chờ đồng bộ rồi kiểm tra nguồn đúng trò chơi. Giảm lại sau khi thử.", "Custom counters at zero are hidden on the overlay. Before your stream, set X3 to 1, wait for sync and check the source for the selected game. Undo the test change afterwards.")]],
    "/guides/obs-overlay": [
      [t("1. Chuẩn bị bảng đếm", "1. Prepare your dashboard"), t("Đăng nhập và chọn đúng trò chơi. Dùng biệt danh vì người xem có thể thấy số liệu công khai.", "Sign in and select your game. Use a nickname because viewers can see public counts.")],
      [t("2. Lấy URL overlay", "2. Get the overlay URL"), copy.steps[1]],
      [t("3. Tạo nguồn trình duyệt", "3. Create a Browser Source"), copy.steps[2]],
      [t("4. Kiểm tra trước khi live", "4. Check before streaming"), copy.steps[3]],
      sync, [t("Nếu nguồn vẫn trống", "If the source stays blank"), t("Mở URL trong cửa sổ riêng tư. Nếu có hình, kiểm tra biểu tượng con mắt và thứ tự nguồn trong OBS. Nếu trang vẫn trống, sao chép lại URL từ bảng đếm.", "Open the URL in a private window. If it works, check source visibility and layer order in OBS. If the page is still blank, copy a fresh URL from the dashboard.")], labels],
    "/about": [[t("Trò chơi hỗ trợ", "Supported games"), games], manual, privacy,
      [t("Đọc số liệu Showcase", "Reading Showcase statistics"), t("Showcase cộng các giá trị do người dùng nhập. Một người có thể sửa bộ đếm nên tổng này không đại diện cho xác suất nhận nhân vật trong game.", "Showcase adds up manually entered counts. People can edit these values, so totals do not represent in-game drop probabilities.")]],
  }};
}
