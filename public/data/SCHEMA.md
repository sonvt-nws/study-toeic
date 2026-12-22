# Cấu trúc dữ liệu (JSON schema)

Toàn bộ nội dung học nằm trong `public/data/` dưới dạng JSON (UTF-8, không comment, 2-space indent).
Ảnh nằm ở `public/assets/images/`, âm thanh ở `public/assets/audio/` (trong JSON ghi đường dẫn tương đối `assets/...`) (tùy chọn — nếu không có file audio,
app sẽ đọc bằng Text-to-Speech của trình duyệt).

Quy ước chung:
- Mọi giải thích dành cho người học viết bằng **tiếng Việt** (`*_vi`), nội dung đề thi viết bằng **tiếng Anh**.
- `answer` luôn là **chỉ số (0-based)** của đáp án đúng trong `options`.
- `level`: `1` = cơ bản (mục tiêu 300-500), `2` = trung cấp (500-750), `3` = nâng cao (750-990).
- `id` là duy nhất trong toàn bộ project.
- Nội dung là **tự biên soạn theo format TOEIC**, không sao chép đề có bản quyền.

---

## `data/manifest.json`
Danh mục mọi file — app đọc file này đầu tiên.
```json
{
  "vocab":    [{ "id": "v01", "file": "vocab/v01-foundation-verbs.json", "title": "...", "title_vi": "...", "level": 1, "count": 30 }],
  "grammar":  [{ "id": "g01", "file": "grammar/g01-parts-of-speech.json", "title": "...", "title_vi": "...", "level": 1 }],
  "listening":[{ "part": 1, "file": "listening/part1.json" }, ...],
  "reading":  [{ "part": 5, "file": "reading/part5-set1.json" }, ...],
  "speaking": [{ "id": "read-aloud", "file": "speaking/read-aloud.json" }, ...],
  "writing":  [{ "id": "picture-sentence", "file": "writing/picture-sentence.json" }, ...]
}
```

## Vocabulary — `data/vocab/vNN-<slug>.json`
```json
{
  "id": "v05",
  "title": "Offices",
  "title_vi": "Văn phòng",
  "level": 1,
  "words": [
    {
      "word": "stationery",
      "ipa": "/ˈsteɪʃəneri/",
      "pos": "n",
      "meaning_vi": "văn phòng phẩm",
      "example": "Please order more stationery before Friday.",
      "example_vi": "Vui lòng đặt thêm văn phòng phẩm trước thứ Sáu.",
      "family": "station (n)",          // tùy chọn: word family / từ liên quan
      "collocations": ["office stationery"],   // tùy chọn
      "note_vi": "Đừng nhầm với stationary (đứng yên)"   // tùy chọn: bẫy TOEIC
    }
  ]
}
```
`pos`: n, v, adj, adv, prep, conj, phr (cụm), phrv (phrasal verb).

## Grammar — `data/grammar/gNN-<slug>.json`
```json
{
  "id": "g03",
  "title": "Present Simple & Present Continuous",
  "title_vi": "Hiện tại đơn & hiện tại tiếp diễn",
  "level": 1,
  "summary_vi": "1-2 câu tóm tắt",
  "sections": [
    {
      "heading": "1. Cấu trúc",
      "content": "Giải thích tiếng Việt. Hỗ trợ markdown tối giản: **đậm**, *nghiêng*, `code`, xuống dòng, danh sách bắt đầu bằng '- ', bảng dạng | a | b |.",
      "examples": [{ "en": "She works in sales.", "vi": "Cô ấy làm ở bộ phận kinh doanh." }]
    }
  ],
  "toeic_tips": ["Mẹo nhận diện trong Part 5..."],
  "exercises": [
    {
      "q": "Mr. Kim usually ------- the train to work.",
      "options": ["take", "takes", "taking", "is taken"],
      "answer": 1,
      "explain_vi": "Chủ ngữ số ít + 'usually' → hiện tại đơn, động từ thêm -s."
    }
  ]
}
```

## Listening — `data/listening/partN.json`
Mỗi file: `{ "part": N, "title": "...", "title_vi": "...", "directions_vi": "...", "items": [...] }`

