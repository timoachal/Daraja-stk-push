export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'TIMEOUT';
export type PaymentMethod = 'STK_PUSH' | 'C2B_PAYBILL';

export interface Transaction {
  id: string;
  merchantRequestId: string;
  checkoutRequestId: string;
  amount: number;
  phone: string;
  accountReference: string;
  transactionDesc: string;
  status: TransactionStatus;
  paymentMethod?: PaymentMethod;
  customerName?: string;
  resultCode?: number;
  resultDesc?: string;
  mpesaReceiptNumber?: string;
  transactionDate?: string;
  createdAt: string;
  updatedAt: string;
  rawCallback?: any;
}

export interface ConfigStatus {
  configured: boolean;
  environment: string;
  shortcode: string;
  c2bShortcode?: string;
  hasConsumerKey: boolean;
  hasConsumerSecret: boolean;
  hasPasskey: boolean;
  callbackUrl: string;
}
