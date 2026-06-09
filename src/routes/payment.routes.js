const express = require('express');
const router = express.Router();
const {
  createPaymentLink,
  getPaymentStatus,
  cancelPaymentLink,
  handleWebhook,
  confirmWebhookUrl,
} = require('../controllers/payment.controller');

// Tạo link thanh toán mới
// POST /api/payment/create
router.post('/create', createPaymentLink);

// Kiểm tra trạng thái thanh toán
// GET /api/payment/:orderCode
router.get('/:orderCode', getPaymentStatus);

// Hủy link thanh toán
// PUT /api/payment/:orderCode/cancel
router.put('/:orderCode/cancel', cancelPaymentLink);

// Nhận webhook từ PayOS (PayOS gọi vào đây)
// POST /api/payment/webhook
router.post('/webhook', handleWebhook);

// Đăng ký webhook URL với PayOS (gọi 1 lần khi deploy)
// POST /api/payment/webhook/confirm
router.post('/webhook/confirm', confirmWebhookUrl);

module.exports = router;