Giọng đọc: `"accent"` ∈ `"US" | "UK" | "AU" | "CA"`. Người nói: `"M"` (nam), `"W"` (nữ), `"M2"`, `"W2"`.
Trường `audio` (tùy chọn) = đường dẫn file trong `assets/audio/`; nếu không có, app dùng TTS.

### Part 1 – Photographs
```json
{ "id": "l1-001", "level": 1, "image": "assets/images/photos/p01-office-typing.jpg", "accent": "US",
  "options": ["(A) text", "(B) text", "(C) text", "(D) text"],   // KHÔNG chứa "(A)" — chỉ text thuần
  "answer": 2, "explain_vi": "..." }
```
(`options` chỉ chứa câu thuần, ví dụ `"A man is typing on a keyboard."`)

### Part 2 – Question-Response
```json
{ "id": "l2-001", "level": 1, "accent": "UK", "question": "Where is the meeting being held?",
  "options": ["At two o'clock.", "In conference room B.", "Yes, I'll be there."],
  "answer": 1, "explain_vi": "...", "type": "wh-where" }
```
`type`: wh-who, wh-what, wh-when, wh-where, wh-why, wh-how, yes-no, choice, tag, negative, suggestion, statement, indirect.

### Part 3 – Conversations / Part 4 – Talks
```json
{ "id": "l3-001", "level": 2, "accent": "US", "topic": "office",
  "script": [ { "speaker": "W", "text": "..." }, { "speaker": "M", "text": "..." } ],
  "graphic": null,   // tùy chọn: { "type": "table", "title": "...", "rows": [["Floor","Dept"],["1","Sales"]] }
  "questions": [
    { "q": "What are the speakers discussing?", "options": ["...","...","...","..."], "answer": 0, "explain_vi": "..." }
  ],
  "translation_vi": "Bản dịch tóm tắt hội thoại" }
```
Part 4: `script` chỉ có một speaker; thêm `"talk_type"`: announcement, voicemail, advertisement, news, tour, meeting-excerpt, speech, broadcast.

## Reading — `data/reading/`
### Part 5 – Incomplete Sentences — `part5-setN.json`
```json
{ "part": 5, "set": 1, "title": "...", "items": [
  { "id": "r5-001", "level": 1, "q": "The manager asked all staff to submit ------- reports by Friday.",
    "options": ["they", "their", "them", "theirs"], "answer": 1,
    "category": "pronoun", "explain_vi": "...", "translation_vi": "..." } ] }
```
`category`: word-form, verb-tense, pronoun, preposition, conjunction, vocabulary, relative, comparison, passive, gerund-infinitive, quantifier, adverb, subject-verb.

### Part 6 – Text Completion / Part 7 – Reading Comprehension — `part6.json`, `part7-single.json`, `part7-multi.json`
```json
{ "id": "r6-001", "level": 2, "doc_type": "email",
  "passages": [ { "title": "To: ... / Subject: ...", "text": "Paragraph 1 ... -------(1)-------- ...\n\nParagraph 2 ..." } ],
  "questions": [
    { "q": "1", "options": ["...","...","...","..."], "answer": 0, "explain_vi": "...", "type": "sentence-insert" } ],
  "translation_vi": "..." }
```
- Part 6: chỗ trống trong text đánh dấu `[1]`, `[2]`, `[3]`, `[4]`; question `q` = `"[1]"`... Một câu là dạng chèn cả câu (`type: "sentence-insert"`).
- Part 7 multi: `passages` có 2 hoặc 3 phần tử (double / triple passage). `doc_type`: email, letter, memo, notice, advertisement, article, form, invoice, schedule, text-chain, web-page, review.

## Kho đề kiểm tra tuần — `data/exam/*.json`
Cùng cấu trúc item với Listening/Reading, thêm `"key"` ở đầu file: `"1"`…`"6"`, `"7s"` (đoạn đơn), `"7m"` (đoạn đôi/ba).
Id bắt đầu bằng `x` (`x2-001`, `x7m-004`…). Các câu này CHỈ xuất hiện trong bài kiểm tra tuần. Câu nghe bắt buộc có audio.
`explain_vi` không nhắc chữ cái A/B/C/D vì thứ tự đáp án có thể bị xáo.

