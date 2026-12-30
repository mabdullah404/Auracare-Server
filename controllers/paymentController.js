import crypto from 'node:crypto';
import { collections, toObjectId } from '../config/db.js';
import { initiateSSLCommerzPayment } from '../services/sslcommerzService.js';

function getClientBaseUrl() {
  const envUrl = (process.env.CLIENT_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && (!process.env.VERCEL || !envUrl.includes('localhost'))) {
    return envUrl;
  }
  return process.env.VERCEL || process.env.NODE_ENV === 'production'
    ? 'https://auracare-client.vercel.app'
    : 'http://localhost:3000';
}

function getServerBaseUrl(req) {
  if (process.env.SERVER_URL) return process.env.SERVER_URL.replace(/\/+$/, '');
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${protocol}://${host}`;
}

/**
 * POST /api/payments/init
 * Initializes SSLCommerz Sandbox checkout for a pending appointment
 */
export async function initPayment(req, res) {
  try {
    const { appointmentId } = req.body;
    const apptObjId = toObjectId(appointmentId);
    if (!apptObjId) {
      return res.status(400).json({ success: false, message: 'Valid appointmentId is required.' });
    }

    const appointment = await collections.appointments.findOne({ _id: apptObjId });
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const isOwner =
      appointment.patientId === req.user.userId ||
      appointment.patientEmail === req.user.email ||
      req.user.role === 'ADMIN';
    if (!isOwner) {
      return res.status(403).json({ success: false, message: 'Forbidden: Not your appointment.' });
    }

    if (appointment.paymentStatus === 'Paid') {
      return res.status(400).json({ success: false, message: 'Appointment is already paid.' });
    }

    // Re-check slot collision before taking payment
    const conflictingConfirmed = await collections.appointments.findOne({
      _id: { $ne: apptObjId },
      doctorId: appointment.doctorId,
      date: appointment.date,
      timeSlot: appointment.timeSlot,
      status: { $in: ['Confirmed', 'In-Progress', 'Completed'] },
    });

    if (conflictingConfirmed) {
      return res.status(409).json({
        success: false,
        message: 'Slot is no longer available — another patient confirmed it first.',
      });
    }

    const tranId = `AURA-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const serverBaseUrl = getServerBaseUrl(req);

    const paymentDoc = {
      transactionId: tranId,
      bookingRef: appointment.bookingRef,
      appointmentId: String(appointment._id),
      patientId: appointment.patientId,
      patientName: appointment.patientName,
      patientEmail: appointment.patientEmail,
      doctorId: appointment.doctorId,
      doctorName: appointment.doctorName,
      department: appointment.department,
      amount: Number(appointment.consultationFee) || 1200,
      currency: 'BDT',
      paymentStatus: 'Unpaid',
      gateway: 'SSLCommerz',
      timestamp: new Date(),
      updatedAt: new Date(),
    };

    await collections.payments.insertOne(paymentDoc);
    await collections.appointments.updateOne(
      { _id: apptObjId },
      { $set: { transactionId: tranId, updatedAt: new Date() } }
    );

    const sslResult = await initiateSSLCommerzPayment({
      tranId,
      amount: paymentDoc.amount,
      currency: 'BDT',
      productName: `Consultation with ${appointment.doctorName} (${appointment.department})`,
      customerName: appointment.patientName,
      customerEmail: appointment.patientEmail,
      customerPhone: appointment.contactPhone,
      customerCity: appointment.city || 'Dhaka',
      serverBaseUrl,
    });

    return res.json({
      success: true,
      data: {
        transactionId: tranId,
        bookingRef: appointment.bookingRef,
        gatewayPageUrl: sslResult.gatewayPageUrl,
        isMock: sslResult.isMock,
      },
    });
  } catch (error) {
    console.error('❌ [initPayment] Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to initialize payment gateway.',
    });
  }
}

/**
 * Local Sandbox Mock Checkout Page (ONLY used when SSLCOMMERZ_STORE_ID is unset in local dev)
 */
export async function renderMockCheckout(req, res) {
  const { tranId } = req.params;
  const payment = await collections.payments.findOne({ transactionId: tranId });
  if (!payment) {
    return res.status(404).send('<h2>Transaction not found</h2>');
  }

  const serverBaseUrl = getServerBaseUrl(req);
  res.setHeader('Content-Type', 'text/html');
  return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AuraCare — SSLCommerz Sandbox Checkout</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #F0FDFA; color: #0F172A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    .card { background: #fff; border: 1px solid #CCFBF1; border-radius: 16px; max-width: 440px; width: 100%; padding: 28px; box-shadow: 0 20px 40px -15px rgba(13,148,136,0.15); }
    .badge { display: inline-block; background: #F0FDFA; color: #0D9488; border: 1px solid #99F6E4; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
    h1 { font-size: 20px; margin: 12px 0 4px; }
    p { font-size: 14px; color: #475569; margin: 0 0 18px; }
    .row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #F1F5F9; font-size: 14px; }
    .row strong { color: #0F172A; }
    .actions { display: flex; flex-direction: column; gap: 10px; margin-top: 22px; }
    button { width: 100%; padding: 12px 16px; border-radius: 10px; border: none; font-weight: 600; font-size: 14px; cursor: pointer; }
    .btn-success { background: #0D9488; color: #fff; }
    .btn-success:hover { background: #0F766E; }
    .btn-fail { background: #FEE2E2; color: #B91C1C; }
    .btn-cancel { background: #F1F5F9; color: #475569; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">SSLCommerz Sandbox Simulator</span>
    <h1>AuraCare Consultation Payment</h1>
    <p>Local sandbox mode is active because SSLCOMMERZ_STORE_ID is not yet set in server/.env.</p>
    <div class="row"><span>Transaction ID</span><strong>${payment.transactionId}</strong></div>
    <div class="row"><span>Booking Ref</span><strong>${payment.bookingRef}</strong></div>
    <div class="row"><span>Specialist</span><strong>${payment.doctorName}</strong></div>
    <div class="row"><span>Amount Due</span><strong>৳${payment.amount} BDT</strong></div>
    <div class="actions">
      <form method="POST" action="${serverBaseUrl}/api/payments/success/${payment.transactionId}">
        <button type="submit" class="btn-success">Complete Payment (Simulate Success)</button>
      </form>
      <form method="POST" action="${serverBaseUrl}/api/payments/fail/${payment.transactionId}">
        <button type="submit" class="btn-fail">Simulate Payment Failure</button>
      </form>
      <form method="POST" action="${serverBaseUrl}/api/payments/cancel/${payment.transactionId}">
        <button type="submit" class="btn-cancel">Cancel & Return</button>
      </form>
    </div>
  </div>
</body>
</html>`);
}

