import { Env, Transaction } from './types';

// In-memory fallback cache (persists within worker lifecycle / local dev)
const memoryStore = new Map<string, Transaction>();

// Seed with a few initial demonstration transactions if completely empty
function seedInitialTransactions() {
  if (memoryStore.size > 0) return;

  const mock1: Transaction = {
    id: 'ws_CO_0311202621150000001',
    merchantRequestId: '29115-34620561-1',
    checkoutRequestId: 'ws_CO_0311202621150000001',
    amount: 1500,
    phone: '254712345678',
    accountReference: 'INV-1092',
    transactionDesc: 'Hosting Subscription',
    status: 'SUCCESS',
    paymentMethod: 'STK_PUSH',
    resultCode: 0,
    resultDesc: 'The service request is processed successfully.',
    mpesaReceiptNumber: 'TI819JQK3X',
    transactionDate: '20261103211545',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 2 + 15000).toISOString(),
    rawCallback: {
      Body: {
        stkCallback: {
          MerchantRequestID: '29115-34620561-1',
          CheckoutRequestID: 'ws_CO_0311202621150000001',
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 1500 },
              { Name: 'MpesaReceiptNumber', Value: 'TI819JQK3X' },
              { Name: 'TransactionDate', Value: 20261103211545 },
              { Name: 'PhoneNumber', Value: 254712345678 },
            ],
          },
        },
      },
    },
  };

  const mock2: Transaction = {
    id: 'ws_CO_0311202620450000002',
    merchantRequestId: '29115-34620561-2',
    checkoutRequestId: 'ws_CO_0311202620450000002',
    amount: 50,
    phone: '254798765432',
    accountReference: 'ORDER-88',
    transactionDesc: 'Coffee & Snack',
    status: 'CANCELLED',
    paymentMethod: 'STK_PUSH',
    resultCode: 1032,
    resultDesc: 'Request cancelled by user',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 5 + 8000).toISOString(),
  };

  const mock3: Transaction = {
    id: 'TJK92KL881',
    merchantRequestId: 'C2B_TJK92KL881',
    checkoutRequestId: 'C2B_TJK92KL881',
    amount: 3200,
    phone: '254722123456',
    customerName: 'Jane Wanjiku',
    accountReference: 'INV-2045',
    transactionDesc: 'Manual Paybill SIM Toolkit',
    status: 'SUCCESS',
    paymentMethod: 'C2B_PAYBILL',
    resultCode: 0,
    resultDesc: 'Pay Bill confirmed via C2B Confirmation',
    mpesaReceiptNumber: 'TJK92KL881',
    transactionDate: '20261107142010',
    createdAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    rawCallback: {
      TransactionType: 'Pay Bill',
      TransID: 'TJK92KL881',
      TransTime: '20261107142010',
      TransAmount: '3200.00',
      BusinessShortCode: '174379',
      BillRefNumber: 'INV-2045',
      MSISDN: '254722123456',
      FirstName: 'Jane',
      LastName: 'Wanjiku',
    },
  };

  memoryStore.set(mock1.id, mock1);
  memoryStore.set(mock2.id, mock2);
  memoryStore.set(mock3.id, mock3);
}

seedInitialTransactions();

export async function saveTransaction(env: Env, tx: Transaction): Promise<void> {
  memoryStore.set(tx.id, tx);

  if (env.MPESA_KV) {
    try {
      await env.MPESA_KV.put(`tx:${tx.id}`, JSON.stringify(tx));
      // Maintain index list of transaction IDs
      const indexStr = await env.MPESA_KV.get('tx:index');
      const index: string[] = indexStr ? JSON.parse(indexStr) : [];
      if (!index.includes(tx.id)) {
        index.unshift(tx.id);
        await env.MPESA_KV.put('tx:index', JSON.stringify(index.slice(0, 500)));
      }
    } catch (e) {
      console.warn('Failed to persist transaction to Cloudflare KV:', e);
    }
  }
}

export async function getTransaction(env: Env, id: string): Promise<Transaction | null> {
  if (memoryStore.has(id)) {
    return memoryStore.get(id)!;
  }

  if (env.MPESA_KV) {
    try {
      const data = await env.MPESA_KV.get(`tx:${id}`);
      if (data) {
        const parsed = JSON.parse(data) as Transaction;
        memoryStore.set(parsed.id, parsed);
        return parsed;
      }
    } catch (e) {
      console.warn('Failed to get transaction from Cloudflare KV:', e);
    }
  }

  return null;
}

export async function listTransactions(env: Env): Promise<Transaction[]> {
  const transactions: Transaction[] = [];

  if (env.MPESA_KV) {
    try {
      const indexStr = await env.MPESA_KV.get('tx:index');
      if (indexStr) {
        const ids: string[] = JSON.parse(indexStr);
        for (const id of ids) {
          const tx = await getTransaction(env, id);
          if (tx) transactions.push(tx);
        }
      }
    } catch (e) {
      console.warn('Failed to list transactions from Cloudflare KV:', e);
    }
  }

  // Merge with memory store
  for (const tx of memoryStore.values()) {
    if (!transactions.some((t) => t.id === tx.id)) {
      transactions.push(tx);
    }
  }

  // Sort descending by createdAt
  return transactions.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function updateTransactionStatus(
  env: Env,
  id: string,
  updates: Partial<Transaction>
): Promise<Transaction | null> {
  const existing = await getTransaction(env, id);
  if (!existing) return null;

  const updated: Transaction = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  await saveTransaction(env, updated);
  return updated;
}
