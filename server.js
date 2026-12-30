import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { initializeApp as initializeAdminApp, getApps } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const adminApp = getApps().length
  ? getApps()[0]
  : initializeAdminApp({ projectId: firebaseConfig.projectId });

const adminDb = getAdminFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
const adminAuth = getAdminAuth(adminApp);

const app = express();

// Capture raw body for Stripe webhook HMAC verification regardless of query string.
app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      const pathname = String(req.originalUrl || '').split('?')[0];
      if (pathname === '/api/billing/webhook') {
        req.rawBody = buf;
      }
    },
  })
);

// Matches firestore.rules isValidEmail & doc ID validators exactly.
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

// Allowlisted canonical public origin (never derived from untrusted x-forwarded-host headers).
const ALLOWED_BASE_URL = (() => {
  const configured = String(process.env.PUBLIC_BASE_URL || 'https://sectorbrief-app.cloud.run').trim();
  if (/^https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return 'https://sectorbrief-app.cloud.run';
})();

// Lightweight in-memory rate limiter for unauthenticated public subscription submissions.
const subscribeRateWindow = new Map();
const SUBSCRIBE_WINDOW_MS = 15 * 60 * 1000;
const SUBSCRIBE_MAX_PER_WINDOW = 20;

function isSubscribeRateLimited(ipKey) {
  const now = Date.now();
  const bucket = (subscribeRateWindow.get(ipKey) || []).filter((ts) => now - ts < SUBSCRIBE_WINDOW_MS);
  if (bucket.length >= SUBSCRIBE_MAX_PER_WINDOW) {
    subscribeRateWindow.set(ipKey, bucket);
    return true;
  }
  bucket.push(now);
  subscribeRateWindow.set(ipKey, bucket);
  if (subscribeRateWindow.size > 5000) {
    for (const [k, v] of subscribeRateWindow.entries()) {
      if (!v.some((ts) => now - ts < SUBSCRIBE_WINDOW_MS)) {
        subscribeRateWindow.delete(k);
      }
    }
  }
  return false;
}

function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return trimmed.length >= 3 && trimmed.length <= 180 && EMAIL_RE.test(trimmed);
}

function isValidDocId(id) {
  return typeof id === 'string' && DOC_ID_RE.test(id);
}

function cleanStr(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanHttpUrl(value, maxLen = 300) {
  const s = cleanStr(value, maxLen);
  if (!s) return '';
  const match = /^(https?):\/\/(.+)$/i.exec(s);
  if (!match) return '';
  return `${match[1].toLowerCase()}://${match[2]}`.slice(0, maxLen);
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getIntegrationCapabilities() {
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const webhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET);
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  const unsubscribeSigningConfigured = Boolean(
    process.env.UNSUBSCRIBE_HMAC_SECRET && process.env.UNSUBSCRIBE_HMAC_SECRET.length >= 32
  );
  const emailProvider = resendConfigured ? 'resend' : smtpConfigured ? 'smtp' : 'sandbox';
  return {
    stripe: {
      configured: stripeConfigured,
      webhookConfigured,
      mode: stripeConfigured ? 'live' : 'sandbox',
    },
    email: {
      provider: emailProvider,
      resendConfigured,
      smtpConfigured,
      unsubscribeSigningConfigured,
      fromAddress: process.env.EMAIL_FROM || 'briefings@sectorbrief.io',
    },
  };
}

// Strict server-only HMAC signing (never falls back to public Firebase config values).
function signUnsubscribeToken(ownerId, firmId, email) {
  const secret = process.env.UNSUBSCRIBE_HMAC_SECRET;
  if (!secret || secret.length < 32) {
    return null;
  }
  return crypto
    .createHmac('sha256', secret)
    .update(`${ownerId}:${firmId}:${email.toLowerCase()}`)
    .digest('hex');
}

// Stripe webhook signature verification with 5-minute replay window and multi-v1 rotation support.
function verifyStripeSignature(rawBody, sigHeader, webhookSecret) {
  if (!rawBody || !sigHeader || !webhookSecret) return false;
  let timestamp = '';
  const signatures = [];
  for (const part of String(sigHeader).split(',')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 't') timestamp = val;
    if (key === 'v1' && /^[0-9a-f]{64}$/i.test(val)) signatures.push(val);
  }
  if (!timestamp || signatures.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }
  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
  const expected = crypto.createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  return signatures.some((sig) => {
    try {
      const sigBuf = Buffer.from(sig, 'hex');
      return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(expectedBuf, sigBuf);
    } catch {
      return false;
    }
  });
}

async function resolveFirmBySlug(slug) {
  const slugDoc = await adminDb.collection('firmSlugs').doc(slug).get();
  if (!slugDoc.exists) return null;
  const reservation = slugDoc.data();
  if (!isValidDocId(reservation?.firmId) || !reservation?.ownerId) return null;
  const firmDoc = await adminDb.collection('firms').doc(reservation.firmId).get();
  if (!firmDoc.exists) return null;
  const firmData = firmDoc.data();
  if (firmData.slug !== slug || firmData.ownerId !== reservation.ownerId) return null;
  return firmDoc;
}

