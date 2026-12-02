export {};

declare global {
  interface RazorpayCheckoutResponse {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }

  interface RazorpayCheckoutError {
    error?: { description?: string };
  }

  interface RazorpayCheckoutOptions {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    handler: (response: RazorpayCheckoutResponse) => void | Promise<void>;
    modal?: { ondismiss?: () => void };
  }

  interface RazorpayCheckoutInstance {
    open(): void;
    on(event: "payment.failed", handler: (response: RazorpayCheckoutError) => void): void;
  }

  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance;
  }
}
