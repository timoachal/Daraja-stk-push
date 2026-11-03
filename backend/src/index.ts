import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { Env, DarajaCallbackPayload, STKPushRequest, Transaction } from './types';
import { initiateSTKPush, querySTKPush, formatPhoneNumber } from './mpesa';
import { saveTransaction, getTransaction, listTransactions, updateTransactionStatus } from './store';

const app = new Hono<{ Bindings: Env }>();

// Enable CORS for frontend
app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

// Health check
app.get('/', (c) => {
  return c.json({
    status: 'online',
    service: 'M-Pesa Daraja Cloudflare API',
    timestamp: new Date().toISOString(),
  });
});

// Check Daraja Configuration
app.get('/api/mpesa/config-status', (c) => {
  const env = c.env;
  const isKeySet = Boolean(env.MPESA_CONSUMER_KEY && env.MPESA_CONSUMER_KEY.trim().length > 0);
  const isSecretSet = Boolean(env.MPESA_CONSUMER_SECRET && env.MPESA_CONSUMER_SECRET.trim().length > 0);
  const isPasskeySet = Boolean(env.MPESA_PASSKEY && env.MPESA_PASSKEY.trim().length > 0);

  return c.json({
    configured: isKeySet && isSecretSet,
    environment: env.MPESA_ENVIRONMENT || 'sandbox',
    shortcode: env.MPESA_SHORTCODE || '174379',
    hasConsumerKey: isKeySet,
    hasConsumerSecret: isSecretSet,
    hasPasskey: isPasskeySet,
    callbackUrl: env.MPESA_CALLBACK_URL || '(Auto-inferred from worker host /api/mpesa/callback)',
  });
});

