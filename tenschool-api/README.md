# tenschool-api

API chuyển đổi Thời khóa biểu Toán TENS 2K9 (`https://lotrinh2k9.tenschool.vn/thoi-khoa-bieu`) sang JSON chuẩn cho **StudyOS 2027** (hỗ trợ chạy cục bộ bằng Node.js 18+ hoặc deploy miễn phí lên Cloudflare Workers).

## Endpoints

- `GET /api` — Thông tin API và danh sách endpoint
- `GET /api/timetable` — Lấy thời khóa biểu từ cache (tự fetch nếu chưa có cache)
- `POST /api/timetable/refresh` — Làm mới thời khóa biểu từ trang nguồn (tôn trọng `REFRESH_COOLDOWN_SECONDS` và `REFRESH_SECRET` nếu đặt)
- `GET /api/home` — Lấy thông tin trang chủ TENS
- `POST /api/home/refresh` — Làm mới thông tin trang chủ
- `POST /api/refresh` — Làm mới cả `timetable` và `home`
- `GET /api/page?path=/thoi-khoa-bieu` — Đọc một trang cùng origin trên `lotrinh2k9.tenschool.vn`
- `POST /api/page/refresh?path=/thoi-khoa-bieu` — Làm mới trang đó

## Chạy cục bộ (Local Test Server)

Yêu cầu Node.js 18+ (không cần cài thêm package npm):

```bash
cd tenschool-api
node server.mjs
```

Hoặc có đặt cổng và khóa bảo vệ làm mới:

```bash
PORT=8788 REFRESH_SECRET=my-secret node server.mjs
```

Mở trang demo tại `http://localhost:8788` hoặc gọi `http://localhost:8788/api/timetable`.

## Deploy lên Cloudflare Workers

1. Đăng nhập Cloudflare (chỉ cần lần đầu):
   ```bash
   npx wrangler login
   ```
2. (Tùy chọn) Tạo KV Namespace để giữ cache lâu dài giữa các request:
   ```bash
   npx wrangler kv namespace create CACHE
   ```
   Sau đó bỏ comment khối `[[kv_namespaces]]` trong `wrangler.toml` và điền `id`.
3. (Tùy chọn) Đặt `REFRESH_SECRET` để bảo vệ các endpoint `POST */refresh`:
   ```bash
   npx wrangler secret put REFRESH_SECRET
   ```
4. Deploy Worker:
   ```bash
   npx wrangler deploy
   ```
5. Dán URL Worker (dạng `https://tenschool-api.<subdomain>.workers.dev`) và `Refresh Secret` (nếu có) vào phần Cài đặt của modal **TKB Toán TENS** trong StudyOS 2027.
