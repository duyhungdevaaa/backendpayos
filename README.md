# Trendify Payment Backend

Node.js backend tích hợp PayOS cho Android app Trendify.

## Cài đặt

```bash
npm install
```

## Cấu hình

Sao chép `.env.example` thành `.env` và điền thông tin:

```bash
cp .env.example .env
```

Lấy 3 key từ [dashboard.payos.vn](https://dashboard.payos.vn):
- `PAYOS_CLIENT_ID`
- `PAYOS_API_KEY`
- `PAYOS_CHECKSUM_KEY`

## Chạy server

```bash
# Development (auto reload)
npm run dev

# Production
npm start
```

---

## API Endpoints

### 1. Tạo link thanh toán
**POST** `/api/payment/create`

**Request body:**
```json
{
  "orderCode": 1234567890,
  "amount": 150000,
  "description": "Thanh toan Trendify",
  "buyerName": "Nguyen Van A",
  "buyerEmail": "a@gmail.com",
  "buyerPhone": "0901234567",
  "items": [
    { "name": "Ao thun", "quantity": 2, "price": 75000 }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "checkoutUrl": "https://pay.payos.vn/web/...",
    "qrCode": "...",
    "paymentLinkId": "...",
    "orderCode": 1234567890
  }
}
```

---

### 2. Kiểm tra trạng thái
**GET** `/api/payment/:orderCode`

**Response:**
```json
{
  "success": true,
  "data": {
    "orderCode": 1234567890,
    "status": "PAID",
    "amount": 150000,
    "amountPaid": 150000
  }
}
```

Các trạng thái: `PAID` | `PENDING` | `CANCELLED` | `EXPIRED`

---

### 3. Hủy thanh toán
**PUT** `/api/payment/:orderCode/cancel`

```json
{ "reason": "Người dùng hủy đơn" }
```

---

### 4. Webhook (PayOS gọi vào)
**POST** `/api/payment/webhook`

PayOS tự động gọi endpoint này sau khi thanh toán thành công.

---

### 5. Đăng ký Webhook URL (chỉ chạy 1 lần)
**POST** `/api/payment/webhook/confirm`

```json
{ "webhookUrl": "https://your-server.com/api/payment/webhook" }
```

---

## Tích hợp với Android App

### Luồng thanh toán:

```
1. Android gọi POST /api/payment/create
2. Backend trả về checkoutUrl
3. Android mở checkoutUrl bằng Chrome Custom Tab
4. Người dùng thanh toán trên trang PayOS
5. PayOS redirect về trendify://payment/success?orderCode=xxx
6. Android bắt deep link, gọi GET /api/payment/:orderCode để verify
```

### Trong AndroidManifest.xml:
```xml
<intent-filter android:autoVerify="true">
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="trendify" android:host="payment" />
</intent-filter>
```

### Trong build.gradle (app):
```groovy
implementation "androidx.browser:browser:1.8.0"
```

### Mở checkout URL:
```kotlin
val customTabsIntent = CustomTabsIntent.Builder().build()
customTabsIntent.launchUrl(context, Uri.parse(checkoutUrl))
```

## Deploy lên Render.com (miễn phí)

1. Push code lên GitHub
2. Tạo tài khoản [render.com](https://render.com)
3. New → Web Service → kết nối GitHub repo
4. Build Command: `npm install`
5. Start Command: `npm start`
6. Thêm Environment Variables từ `.env`