// 1. Initiate STK Push
app.post('/api/mpesa/stkpush', async (c) => {
  try {
    const body = (await c.req.json()) as STKPushRequest;

    if (!body.phone) {
      return c.json({ error: 'Phone number is required' }, 400);
    }
    if (!body.amount || body.amount <= 0) {
      return c.json({ error: 'Valid amount is required' }, 400);
    }

    const workerUrl = new URL(c.req.url);
    const workerOrigin = `${workerUrl.protocol}//${workerUrl.host}`;

    // Format phone
    let formattedPhone: string;
    try {
      formattedPhone = formatPhoneNumber(body.phone);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }

    // Call Daraja
    const response = await initiateSTKPush(c.env, body, workerOrigin);

    // Save pending transaction
    const newTx: Transaction = {
      id: response.CheckoutRequestID,
      merchantRequestId: response.MerchantRequestID,
      checkoutRequestId: response.CheckoutRequestID,
      amount: Math.round(body.amount),
      phone: formattedPhone,
      accountReference: body.accountReference || 'InvoicePay',
      transactionDesc: body.transactionDesc || 'Mpesa Payment',
      status: 'PENDING',
      resultDesc: response.CustomerMessage || 'STK push sent, awaiting customer PIN entry',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await saveTransaction(c.env, newTx);

    return c.json({
      success: true,
      checkoutRequestId: response.CheckoutRequestID,
      merchantRequestId: response.MerchantRequestID,
      customerMessage: response.CustomerMessage,
      transaction: newTx,
    });
  } catch (error: any) {
    console.error('STK Push Error:', error);
    return c.json(
      {
        success: false,
        error: error.message || 'Failed to initiate STK Push',
      },
      500
    );
  }
});

// 2. Daraja Callback Webhook (Safaricom calls this when user enters PIN or cancels)
app.post('/api/mpesa/callback', async (c) => {
  try {
    const payload = (await c.req.json()) as DarajaCallbackPayload;
    console.log('Received Daraja Callback:', JSON.stringify(payload));

    const stkCallback = payload?.Body?.stkCallback;
    if (!stkCallback) {
      return c.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }

    const checkoutRequestId = stkCallback.CheckoutRequestID;
    const resultCode = stkCallback.ResultCode;
    const resultDesc = stkCallback.ResultDesc;

    let status: Transaction['status'] = 'FAILED';
    let mpesaReceiptNumber: string | undefined;
    let transactionDate: string | undefined;

    if (resultCode === 0) {
      status = 'SUCCESS';
      // Extract metadata items
      const items = stkCallback.CallbackMetadata?.Item || [];
      for (const item of items) {
        if (item.Name === 'MpesaReceiptNumber' && item.Value) {
          mpesaReceiptNumber = String(item.Value);
        } else if (item.Name === 'TransactionDate' && item.Value) {
          transactionDate = String(item.Value);
        }
      }
    } else if (resultCode === 1032) {
      status = 'CANCELLED';
    } else if (resultCode === 1037) {
      status = 'TIMEOUT';
    }

    // Update in store
    await updateTransactionStatus(c.env, checkoutRequestId, {
      status,
      resultCode,
      resultDesc,
      mpesaReceiptNumber,
      transactionDate,
      rawCallback: payload,
    });

    // Daraja requires this exact response format
    return c.json({
      ResultCode: 0,
      ResultDesc: 'Callback processed successfully',
    });
  } catch (err: any) {
    console.error('Error in M-Pesa callback:', err);
    return c.json({ ResultCode: 0, ResultDesc: 'Callback received with error' });
  }
});

// 3. Query STK Push status from Daraja
app.get('/api/mpesa/query/:checkoutRequestId', async (c) => {
  const checkoutRequestId = c.req.param('checkoutRequestId');
  try {
    const queryRes = await querySTKPush(c.env, checkoutRequestId);

    let status: Transaction['status'] = 'PENDING';
    const numCode = Number(queryRes.ResultCode);

    if (numCode === 0) {
      status = 'SUCCESS';
    } else if (numCode === 1032) {
      status = 'CANCELLED';
    } else if (numCode === 1037) {
      status = 'TIMEOUT';
    } else if (!isNaN(numCode) && numCode !== 0) {
      status = 'FAILED';
    }

    const updated = await updateTransactionStatus(c.env, checkoutRequestId, {
      status,
      resultCode: numCode,
      resultDesc: queryRes.ResultDesc || queryRes.ResponseDescription,
    });

    return c.json({
      success: true,
      darajaResponse: queryRes,
      transaction: updated || null,
    });
  } catch (error: any) {
    return c.json(
      {
        success: false,
        error: error.message || 'Failed to query STK Push status',
      },
      500
    );
  }
});

// 4. List Transactions (for the Dashboard)
app.get('/api/mpesa/transactions', async (c) => {
  const transactions = await listTransactions(c.env);
  return c.json({
    success: true,
    count: transactions.length,
    transactions,
  });
});

// 5. Get Single Transaction
app.get('/api/mpesa/transactions/:id', async (c) => {
  const id = c.req.param('id');
  const tx = await getTransaction(c.env, id);
  if (!tx) {
    return c.json({ error: 'Transaction not found' }, 404);
  }
  return c.json({ success: true, transaction: tx });
});

// 6. Sandbox Simulation Helper (Enables instant local testing without needing ngrok/tunnel)
app.post('/api/mpesa/simulate-callback', async (c) => {
  const body = await c.req.json();
  const { checkoutRequestId, action } = body; // action: 'approve' | 'cancel' | 'timeout'

  const tx = await getTransaction(c.env, checkoutRequestId);
  if (!tx) {
    return c.json({ error: 'Transaction not found' }, 404);
  }

  const isApproved = action === 'approve';
  const isCancelled = action === 'cancel';

  const mockReceipt = 'MPE' + Math.random().toString(36).substring(2, 9).toUpperCase();
  const dateStr = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);

  const simulatedPayload: DarajaCallbackPayload = {
    Body: {
      stkCallback: {
        MerchantRequestID: tx.merchantRequestId,
        CheckoutRequestID: tx.checkoutRequestId,
        ResultCode: isApproved ? 0 : isCancelled ? 1032 : 1037,
        ResultDesc: isApproved
          ? 'The service request is processed successfully.'
          : isCancelled
          ? 'Request cancelled by user'
          : 'DS timeout user cannot be reached',
        CallbackMetadata: isApproved
          ? {
              Item: [
                { Name: 'Amount', Value: tx.amount },
                { Name: 'MpesaReceiptNumber', Value: mockReceipt },
                { Name: 'TransactionDate', Value: dateStr },
                { Name: 'PhoneNumber', Value: tx.phone },
              ],
            }
          : undefined,
      },
    },
  };

  // Process as if incoming from Safaricom
  await updateTransactionStatus(c.env, checkoutRequestId, {
    status: isApproved ? 'SUCCESS' : isCancelled ? 'CANCELLED' : 'TIMEOUT',
    resultCode: isApproved ? 0 : isCancelled ? 1032 : 1037,
    resultDesc: isApproved
      ? 'The service request is processed successfully.'
      : isCancelled
      ? 'Request cancelled by user'
      : 'DS timeout user cannot be reached',
    mpesaReceiptNumber: isApproved ? mockReceipt : undefined,
    transactionDate: isApproved ? dateStr : undefined,
    rawCallback: simulatedPayload,
  });

  const updatedTx = await getTransaction(c.env, checkoutRequestId);
  return c.json({
    success: true,
    message: `Simulated Safaricom callback for ${action.toUpperCase()}`,
    transaction: updatedTx,
  });
});

export default app;

