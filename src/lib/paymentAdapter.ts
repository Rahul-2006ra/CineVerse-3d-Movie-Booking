import crypto from 'crypto';

export type PaymentProviderId = 'sandbox_upi' | 'razorpay' | 'cashfree' | 'phonepe';

export interface SignedOrderPayload {
  orderId: string;
  provider: PaymentProviderId;
  mode: 'live' | 'sandbox';
  amountPaise: number;
  amountInr: number;
  currency: 'INR';
  showtimeKey: string;
  seatIds: string[];
  expiresAt: number;
}

export interface CreateOrderRequest {
  amountInr: number;
  amountPaise: number;
  currency: 'INR';
  receipt: string;
  showtimeKey: string;
  seatIds: string[];
  venueId: string;
  movieId: string;
  dateId: string;
  showtime: string;
  paymentMethod: string;
  paymentDetailsLabel?: string;
  expiresAt: number;
  guestEmail?: string;
  guestPhone?: string;
}

export interface CreateOrderResult {
  orderId: string;
  provider: PaymentProviderId;
  mode: 'live' | 'sandbox';
  displayName: string;
  currency: 'INR';
  amountInr: number;
  amountPaise: number;
  expiresAt: number;
  orderToken: string;
  upiIntentUri?: string;
  upiQrData?: string;
  keyId?: string;
  sandboxPaymentId?: string;
  sandboxSignature?: string;
}

export interface VerifyPaymentRequest {
  orderId: string;
  orderToken: string;
  paymentId: string;
  signature: string;
  expectedAmountPaise: number;
  expectedShowtimeKey: string;
  expectedSeatIds: string[];
  nowMs?: number;
}

export interface VerifyPaymentResult {
  ok: boolean;
  provider: PaymentProviderId;
  mode: 'live' | 'sandbox';
  transactionRef: string;
  error?: string;
}

export interface WebhookRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody: string;
  parsedBody: Record<string, unknown>;
}

export interface WebhookResult {
  ok: boolean;
  provider: PaymentProviderId;
  event: string;
  orderId?: string;
  paymentId?: string;
  status: 'captured' | 'failed' | 'ignored';
  error?: string;
}

export interface PaymentProvider {
  id: PaymentProviderId;
  mode: 'live' | 'sandbox';
  displayName: string;
  createOrder(req: CreateOrderRequest): Promise<CreateOrderResult>;
  verifyPayment(req: VerifyPaymentRequest): Promise<VerifyPaymentResult>;
  handleWebhook(req: WebhookRequest): Promise<WebhookResult>;
}

const VALID_PROVIDER_IDS = new Set<PaymentProviderId>([
  'sandbox_upi',
  'razorpay',
  'cashfree',
  'phonepe',
]);

const VALID_TXN_REF_RE = /^[a-zA-Z0-9._:-]{6,80}$/;

function toBase64Url(input: string): string {
  return Buffer.from(input, 'utf-8').toString('base64url');
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf-8');
}

export function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signPaymentDigest(orderId: string, paymentId: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

/**
 * Produces a tamper-evident HMAC-SHA256 signed server order token encoding the
 * exact orderId, provider, amountPaise, showtimeKey, seatIds, and expiry.
 */
export function signOrderToken(payload: SignedOrderPayload, secret: string): string {
  const canonical = JSON.stringify({
    orderId: payload.orderId,
    provider: payload.provider,
    mode: payload.mode,
    amountPaise: payload.amountPaise,
    amountInr: payload.amountInr,
    currency: payload.currency,
    showtimeKey: payload.showtimeKey,
    seatIds: [...payload.seatIds].sort(),
    expiresAt: payload.expiresAt,
  });
  const encoded = toBase64Url(canonical);
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOrderToken(
  token: string,
  secret: string,
  nowMs: number = Date.now(),
): { ok: true; payload: SignedOrderPayload } | { ok: false; error: string } {
  if (!token || typeof token !== 'string') {
    return { ok: false, error: 'Missing server-signed order token.' };
  }
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, error: 'Malformed server order token.' };
  }
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!safeTimingEqual(expectedSig, sig)) {
    return { ok: false, error: 'Order token signature is invalid or tampered.' };
  }
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as SignedOrderPayload;
    if (
      !parsed ||
      typeof parsed.orderId !== 'string' ||
      typeof parsed.amountPaise !== 'number' ||
      typeof parsed.showtimeKey !== 'string' ||
      !Array.isArray(parsed.seatIds) ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return { ok: false, error: 'Order token payload is incomplete.' };
    }
    if (parsed.expiresAt <= nowMs) {
      return { ok: false, error: 'Payment order token has expired. Please create a new order.' };
    }
    return { ok: true, payload: parsed };
  } catch {
    return { ok: false, error: 'Failed to decode order token payload.' };
  }
}