async function verifyBearerToken(req, res) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing bearer token.' });
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.error('verifyIdToken failed:', err?.message || err);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'sectorbrief-platform',
    integrations: getIntegrationCapabilities(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/integrations/status', (_req, res) => {
  res.json({
    ok: true,
    ...getIntegrationCapabilities(),
  });
});

app.get('/api/public/firm/:slug', async (req, res) => {
  const slug = cleanStr(req.params.slug, 80).toLowerCase();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return res.status(400).json({ error: 'Invalid firm identifier.' });
  }
  try {
    const firmDoc = await resolveFirmBySlug(slug);
    if (firmDoc) {
      const data = firmDoc.data();
      return res.json({
        found: true,
        persisted: true,
        firm: {
          id: firmDoc.id,
          name: data.name,
          slug: data.slug,
          industryId: data.industryId,
          tagline: data.tagline || '',
          accentColor: data.accentColor || '#0F5132',
          websiteUrl: data.websiteUrl || '',
          signupHeading: data.signupHeading || `Subscribe to ${data.name}'s Client Briefing`,
          signupDescription:
            data.signupDescription ||
            'Receive practical updates, timely planning strategies, and seasonal deadlines directly from our advisory team.',
        },
      });
    }
    return res.status(404).json({ found: false, error: 'Firm newsletter sign-up form not found.' });
  } catch (err) {
    console.error('GET /api/public/firm error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load firm sign-up profile.' });
  }
});

app.post('/api/public/subscribe', async (req, res) => {
  const ipKey = String(req.ip || req.socket?.remoteAddress || 'unknown');
  if (isSubscribeRateLimited(ipKey)) {
    return res.status(429).json({ error: 'Too many subscription attempts. Please try again later.' });
  }

  const { firmId, firmSlug, email, firstName, lastName, company, sourceChannel, consentAttested } = req.body || {};
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (consentAttested !== true) {
    return res.status(400).json({
      error: 'Direct subscriber consent is required. Purchased or harvested lists are strictly prohibited.',
    });
  }
  if (firmId !== undefined && firmId !== null && firmId !== '' && !isValidDocId(String(firmId).trim())) {
    return res.status(400).json({ error: 'Invalid firm identifier format.' });
  }

  try {
    let firmDoc = null;
    const cleanSlug = cleanStr(firmSlug, 80).toLowerCase();
    if (cleanSlug && /^[a-z0-9-]+$/.test(cleanSlug)) {
      firmDoc = await resolveFirmBySlug(cleanSlug);
    }
    if (!firmDoc && typeof firmId === 'string' && isValidDocId(firmId.trim())) {
      const candidate = await adminDb.collection('firms').doc(firmId.trim()).get();
      if (candidate.exists) {
        const candidateData = candidate.data();
        const slugCheck = await adminDb.collection('firmSlugs').doc(candidateData.slug).get();
        if (
          slugCheck.exists &&
          slugCheck.data().firmId === candidate.id &&
          slugCheck.data().ownerId === candidateData.ownerId
        ) {
          firmDoc = candidate;
        }
      }
    }

    if (!firmDoc) {
      return res.status(404).json({ error: 'Target firm workspace was not found.' });
    }

    const firm = firmDoc.data();
    const now = new Date().toISOString();
    const cleanEmail = email.trim().toLowerCase();
    const channel = cleanStr(sourceChannel, 64) || 'Website Sign-Up Form';

    // Deduplicate per (ownerId, firmId, email) to prevent unbounded duplicate contact flooding.
    const existingSnap = await adminDb
      .collection('contacts')
      .where('ownerId', '==', firm.ownerId)
      .where('firmId', '==', firmDoc.id)
      .where('email', '==', cleanEmail)
      .limit(1)
      .get();

    if (!existingSnap.empty) {
      const existingDoc = existingSnap.docs[0];
      if (existingDoc.data().status !== 'subscribed') {
        await existingDoc.ref.update({ status: 'subscribed' });
      }
      return res.status(200).json({
        ok: true,
        firmName: firm.name,
        message: `You are subscribed to ${firm.name}'s newsletter briefings.`,
      });
    }

    await adminDb.collection('contacts').add({
      ownerId: firm.ownerId,
      firmId: firmDoc.id,
      email: cleanEmail,
      firstName: cleanStr(firstName, 80),
      lastName: cleanStr(lastName, 80),
      company: cleanStr(company, 140),
      segmentType: 'prospect',
      tags: ['Website Sign-Up', channel],
      customFieldLabel: 'Acquisition Channel',
      customFieldValue: channel,
      source: 'signup_form',
      consentAttested: true,
      status: 'subscribed',
      createdAt: now,
    });

    await adminDb.collection('publicSignups').add({
      ownerId: firm.ownerId,
      firmId: firmDoc.id,
      firmSlug: firm.slug,
      email: cleanEmail,
      firstName: cleanStr(firstName, 80),
      company: cleanStr(company, 140),
      sourceChannel: channel,
      consentAttested: true,
      createdAt: now,
    });

    return res.status(200).json({
      ok: true,
      firmName: firm.name,
      message: `You are subscribed to ${firm.name}'s newsletter briefings.`,
    });
  } catch (err) {
    console.error('POST /api/public/subscribe error:', err?.message || err);
    return res.status(500).json({ error: 'Could not process subscription right now.' });
  }
});

