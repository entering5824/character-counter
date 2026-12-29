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
      t("Cầu nguyện săn Furina với Arlecchino? Ghi liền tay, soi 50/50 và ngắm luôn vũ khí trên overlay OBS.", "Wishing for Furina or Arlecchino? Log your pulls, track your 50/50s and preview weapons on your OBS overlay."),
      t("Nhân vật một nơi, trấn một nơi", "Characters here, weapons there"),
      t("Chọn Arlecchino rồi bấm Ăn. Cô nàng nhảy từ 12 lên 13 bản, còn Crimson Moon’s Semblance vẫn nằm yên ở 1. Roll banner vũ khí thì nhớ cộng vào ô vũ khí riêng trên bảng đếm.", "Pick Arlecchino and press Win. She goes from 12 copies to 13 while Crimson Moon’s Semblance chills at 1. Pulling on the weapon banner? Log it in the separate weapon counter on your dashboard."),
    ],
    hsr: [
      t("Bước Nhảy săn Acheron với Aventurine? Đếm luôn bản sao và nón đi kèm, test thử trên overlay OBS.", "Warping for Acheron or Aventurine? Count copies and Light Cones and preview them in OBS."),
      t("Đọc combo nhân vật + nón", "Reading a character and Light Cone combo"),
      t("Trong bản test, Acheron đi cặp với Along the Passing Shore. Vớ thêm một cái nón thì chỉ cộng ô trang bị trên bảng đếm thôi. Muốn check số có nằm đúng hàng trong OBS không, cộng thử cho Aventurine rồi hoàn tác.", "The demo pairs Acheron with Along the Passing Shore. Pulled another Light Cone? Bump only the equipment counter on your dashboard. To check row alignment in OBS, give Aventurine a win and undo it."),
    ],
    zzz: [
      t("Tìm Kiếm Tín Hiệu săn Miyabi với Ellen? Đếm thử liền, Người Đại Diện và W-Engine hiện riêng rõ ràng trên OBS.", "Signal Searching for Miyabi or Ellen? Try the counter and show Agents and W-Engines separately in OBS."),
      t("Đổi Agent xem số có lộn không", "Swap Agents, counts stay put"),
      t("Chọn Ellen, bấm Ăn hai phát rồi quay lại Miyabi. Ellen lên 14 bản, Miyabi vẫn 12, không lẫn đi đâu hết. Deep Sea Visitor đếm riêng. Bấm Hoàn tác là gỡ lượt gần nhất của Ellen.", "Pick Ellen, press Win twice, then swap back to Miyabi. Ellen sits at 14 copies and Miyabi is still at 12. Deep Sea Visitor has its own count. Undo rolls back Ellen’s latest result."),
    ],
    ww: [
      t("Convene săn Shorekeeper với Camellya? Ghi kết quả, xem tỷ lệ ăn nhảy số và check bộ đếm vũ khí trên OBS.", "Convening for Shorekeeper or Camellya? Track results, watch your win rate move and check weapon counters in OBS."),
      t("Tập dượt cảnh lệch rate", "Practice taking the L"),
      t("Bấm Lệch một phát. Số lần lệch từ 16 lên 17, tỷ lệ tụt từ 60% xuống 59%. Bản sao của Shorekeeper, Camellya và hai vũ khí vẫn y nguyên.", "Press Loss once. Losses climb from 16 to 17 and the displayed rate slips from 60% to 59%. Shorekeeper, Camellya and both weapons don’t budge."),
    ],
  };
  const entries = Object.entries(gamePaths);
  const copy = {
    stats: {
      accounts: t("Anh em đã lập acc", "Players signed up"),
      active: t("Acc có cập nhật số trong 7 ngày", "Accounts with updates in the last 7 days"),
      total: t("Tổng số cả làng đã đếm", "Everyone’s counts combined"),
      note: t("Tổng này gộp cả nhân vật, trang bị, ăn, lệch, X2 và X3. Một lượt roll có thể cộng vào nhiều bộ đếm.", "Totals lump together characters, equipment, wins, losses, X2 and X3. One pull may count in several categories."),
    },
    pages: {
      ...Object.fromEntries(entries.map(([path, id]) => [path, [
        t("Bộ đếm " + GAMES[id].label + " cho OBS", GAMES[id].label + " counter for OBS"), examples[id][0],
      ]])),
      "/guides/custom-counters": [t("Cách tạo bộ đếm riêng cho livestream", "How to create custom counters for a stream"),
        t("Nổ ba thì ghi X3, muốn đếm kèo riêng như BONUS cũng chiều luôn, lên cả bảng đếm lẫn OBS.", "Log triple pulls as X3 or chase your own goal like BONUS, on both your dashboard and OBS.")],
      "/guides/obs-overlay": [t("Cách thêm bộ đếm gacha vào OBS", "How to add a gacha counter to OBS"),
        t("Gắn Browser Source để số từ bảng đếm bay thẳng lên stream. Nhớ test ở một scene riêng trước khi lên sóng.", "Use a Browser Source to push dashboard results to your stream. Test it in a separate scene before you go live.")],
      "/tools/50-50-calculator": [t("Tính tỷ lệ thắng 50/50", "50/50 win rate calculator"),
        t("Nhập số lần ăn và lệch, tính ngay trên máy xem nhân phẩm tới đâu. Khỏi đăng nhập.", "Punch in your wins and losses to get your rate on this device. No sign-in required.")],
      "/about": [t("Giới thiệu Character Counter", "About Character Counter"),
        t("Entering5824 làm tool free này để anh em ghi sổ roll, còn streamer thì khoe bộ đếm trên OBS.", "Entering5824 built this free tool so players can track pulls and streamers can show counters in OBS.")],
      "/": [t("Bộ đếm gacha 50/50 và overlay OBS", "Gacha 50/50 counter and OBS overlays"),
        t("Tự tay ghi nhân vật với trang bị, soi tỷ lệ ăn 50/50 rồi bắn thẳng lên OBS cho chat xem. Free, khỏi liên kết acc game.", "Log characters and gear by hand, track your win rate and show chat live in OBS. Free, with no game account connection required.")],
      "/showcase": [t("Thống kê gacha cộng đồng", "Community gacha statistics"),
        t("Xem cả làng đếm tới đâu ở từng game, và bao nhiêu acc có cập nhật trong 7 ngày qua.", "See counter totals by game and how many accounts posted updates in the last seven days.")],
      "/privacy": [t("Quyền riêng tư","Privacy"), t("Dữ liệu công khai, lưu trữ và cách tải hoặc xóa dữ liệu cá nhân.", "Public data, retention and how to export or delete your records.")],
      "/terms": [t("Điều khoản sử dụng","Terms of use"), t("Quy định sử dụng bộ đếm, hình ảnh game và đóng góp tự nguyện.", "Rules for using counters, game artwork and voluntary contributions.")],
      "/takedown": [t("Yêu cầu gỡ nội dung","Takedown requests"), t("Cách gửi bằng chứng về quyền sở hữu và yêu cầu xem xét lại.", "How to submit ownership evidence and request a review.")],
    },
    start: t("Tạo acc ngay", "Sign up"),
    login: t("Đăng nhập","Sign in"),
    guide: t("Đưa bộ đếm lên sóng với OBS", "Get your counter on stream"),
    demoVideoLabel: t("Xem Entering quất bộ đếm Genshin Impact trên YouTube", "Watch Entering run the Genshin Impact counter on YouTube"),
    steps: [
      t("Đăng nhập rồi chọn game trên bảng đếm.", "Sign in and pick your game on the dashboard."),
      t("Trên bảng đếm, mở OBS Overlay, chọn mẫu ưng bụng rồi nhấn nút sao chép URL.", "On the dashboard, open OBS Overlay, pick a layout you like and copy its URL."),
      t("Trong OBS Studio, chọn Sources → + → Browser. Dán link vào và đặt kích thước 1920 × 1080.", "In OBS Studio, choose Sources → + → Browser. Paste the link and set the size to 1920 × 1080."),
      t("Cộng thử một bộ đếm, ngó OBS xem số nhảy chưa rồi hoàn tác.", "Bump a counter, check OBS, then undo the change."),
    ],
    faq: t("Chat hay hỏi gì?", "Chat keeps asking"),
    answers: [
      [t("Ăn 50/50 với lệch rate là sao?", "What counts as a 50/50 win or loss?"), t("Đang ở kèo 50/50 mà ra đúng nhân vật giới hạn trên banner là ăn (thắng), ra nhân vật thường là lệch (thua). Muốn đo chuẩn 50/50 thì đừng ghi mấy lượt bảo hiểm.", "On a 50/50, getting the featured character is a win. Getting a standard character is a loss. Leave guaranteed pulls out to track only true 50/50s.")],
      [t("Character Counter có free không?", "Is Character Counter free?"),t("Free nha. Không stream, không xài OBS vẫn ghi kết quả thoải mái.", "Yep. You can track results for free, with or without OBS.")],
      [t("Có phải liên kết acc game không?", "Do I need to connect my game account?"),t("Khỏi. Chỉ cần acc Character Counter, roll xong tự tay nhập kết quả.", "Nope. All you need is a Character Counter account. Enter your results by hand after each pull.")],
      [t("Ai soi được kết quả của mình?", "Who can see my results?"),t("Ai biết tên đăng nhập là xem được số liệu công khai, nên đặt biệt danh cho chắc nha.", "Anyone who knows your username can view your public counts, so go with a nickname.")],
      [t("Số trên OBS đứng hình, sao vậy?", "Why isn't my OBS overlay updating?"),t("Check mạng, xem trạng thái đồng bộ trên bảng đếm và coi link trong Browser Source đã đúng game chưa.", "Check your connection, the dashboard sync status and whether the Browser Source link matches your game.")],
      [t("Overlay ghi tiếng Anh với có chữ ký là sao?", "What do the labels and signature mean?"), t("WIN là số lần ăn, LOSS là số lần lệch, RATE là tỷ lệ ăn. Overlay xài nhãn tiếng Anh ngắn cho đỡ chật sóng. Entering5824 là chữ ký cố định của tác giả.", "WIN and LOSS count your results. RATE is your win percentage. Short English labels keep the overlay clean. Entering5824 is the creator’s fixed signature.")],
      [t("Tỷ lệ ăn 50/50 tính kiểu gì?", "How is the win rate calculated?"),t("Lấy số lần ăn chia cho tổng số lần ăn và lệch rồi nhân 100%. Ví dụ, 24 lần ăn và 16 lần lệch ra 60%. Con số này không đoán được lượt roll kế tiếp đâu, bớt copium nha.", "Divide wins by total wins and losses, then multiply by 100%. For example, 24 wins and 16 losses give 60%. It won’t predict your next pull, so easy on the copium.")],
    ],
  };
  const [definition, , manual, privacy, sync, labels, formula] = copy.answers;
  return { ...copy, articles: {
    ...Object.fromEntries(entries.map(([path, id]) => [path, [
      examples[id].slice(1),
      [t("Lập acc, ghi số thật", "Save your real results"), t("Số ở trên chỉ là hàng mẫu. Đăng ký thì game anh em chọn được giữ trên thiết bị này. Đăng nhập xong tự nhập kết quả thật vào bảng đếm.", "Those are sample counts. Your game pick stays on this device when you register. Sign in and log your actual results on the dashboard.")],
    ]])),
    "/tools/50-50-calculator": [formula, definition,
      [t("Ví dụ: lệch xong tới bảo hiểm", "Example: a loss, then the guarantee"), t("Lệch một phát, húp bảo hiểm, rồi ăn kèo 50/50 kế tiếp. Chỉ nhập 1 lần ăn và 1 lần lệch. Tỷ lệ là 50% trên hai lượt đủ điều kiện.", "You lose, collect the guaranteed character, then win a 50/50. Enter one win and one loss. That’s 50% across two eligible pulls.")]],
    "/guides/custom-counters": [
      [t("Thêm X3 chỗ nào?", "Where do I add X3?"), t("Đăng nhập, chọn game rồi tìm ô tên bộ đếm ngay dưới X2 trong Tổng kết quả. Gõ X3, nhấn Enter hoặc dấu cộng bên cạnh ô là xong.", "Sign in, pick your game and find the counter name field below X2 in the results panel. Type X3, then press Enter or hit the plus button beside the field.")],
      [t("Khi nào thì cộng X3?", "When do I bump X3?"), t("Nếu X3 dùng để đếm số lần roll x10 mà nổ ba nhân vật, thì mỗi lần dính cộng một. Ăn với lệch vẫn ghi riêng để tính tỷ lệ 50/50.", "If X3 tracks ten-pulls that drop three characters, add one each time it happens. Still log wins and losses separately for your 50/50 rate.")],
      [t("Sao đặt tên bị từ chối?", "Why did my name get rejected?"), t("Mỗi game tối đa 5 bộ đếm riêng. Tên không được trùng, dài 1–10 ký tự, mở đầu bằng A–Z hoặc số. Chèn khoảng trắng và dấu gạch ngang ở giữa thì được. Né mấy tên dành riêng như WIN, LOSS và X2.", "Each game supports up to 5 custom counters. Choose unique names of 1–10 characters starting with A–Z or a digit. Spaces and hyphens are fine between words. Skip reserved names such as WIN, LOSS and X2.")],
      [t("X3 không hiện trên OBS?", "Why is X3 missing from OBS?"), t("Bộ đếm riêng đang bằng 0 sẽ tàng hình trên overlay. Trước giờ live, cộng thử X3 lên 1, đợi đồng bộ rồi check source đúng game. Test xong nhớ trừ lại.", "Custom counters at zero stay hidden on the overlay. Before your stream, set X3 to 1, wait for sync and check the source for the selected game. Undo the test change afterwards.")]],
    "/guides/obs-overlay": [
      [t("1. Dọn sẵn bảng đếm", "1. Prep your dashboard"), t("Đăng nhập, chọn đúng game. Xài biệt danh nha, vì người xem thấy được số liệu công khai.", "Sign in and pick the right game. Use a nickname because viewers can see public counts.")],
      [t("2. Copy URL overlay", "2. Grab the overlay URL"), copy.steps[1]],
      [t("3. Tạo Browser Source", "3. Add a Browser Source"), copy.steps[2]],
      [t("4. Test trước khi lên sóng", "4. Test before you go live"), copy.steps[3]],
      sync, [t("Nguồn vẫn trắng trơn?", "Still blank?"), t("Mở URL trong cửa sổ riêng tư. Có hình thì check biểu tượng con mắt và thứ tự nguồn trong OBS. Trang vẫn trắng thì sao chép lại URL mới từ bảng đếm.", "Open the URL in a private window. If it works, check the eye icon and layer order in OBS. If the page is still blank, copy a fresh URL from the dashboard.")], labels],
    "/about": [[t("Chơi được game nào?", "Supported games"), games], manual, privacy,
      [t("Đọc số Showcase sao cho đúng", "Reading Showcase numbers"), t("Showcase cộng các số do người dùng tự nhập, mà ai cũng sửa được bộ đếm của mình. Đừng lấy tổng này làm xác suất ra nhân vật trong game nha.", "Showcase adds up manually entered counts, and people can edit their own. Don’t read these totals as in-game drop rates.")]],
  }};
}