## Speaking — `data/speaking/<task>.json`
```json
{ "id": "read-aloud", "title": "Read a Text Aloud", "title_vi": "Đọc to đoạn văn",
  "questions": "1-2", "prep_seconds": 45, "response_seconds": 45,
  "scoring_vi": ["Phát âm", "Ngữ điệu và trọng âm"],
  "strategy_vi": ["..."],
  "templates": [ { "label_vi": "Mở đầu", "en": "This is a picture of ..." } ],   // tùy chọn
  "items": [
    { "id": "s-ra-001", "level": 2,
      "prompt": "Text / câu hỏi tiếng Anh",
      "context": "Tùy chọn: thông tin bổ sung (ví dụ lịch trình cho Q8-10, dạng text nhiều dòng)",
      "image": "assets/images/photos/pNN-xxx.jpg",   // chỉ cho describe-picture
      "sub_questions": [ { "q": "...", "prep_seconds": 3, "response_seconds": 15, "sample": "..." } ],  // cho respond-questions / respond-info
      "sample": "Câu trả lời mẫu tiếng Anh (mức 180-200)",
      "sample_vi": "Dịch / ghi chú",
      "pronunciation_notes_vi": ["read-aloud: từ khó, chỗ ngắt, nối âm"] }
  ] }
```
Tasks: `read-aloud` (Q1-2, 45s/45s), `describe-picture` (Q3-4, 45s/30s), `respond-questions` (Q5-7, 3s; 15s,15s,30s),
`respond-info` (Q8-10, đọc 45s; 3s; 15s,15s,30s), `express-opinion` (Q11, 45s/60s).

## Writing — `data/writing/<task>.json`
```json
{ "id": "picture-sentence", "title": "...", "title_vi": "...", "questions": "1-5", "minutes": 8,
  "scoring_vi": ["..."], "strategy_vi": ["..."], "templates": [...],
  "items": [
    { "id": "w-ps-001", "level": 1, "image": "assets/images/photos/pNN-xxx.jpg",
      "keywords": ["woman", "carry"],          // picture-sentence
      "prompt": "Đề (email / câu hỏi essay)",   // email / opinion-essay
      "directions": "Respond to the email as Ms. Lee. In your email, ask TWO questions and make ONE suggestion.",
      "samples": ["Câu/bài mẫu 1", "Câu/bài mẫu 2"],
      "notes_vi": "..." }
  ] }
```
Tasks: `picture-sentence` (Q1-5, 8 phút cho cả 5 câu), `email-response` (Q6-7, 10 phút/email), `opinion-essay` (Q8, 30 phút, ≥300 từ).

## Strategies — `data/strategies.json`
```json
{ "parts": [ { "key": "L1", "skill": "listening", "title_vi": "Part 1 – Mô tả tranh",
    "format_vi": "6 câu ...", "tips_vi": ["..."], "traps_vi": ["..."] } ] }
```
key: L1..L4, R5..R7, S1..S5 (theo task speaking), W1..W3.

## Roadmap — `data/roadmap.json`
```json
{ "weeks": [ { "week": 1, "phase": 1, "title_vi": "...", "goal_vi": "...",
  "days": [ { "day": 1, "title_vi": "...", "tasks": [
     { "type": "vocab", "ref": "v01", "label_vi": "Học 30 từ ..." },
     { "type": "grammar", "ref": "g01" },
     { "type": "listening", "ref": "1", "count": 6 },
     { "type": "reading", "ref": "5", "count": 15 },
     { "type": "speaking", "ref": "read-aloud", "count": 2 },
     { "type": "writing", "ref": "picture-sentence", "count": 5 },
     { "type": "review", "label_vi": "Ôn flashcard đến hạn" },
     { "type": "test", "ref": "mini", "label_vi": "Mini test" } ] } ] } ] }
```

## Ảnh — `assets/images/photos/*.jpg`
Ảnh chụp thật, giấy phép mở (CC0 / CC BY / CC BY-SA / Public Domain), rộng 960px.
Mỗi ảnh phải có một mục trong `data/photos.json`: `{ file, desc, creator, license, license_url, source_url }` (app tự hiển thị dòng ghi công).