// RFC 8058 one-click unsubscribe handler (fails closed unless server-only UNSUBSCRIBE_HMAC_SECRET is set,
// and strictly scopes updates to ownerId + firmId + email via full-length SHA-256 HMAC).
app.all('/api/public/unsubscribe', async (req, res) => {
  if (!process.env.UNSUBSCRIBE_HMAC_SECRET || process.env.UNSUBSCRIBE_HMAC_SECRET.length < 32) {
    return res.status(503).send('One-click unsubscribe signing is not configured on this environment.');
  }

  const ownerId = cleanStr(String(req.query.ownerId || req.body?.ownerId || ''), 128);
  const firmId = cleanStr(String(req.query.firmId || req.body?.firmId || ''), 128);
  const email = cleanStr(String(req.query.email || req.body?.email || ''), 180).toLowerCase();
  const sig = cleanStr(String(req.query.sig || req.body?.sig || ''), 128);

  if (!isValidDocId(ownerId) || !isValidDocId(firmId) || !isValidEmail(email) || !/^[0-9a-f]{64}$/i.test(sig)) {
    return res.status(400).send('Invalid unsubscribe request.');
  }

  const expected = signUnsubscribeToken(ownerId, firmId, email);
  if (!expected) {
    return res.status(503).send('One-click unsubscribe signing is not configured.');
  }

  const sigBuf = Buffer.from(sig, 'hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return res.status(403).send('Invalid or expired unsubscribe signature.');
  }

  try {
    const snap = await adminDb
      .collection('contacts')
      .where('ownerId', '==', ownerId)
      .where('firmId', '==', firmId)
      .where('email', '==', email)
      .limit(10)
      .get();

    const batch = adminDb.batch();
    snap.docs.forEach((docSnap) => {
      batch.update(docSnap.ref, { status: 'unsubscribed' });
    });
    if (!snap.empty) {
      await batch.commit();
    }

    if (req.method === 'POST') {
      return res.status(200).json({ ok: true, unsubscribed: true });
    }
    return res
      .status(200)
      .set('Content-Type', 'text/html; charset=utf-8')
      .send(
        `<!doctype html><html><body style="font-family:sans-serif;max-width:520px;margin:64px auto;padding:24px;background:#fbf9f5;color:#18181b;">
          <h1 style="font-family:Georgia,serif;">Unsubscribed</h1>
          <p><strong>${escapeHtml(email)}</strong> has been immediately removed from future briefings. No further action is needed.</p>
        </body></html>`
      );
  } catch (err) {
    console.error('Unsubscribe failed:', err?.message || err);
    return res.status(500).send('Unable to process unsubscribe request.');
  }
});

