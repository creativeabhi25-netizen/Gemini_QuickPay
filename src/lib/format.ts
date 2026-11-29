export function formatMinorCurrency(amountMinor: number, currency = 'INR'): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency.toUpperCase()} ${major.toFixed(2)}`;
  }
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRoleLabel(role: string): string {
  switch (role) {
    case 'super_admin':
      return 'Super Administrator';
    case 'ops_admin':
      return 'Operations Administrator';
    case 'merchant_admin':
      return 'Merchant Administrator';
    case 'merchant_analyst':
      return 'Merchant Analyst';
    case 'developer':
      return 'Developer';
    default:
      return role;
  }
}

export function formatProviderName(code: string): string {
  switch (code) {
    case 'razorpay':
      return 'Razorpay';
    case 'payu':
      return 'PayU';
    case 'cashfree':
      return 'Cashfree';
    case 'stripe':
      return 'Stripe';
    default:
      return code;
  }
}

export function formatMethodLabel(method: string): string {
  switch (method) {
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Card';
    case 'netbanking':
      return 'Netbanking';
    case 'wallet':
      return 'Wallet';
    default:
      return method;
  }
}
