# 🎯 TOEIC 900+ — Lộ trình tự học 4 kỹ năng

Website tự học TOEIC **Listening · Reading · Speaking · Writing**, dành cho người mất gốc, đi từ cơ bản đến **900+ LR** và **180+ SW** trong 2–3 tháng.
Chạy hoàn toàn tĩnh trên **GitHub Pages**: không cần server hay database. Nội dung để trong các file JSON, tiến độ học lưu trên trình duyệt.

👉 Bản online: https://sonvt-nws.github.io/study-toeic/

## Tính năng

| Mục | Nội dung |
|---|---|
| 🗺️ **Lộ trình 12 tuần** | 84 ngày, 4 giai đoạn (Xây nền → Kỹ năng LR → Nâng cao & SW → Luyện đề). Mỗi ngày có danh sách nhiệm vụ; làm xong thì nhiệm vụ tự được đánh dấu. |
| 📚 **Từ vựng** | 30 chủ đề × 30 từ (900 từ), có IPA, ví dụ, họ từ và bẫy TOEIC. Học bằng flashcard lặp lại ngắt quãng (Leitner), kèm quiz nghĩa/nghe. |
| ✏️ **Ngữ pháp** | 24 chủ điểm, giải thích bằng tiếng Việt cho người mất gốc. Mỗi bài có 15 câu luyện kiểu Part 5 kèm giải thích. |
| 🎧 **Listening** | Part 1–4 đúng format ETS (tranh, hỏi–đáp, hội thoại 3 người, câu hỏi biểu đồ, câu hỏi hàm ý). Audio đọc bằng giọng Mỹ/Anh/Úc/Canada, có transcript và bản dịch. |
| 📖 **Reading** | Part 5 (150 câu, 5 set), Part 6 (12 đoạn, có câu chèn), Part 7 (đoạn đơn, chuỗi tin nhắn, đoạn đôi/ba). Có đồng hồ bấm giờ và giải thích dẫn chứng. |
| 🎤 **Speaking** | 5 dạng câu hỏi (Q1–11), bấm giờ chuẩn bị và trả lời đúng như đề, ghi âm để nghe lại, nhận diện giọng nói, bài mẫu và ghi chú phát âm. |
| 📝 **Writing** | Q1–5 viết câu theo tranh, Q6–7 trả lời email, Q8 bài luận. Có đồng hồ, đếm từ, checklist tự chấm và bài mẫu. |
| 🏁 **Thi thử** | Mini test LR 50 câu, Full test LR 200 câu (ước tính điểm theo thang 990), thi thử SW đầy đủ. Có lịch sử điểm. |
| 💾 **Sao lưu** | Xuất/nhập tiến độ ra file JSON để chuyển sang máy khác. |

## Cấu trúc thư mục

```
public/
  data/                    ← TOÀN BỘ NỘI DUNG (JSON) — xem public/data/SCHEMA.md
    manifest.json          ← danh mục, sinh tự động
    roadmap.json           ← lộ trình 12 tuần, sinh từ tools/build-roadmap.mjs
    strategies.json        ← cấu trúc đề + mẹo từng part
    scenes.json            ← mô tả các ảnh minh họa
    vocab/vNN-*.json       ← 30 chủ đề từ vựng
    grammar/gNN-*.json     ← 24 bài ngữ pháp
    listening/part1..4.json
    reading/part5-set1..5.json, part6.json, part7-single.json, part7-multi.json
    speaking/*.json        ← 5 dạng câu Speaking
    writing/*.json         ← 3 dạng câu Writing
  assets/
    images/scenes/*.svg    ← tranh dùng cho Part 1, Speaking Q3-4, Writing Q1-5
    audio/                 ← (tùy chọn) file mp3; không có thì app đọc bằng TTS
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

## Audio

Mặc định, app dùng **Web Speech API** của trình duyệt để đọc. Edge có giọng "Natural" rất tự nhiên; Chrome và Safari cũng dùng tốt.
Nếu muốn có file mp3 cố định, chạy script tùy chọn sau (cần Python và mạng):

```bash
pip install edge-tts
python3 tools/gen_audio.py      # tạo public/assets/audio/*.mp3 và ghi trường "audio" vào JSON listening
```

## Nguồn tham khảo cấu trúc đề

- ETS – TOEIC Listening & Reading: https://www.ets.org/toeic/about/listening-reading.html
- ETS – TOEIC Speaking & Writing: https://www.ets.org/toeic/about/speaking-writing.html

Toàn bộ câu hỏi, bài đọc và bài mẫu đều **tự biên soạn** theo format chính thức, không sao chép đề có bản quyền.
