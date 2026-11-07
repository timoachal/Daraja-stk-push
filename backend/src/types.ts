export interface Env {
  MPESA_ENVIRONMENT?: string;
  MPESA_CONSUMER_KEY?: string;
  MPESA_CONSUMER_SECRET?: string;
  MPESA_PASSKEY?: string;
  MPESA_SHORTCODE?: string;
  MPESA_C2B_SHORTCODE?: string;
  MPESA_CALLBACK_URL?: string;
  MPESA_KV?: KVNamespace;
}

export type TransactionStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'TIMEOUT';
export type PaymentMethod = 'STK_PUSH' | 'C2B_PAYBILL';

export interface Transaction {
  id: string; // CheckoutRequestID or TransID
  merchantRequestId: string;
  checkoutRequestId: string;
  amount: number;
  phone: string;
  accountReference: string;
  transactionDesc: string;
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  customerName?: string;
  resultCode?: number;
  resultDesc?: string;
  mpesaReceiptNumber?: string;
  transactionDate?: string;
  createdAt: string;
  updatedAt: string;
  rawCallback?: any;
}

export interface STKPushRequest {
  phone: string;
  amount: number;
  accountReference?: string;
  transactionDesc?: string;
  callbackUrl?: string;
}

export interface DarajaAuthResponse {
  access_token: string;
  expires_in: string;
}

export interface DarajaSTKPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
  errorMessage?: string;
}

export interface DarajaSTKQueryResponse {
  ResponseCode: string;
  ResponseDescription: string;
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResultCode: string | number;
  ResultDesc: string;
  errorMessage?: string;
}

export interface DarajaCallbackPayload {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: Array<{
          Name: string;
          Value?: string | number;
        }>;
      };
    };
  };
}

export interface C2BPaymentPayload {
  TransactionType: string;
  TransID: string;
  TransTime: string;
  TransAmount: string | number;
  BusinessShortCode: string;
  BillRefNumber: string;
  InvoiceNumber?: string;
  OrgAccountBalance?: string;
  ThirdPartyTransID?: string;
  MSISDN: string;
  FirstName?: string;
  MiddleName?: string;
  LastName?: string;
}

export interface C2BRegisterResponse {
  OriginatorCoversationID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  errorMessage?: string;
}

export interface C2BSimulateRequest {
  shortcode?: string;
  amount: number;
  phone: string;
  accountReference: string;
}