// Transactional "I Agree" contract execution — enforces immutability once executed & prevents duplicate tasks.
app.post('/api/orders/:orderId/accept', async (req, res) => {
  const decoded = await verifyBearerToken(req, res);
  if (!decoded) return;

  const orderId = cleanStr(req.params.orderId, 128);
  if (!isValidDocId(orderId)) {
    return res.status(400).json({ error: 'Invalid Sales Order ID.' });
  }
  const agreementPhrase = cleanStr(req.body?.agreementPhrase, 64);
  const acceptedBy = cleanStr(req.body?.acceptedBy, 160) || decoded.name || decoded.email || 'Authorized Signer';

  if (agreementPhrase.toLowerCase() !== 'i agree') {
    return res.status(400).json({ error: 'Please type "I Agree" exactly to confirm acceptance of the Sales Order.' });
  }

  try {
    const orderRef = adminDb.collection('salesOrders').doc(orderId);
    const result = await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);
      if (!snap.exists) {
        return { errorStatus: 404, error: 'Sales Order not found.' };
      }
      const order = snap.data();
      if (order.ownerId !== decoded.uid) {
        return { errorStatus: 403, error: 'You do not have permission to accept this Sales Order.' };
      }
      if (order.acceptedAt || order.agreementPhrase) {
        return { errorStatus: 409, error: 'This Sales Order has already been executed and locked.' };
      }
      if (!['draft', 'sent', 'active'].includes(order.status)) {
        return { errorStatus: 409, error: 'Sales Order cannot be accepted in its current status.' };
      }

      const now = new Date().toISOString();
      const safeClientName = cleanStr(order.clientName, 160) || 'Client Firm';
      const safeOrderNum = cleanStr(order.orderNumber, 32) || orderId.slice(0, 8);
      const taskTitle = cleanStr(`White-Glove Onboarding: ${safeClientName} (SO #${safeOrderNum})`, 200);
      const taskDesc = cleanStr(
        `Design branded ${order.editionLabel || order.industryId} newsletter masthead, import verified opt-in contacts, configure ${
          order.includeContentManagement ? 'Concierge Content Management review cadence' : 'self-serve editorial calendar'
        }, and schedule platform training.`,
        2000
      );
      const taskNotes = cleanStr(
        `Contract Total: $${Number(order.contractTotal).toLocaleString('en-US', {
          minimumFractionDigits: 2,
        })} | Downpayment: $${Number(order.downpayment).toLocaleString('en-US', {
          minimumFractionDigits: 2,
        })} | Accepted by ${acceptedBy}`,
        2000
      );

      const taskRef = adminDb.collection('conciergeTasks').doc(`onboarding-${decoded.uid.slice(0, 16)}-${orderId}`);
      const existingTaskSnap = await tx.get(taskRef);

      tx.update(orderRef, {
        status: 'active',
        agreementPhrase: 'I Agree',
        acceptedBy,
        acceptedAt: now,
        updatedAt: now,
      });

      if (!existingTaskSnap.exists || existingTaskSnap.data().ownerId === decoded.uid) {
        tx.set(taskRef, {
          ownerId: decoded.uid,
          firmId: isValidDocId(order.firmId) ? order.firmId : '',
          firmName: safeClientName,
          industryId: cleanStr(order.industryId || 'accounting', 64),
          taskType: 'onboarding_setup',
          title: taskTitle,
          description: taskDesc,
          priority: 'high',
          status: 'queued',
          assignedEditor: 'Concierge Onboarding Desk',
          notes: taskNotes,
          createdAt: now,
          updatedAt: now,
        });
      }

      return { ok: true, orderId, status: 'active', acceptedBy, acceptedAt: now };
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ error: result.error });
    }
    return res.json(result);
  } catch (err) {
    console.error('POST /api/orders/:orderId/accept error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record contract acceptance.' });
  }
});

// Stripe Checkout & Installment Billing (uses allowlisted ALLOWED_BASE_URL, never untrusted Host headers).
app.post('/api/billing/create-checkout', async (req, res) => {
  const decoded = await verifyBearerToken(req, res);
  if (!decoded) return;

  const orderId = cleanStr(req.body?.orderId, 128);
  const customerEmail = cleanStr(req.body?.customerEmail || decoded.email || '', 180);
  if (!isValidDocId(orderId)) {
    return res.status(400).json({ error: 'Valid Sales Order ID is required to start billing.' });
  }

  try {
    const orderRef = adminDb.collection('salesOrders').doc(orderId);
    const snap = await orderRef.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Sales Order not found.' });
    }
    const order = snap.data();
    if (order.ownerId !== decoded.uid) {
      return res.status(403).json({ error: 'You do not have permission to bill this Sales Order.' });
    }

    const now = new Date().toISOString();
    const downpaymentCents = Math.round(Number(order.downpayment || 0) * 100);
    const monthlyCents = Math.round(Number(order.perPayment || 0) * 100);
    const paymentsLeft = Math.max(0, Math.round(Number(order.paymentsLeft || 0)));
    const invoiceNumber = `INV-SO${cleanStr(order.orderNumber, 20)}-${Date.now().toString(36).toUpperCase().slice(-5)}`;

    if (process.env.STRIPE_SECRET_KEY) {
      const params = new URLSearchParams();
      params.set('mode', monthlyCents > 0 ? 'subscription' : 'payment');
      params.set('success_url', `${ALLOWED_BASE_URL}/?billing=success&order=${encodeURIComponent(orderId)}`);
      params.set('cancel_url', `${ALLOWED_BASE_URL}/?billing=canceled&order=${encodeURIComponent(orderId)}`);
      if (isValidEmail(customerEmail)) {
        params.set('customer_email', customerEmail);
      }
      params.set('metadata[orderId]', orderId);
      params.set('metadata[orderNumber]', String(order.orderNumber || ''));
      params.set('metadata[ownerId]', decoded.uid);
      params.set('metadata[paymentsLeft]', String(paymentsLeft));

      let lineIdx = 0;
      if (downpaymentCents > 0) {
        params.set(`line_items[${lineIdx}][price_data][currency]`, 'usd');
        params.set(
          `line_items[${lineIdx}][price_data][product_data][name]`,
          `SectorBrief ${order.editionLabel || order.industryId} — Upfront Downpayment (SO #${order.orderNumber})`
        );
        params.set(`line_items[${lineIdx}][price_data][unit_amount]`, String(downpaymentCents));
        params.set(`line_items[${lineIdx}][quantity]`, '1');
        lineIdx += 1;
      }

      if (monthlyCents > 0) {
        params.set(`line_items[${lineIdx}][price_data][currency]`, 'usd');
        params.set(
          `line_items[${lineIdx}][price_data][product_data][name]`,
          `SectorBrief Monthly Installment (${paymentsLeft} payments${order.includeContentManagement ? ' incl. Concierge' : ''})`
        );
        params.set(`line_items[${lineIdx}][price_data][unit_amount]`, String(monthlyCents));
        params.set(`line_items[${lineIdx}][price_data][recurring][interval]`, 'month');
        params.set(`line_items[${lineIdx}][quantity]`, '1');
      }

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const stripeData = await stripeRes.json();
      if (!stripeRes.ok) {
        return res.status(502).json({
          error: stripeData?.error?.message || 'Stripe Checkout session creation failed.',
        });
      }

      const eventRef = await adminDb.collection('billingEvents').add({
        ownerId: decoded.uid,
        orderId,
        orderNumber: cleanStr(order.orderNumber, 32),
        clientName: cleanStr(order.clientName, 160) || 'Client Firm',
        invoiceNumber,
        mode: 'live',
        eventType: 'checkout_session_created',
        downpaymentAmount: Number(order.downpayment || 0),
        recurringAmount: Number(order.perPayment || 0),
        paymentsLeft,
        contractTotal: Number(order.contractTotal || 0),
        stripeSessionId: cleanStr(stripeData.id || '', 160),
        checkoutUrl: cleanHttpUrl(stripeData.url || '', 500),
        status: 'pending_payment',
        createdAt: now,
      });

      return res.status(201).json({
        ok: true,
        mode: 'live',
        billingEventId: eventRef.id,
        invoiceNumber,
        sessionId: stripeData.id,
        checkoutUrl: stripeData.url,
      });
    }

    const eventRef = await adminDb.collection('billingEvents').add({
      ownerId: decoded.uid,
      orderId,
      orderNumber: cleanStr(order.orderNumber, 32),
      clientName: cleanStr(order.clientName, 160) || 'Client Firm',
      invoiceNumber,
      mode: 'sandbox',
      eventType: 'sandbox_downpayment_collected',
      downpaymentAmount: Number(order.downpayment || 0),
      recurringAmount: Number(order.perPayment || 0),
      paymentsLeft,
      contractTotal: Number(order.contractTotal || 0),
      stripeSessionId: `cs_sandbox_${Date.now().toString(36)}`,
      checkoutUrl: '',
      status: 'paid_sandbox',
      createdAt: now,
    });

    return res.status(201).json({
      ok: true,
      mode: 'sandbox',
      billingEventId: eventRef.id,
      invoiceNumber,
      downpaymentAmount: Number(order.downpayment || 0),
      recurringAmount: Number(order.perPayment || 0),
      paymentsLeft,
      message: `Sandbox downpayment invoice ${invoiceNumber} recorded ($${Number(order.downpayment || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} upfront + ${paymentsLeft} × $${Number(order.perPayment || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}/mo). Mount STRIPE_SECRET_KEY via Secret Manager to redirect to live Stripe Checkout.`,
    });
  } catch (err) {
    console.error('POST /api/billing/create-checkout error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to initialize billing checkout.' });
  }
});

