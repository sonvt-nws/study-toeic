# sync-api — lưu tiến độ học lên Vercel Blob

API nhỏ (1 file `api/progress.js`) chạy trên Vercel, **chỉ lưu tiến độ học** của trang TOEIC 900+
vào Vercel Blob, để dùng chung tiến độ trên máy tính, điện thoại…

Bảo mật:
- Mọi yêu cầu phải có khoá `SYNC_SECRET`; sai khoá bị chặn và làm chậm 1 giây.
- Nội dung được **mã hoá AES-256-GCM** trước khi lưu; file lưu ở chế độ private (hoặc public với tên không đoán được).
- `BLOB_READ_WRITE_TOKEN` chỉ nằm trong biến môi trường Vercel, không bao giờ lộ ra trình duyệt.
- Chỉ các trang trong `ALLOWED_ORIGINS` gọi được API.

## Cài đặt (một lần, ~10 phút)

### 1. Tạo Blob store
Vercel → **Storage** → **Create** → **Blob**. Đặt tên tuỳ ý. Nếu được chọn chế độ truy cập, chọn **Private**.

### 2. Tạo project từ repo này
Vercel → **Add New… → Project** → **Import** repo `study-toeic`.
- **Root Directory**: bấm *Edit* → chọn **`sync-api`** (quan trọng).
- **Framework Preset**: **Other**. Không cần Build Command.
- Bấm **Deploy** (lần đầu API sẽ báo "chưa cấu hình", bình thường).

### 3. Nối Blob store vào project
Mở Blob store → **Connect to Project** → chọn project vừa tạo → **Connect**
(Vercel tự thêm biến `BLOB_READ_WRITE_TOKEN`).

### 4. Thêm biến môi trường
Project → **Settings → Environment Variables**, thêm:

| Tên | Giá trị |
|---|---|
| `SYNC_SECRET` | chuỗi ngẫu nhiên ≥ 32 ký tự (xem cách tạo bên dưới) — đây là "mật khẩu đồng bộ" |
| `BLOB_ACCESS` | `public` — **chỉ thêm nếu Blob store của bạn hiện nhãn _Public_**; store Private thì bỏ qua |
| `ALLOWED_ORIGINS` | (tuỳ chọn) mặc định `https://sonvt-nws.github.io,http://localhost:5179` |

Tạo `SYNC_SECRET` — chọn một cách:
- Terminal: `openssl rand -hex 32`
- Hoặc mở Console của Chrome (F12) và chạy: `crypto.randomUUID().replaceAll('-','') + crypto.randomUUID().replaceAll('-','')`

Lưu chuỗi này vào trình quản lý mật khẩu. **Không gửi cho ai.**

### 5. Deploy lại
Project → **Deployments** → bản mới nhất → **⋯ → Redeploy** (để nhận biến môi trường mới).

### 6. Kết nối trên trang học
Mở trang học → **Cài đặt → Đồng bộ tiến độ** → nhập:
- **Địa chỉ API**: domain của project, ví dụ `https://toeic-sync-xxxx.vercel.app`
- **Khoá**: `SYNC_SECRET`

Làm bước này trên mỗi thiết bị.

## Kiểm tra nhanh
Mở `https://<domain>/api/progress` trên trình duyệt → phải thấy `{"error":"Khoá đồng bộ không đúng."}`
(nghĩa là API chạy và đang khoá đúng). Nếu thấy "chưa cấu hình" → xem lại bước 3–5.

## Hạn mức gói miễn phí
Blob Hobby: 1 GB lưu trữ, 10.000 lượt đọc và 2.000 lượt ghi mỗi tháng. Tiến độ chỉ vài chục KB;
trang tự gom thay đổi 5 phút mới ghi một lần nên một người học mỗi ngày vẫn dư hạn mức.
