import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  buildUpiIntentUri,
  createSandboxUpiProvider,
  resolvePaymentProvider,
  signOrderToken,
  signPaymentDigest,
  verifyOrderToken,
} from './paymentAdapter.ts';

describe('paymentAdapter', () => {
  const SECRET = 'test-signing-secret-cineverse3d';

  it('defaults to sandbox_upi when PAYMENT_PROVIDER and gateway keys are unset', () => {
    const provider = resolvePaymentProvider({}, SECRET);
    assert.equal(provider.id, 'sandbox_upi');
    assert.equal(provider.mode, 'sandbox');
    assert.match(provider.displayName, /Sandbox Mode/i);
  });

  it('falls back gracefully to sandbox_upi when razorpay is requested without keys', () => {
    const provider = resolvePaymentProvider({ PAYMENT_PROVIDER: 'razorpay' }, SECRET);
    assert.equal(provider.id, 'sandbox_upi');
    assert.equal(provider.mode, 'sandbox');
  });

  it('activates razorpay adapter when keys are provided', () => {
    const provider = resolvePaymentProvider(
      {
        PAYMENT_PROVIDER: 'razorpay',
        RAZORPAY_KEY_ID: 'rzp_test_123',
        RAZORPAY_KEY_SECRET: 'rzp_secret_abc',
      },
      SECRET,
    );
    assert.equal(provider.id, 'razorpay');
    assert.equal(provider.mode, 'live');
  });

  it('builds a valid INR UPI intent URI', () => {
    const uri = buildUpiIntentUri({
      vpa: 'cineverse3d@okhdfcbank',
      merchantName: 'CineVerse 3D Multiplex',
      amountInr: 1452,
      orderId: 'order_sbx_123456',
      note: 'CineVerse G9,G10 06:30 PM',
    });
    assert.ok(uri.startsWith('upi://pay?'));
    const params = new URLSearchParams(uri.replace('upi://pay?', ''));
    assert.equal(params.get('pa'), 'cineverse3d@okhdfcbank');
    assert.equal(params.get('tr'), 'order_sbx_123456');
    assert.equal(params.get('am'), '1452.00');
    assert.equal(params.get('cu'), 'INR');
  });

  it('signs and verifies orderToken and rejects tampered or expired tokens', () => {
    const now = Date.now();
    const token = signOrderToken(
      {
        orderId: 'order_sbx_abc',
        provider: 'sandbox_upi',
        mode: 'sandbox',
        amountPaise: 145200,
        amountInr: 1452,
        currency: 'INR',
        showtimeKey: 'pvr-luxe::m1::2026-12-19::06:30 PM',
        seatIds: ['G10', 'G9'],
        expiresAt: now + 60_000,
      },
      SECRET,
    );

    const ok = verifyOrderToken(token, SECRET, now);
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.deepEqual(ok.payload.seatIds, ['G10', 'G9'].sort());
    }

    const tampered = `${token.slice(0, -4)}AAAA`;
    assert.equal(verifyOrderToken(tampered, SECRET, now).ok, false);

    const expired = verifyOrderToken(token, SECRET, now + 120_000);
    assert.equal(expired.ok, false);
  });

  it('creates and verifies a sandbox_upi order end-to-end and rejects forged inputs', async () => {
    const provider = createSandboxUpiProvider({
      signingSecret: SECRET,
      merchantVpa: 'cineverse3d@okhdfcbank',
      merchantName: 'CineVerse 3D Multiplex',
    });

    const expiresAt = Date.now() + 10 * 60_000;
    const order = await provider.createOrder({
      amountInr: 1200,
      amountPaise: 120000,
      currency: 'INR',
      receipt: 'cv3d_test_1',
      showtimeKey: 'pvr-luxe::m1::2026-12-19::06:30 PM',
      seatIds: ['G9', 'G10'],
      venueId: 'pvr-luxe',
      movieId: 'm1',
      dateId: '2026-12-19',
      showtime: '06:30 PM',
      paymentMethod: 'UPI (Google Pay)',
      expiresAt,
    });

    assert.ok(order.orderId.startsWith('order_sbx_'));
    assert.ok(order.orderToken.includes('.'));
    assert.ok(order.upiIntentUri?.startsWith('upi://pay?'));
    assert.ok(order.sandboxPaymentId?.startsWith('txn_upi_'));
    assert.ok(order.sandboxSignature);

    const validResult = await provider.verifyPayment({
      orderId: order.orderId,
      orderToken: order.orderToken,
      paymentId: order.sandboxPaymentId!,
      signature: order.sandboxSignature!,
      expectedAmountPaise: 120000,
      expectedShowtimeKey: 'pvr-luxe::m1::2026-12-19::06:30 PM',
      expectedSeatIds: ['G10', 'G9'],
    });
    assert.equal(validResult.ok, true);
    assert.equal(validResult.provider, 'sandbox_upi');

    // Forged signature rejected
    const badSig = await provider.verifyPayment({
      orderId: order.orderId,
      orderToken: order.orderToken,
      paymentId: order.sandboxPaymentId!,
      signature: '0'.repeat(64),
      expectedAmountPaise: 120000,
      expectedShowtimeKey: 'pvr-luxe::m1::2026-12-19::06:30 PM',
      expectedSeatIds: ['G9', 'G10'],
    });
    assert.equal(badSig.ok, false);

    // Amount mismatch rejected
    const badAmount = await provider.verifyPayment({
      orderId: order.orderId,
      orderToken: order.orderToken,
      paymentId: order.sandboxPaymentId!,
      signature: order.sandboxSignature!,
      expectedAmountPaise: 10000,
      expectedShowtimeKey: 'pvr-luxe::m1::2026-12-19::06:30 PM',
      expectedSeatIds: ['G9', 'G10'],
    });
    assert.equal(badAmount.ok, false);

    // Forged transaction ref rejected
    const badTxn = await provider.verifyPayment({
      orderId: order.orderId,
      orderToken: order.orderToken,
      paymentId: 'txn_upi_FAKE999',
      signature: signPaymentDigest(order.orderId, 'txn_upi_FAKE999', 'wrong-secret'),
      expectedAmountPaise: 120000,
      expectedShowtimeKey: 'pvr-luxe::m1::2026-12-19::06:30 PM',
      expectedSeatIds: ['G9', 'G10'],
    });
    assert.equal(badTxn.ok, false);
  });

  it('validates sandbox_upi webhook signatures and rejects unsigned requests', async () => {
    const provider = createSandboxUpiProvider({ signingSecret: SECRET });
    const rawBody = JSON.stringify({
      event: 'payment.captured',
      orderId: 'order_sbx_111',
      paymentId: 'txn_upi_222',
    });
    const validSig = crypto.createHmac('sha256', SECRET).update(rawBody).digest('hex');

    const okRes = await provider.handleWebhook({
      headers: { 'x-cineverse-signature': validSig },
      rawBody,
      parsedBody: JSON.parse(rawBody) as Record<string, unknown>,
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.status, 'captured');

    const badRes = await provider.handleWebhook({
      headers: {},
      rawBody,
      parsedBody: JSON.parse(rawBody) as Record<string, unknown>,
    });
    assert.equal(badRes.ok, false);
  });
});