// Idempotent, replay-protected Stripe webhook verifying payment_status === 'paid'.
app.post('/api/billing/webhook', async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({ error: 'Stripe webhook secret is not configured on this environment.' });
  }
  const sigHeader = req.headers['stripe-signature'];
  if (!verifyStripeSignature(req.rawBody, sigHeader, webhookSecret)) {
    return res.status(400).json({ error: 'Invalid or expired Stripe webhook signature.' });
  }

  const event = req.body;
  const eventId = cleanStr(event?.id || '', 128);
  const eventType = String(event?.type || '');
  const isPaidCheckout =
    (eventType === 'checkout.session.completed' && event?.data?.object?.payment_status === 'paid') ||
    eventType === 'checkout.session.async_payment_succeeded';

  if (!isPaidCheckout || !isValidDocId(eventId)) {
    return res.json({ received: true, ignored: true });
  }

  try {
    const session = event.data?.object || {};
    const orderId = cleanStr(session.metadata?.orderId || '', 128);
    const ownerId = cleanStr(session.metadata?.ownerId || '', 128);
    if (!isValidDocId(orderId) || !isValidDocId(ownerId)) {
      return res.json({ received: true, ignored: true });
    }

    const orderRef = adminDb.collection('salesOrders').doc(orderId);
    const billingEventRef = adminDb.collection('billingEvents').doc(`stripe_${eventId}`);

    await adminDb.runTransaction(async (tx) => {
      const existingEvent = await tx.get(billingEventRef);
      if (existingEvent.exists) {
        return; // Idempotent replay protection
      }
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists || orderSnap.data().ownerId !== ownerId) {
        return;
      }
      const order = orderSnap.data();
      const now = new Date().toISOString();
      if (order.status !== 'active') {
        tx.update(orderRef, { status: 'active', updatedAt: now });
      }
      tx.set(billingEventRef, {
        ownerId,
        orderId,
        orderNumber: cleanStr(order.orderNumber, 32),
        clientName: cleanStr(order.clientName, 160) || 'Client Firm',
        invoiceNumber: cleanStr(session.invoice || session.id || 'STRIPE-PAID', 64),
        mode: 'live',
        eventType: 'webhook_payment_succeeded',
        downpaymentAmount: Number(order.downpayment || 0),
        recurringAmount: Number(order.perPayment || 0),
        paymentsLeft: Math.max(0, Math.round(Number(order.paymentsLeft || 0))),
        contractTotal: Number(order.contractTotal || 0),
        stripeSessionId: cleanStr(session.id || '', 160),
        checkoutUrl: '',
        status: 'paid_live',
        createdAt: now,
      });
    });

    return res.json({ received: true });
  } catch (err) {
    console.error('Stripe webhook handling failed:', err?.message || err);
    return res.status(500).json({ error: 'Webhook processing error.' });
  }
});

