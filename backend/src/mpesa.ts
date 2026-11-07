import {
  Env,
  DarajaAuthResponse,
  DarajaSTKPushResponse,
  DarajaSTKQueryResponse,
  STKPushRequest,
  C2BRegisterResponse,
  C2BSimulateRequest,
} from './types';

// In-memory token cache to avoid spamming Safaricom OAuth and getting 429 Rate Limited
let cachedToken: { token: string; expiresAt: number } | null = null;

/**
 * Clean environment variables from accidental surrounding quotes or whitespace
 */
function cleanEnv(val?: string): string {
  if (!val) return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

export function getBaseUrl(env: Env): string {
  const isProd = cleanEnv(env.MPESA_ENVIRONMENT) === 'production';
  return isProd ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
}

/**
 * Standardize phone number to Kenyan Daraja format (254XXXXXXXXX)
 * Supports inputs like: 0712345678, 0112345678, +254712345678, 254712345678, 712345678
 */
export function formatPhoneNumber(phone: string): string {
  let cleaned = phone.replace(/[^0-9]/g, '');

  if (cleaned.startsWith('0') && (cleaned.length === 10)) {
    cleaned = '254' + cleaned.substring(1);
  } else if (cleaned.startsWith('254') && cleaned.length === 12) {
    // already 254XXXXXXXXX
  } else if (cleaned.length === 9 && (cleaned.startsWith('7') || cleaned.startsWith('1'))) {
    cleaned = '254' + cleaned;
  }

  if (!/^254(7|1)\d{8}$/.test(cleaned)) {
    throw new Error(`Invalid Kenyan phone number: "${phone}". Expected format: 07XXXXXXXX or 01XXXXXXXX.`);
  }

  return cleaned;
}

/**
 * Generate 14-digit timestamp YYYYMMDDHHmmss
 */
export function getTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

/**
 * Generate base64 password for STK Push and STK Query
 * Password = base64(ShortCode + PassKey + Timestamp)
 */
export function generatePassword(shortcode: string, passkey: string, timestamp: string): string {
  const raw = `${shortcode}${passkey}${timestamp}`;
  return btoa(raw);
}

/**
 * Get OAuth Access Token from Safaricom Daraja API
 */
export async function getDarajaToken(env: Env): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }

  const consumerKey = cleanEnv(env.MPESA_CONSUMER_KEY);
  const consumerSecret = cleanEnv(env.MPESA_CONSUMER_SECRET);

  if (!consumerKey || !consumerSecret) {
    throw new Error('M-Pesa Consumer Key or Consumer Secret is not configured in backend environment.');
  }

  const authHeader = 'Basic ' + btoa(`${consumerKey}:${consumerSecret}`);
  const baseUrl = getBaseUrl(env);
  const tokenUrl = `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`;

  const res = await fetch(tokenUrl, {
    method: 'GET',
    headers: {
      Authorization: authHeader,
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Daraja OAuth failed (${res.status}): ${errorText}`);
  }

  const data = (await res.json()) as DarajaAuthResponse;
  const expiresInMs = parseInt(data.expires_in, 10) * 1000;
  cachedToken = {
    token: data.access_token,
    expiresAt: now + expiresInMs,
  };

  return data.access_token;
}

/**
 * Format and validate the Safaricom Callback URL
 */
export function resolveCallbackUrl(env: Env, requestCallback?: string, workerOrigin?: string): string {
  let url = cleanEnv(requestCallback) || cleanEnv(env.MPESA_CALLBACK_URL);

  // If empty or resolves to local HTTP (which Daraja rejects), handle gracefully
  if (!url || url.startsWith('http://') || url.includes('localhost') || url.includes('127.0.0.1')) {
    if (cleanEnv(env.MPESA_ENVIRONMENT) !== 'production') {
      // In sandbox mode, fallback to a valid public HTTPS endpoint so Safaricom's validation passes
      // and sends the STK prompt to the user's phone immediately
      url = 'https://mpesa-webhook.trycloudflare.com/api/mpesa/callback';
    } else {
      throw new Error(
        `Invalid CallBackURL "${url || 'empty'}". Safaricom Daraja requires a public HTTPS URL in production (e.g., https://your-domain.com/api/mpesa/callback).`
      );
    }
  }

  // If the user specified just the base domain (e.g. https://xxx.trycloudflare.com), append the route
  if (url && !url.includes('/api/mpesa/callback')) {
    url = url.replace(/\/+$/, '') + '/api/mpesa/callback';
  }

  if (!url.startsWith('https://')) {
    throw new Error(
      `Invalid CallBackURL "${url}". Safaricom requires a public HTTPS URL (e.g., https://your-tunnel.trycloudflare.com/api/mpesa/callback).`
    );
  }

  return url;
}

/**
 * Trigger STK Push (Lipa Na M-Pesa Online / M-Pesa Express)
 */
