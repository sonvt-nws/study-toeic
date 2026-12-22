# 🎯 TOEIC 900+ — Lộ trình tự học 4 kỹ năng

Website tự học TOEIC **Listening · Reading · Speaking · Writing**, dành cho người mất gốc, đi từ cơ bản đến **900+ LR** và **180+ SW** trong khoảng 8 tháng, mỗi ngày 30–60 phút.
Chạy hoàn toàn tĩnh trên **GitHub Pages**: không cần server hay database. Giao diện React + **Ant Design** (theme cam, có chế độ tối). Nội dung để trong các file JSON, ảnh và audio là file tĩnh, tiến độ học lưu trên trình duyệt.

👉 Bản online: https://sonvt-nws.github.io/study-toeic/

## Tính năng

| Mục | Nội dung |
|---|---|
| 🗺️ **Lộ trình 8 tháng** | 34 tuần · 238 buổi, mỗi buổi 30–60 phút, 4 giai đoạn (Xây nền → Kỹ năng LR → Nâng cao & SW → Luyện đề). Tiến độ tính theo buổi: rảnh học vượt, bận nghỉ, mở lại là học tiếp đúng buổi đang dở. Làm xong nhiệm vụ tự được đánh dấu. |
| 📚 **Từ vựng** | 40 chủ đề × 30 từ (1.200 từ, có audio phát âm), có IPA, ví dụ, họ từ và bẫy TOEIC. Học bằng flashcard lặp lại ngắt quãng (Leitner), kèm quiz nghĩa/nghe. |
| ✏️ **Ngữ pháp** | 24 chủ điểm, giải thích bằng tiếng Việt cho người mất gốc. Mỗi bài có 15 câu luyện kiểu Part 5 kèm giải thích. |
| 🎧 **Listening** | Part 1–4 đúng format ETS: 80 câu ảnh chụp thật, 300 câu hỏi–đáp, 100 hội thoại, 74 bài nói ( hỏi–đáp, hội thoại 3 người, câu hỏi biểu đồ, câu hỏi hàm ý). Audio mp3 giọng neural theo 4 accent Mỹ/Anh/Úc(+NZ)/Canada, mỗi người nói một giọng; trình phát có tua, đổi tốc độ, bấm từng câu transcript để nghe lại (shadowing). Thêm 40 bài **giọng người thật** VOA Learning English (public domain) có câu hỏi. |
| 📖 **Reading** | Part 5 (450 câu, 15 set), Part 6 (44 đoạn, có câu chèn), Part 7 (70 đoạn đơn có chuỗi tin nhắn, 40 bộ đoạn đôi/ba). Có đồng hồ bấm giờ và giải thích dẫn chứng. |
| 🎤 **Speaking** | 5 dạng câu hỏi (Q1–11), bấm giờ chuẩn bị và trả lời đúng như đề, ghi âm để nghe lại, nhận diện giọng nói, bài mẫu và ghi chú phát âm. |
| 📝 **Writing** | Q1–5 viết câu theo tranh, Q6–7 trả lời email, Q8 bài luận. Có đồng hồ, đếm từ, checklist tự chấm và bài mẫu. |
| 🏁 **Thi thử** | Mini test LR 50 câu, Full test LR 200 câu (ước tính điểm theo thang 990), thi thử SW đầy đủ. Có lịch sử điểm. |
| 🔗 **Tài nguyên** | Link đề mẫu chính thức miễn phí của ETS/IIG và các trang luyện đề Việt Nam & quốc tế (làm trực tiếp trên trang gốc), ghi công ảnh. |
| 📝 **Kiểm tra cuối tuần** | 34 đề (36–52 câu) đúng các part và ngữ pháp đang học. Listening phát một lần, Reading 45 giây/câu như đề thật. Đạt 60–85% (tăng dần) mới mở tuần sau; chưa đạt thì chữa câu sai và thi lại đề khác. Có kho riêng 814 câu tự biên soạn chỉ dùng cho các đề này (`data/exam/`), chia đều cho 34 tuần, cộng thêm khoảng 1/3 ngân hàng luyện tập được để dành. |
| ☁️ **Đồng bộ** | Tự lưu tiến độ trong trình duyệt; dán một token GitHub (quyền gist) ở Cài đặt để dùng chung tiến độ giữa máy tính và điện thoại qua một gist bí mật. |
| 💾 **Sao lưu** | Xuất/nhập tiến độ ra file JSON để chuyển sang máy khác. |