export function buildUpiIntentUri(params: {
  vpa: string;
  merchantName: string;
  amountInr: number;
  orderId: string;
  note: string;
}): string {
  const query = new URLSearchParams({
    pa: params.vpa,
    pn: params.merchantName,
    tr: params.orderId,
    tn: params.note.slice(0, 60),
    am: params.amountInr.toFixed(2),
    cu: 'INR',
  });
  return `upi://pay?${query.toString()}`;
}

function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
    }
  }
  return '';
}

function validateOrderTokenMatches(
  tokenResult: { ok: true; payload: SignedOrderPayload },
  req: VerifyPaymentRequest,
): string | null {
  const { payload } = tokenResult;
  if (payload.orderId !== req.orderId) {
    return 'Order token does not match the submitted order ID.';
  }
  if (payload.amountPaise !== req.expectedAmountPaise) {
    return 'Order amount mismatch detected.';
  }
  if (payload.showtimeKey !== req.expectedShowtimeKey) {
    return 'Order showtime mismatch detected.';
  }
  const tokenSeats = [...payload.seatIds].sort().join(',');
  const reqSeats = [...req.expectedSeatIds].sort().join(',');
  if (tokenSeats !== reqSeats) {
    return 'Order seat allocation mismatch detected.';
  }
  return null;
}

/**
 * Default zero-config provider for immediate production-like checkout without gateway keys.
 * Generates server-signed HMAC order tokens, valid UPI intent URIs & QR payloads,
 * and enforces strict timing-safe verification before seats can ever be locked.
 */
