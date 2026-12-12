# AniVFX

Ứng dụng khám phá anime bằng dữ liệu AniList, xem trailer và video, theo dõi danh sách yêu thích cùng tiến độ xem.

## Công nghệ

- Next.js 16, React 19 và TypeScript
- Zustand cho trạng thái giao diện và tiến độ xem trong trình duyệt
- `@vntez/sdk` cho đăng nhập VNTEZ IAM bằng OAuth 2.0 PKCE
- HLS.js cho phát video HLS

## Chạy trên máy cá nhân

Cần Bun 1.4.3 theo trường `packageManager` trong `package.json`.

```bash
bun install
bun dev
```

Mở `http://localhost:3000`. Có thể tạo `.env.local` với các biến sau:

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
CONSUMET_API_URL=https://<dia-chi-consumet-api>
ANILIST_CLIENT_ID=
ANILIST_CLIENT_SECRET=
```

`NEXT_PUBLIC_SITE_URL` dùng cho URL canonical, sitemap và API nội bộ khi chạy phía server; Vercel có giá trị mặc định từ `VERCEL_PROJECT_PRODUCTION_URL`. `CONSUMET_API_URL` là tùy chọn, dùng làm nguồn dự phòng cho API stream Consumet. Khi không cấu hình biến này, ứng dụng vẫn thử nguồn PhimAPI.

AniList OAuth là tùy chọn và chỉ cần bật nếu muốn đồng bộ tiến độ. Tạo OAuth client trong AniList Developer Settings, đặt `ANILIST_CLIENT_ID` và `ANILIST_CLIENT_SECRET` ở môi trường server, rồi đăng ký callback chính xác là `https://<domain>/api/auth/anilist/callback` (local: `http://localhost:3000/api/auth/anilist/callback`). Secret không có tiền tố `NEXT_PUBLIC_` và không được đưa vào browser bundle. Token được lưu trong cookie `HttpOnly`; ứng dụng chỉ gửi tiến độ sau khi người dùng bật đồng bộ trong thư viện.

## Lệnh

| Lệnh | Mục đích |
| --- | --- |
| `bun dev` | Chạy môi trường phát triển |
| `bun run build` | Tạo bản build production |
| `bun start` | Chạy bản build production |
| `bun run lint` | Kiểm tra quy tắc Biome |
| `bun run test:player` | Chạy bộ kiểm tra player |

## Cấu trúc dữ liệu

- Các trang gọi dữ liệu anime qua `/api/anilist`.
- `/api/stream` tìm và xác minh nguồn phát từ các provider đã tích hợp.
- Tiến độ xem và lựa chọn phát tự động lưu cục bộ trong trình duyệt.
- Đăng nhập dùng browser client của VNTEZ IAM với `appId` `ani-vfx`; không cần đặt client secret phía trình duyệt.

## Lưu ý khi nâng `@vntez/sdk`

Ứng dụng dùng `@vntez/sdk` `0.2.0`. Phiên bản này giữ nguyên API browser mà app đang gọi, đồng thời namespace phiên OAuth theo `appId`. SDK không chuyển các phiên cũ sang namespace mới, vì vậy người đã đăng nhập cần đăng nhập lại sau lần nâng cấp này. Tiến độ xem được lưu riêng và không bị ảnh hưởng.

SDK cũng có entry point `@vntez/sdk/server` cho luồng OAuth phía server. AniVFX hiện chưa dùng luồng đó; nếu chuyển sang confidential client, cần quản lý transaction OAuth và phiên ứng dụng ở server, giữ secret ngoài bundle trình duyệt.
