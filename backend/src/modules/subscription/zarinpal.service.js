import { createServiceAxios } from '../../common/utils/outbound.js';
import AppError from '../../common/utils/AppError.js';
import logger from '../../common/utils/logger.js';

/**
 * Zarinpal payment gateway (v4 API).
 *
 * Sandbox is the default: ZARINPAL_SANDBOX stays true unless explicitly
 * set to "false", so a missing/typo'd env can never silently take real
 * money. In sandbox any UUID works as the merchant id and authorities
 * start with "S"; production needs the real merchant id from the
 * Zarinpal panel (never commit it — backend/.env only).
 *
 * Amounts inside IRFLIX are Toman. The request call sends
 * `currency: "IRT"` with the Toman amount, but Zarinpal's verify
 * endpoint documents its amount in Rial — so verify sends Toman * 10.
 * Sending the same numeric value to both would fail verification for
 * every real payment.
 */

const HOSTS = {
  sandbox: {
    api: 'https://sandbox.zarinpal.com',
    startPay: 'https://sandbox.zarinpal.com/pg/StartPay',
  },
  production: {
    api: 'https://payment.zarinpal.com',
    startPay: 'https://www.zarinpal.com/pg/StartPay',
  },
};

export function getZarinpalConfig() {
  const sandbox = process.env.ZARINPAL_SANDBOX !== 'false';
  const hosts = sandbox ? HOSTS.sandbox : HOSTS.production;
  return {
    sandbox,
    merchantId: (process.env.ZARINPAL_MERCHANT_ID || '').trim(),
    requestUrl: `${hosts.api}/pg/v4/payment/request.json`,
    verifyUrl: `${hosts.api}/pg/v4/payment/verify.json`,
    startPayBase: hosts.startPay,
  };
}

/** True when the gateway is selected and has a merchant id. */
export function isZarinpalConfigured() {
  const gateway = (process.env.PAYMENT_GATEWAY || '').trim().toLowerCase();
  return gateway === 'zarinpal' && Boolean(getZarinpalConfig().merchantId);
}

function requireMerchantId() {
  const config = getZarinpalConfig();
  if (!config.merchantId) {
    // Clear configuration error — never fake a successful payment.
    throw new AppError(
      'درگاه پرداخت پیکربندی نشده است (ZARINPAL_MERCHANT_ID تنظیم نشده).',
      503
    );
  }
  return config;
}

// Test seam: unit tests swap the HTTP client factory so no live
// Zarinpal call is made. Production always uses the outbound helper
// (proxy/relay aware, service name "zarinpal").
export const _testHooks = { httpFactory: null };

function httpClient() {
  if (_testHooks.httpFactory) return _testHooks.httpFactory();
  return createServiceAxios('zarinpal', { timeout: 20000 });
}

async function postJson(url, body) {
  const http = httpClient();
  const response = await http.post(url, body, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    validateStatus: () => true,
  });
  return response.data || {};
}

/**
 * Create a payment request. Amount is Toman (IRT).
 * @returns {{authority: string, paymentUrl: string}}
 */
export async function requestZarinpalPayment({
  amountToman,
  callbackUrl,
  description,
  metadata,
}) {
  const config = requireMerchantId();
  let data;
  try {
    data = await postJson(config.requestUrl, {
      merchant_id: config.merchantId,
      amount: amountToman,
      currency: 'IRT',
      callback_url: callbackUrl,
      description,
      ...(metadata ? { metadata } : {}),
    });
  } catch (err) {
    logger.error('Zarinpal request call failed', { error: err.message });
    throw new AppError('ارتباط با درگاه پرداخت برقرار نشد.', 502);
  }

  const authority = data?.data?.authority;
  if (data?.data?.code !== 100 || typeof authority !== 'string' || !authority) {
    logger.warn('Zarinpal request rejected', {
      code: data?.data?.code ?? data?.errors?.code,
    });
    throw new AppError('ایجاد درخواست پرداخت در درگاه ناموفق بود.', 502);
  }

  return {
    authority,
    paymentUrl: `${config.startPayBase}/${authority}`,
  };
}

/**
 * Verify a payment server-side. Amount is the stored Toman amount;
 * Zarinpal verify expects Rial, hence * 10 (see header note).
 * @returns {{code: number, refId: string|null}}
 *   code 100 = verified now, 101 = already verified earlier,
 *   anything else = not verified. Throws AppError(502) only on
 *   transport failure, so the caller can leave the transaction
 *   pending and let the callback be retried.
 */
export async function verifyZarinpalPayment({ amountToman, authority }) {
  const config = requireMerchantId();
  let data;
  try {
    data = await postJson(config.verifyUrl, {
      merchant_id: config.merchantId,
      amount: amountToman * 10, // Rial
      authority,
    });
  } catch (err) {
    logger.error('Zarinpal verify call failed', { error: err.message });
    throw new AppError('ارتباط با درگاه پرداخت برقرار نشد.', 502);
  }

  const code = data?.data?.code;
  if (typeof code !== 'number') {
    logger.warn('Zarinpal verify returned no code', {
      errorCode: data?.errors?.code,
    });
    return { code: -1, refId: null };
  }
  const refId = data.data.ref_id;
  return { code, refId: refId != null ? String(refId) : null };
}