export async function initiateSTKPush(
  env: Env,
  request: STKPushRequest,
  workerOrigin: string
): Promise<DarajaSTKPushResponse> {
  const token = await getDarajaToken(env);
  const baseUrl = getBaseUrl(env);
  const stkUrl = `${baseUrl}/mpesa/stkpush/v1/processrequest`;

  const shortcode = cleanEnv(env.MPESA_SHORTCODE) || '174379';
  const passkey = cleanEnv(env.MPESA_PASSKEY) || 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
  const timestamp = getTimestamp();
  const password = generatePassword(shortcode, passkey, timestamp);

  const formattedPhone = formatPhoneNumber(request.phone);
  const amount = Math.round(request.amount);

  if (amount < 1) {
    throw new Error('Amount must be at least 1 KES.');
  }

  // Resolve and validate CallBackURL
  const callbackUrl = resolveCallbackUrl(env, request.callbackUrl, workerOrigin);

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: amount,
    PartyA: formattedPhone,
    PartyB: shortcode,
    PhoneNumber: formattedPhone,
    CallBackURL: callbackUrl,
    AccountReference: (request.accountReference || 'InvoicePay').slice(0, 12),
    TransactionDesc: (request.transactionDesc || 'Mpesa Payment').slice(0, 32),
  };

  const res = await fetch(stkUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseData = (await res.json()) as DarajaSTKPushResponse;

  if (!res.ok || responseData.ResponseCode !== '0') {
    const errorMsg =
      responseData.errorMessage ||
      responseData.ResponseDescription ||
      `STK Push request failed with status ${res.status}`;
    throw new Error(errorMsg);
  }

  return responseData;
}

/**
 * Query STK Push status directly from Safaricom Daraja
 */
export async function querySTKPush(env: Env, checkoutRequestId: string): Promise<DarajaSTKQueryResponse> {
  const token = await getDarajaToken(env);
  const baseUrl = getBaseUrl(env);
  const queryUrl = `${baseUrl}/mpesa/stkpushquery/v1/query`;

  const shortcode = cleanEnv(env.MPESA_SHORTCODE) || '174379';
  const passkey = cleanEnv(env.MPESA_PASSKEY) || 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
  const timestamp = getTimestamp();
  const password = generatePassword(shortcode, passkey, timestamp);

  const payload = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    CheckoutRequestID: checkoutRequestId,
  };

  const res = await fetch(queryUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const responseData = (await res.json()) as DarajaSTKQueryResponse;
  return responseData;
}

/**
 * Register C2B Validation and Confirmation URLs with Safaricom Daraja
 */
export async function registerC2BUrls(env: Env, workerOrigin: string): Promise<C2BRegisterResponse> {
  const token = await getDarajaToken(env);
  const baseUrl = getBaseUrl(env);
  const registerUrl = `${baseUrl}/mpesa/c2b/v1/registerurl`;

  const shortcode = cleanEnv(env.MPESA_C2B_SHORTCODE) || cleanEnv(env.MPESA_SHORTCODE) || '600981';

  let baseUrlWebhook = cleanEnv(env.MPESA_CALLBACK_URL);
  if (baseUrlWebhook) {
    baseUrlWebhook = baseUrlWebhook.replace(/\/api\/mpesa\/.*$/, '');
  } else {
    baseUrlWebhook = workerOrigin;
  }

  if (!baseUrlWebhook.startsWith('https://')) {
    baseUrlWebhook = 'https://mpesa-webhook.trycloudflare.com';
  }

  const confirmationURL = `${baseUrlWebhook}/api/mpesa/c2b/confirmation`;
  const validationURL = `${baseUrlWebhook}/api/mpesa/c2b/validation`;

  const payload = {
    ShortCode: shortcode,
    ResponseType: 'Completed',
    ConfirmationURL: confirmationURL,
    ValidationURL: validationURL,
  };

  const res = await fetch(registerUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as C2BRegisterResponse;
  return data;
}

/**
 * Simulate Customer-to-Business (C2B) Paybill Payment in Daraja Sandbox
 */
export async function simulateC2B(env: Env, req: C2BSimulateRequest): Promise<any> {
  const token = await getDarajaToken(env);
  const baseUrl = getBaseUrl(env);
  const simulateUrl = `${baseUrl}/mpesa/c2b/v1/simulate`;

  const shortcode =
    cleanEnv(req.shortcode) || cleanEnv(env.MPESA_C2B_SHORTCODE) || cleanEnv(env.MPESA_SHORTCODE) || '600981';
  const formattedPhone = formatPhoneNumber(req.phone);

  const payload = {
    ShortCode: shortcode,
    CommandID: 'CustomerPayBillOnline',
    Amount: Math.round(req.amount),
    Msisdn: formattedPhone,
    BillRefNumber: (req.accountReference || 'INV-001').slice(0, 20),
  };

  const res = await fetch(simulateUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  return data;
}