## Cấu trúc thư mục

```
public/
  data/                    ← TOÀN BỘ NỘI DUNG (JSON) — xem public/data/SCHEMA.md
    manifest.json          ← danh mục, sinh tự động
    roadmap.json           ← lộ trình 8 tháng (238 buổi), sinh từ tools/build-roadmap.mjs
    strategies.json        ← cấu trúc đề + mẹo từng part
    photos.json            ← ghi công/giấy phép từng ảnh
    resources.json         ← link tài nguyên ngoài
    listening-real/voa.json← bài nghe giọng thật VOA (public domain)
    vocab/vNN-*.json       ← 40 chủ đề từ vựng
    grammar/gNN-*.json     ← 24 bài ngữ pháp
    listening/part1*.json … part4*.json   ← mỗi part nhiều bộ (a, -b, -c)
    reading/part5-set1..15.json, part6*.json, part7-single*.json, part7-multi*.json
    exam/*.json            ← kho riêng của bài kiểm tra tuần (không xuất hiện trong bài luyện)
    speaking/*.json        ← 5 dạng câu Speaking
    writing/*.json         ← 3 dạng câu Writing
  assets/
    images/photos/*.jpg    ← ảnh thật cho Part 1, Speaking Q3-4, Writing Q1-5
    audio/                 ← mp3: listening/, vocab/, speaking/, voa/
src/                       ← React app (Vite)
tools/                     ← script sinh manifest/roadmap, kiểm tra dữ liệu, tạo audio
```

## Chạy trên máy

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # sinh roadmap + manifest, kiểm tra dữ liệu, build ra dist/
npm run validate   # chỉ kiểm tra dữ liệu JSON
```

## Thêm hoặc sửa nội dung

1. Sửa hoặc thêm file JSON trong `public/data/` theo đúng `public/data/SCHEMA.md`.
2. Chạy `npm run validate` để kiểm tra (id trùng, đáp án sai chỉ số, thiếu ảnh…).
3. Commit rồi push lên `main`. GitHub Actions sẽ tự build và deploy lên GitHub Pages.

`manifest.json` được sinh tự động, nên **không cần sửa tay**.

## Audio & ảnh

- **Audio**: file mp3 trong `public/assets/audio/`, tạo bằng giọng neural (Microsoft Edge Neural TTS) đúng 4 accent của đề TOEIC.
  Khi thêm hoặc sửa nội dung nghe, chạy lại lệnh dưới đây; file đã có sẽ được bỏ qua:

  ```bash
  pip install --target .pylib edge-tts imageio-ffmpeg
  PYTHONPATH=.pylib python3 tools/gen_audio.py            # listening + vocab + speaking
  PYTHONPATH=.pylib python3 tools/gen_audio.py listening  # chỉ listening
  ```

  Chỗ nào chưa có file mp3 thì app tự đọc bằng Text-to-Speech của trình duyệt.
- **Ảnh**: ảnh chụp thật có giấy phép mở (CC0 / CC BY / CC BY-SA / Public Domain) lấy qua Openverse, ghi công trong `public/data/photos.json` và trang Tài nguyên.
- **Đề / audio có bản quyền** (ETS, sách luyện thi): không đưa vào repo public này, chỉ dẫn link ở trang Tài nguyên.

## Nguồn tham khảo cấu trúc đề

- ETS – TOEIC Listening & Reading: https://www.ets.org/toeic/about/listening-reading.html
- ETS – TOEIC Speaking & Writing: https://www.ets.org/toeic/about/speaking-writing.html

Toàn bộ câu hỏi, bài đọc và bài mẫu đều **tự biên soạn** theo format chính thức, không sao chép đề có bản quyền.