/**
 * POST / GET /api/payments/success/:tranId
 * Atomically marks payment Paid, appointment Confirmed, and locks the slot.
 */
export async function handlePaymentSuccess(req, res) {
  try {
    const { tranId } = req.params;
    const clientUrl = getClientBaseUrl();

    const payment = await collections.payments.findOne({ transactionId: tranId });
    if (!payment) {
      return res.redirect(`${clientUrl}/payment/fail?reason=not_found`);
    }

    await collections.payments.updateOne(
      { transactionId: tranId },
      {
        $set: {
          paymentStatus: 'Paid',
          paidAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    const apptObjId = toObjectId(payment.appointmentId);
    if (apptObjId) {
      const appointment = await collections.appointments.findOne({ _id: apptObjId });
      await collections.appointments.updateOne(
        { _id: apptObjId },
        {
          $set: {
            paymentStatus: 'Paid',
            status: 'Confirmed',
            transactionId: tranId,
            updatedAt: new Date(),
          },
        }
      );

      if (appointment?.slotId) {
        const slotObjId = toObjectId(appointment.slotId);
        if (slotObjId) {
          await collections.slots.updateOne(
            { _id: slotObjId },
            {
              $set: {
                isBooked: true,
                bookedAppointmentId: String(apptObjId),
                updatedAt: new Date(),
              },
            }
          );
        }
      }
    }

    return res.redirect(
      `${clientUrl}/payment/success?tranId=${encodeURIComponent(tranId)}&bookingRef=${encodeURIComponent(
        payment.bookingRef || ''
      )}`
    );
  } catch (error) {
    console.error('❌ [handlePaymentSuccess] Error:', error);
    return res.redirect(`${getClientBaseUrl()}/payment/fail?reason=server_error`);
  }
}

export async function handlePaymentFail(req, res) {
  try {
    const { tranId } = req.params;
    await collections.payments.updateOne(
      { transactionId: tranId },
      { $set: { paymentStatus: 'Failed', updatedAt: new Date() } }
    );
    return res.redirect(
      `${getClientBaseUrl()}/payment/fail?tranId=${encodeURIComponent(tranId)}`
    );
  } catch (error) {
    console.error('❌ [handlePaymentFail] Error:', error);
    return res.redirect(`${getClientBaseUrl()}/payment/fail`);
  }
}

export async function handlePaymentCancel(req, res) {
  try {
    const { tranId } = req.params;
    await collections.payments.updateOne(
      { transactionId: tranId },
      { $set: { paymentStatus: 'Cancelled', updatedAt: new Date() } }
    );
    return res.redirect(
      `${getClientBaseUrl()}/payment/cancel?tranId=${encodeURIComponent(tranId)}`
    );
  } catch (error) {
    console.error('❌ [handlePaymentCancel] Error:', error);
    return res.redirect(`${getClientBaseUrl()}/payment/cancel`);
  }
}

export async function handlePaymentIPN(req, res) {
  try {
    const { tran_id: tranId, status } = req.body || {};
    if (tranId && status === 'VALID') {
      await collections.payments.updateOne(
        { transactionId: tranId },
        { $set: { paymentStatus: 'Paid', ipnVerified: true, updatedAt: new Date() } }
      );
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('❌ [handlePaymentIPN] Error:', error);
    return res.status(500).json({ received: false });
  }
}

export async function getMyPayments(req, res) {
  try {
    const payments = await collections.payments
      .find({
        $or: [{ patientId: req.user.userId }, { patientEmail: req.user.email }],
      })
      .sort({ timestamp: -1 })
      .toArray();

    return res.json({ success: true, data: payments });
  } catch (error) {
    console.error('❌ [getMyPayments] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch payment history.' });
  }
}

export async function verifyPaymentByTranId(req, res) {
  try {
    const { tranId } = req.params;
    const payment = await collections.payments.findOne({ transactionId: tranId });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Transaction not found.' });
    }

    const apptObjId = toObjectId(payment.appointmentId);
    const appointment = apptObjId
      ? await collections.appointments.findOne({ _id: apptObjId })
      : null;

    return res.json({
      success: true,
      data: {
        payment,
        appointment,
      },
    });
  } catch (error) {
    console.error('❌ [verifyPaymentByTranId] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to verify payment.' });
  }
}
