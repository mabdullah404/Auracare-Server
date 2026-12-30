/**
 * SSLCommerz Sandbox / Live Payment Gateway Integration Service
 * Uses SSLCommerz v4 REST API directly (zero CJS/ESM friction).
 * Gracefully supports local sandbox mock mode ONLY when SSLCOMMERZ_STORE_ID is unset in dev.
 */

export async function initiateSSLCommerzPayment({
  tranId,
  amount,
  currency = 'BDT',
  productName,
  productCategory = 'Healthcare Consultation',
  customerName,
  customerEmail,
  customerPhone,
  customerCity = 'Dhaka',
  serverBaseUrl,
}) {
  const storeId = (process.env.SSLCOMMERZ_STORE_ID || '').trim();
  const storePasswd = (process.env.SSLCOMMERZ_STORE_PASSWD || '').trim();
  const isLive = String(process.env.SSLCOMMERZ_IS_LIVE || 'false').toLowerCase() === 'true';

  const successUrl = `${serverBaseUrl}/api/payments/success/${tranId}`;
  const failUrl = `${serverBaseUrl}/api/payments/fail/${tranId}`;
  const cancelUrl = `${serverBaseUrl}/api/payments/cancel/${tranId}`;
  const ipnUrl = `${serverBaseUrl}/api/payments/ipn`;

  // Graceful dev fallback if SSLCommerz credentials are not configured yet
  if (
    !storeId ||
    !storePasswd ||
    storeId === 'your_sslcommerz_store_id' ||
    storePasswd === 'your_sslcommerz_store_password'
  ) {
    console.warn(
      '⚠️ [SSLCommerz] Credentials not set in .env — using local Sandbox Demo Mode.'
    );
    return {
      isMock: true,
      gatewayPageUrl: `${serverBaseUrl}/api/payments/mock-checkout/${tranId}`,
    };
  }

  const endpoint = isLive
    ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
    : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

  const params = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePasswd,
    total_amount: String(amount),
    currency,
    tran_id: tranId,
    success_url: successUrl,
    fail_url: failUrl,
    cancel_url: cancelUrl,
    ipn_url: ipnUrl,
    shipping_method: 'NO',
    product_name: productName || 'AuraCare Specialist Consultation',
    product_category: productCategory,
    product_profile: 'non-physical-goods',
    cus_name: customerName || 'AuraCare Patient',
    cus_email: customerEmail || 'patient@auracare.com',
    cus_add1: customerCity,
    cus_city: customerCity,
    cus_country: 'Bangladesh',
    cus_phone: customerPhone || '01700000000',
  });

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  const data = await response.json();

  if (data?.status !== 'SUCCESS' || !data?.GatewayPageURL) {
    throw new Error(data?.failedreason || 'SSLCommerz payment initialization failed.');
  }

  return {
    isMock: false,
    gatewayPageUrl: data.GatewayPageURL,
    sessionKey: data.sessionkey,
  };
}