export function createSandboxUpiProvider(config: {
  signingSecret: string;
  merchantVpa?: string;
  merchantName?: string;
}): PaymentProvider {
  const signingSecret = config.signingSecret;
  const merchantVpa = (config.merchantVpa || 'cineverse3d@okhdfcbank').trim();
  const merchantName = (config.merchantName || 'CineVerse 3D Multiplex').trim();

  return {
    id: 'sandbox_upi',
    mode: 'sandbox',
    displayName: 'Simulated Live Payment (Sandbox Mode)',

    async createOrder(req: CreateOrderRequest): Promise<CreateOrderResult> {
      const orderId = `order_sbx_${crypto.randomBytes(6).toString('hex')}`;
      const payload: SignedOrderPayload = {
        orderId,
        provider: 'sandbox_upi',
        mode: 'sandbox',
        amountPaise: req.amountPaise,
        amountInr: req.amountInr,
        currency: 'INR',
        showtimeKey: req.showtimeKey,
        seatIds: req.seatIds,
        expiresAt: req.expiresAt,
      };
      const orderToken = signOrderToken(payload, signingSecret);
      const upiIntentUri = buildUpiIntentUri({
        vpa: merchantVpa,
        merchantName,
        amountInr: req.amountInr,
        orderId,
        note: `CineVerse ${req.seatIds.join(',')} ${req.showtime}`,
      });
      const sandboxPaymentId = `txn_upi_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
      const sandboxSignature = signPaymentDigest(orderId, sandboxPaymentId, signingSecret);

      return {
        orderId,
        provider: 'sandbox_upi',
        mode: 'sandbox',
        displayName: 'Simulated Live Payment (Sandbox Mode)',
        currency: 'INR',
        amountInr: req.amountInr,
        amountPaise: req.amountPaise,
        expiresAt: req.expiresAt,
        orderToken,
        upiIntentUri,
        upiQrData: upiIntentUri,
        sandboxPaymentId,
        sandboxSignature,
      };
    },

    async verifyPayment(req: VerifyPaymentRequest): Promise<VerifyPaymentResult> {
      if (!req.paymentId || !VALID_TXN_REF_RE.test(req.paymentId)) {
        return {
          ok: false,
          provider: 'sandbox_upi',
          mode: 'sandbox',
          transactionRef: req.paymentId,
          error: 'Invalid or missing transaction reference (UTR / payment ID).',
        };
      }
      const tokenCheck = verifyOrderToken(req.orderToken, signingSecret, req.nowMs);
      if (!tokenCheck.ok) {
        return {
          ok: false,
          provider: 'sandbox_upi',
          mode: 'sandbox',
          transactionRef: req.paymentId,
          error: tokenCheck.error,
        };
      }
      const mismatch = validateOrderTokenMatches(tokenCheck, req);
      if (mismatch) {
        return {
          ok: false,
          provider: 'sandbox_upi',
          mode: 'sandbox',
          transactionRef: req.paymentId,
          error: mismatch,
        };
      }

      const expectedSig = signPaymentDigest(req.orderId, req.paymentId, signingSecret);
      if (!safeTimingEqual(expectedSig, req.signature)) {
        return {
          ok: false,
          provider: 'sandbox_upi',
          mode: 'sandbox',
          transactionRef: req.paymentId,
          error: 'Payment signature verification failed.',
        };
      }

      return {
        ok: true,
        provider: 'sandbox_upi',
        mode: 'sandbox',
        transactionRef: req.paymentId,
      };
    },

    async handleWebhook(req: WebhookRequest): Promise<WebhookResult> {
      const signature = getHeaderValue(req.headers, 'x-cineverse-signature');
      if (!signature) {
        return {
          ok: false,
          provider: 'sandbox_upi',
          event: 'unknown',
          status: 'ignored',
          error: 'Missing x-cineverse-signature header.',
        };
      }
      const expected = crypto
        .createHmac('sha256', signingSecret)
        .update(req.rawBody)
        .digest('hex');
      if (!safeTimingEqual(expected, signature)) {
        return {
          ok: false,
          provider: 'sandbox_upi',
          event: 'unknown',
          status: 'ignored',
          error: 'Invalid sandbox webhook signature.',
        };
      }
      const event = typeof req.parsedBody.event === 'string' ? req.parsedBody.event : 'payment.captured';
      const orderId = typeof req.parsedBody.orderId === 'string' ? req.parsedBody.orderId : undefined;
      const paymentId =
        typeof req.parsedBody.paymentId === 'string' ? req.parsedBody.paymentId : undefined;
      return {
        ok: true,
        provider: 'sandbox_upi',
        event,
        orderId,
        paymentId,
        status: event === 'payment.failed' ? 'failed' : event === 'payment.captured' ? 'captured' : 'ignored',
      };
    },
  };
}

/**
 * Razorpay adapter hook — activates automatically when PAYMENT_PROVIDER=razorpay
 * and RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET are provided.
 */
export function createRazorpayProvider(config: {
  keyId: string;
  keySecret: string;
  signingSecret: string;
  webhookSecret?: string;
}): PaymentProvider {
  return {
    id: 'razorpay',
    mode: 'live',
    displayName: 'Razorpay UPI / Cards / NetBanking',

    async createOrder(req: CreateOrderRequest): Promise<CreateOrderResult> {
      const authHeader = Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64');
      const apiRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: req.amountPaise,
          currency: req.currency,
          receipt: req.receipt,
          notes: {
            venueId: req.venueId,
            movieId: req.movieId,
            dateId: req.dateId,
            showtime: req.showtime,
            seats: req.seatIds.join(','),
          },
        }),
      });
      if (!apiRes.ok) {
        const errText = await apiRes.text().catch(() => '');
        throw new Error(`Razorpay order creation failed (${apiRes.status}): ${errText.slice(0, 140)}`);
      }
      const data = (await apiRes.json()) as { id?: string };
      if (!data.id) {
        throw new Error('Razorpay returned an order response without an ID.');
      }
      const orderToken = signOrderToken(
        {
          orderId: data.id,
          provider: 'razorpay',
          mode: 'live',
          amountPaise: req.amountPaise,
          amountInr: req.amountInr,
          currency: 'INR',
          showtimeKey: req.showtimeKey,
          seatIds: req.seatIds,
          expiresAt: req.expiresAt,
        },
        config.signingSecret,
      );
      return {
        orderId: data.id,
        provider: 'razorpay',
        mode: 'live',
        displayName: 'Razorpay UPI / Cards / NetBanking',
        currency: 'INR',
        amountInr: req.amountInr,
        amountPaise: req.amountPaise,
        expiresAt: req.expiresAt,
        orderToken,
        keyId: config.keyId,
      };
    },

    async verifyPayment(req: VerifyPaymentRequest): Promise<VerifyPaymentResult> {
      const tokenCheck = verifyOrderToken(req.orderToken, config.signingSecret, req.nowMs);
      if (!tokenCheck.ok) {
        return {
          ok: false,
          provider: 'razorpay',
          mode: 'live',
          transactionRef: req.paymentId,
          error: tokenCheck.error,
        };
      }
      const mismatch = validateOrderTokenMatches(tokenCheck, req);
      if (mismatch) {
        return {
          ok: false,
          provider: 'razorpay',
          mode: 'live',
          transactionRef: req.paymentId,
          error: mismatch,
        };
      }
      const expected = signPaymentDigest(req.orderId, req.paymentId, config.keySecret);
      if (!safeTimingEqual(expected, req.signature)) {
        return {
          ok: false,
          provider: 'razorpay',
          mode: 'live',
          transactionRef: req.paymentId,
          error: 'Razorpay payment signature verification failed.',
        };
      }
      return {
        ok: true,
        provider: 'razorpay',
        mode: 'live',
        transactionRef: req.paymentId,
      };
    },

    async handleWebhook(req: WebhookRequest): Promise<WebhookResult> {
      const secret = config.webhookSecret || config.keySecret;
      const sig = getHeaderValue(req.headers, 'x-razorpay-signature');
      if (!sig) {
        return {
          ok: false,
          provider: 'razorpay',
          event: 'unknown',
          status: 'ignored',
          error: 'Missing x-razorpay-signature header.',
        };
      }
      const expected = crypto.createHmac('sha256', secret).update(req.rawBody).digest('hex');
      if (!safeTimingEqual(expected, sig)) {
        return {
          ok: false,
          provider: 'razorpay',
          event: 'unknown',
          status: 'ignored',
          error: 'Invalid Razorpay webhook signature.',
        };
      }
      const event = typeof req.parsedBody.event === 'string' ? req.parsedBody.event : 'unknown';
      const payloadObj = req.parsedBody.payload as
        | { payment?: { entity?: { id?: string; order_id?: string } } }
        | undefined;
      const entity = payloadObj?.payment?.entity;
      return {
        ok: true,
        provider: 'razorpay',
        event,
        orderId: entity?.order_id,
        paymentId: entity?.id,
        status:
          event === 'payment.captured' || event === 'order.paid'
            ? 'captured'
            : event === 'payment.failed'
              ? 'failed'
              : 'ignored',
      };
    },
  };
}

/**
 * Cashfree Payments adapter hook — plug in CASHFREE_APP_ID & CASHFREE_SECRET_KEY when ready.
 */
export function createCashfreeProvider(config: {
  appId: string;
  secretKey: string;
  signingSecret: string;
}): PaymentProvider {
  return {
    id: 'cashfree',
    mode: 'live',
    displayName: 'Cashfree Payments (UPI / Cards / NetBanking)',

    async createOrder(_req: CreateOrderRequest): Promise<CreateOrderResult> {
      if (!config.appId || !config.secretKey) {
        throw new Error('Cashfree credentials are missing (CASHFREE_APP_ID / CASHFREE_SECRET_KEY).');
      }
      throw new Error(
        'Cashfree live API adapter hook is configured; enable live PG order endpoint to transact.',
      );
    },

    async verifyPayment(req: VerifyPaymentRequest): Promise<VerifyPaymentResult> {
      const tokenCheck = verifyOrderToken(req.orderToken, config.signingSecret, req.nowMs);
      if (!tokenCheck.ok) {
        return {
          ok: false,
          provider: 'cashfree',
          mode: 'live',
          transactionRef: req.paymentId,
          error: tokenCheck.error,
        };
      }
      const expected = signPaymentDigest(req.orderId, req.paymentId, config.secretKey);
      if (!safeTimingEqual(expected, req.signature)) {
        return {
          ok: false,
          provider: 'cashfree',
          mode: 'live',
          transactionRef: req.paymentId,
          error: 'Cashfree signature verification failed.',
        };
      }
      return {
        ok: true,
        provider: 'cashfree',
        mode: 'live',
        transactionRef: req.paymentId,
      };
    },

    async handleWebhook(req: WebhookRequest): Promise<WebhookResult> {
      const sig = getHeaderValue(req.headers, 'x-webhook-signature');
      if (!sig) {
        return {
          ok: false,
          provider: 'cashfree',
          event: 'unknown',
          status: 'ignored',
          error: 'Missing x-webhook-signature header.',
        };
      }
      return {
        ok: true,
        provider: 'cashfree',
        event: typeof req.parsedBody.type === 'string' ? req.parsedBody.type : 'unknown',
        status: 'ignored',
      };
    },
  };
}

/**
 * PhonePe PG adapter hook — plug in PHONEPE_MERCHANT_ID, PHONEPE_SALT_KEY, PHONEPE_SALT_INDEX when ready.
 */
export function createPhonePeProvider(config: {
  merchantId: string;
  saltKey: string;
  saltIndex: string;
  signingSecret: string;
}): PaymentProvider {
  return {
    id: 'phonepe',
    mode: 'live',
    displayName: 'PhonePe PG (UPI / Cards / NetBanking)',

    async createOrder(_req: CreateOrderRequest): Promise<CreateOrderResult> {
      if (!config.merchantId || !config.saltKey) {
        throw new Error(
          'PhonePe credentials are missing (PHONEPE_MERCHANT_ID / PHONEPE_SALT_KEY).',
        );
      }
      throw new Error(
        'PhonePe live API adapter hook is configured; enable live Pay Page endpoint to transact.',
      );
    },

    async verifyPayment(req: VerifyPaymentRequest): Promise<VerifyPaymentResult> {
      const tokenCheck = verifyOrderToken(req.orderToken, config.signingSecret, req.nowMs);
      if (!tokenCheck.ok) {
        return {
          ok: false,
          provider: 'phonepe',
          mode: 'live',
          transactionRef: req.paymentId,
          error: tokenCheck.error,
        };
      }
      const checksum = crypto
        .createHash('sha256')
        .update(`${req.orderId}|${req.paymentId}${config.saltKey}`)
        .digest('hex');
      const expected = `${checksum}###${config.saltIndex || '1'}`;
      if (!safeTimingEqual(expected, req.signature)) {
        return {
          ok: false,
          provider: 'phonepe',
          mode: 'live',
          transactionRef: req.paymentId,
          error: 'PhonePe X-VERIFY checksum verification failed.',
        };
      }
      return {
        ok: true,
        provider: 'phonepe',
        mode: 'live',
        transactionRef: req.paymentId,
      };
    },

    async handleWebhook(req: WebhookRequest): Promise<WebhookResult> {
      const sig = getHeaderValue(req.headers, 'x-verify');
      if (!sig) {
        return {
          ok: false,
          provider: 'phonepe',
          event: 'unknown',
          status: 'ignored',
          error: 'Missing x-verify header.',
        };
      }
      return {
        ok: true,
        provider: 'phonepe',
        event: typeof req.parsedBody.event === 'string' ? req.parsedBody.event : 'unknown',
        status: 'ignored',
      };
    },
  };
}