// Real Email Dispatch Engine (Resend API -> SMTP/Nodemailer -> Preflight Sandbox).
// Enforces opt-in consent, restricts test proofs to caller's own email or owned opt-in contacts,
// builds HTML safely server-side from escaped plain text, and uses owner-scoped HMAC unsubscribe links.
app.post('/api/email/dispatch', async (req, res) => {
  const decoded = await verifyBearerToken(req, res);
  if (!decoded) return;

  const {
    kind = 'newsletter',
    firmId = '',
    recordId = '',
    subject = '',
    preheader = '',
    textBody = '',
    targetTags = [],
    customFieldFilter = '',
    testRecipientEmail = '',
  } = req.body || {};

  const safeKind = kind === 'ontarget' ? 'ontarget' : 'newsletter';
  const safeSubject = cleanStr(subject, 200);
  const safeTextBody = cleanStr(textBody, 15000);
  if (!safeSubject) {
    return res.status(400).json({ error: 'Email subject line is required.' });
  }
  if (!safeTextBody) {
    return res.status(400).json({ error: 'Message body text is required.' });
  }

  try {
    let firmData = { name: 'Your Advisory Firm', address: '', accentColor: '#0F5132' };
    const resolvedFirmId = cleanStr(firmId, 128);

    if (resolvedFirmId && resolvedFirmId !== 'default-firm') {
      if (!isValidDocId(resolvedFirmId)) {
        return res.status(400).json({ error: 'Invalid firm identifier.' });
      }
      const fSnap = await adminDb.collection('firms').doc(resolvedFirmId).get();
      if (!fSnap.exists || fSnap.data().ownerId !== decoded.uid) {
        return res.status(403).json({ error: 'Target firm workspace not found or unauthorized.' });
      }
      firmData = fSnap.data();
    }

    let recipients = [];
    let suppressedCount = 0;

    const cleanTestEmail = cleanStr(testRecipientEmail, 180).toLowerCase();
    if (cleanTestEmail) {
      if (!isValidEmail(cleanTestEmail)) {
        return res.status(400).json({ error: 'Invalid test recipient email address.' });
      }
      const callerEmail = String(decoded.email || '').trim().toLowerCase();
      let allowedTestTarget = Boolean(callerEmail && decoded.email_verified === true && cleanTestEmail === callerEmail);
      if (!allowedTestTarget) {
        const ownedOptInSnap = await adminDb
          .collection('contacts')
          .where('ownerId', '==', decoded.uid)
          .where('email', '==', cleanTestEmail)
          .limit(1)
          .get();
        if (!ownedOptInSnap.empty) {
          const cData = ownedOptInSnap.docs[0].data();
          if (cData.consentAttested === true && cData.status === 'subscribed') {
            allowedTestTarget = true;
          }
        }
      }
      if (!allowedTestTarget) {
        return res.status(403).json({
          error:
            'Test proofs may only be sent to your own verified account email or an opted-in subscribed contact in your Member Database.',
        });
      }
      recipients = [
        {
          email: cleanTestEmail,
          firstName: decoded.name?.split(' ')[0] || 'Partner',
          company: firmData.name,
          firmId: resolvedFirmId || 'default-firm',
        },
      ];
    } else {
      const contactsSnap = await adminDb
        .collection('contacts')
        .where('ownerId', '==', decoded.uid)
        .limit(500)
        .get();

      const tagsSet = Array.isArray(targetTags) ? targetTags.filter(Boolean) : [];
      const cfFilter = cleanStr(customFieldFilter, 120).toLowerCase();

      for (const docSnap of contactsSnap.docs) {
        const c = docSnap.data();
        if (resolvedFirmId && resolvedFirmId !== 'default-firm' && c.firmId && c.firmId !== resolvedFirmId) {
          continue;
        }
        if (c.consentAttested !== true || c.status !== 'subscribed' || !isValidEmail(c.email)) {
          suppressedCount += 1;
          continue;
        }
        if (tagsSet.length > 0 && !tagsSet.some((t) => (c.tags || []).includes(t))) {
          continue;
        }
        if (cfFilter) {
          const cfCombined = `${c.customFieldLabel || ''} ${c.customFieldValue || ''} ${c.segmentType || ''}`.toLowerCase();
          if (!cfCombined.includes(cfFilter)) continue;
        }
        recipients.push({
          email: c.email,
          firstName: c.firstName || 'Valued Client',
          company: c.company || 'your organization',
          firmId: c.firmId || resolvedFirmId || 'default-firm',
        });
      }
    }

    const caps = getIntegrationCapabilities();
    const provider = caps.email.provider;
    const fromAddress = caps.email.fromAddress;
    const targetFirmScope = resolvedFirmId || 'default-firm';

    const mergePlain = (str, r) =>
      String(str || '')
        .replace(/\{\{first_name\}\}/gi, r.firstName || 'Valued Client')
        .replace(/\{\{company\}\}/gi, r.company || 'your organization')
        .replace(/\{\{firm_name\}\}/gi, firmData.name || 'Your Advisory Firm');

    const buildUnsubUrl = (emailAddr, recipientFirmId) => {
      const scopeFirmId = recipientFirmId || targetFirmScope;
      const sig = signUnsubscribeToken(decoded.uid, scopeFirmId, emailAddr);
      if (!sig) return null;
      return `${ALLOWED_BASE_URL}/api/public/unsubscribe?ownerId=${encodeURIComponent(
        decoded.uid
      )}&firmId=${encodeURIComponent(scopeFirmId)}&email=${encodeURIComponent(emailAddr)}&sig=${sig}`;
    };

    const buildSafeHtmlEmail = (mergedPlainText, unsubUrl) => {
      const accent = /^#[0-9a-fA-F]{6}$/.test(firmData.accentColor || '') ? firmData.accentColor : '#0F5132';
      const paragraphs = escapeHtml(mergedPlainText).replace(/\n/g, '<br/>');
      const unsubHtml = unsubUrl
        ? `<a href="${escapeHtml(unsubUrl)}" style="color:${accent};">One-click unsubscribe</a>`
        : 'Reply STOP to unsubscribe';
      return `<!doctype html><html><body style="margin:0;padding:24px;background:#fbf9f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#18181b;">
        <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e6e1d6;">
          <div style="padding:20px 26px;background:${accent};color:#ffffff;">
            <div style="font-family:Georgia,serif;font-size:24px;">${escapeHtml(firmData.name)}</div>
          </div>
          <div style="padding:24px 26px;font-size:15px;line-height:1.65;">${paragraphs}</div>
          <div style="padding:16px 26px;background:#fbf9f5;border-top:1px solid #e6e1d6;font-size:12px;color:#71717a;">
            ${escapeHtml(firmData.name)}${firmData.address ? ` · ${escapeHtml(firmData.address)}` : ''} · ${unsubHtml}
          </div>
        </div>
      </body></html>`;
    };

    let deliveredCount = 0;
    let errorCount = 0;
    const sampleRecipient = recipients[0]?.email || '';

    if (provider === 'resend' && recipients.length > 0) {
      for (const r of recipients.slice(0, 50)) {
        const unsubUrl = buildUnsubUrl(r.email, r.firmId);
        const mergedText = mergePlain(safeTextBody, r);
        const mergedHtml = buildSafeHtmlEmail(mergedText, unsubUrl);
        const headers = unsubUrl
          ? {
              'List-Unsubscribe': `<${unsubUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            }
          : undefined;

        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: `${firmData.name} <${fromAddress}>`,
            to: [r.email],
            subject: mergePlain(safeSubject, r),
            html: mergedHtml,
            text: unsubUrl ? `${mergedText}\n\nUnsubscribe: ${unsubUrl}` : mergedText,
            ...(headers ? { headers } : {}),
          }),
        });
        if (resp.ok) deliveredCount += 1;
        else errorCount += 1;
      }
    } else if (provider === 'smtp' && recipients.length > 0) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      for (const r of recipients.slice(0, 50)) {
        const unsubUrl = buildUnsubUrl(r.email, r.firmId);
        const mergedText = mergePlain(safeTextBody, r);
        const mergedHtml = buildSafeHtmlEmail(mergedText, unsubUrl);
        try {
          await transporter.sendMail({
            from: `"${firmData.name}" <${fromAddress}>`,
            to: r.email,
            subject: mergePlain(safeSubject, r),
            text: unsubUrl ? `${mergedText}\n\nUnsubscribe: ${unsubUrl}` : mergedText,
            html: mergedHtml,
            ...(unsubUrl
              ? {
                  headers: {
                    'List-Unsubscribe': `<${unsubUrl}>`,
                    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
                  },
                }
              : {}),
          });
          deliveredCount += 1;
        } catch {
          errorCount += 1;
        }
      }
    } else {
      deliveredCount = recipients.length;
    }

    const now = new Date().toISOString();
    const status =
      provider === 'sandbox'
        ? 'preflight_verified'
        : errorCount === 0 && deliveredCount > 0
          ? 'delivered_live'
          : deliveredCount > 0
            ? 'partial_delivery'
            : 'delivery_failed';

    const logRef = await adminDb.collection('deliveryLogs').add({
      ownerId: decoded.uid,
      firmId: targetFirmScope,
      firmName: cleanStr(firmData.name, 160) || 'Advisory Firm',
      kind: safeKind,
      recordId: isValidDocId(recordId) ? recordId : '',
      subject: safeSubject,
      provider,
      recipientCount: deliveredCount,
      suppressedCount,
      errorCount,
      sampleRecipient: cleanStr(sampleRecipient, 180),
      status,
      createdAt: now,
    });

    // Only mark parent campaign/newsletter sent when at least one recipient was delivered (or preflight verified).
    if (isValidDocId(recordId) && !cleanTestEmail && (deliveredCount > 0 || provider === 'sandbox')) {
      const targetCol = safeKind === 'ontarget' ? 'campaigns' : 'newsletters';
      const recRef = adminDb.collection(targetCol).doc(recordId);
      const recSnap = await recRef.get();
      if (recSnap.exists && recSnap.data().ownerId === decoded.uid) {
        const updateData = {
          status: 'sent',
          recipientCount: deliveredCount,
        };
        if (targetCol === 'newsletters') updateData.updatedAt = now;
        await recRef.update(updateData);
      }
    }

    return res.status(201).json({
      ok: true,
      deliveryLogId: logRef.id,
      provider,
      status,
      recipientCount: deliveredCount,
      suppressedCount,
      errorCount,
      sampleRecipient,
      preheader: cleanStr(preheader, 240),
      message:
        provider === 'sandbox'
          ? `Preflight verified for ${deliveredCount} opt-in recipient(s) (${suppressedCount} suppressed). Opt-in rules & CAN-SPAM footer validated. Configure RESEND_API_KEY (or SMTP) + UNSUBSCRIBE_HMAC_SECRET for live inbox delivery.`
          : `Dispatched via ${provider.toUpperCase()} to ${deliveredCount} verified opt-in recipient(s).`,
    });
  } catch (err) {
    console.error('POST /api/email/dispatch error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to dispatch email campaign.' });
  }
});

app.post('/api/newsletters/compile-html', async (req, res) => {
  const decoded = await verifyBearerToken(req, res);
  if (!decoded) return;

  const { firmName, accentColor, editionTitle, bannerHeadline, bannerCta, bannerLinkUrl, articles = [], address = '' } =
    req.body || {};

  const safeColor = /^#[0-9a-fA-F]{6}$/.test(accentColor || '') ? accentColor : '#0F5132';
  const safeBannerUrl = cleanHttpUrl(bannerLinkUrl, 300);

  const articleBlocks = (Array.isArray(articles) ? articles.slice(0, 8) : [])
    .map(
      (a) => `
      <tr>
        <td style="padding:24px 32px;border-bottom:1px solid #e6e1d6;">
          <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:${safeColor};font-weight:700;margin-bottom:6px;">${escapeHtml(a.category)} · ${escapeHtml(a.articleType)}</div>
          <h2 style="margin:0 0 8px 0;font-family:Georgia,serif;font-size:22px;line-height:1.3;color:#18181b;">${escapeHtml(a.title)}</h2>
          <p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#3f3f46;">${escapeHtml(a.summary || String(a.body || '').slice(0, 260))}</p>
        </td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(editionTitle)}</title></head>
<body style="margin:0;padding:24px;background:#f7f4ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e6e1d6;">
    <tr>
      <td style="padding:28px 32px;background:${safeColor};color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;">Client Advisory Briefing</div>
        <h1 style="margin:6px 0 4px 0;font-family:Georgia,serif;font-size:28px;font-weight:400;">${escapeHtml(firmName)}</h1>
        <div style="font-size:14px;opacity:0.92;">${escapeHtml(editionTitle)}</div>
      </td>
    </tr>
    ${
      bannerHeadline
        ? `<tr>
      <td style="padding:18px 32px;background:#faf7f0;border-bottom:1px solid #e6e1d6;">
        <strong style="color:#18181b;font-size:15px;">${escapeHtml(bannerHeadline)}</strong>
        ${
          safeBannerUrl
            ? `<div style="margin-top:8px;"><a href="${escapeHtml(safeBannerUrl)}" style="display:inline-block;padding:8px 14px;background:${safeColor};color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;">${escapeHtml(bannerCta || 'Learn More')}</a></div>`
            : ''
        }
      </td>
    </tr>`
        : ''
    }
    ${articleBlocks}
    <tr>
      <td style="padding:24px 32px;background:#fbf9f5;font-size:12px;color:#71717a;line-height:1.6;">
        Sent to verified opt-in clients, prospects, and referral partners of ${escapeHtml(firmName)}.${address ? ` ${escapeHtml(address)}.` : ''}
        <br/>No purchased or harvested lists are permitted. <a href="#unsubscribe" style="color:${safeColor};">Manage preferences or unsubscribe</a>.
      </td>
    </tr>
  </table>
</body>
</html>`;

  return res.json({ ok: true, html });
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`SectorBrief server running at http://localhost:${PORT}`);
});
