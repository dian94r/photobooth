export function mockPaymentRuntimeAllowed(env: Record<string, string | undefined> = process.env) {
  return env.NODE_ENV !== 'production' &&
    ['development', 'test', 'staging'].includes(env.APP_ENV ?? '') &&
    env.MOCK_PAYMENT_ENABLED === 'true';
}