/**
 * Resolves the active payment provider from environment variables.
 * Defaults cleanly to `sandbox_upi` when `PAYMENT_PROVIDER` is unset or when
 * a requested live gateway lacks required credentials.
 */
export function resolvePaymentProvider(
  env: Record<string, string | undefined>,
  fallbackSigningSecret: string,
): PaymentProvider {
  const signingSecret = (env.PAYMENT_SIGNING_SECRET ?? '').trim() || fallbackSigningSecret;
  const requestedRaw = (env.PAYMENT_PROVIDER ?? '').trim().toLowerCase() as PaymentProviderId;
  const requested: PaymentProviderId = VALID_PROVIDER_IDS.has(requestedRaw)
    ? requestedRaw
    : 'sandbox_upi';

  if (requested === 'razorpay') {
    const keyId = (env.RAZORPAY_KEY_ID ?? '').trim();
    const keySecret = (env.RAZORPAY_KEY_SECRET ?? '').trim();
    if (keyId && keySecret) {
      return createRazorpayProvider({
        keyId,
        keySecret,
        signingSecret,
        webhookSecret: (env.RAZORPAY_WEBHOOK_SECRET ?? '').trim() || undefined,
      });
    }
    console.warn(
      '[paymentAdapter] PAYMENT_PROVIDER=razorpay selected without RAZORPAY_KEY_ID/SECRET; falling back to sandbox_upi.',
    );
  } else if (requested === 'cashfree') {
    const appId = (env.CASHFREE_APP_ID ?? '').trim();
    const secretKey = (env.CASHFREE_SECRET_KEY ?? '').trim();
    if (appId && secretKey) {
      return createCashfreeProvider({ appId, secretKey, signingSecret });
    }
    console.warn(
      '[paymentAdapter] PAYMENT_PROVIDER=cashfree selected without CASHFREE_APP_ID/SECRET_KEY; falling back to sandbox_upi.',
    );
  } else if (requested === 'phonepe') {
    const merchantId = (env.PHONEPE_MERCHANT_ID ?? '').trim();
    const saltKey = (env.PHONEPE_SALT_KEY ?? '').trim();
    const saltIndex = (env.PHONEPE_SALT_INDEX ?? '1').trim();
    if (merchantId && saltKey) {
      return createPhonePeProvider({ merchantId, saltKey, saltIndex, signingSecret });
    }
    console.warn(
      '[paymentAdapter] PAYMENT_PROVIDER=phonepe selected without PHONEPE_MERCHANT_ID/SALT_KEY; falling back to sandbox_upi.',
    );
  }

  return createSandboxUpiProvider({
    signingSecret,
    merchantVpa: env.UPI_MERCHANT_VPA,
    merchantName: env.UPI_MERCHANT_NAME,
  });
}
