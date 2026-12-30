import { Router } from 'express';
import {
  initPayment,
  renderMockCheckout,
  handlePaymentSuccess,
  handlePaymentFail,
  handlePaymentCancel,
  handlePaymentIPN,
  getMyPayments,
  verifyPaymentByTranId,
} from '../controllers/paymentController.js';
import { verifyAuth } from '../middleware/verifyToken.js';

const router = Router();

router.post('/init', verifyAuth, initPayment);
router.get('/my', verifyAuth, getMyPayments);
router.get('/verify/:tranId', verifyPaymentByTranId);
router.get('/mock-checkout/:tranId', renderMockCheckout);

// SSLCommerz callbacks (POST from gateway, GET alias for direct browser testing)
router.post('/success/:tranId', handlePaymentSuccess);
router.get('/success/:tranId', handlePaymentSuccess);
router.post('/fail/:tranId', handlePaymentFail);
router.get('/fail/:tranId', handlePaymentFail);
router.post('/cancel/:tranId', handlePaymentCancel);
router.get('/cancel/:tranId', handlePaymentCancel);
router.post('/ipn', handlePaymentIPN);

export default router;
