

## Cau hinh MongoDB Atlas

1. Tao project va cluster trong MongoDB Atlas.
2. Trong **Database Access**, tao database user rieng cho ung dung. Username/password nay khac tai khoan dang nhap Atlas.
3. Trong **Network Access**, them IP hien tai cua may chay server. Khong de `0.0.0.0/0` lau dai vi se mo ket noi tu moi dia chi IP.
4. Chon **Connect > Drivers > Node.js**, sao chep connection string dang `mongodb+srv://`.
5. Tao cau hinh server tu file mau:

   ```sh
   cd server
   cp .env.example .env
   ```

6. Mo `server/.env`, thay `MONGODB_URI` bang URI Atlas. Dien username, password va host cua cluster; giu database name `room_rental` va cac tham so query Atlas cung cap. Neu password co ky tu dac biet, URL-encode password truoc khi dua vao URI.
7. Dat `JWT_SECRET` thanh mot chuoi ngau nhien, dai va rieng cho moi moi truong. Khong commit file `.env` hoac chia se URI/password.

File `.env.example` chi chua placeholder an toan de co the dua vao Git. Neu da tung dua credential that len Git hoac chia se ra ngoai, hay doi password database user trong Atlas va cap nhat lai `MONGODB_URI`.

### Transaction cho hop dong

MongoDB multi-document transaction can replica set. Atlas cung cap replica set cho cluster, nen dung URI `mongodb+srv://` do Atlas tao va khong can tu them `replicaSet` vao URI. MongoDB local dang standalone khong ho tro transaction; neu gap loi `Transaction numbers are only allowed on a replica set member or mongos`, hay kiem tra URI dang tro toi Atlas cluster va server da nap dung file `server/.env`.

Khi viet thao tac hop dong co transaction, hay dung cung mot session cho moi truy van/ghi lien quan, truyen `{ session }` vao tung thao tac, chay trong `session.withTransaction(...)`, va ket thuc session trong `finally` bang `session.endSession()`. Khong chay cac thao tac trong cung transaction bang `Promise.all`.

## Chay ung dung

Mo terminal thu nhat:

```sh
cd server
npm install
npm run dev
```

Mo terminal thu hai:

```sh
cd client
npm install
npm run dev
```

Server chay mac dinh tai `http://localhost:5000`; client chay tren URL Vite hien trong terminal.

## Du lieu mau (seed)

Sau khi da cau hinh `server/.env` va server ket noi duoc MongoDB:

```sh
cd server
node seed.js --yes
```

Lenh nay **chi xoa cac du lieu seed cu gan voi tai khoan @seed.local** va tao du lieu demo: 2 chu tro, 4 nguoi thue, nha, phong, hop dong, 12 chi so dien nuoc, 12 hoa don, 3 yeu cau bao tri va 3 yeu cau lien he. Co the chay lai nhieu lan de reset du lieu demo. **Chay tren database demo rieng**, khong chay tren database nhom dang dung de test thu cong; se mat cac thay doi thu cong gan voi tai khoan seed.

### Tai khoan demo

Mat khau chung cho tat ca tai khoan: `Seed@123`

| Vai tro | Email |
|---|---|
| Chu tro 1 | landlord1@seed.local |
| Chu tro 2 | landlord2@seed.local |
| Nguoi thue | tenant1@seed.local ... tenant4@seed.local |

So lieu dung de doi chieu sau khi seed (landlord1): 2 phong trong; doanh thu thang 2026-08 la 9.905.000, 2026-09 la 6.720.000, 2026-10 la 3.737.500; cong no tong 9.437.500 (P101 va P102).

## Cac trang chinh (frontend)

| Duong dan | Ai truy cap | Mo ta |
|---|---|---|
| `/`, `/rooms` | Cong khai | Danh sach phong trong, loc theo gia va dien tich |
| `/rooms/:id` | Cong khai | Chi tiet phong |
| `/contact` | Cong khai | Gui lien he |
| `/login`, `/register` | Cong khai | Dang nhap, dang ky |
| `/landlord` | Chu tro | Quan ly nha va phong |
| `/landlord/agreements` | Chu tro | Hop dong |
| `/landlord/readings` | Chu tro | Nhap chi so dien nuoc |
| `/landlord/bills` | Chu tro | Hoa don |
| `/landlord/maintenance` | Chu tro | Yeu cau bao tri |
| `/landlord/inquiries` | Chu tro | Lien he khach gui toi phong cua minh |
| `/dashboard` | Chu tro | Phong trong, cong no, doanh thu theo thang |
| `/tenant` | Nguoi thue | Khu vuc nguoi thue |

Nguoi dung khong dung vai tro se bi chan boi `ProtectedRoute`; chua dang nhap se duoc chuyen ve `/login`.

## API cong khai va thong ke

- `GET /api/public/rooms`, `GET /api/public/rooms/:id`, `POST /api/public/inquiries` (gioi han so lan gui lien he, doi bang bien `INQUIRY_RATE_LIMIT` trong `.env`, mac dinh 5 lan moi 15 phut)
- `GET /api/inquiries` (chu tro, chi thay lien he gui toi phong cua minh)
- `GET /api/dashboard/vacant`, `/outstanding`, `/revenue` (chu tro, chi tinh du lieu nha cua minh)

Quy uoc: thanh cong tra `{ data }`, danh sach tra `{ data, page, limit, total }`, loi tra `{ error }`.

## Giá điện bậc thang (điểm cộng)

Mỗi nhà trọ có thể bật giá điện bậc thang (trang `/landlord`, form nhà trọ). Mỗi bậc gồm mốc kWh cộng dồn (`upTo`) và đơn giá; bậc cuối không giới hạn (`upTo: null`). Nếu không cấu hình bậc, hệ thống dùng `electricityRate` cố định như cũ.

Ví dụ `[{upTo:50,rate:1800},{upTo:100,rate:2000},{upTo:null,rate:2500}]`, dùng 120 kWh: 50×1800 + 50×2000 + 20×2500 = 240.000đ.

- API: `POST/PATCH /api/properties` nhận thêm `electricityTiers` (mảng rỗng = tắt bậc thang).
- Hóa đơn lưu sẵn chi tiết từng bậc (`electricity.tiers`) nên đổi giá sau này không làm đổi hóa đơn cũ; chi tiết hóa đơn và file PDF đều hiển thị từng bậc.
- Test: `cd server && npm test` (có test biên bậc, nhiều bậc, cấu hình sai).
