import type { ProviderCode } from '../../shared/types.ts';
import { cashfreeAdapter } from './cashfree.ts';
import { payuAdapter } from './payu.ts';
import { razorpayAdapter } from './razorpay.ts';
import { stripeAdapter } from './stripe.ts';
import type { PaymentProviderAdapter } from './types.ts';

const ADAPTER_REGISTRY: Record<ProviderCode, PaymentProviderAdapter> = {
  razorpay: razorpayAdapter,
  payu: payuAdapter,
  cashfree: cashfreeAdapter,
  stripe: stripeAdapter,
};

export function getProviderAdapter(code: ProviderCode): PaymentProviderAdapter {
  const adapter = ADAPTER_REGISTRY[code];
  if (!adapter) {
    throw new Error(`No sandbox adapter registered for provider: ${code}`);
  }
  return adapter;
}

export function listRegisteredAdapters(): PaymentProviderAdapter[] {
  return Object.values(ADAPTER_REGISTRY);
}
