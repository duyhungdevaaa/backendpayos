const payos = require('../config/payos.config');

// POST /api/payment/create
const createPaymentLink = async (req, res) => {
  try {
    const { orderCode, amount, description, items, buyerName, buyerEmail, buyerPhone } = req.body;

    if (!orderCode || !amount || !description) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin bắt buộc: orderCode, amount, description',
      });
    }

    const paymentData = {
      orderCode: Number(orderCode),
      amount: Number(amount),
      description: String(description).substring(0, 25),
      returnUrl: process.env.RETURN_URL || 'trendify://payment/success',
      cancelUrl: process.env.CANCEL_URL || 'trendify://payment/cancel',
    };

    if (items && Array.isArray(items)) {
      paymentData.items = items.map((item) => ({
        name: item.name,
        quantity: Number(item.quantity),
        price: Number(item.price),
      }));
    }

    if (buyerName) paymentData.buyerName = buyerName;
    if (buyerEmail) paymentData.buyerEmail = buyerEmail;
    if (buyerPhone) paymentData.buyerPhone = buyerPhone;

    const response = await payos.paymentRequests.create(paymentData);

    return res.status(200).json({
      success: true,
      data: {
        checkoutUrl: response.checkoutUrl,
        qrCode: response.qrCode,
        paymentLinkId: response.paymentLinkId,
        orderCode: response.orderCode,
        accountNumber: response.accountNumber,
        accountName: response.accountName,
        description: response.description,
        bin: response.bin,
      },
    });
  } catch (error) {
    console.error('[createPaymentLink] Error:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Không thể tạo link thanh toán',
    });
  }
};

// GET /api/payment/:orderCode
const getPaymentStatus = async (req, res) => {
  try {
    const { orderCode } = req.params;

    if (!orderCode) {
      return res.status(400).json({ success: false, message: 'Thiếu orderCode' });
    }

    const paymentInfo = await payos.paymentRequests.get(Number(orderCode));

    // Nếu đã thanh toán thành công (PAID), đồng bộ cập nhật Firestore
    if (paymentInfo.status === 'PAID') {
      try {
        const { db } = require('../config/firebase.config');
        const ordersRef = db.collection('orders');
        const snapshot = await ordersRef.where('orderCode', '==', Number(orderCode)).get();
        if (!snapshot.empty) {
          const updatePromises = [];
          snapshot.forEach(doc => {
            if (doc.data().status !== 'Đang xử lý') {
              updatePromises.push(doc.ref.update({
                status: 'Đang xử lý',
                paymentStatus: 'PAID'
              }));
            }
          });
          if (updatePromises.length > 0) {
            await Promise.all(updatePromises);
            console.log(`[getPaymentStatus] Sync: Updated ${updatePromises.length} orders in Firestore to PAID`);
          }
        }
      } catch (dbError) {
        console.error('[getPaymentStatus] Firestore sync error:', dbError.message);
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        orderCode: paymentInfo.orderCode,
        status: paymentInfo.status, // PAID | PENDING | CANCELLED | EXPIRED
        amount: paymentInfo.amount,
        amountPaid: paymentInfo.amountPaid,
        amountRemaining: paymentInfo.amountRemaining,
        createdAt: paymentInfo.createdAt,
        canceledAt: paymentInfo.canceledAt,
        transactions: paymentInfo.transactions,
      },
    });
  } catch (error) {
    console.error('[getPaymentStatus] Error:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Không thể lấy thông tin thanh toán',
    });
  }
};

// PUT /api/payment/:orderCode/cancel
const cancelPaymentLink = async (req, res) => {
  try {
    const { orderCode } = req.params;
    const { reason } = req.body;

    const result = await payos.paymentRequests.cancel(Number(orderCode), {
      body: { cancellationReason: reason || 'Người dùng hủy đơn hàng' },
    });

    return res.status(200).json({
      success: true,
      data: { orderCode: result.orderCode, status: result.status },
    });
  } catch (error) {
    console.error('[cancelPaymentLink] Error:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message || 'Không thể hủy link thanh toán',
    });
  }
};

// POST /api/payment/webhook
const handleWebhook = async (req, res) => {
  try {
    const webhookData = payos.webhooks.verify(req.body);

    console.log('[Webhook] Payment received:', {
      orderCode: webhookData.orderCode,
      amount: webhookData.amount,
      code: webhookData.code,
    });

    // Cập nhật trạng thái đơn hàng trong Firestore
    const orderCode = Number(webhookData.orderCode);
    if (webhookData.code === '00') {
      try {
        const { db } = require('../config/firebase.config');
        const ordersRef = db.collection('orders');
        const snapshot = await ordersRef.where('orderCode', '==', orderCode).get();

        if (snapshot.empty) {
          console.log(`[Webhook] No order found with orderCode ${orderCode}`);
        } else {
          const updatePromises = [];
          snapshot.forEach(doc => {
            updatePromises.push(doc.ref.update({
              status: 'Đang xử lý',
              paymentStatus: 'PAID'
            }));
          });
          await Promise.all(updatePromises);
          console.log(`[Webhook] Success: Updated ${updatePromises.length} orders to PAID/Đang xử lý`);
        }
      } catch (dbError) {
        console.error('[Webhook] Firestore update error:', dbError.message);
      }
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('[handleWebhook] Invalid webhook:', error.message);
    return res.status(400).json({ success: false, message: 'Invalid webhook data' });
  }
};

// POST /api/payment/webhook/confirm
const confirmWebhookUrl = async (req, res) => {
  try {
    const { webhookUrl } = req.body;
    if (!webhookUrl) {
      return res.status(400).json({ success: false, message: 'Thiếu webhookUrl' });
    }

    const result = await payos.webhooks.confirm(webhookUrl);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error('[confirmWebhookUrl] Error:', error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createPaymentLink,
  getPaymentStatus,
  cancelPaymentLink,
  handleWebhook,
  confirmWebhookUrl,
};
