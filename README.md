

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