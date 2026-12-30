# SectorBrief — Production Integrations, Deliverability & Cloud Scaling Guide

**Document Classification:** Production Engineering, DevOps & Infrastructure Go-Live Manual  
**Application Stack:** React 19 + Vite Frontend | Node.js 22 / Express (`server.js`) | Firebase Auth + Firestore (`sectorbrief-db`) | Google Cloud Run  
**Scope:** Live Stripe Checkout & Webhooks → Resend / Custom SMTP Delivery → Custom Sending Domains → Google Cloud Secret Manager & Autoscaling

---

## 1. Production Architecture & Environment Variable Matrix

SectorBrief runs as a unified Express + Vite Cloud Run container (`server.js`) backed by Firebase Authentication and Cloud Firestore (`sectorbrief-db`). Moving from Starter/Preview mode to full live revenue and automated email dispatch requires configuring two external production rails—**Billing (Stripe)** and **Email Delivery (Resend or Custom SMTP)**—and hardening secrets before scaling beyond initial anchor customers.

### Master Production Environment Variables

| Variable Name | Service | Required For | Production Storage |
| :--- | :--- | :--- | :--- |
| `APP_BASE_URL` | Platform | Checkout success/cancel redirects & unsubscribe links (e.g., `https://app.sectorbrief.com`) | Cloud Run Env Var |
| `STRIPE_SECRET_KEY` | Stripe | Creating Checkout Sessions, Invoices & Subscription Schedules (`sk_live_...` or `rk_live_...`) | **Secret Manager** |
| `STRIPE_WEBHOOK_SECRET` | Stripe | Cryptographic HMAC verification of `POST /api/webhooks/stripe` (`whsec_...`) | **Secret Manager** |
| `RESEND_API_KEY` | Resend *(Option A)* | Primary live API email dispatch, domain verification & webhook telemetry (`re_...`) | **Secret Manager** |
| `RESEND_WEBHOOK_SECRET` | Resend *(Option A)* | Svix signature verification on bounce/complaint/open webhooks | **Secret Manager** |
| `SMTP_HOST` | SMTP *(Option B)* | Relay hostname (e.g., `smtp.postmarkapp.com`, `email-smtp.us-east-1.amazonaws.com`) | Cloud Run Env Var |
| `SMTP_PORT` | SMTP *(Option B)* | Submission port (`587` STARTTLS recommended, or `465` SMTPS) | Cloud Run Env Var |
| `SMTP_USER` | SMTP *(Option B)* | Authenticated SMTP username / API key identifier | **Secret Manager** |
| `SMTP_PASS` | SMTP *(Option B)* | Authenticated SMTP password / token | **Secret Manager** |
| `EMAIL_FROM` | Resend / SMTP | Default verified platform sender (e.g., `SectorBrief Concierge <briefings@mail.sectorbrief.com>`) | Cloud Run Env Var |

> **Security Rule:** Never commit `.env` files, `sk_live_*`, `re_*`, or SMTP passwords to Git, and never expose secret keys in Vite client bundles (`VITE_*` variables are public!). All Stripe and email calls execute strictly inside `server.js` after `verifyBearerToken(req, res)`.

---

## 2. Connecting Live Stripe Checkout & Subscription Webhooks

SectorBrief's flagship Accounting agreement (`SO-44624`) collects a **$2,085.00 upfront downpayment on Day 1** followed by **35 automated monthly installments of $285.00/mo** starting on `firstDueDate` (30 days later), with optional **$50/mo cancel-anytime Concierge** separation.

### Step 2.1 — Install the Official Stripe Node SDK

```bash
npm install stripe
```

### Step 2.2 — Recommended Stripe Billing Structure for Stepped Multi-Year Agreements

To faithfully represent SectorBrief's Sales Order terms in Stripe without awkward proration bugs, use a **Checkout Session (`mode: 'subscription'`) with an upfront Downpayment line item + 30-day deferred recurring monthly installments**, OR separate the `$50/mo` Concierge subscription item so it can be canceled independently with 1 click:

1. **Upfront Downpayment Item (`price_data` — One-Time Invoice Item):** `$2,085.00` (charged immediately on Checkout completion, covering Day-1 CAC & white-glove onboarding).
2. **Recurring Core Installment (`recurring.interval = 'month'`):** `$235.00/mo` × 35 iterations (using a Stripe `SubscriptionSchedule` with `iterations: 35` anchored to `firstDueDate`, followed by automatic annual renewal at Year 3 + ≤10% cap).
3. **Recurring Concierge Add-On (`recurring.interval = 'month'`):** `$50.00/mo` (separate subscription item so Support can cancel Concierge anytime with 30 days' notice without touching the 35-month Core schedule).
   *(Total recurring monthly charge while Concierge is active = `$235.00 + $50.00 = $285.00/mo` — matching the Sales Order to the exact penny!)*

### Step 2.3 — Create Authenticated Checkout Endpoint in `server.js`

```js
import Stripe from 'stripe';

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : null;

app.post('/api/orders/:orderId/checkout', async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Stripe is not configured on this environment.' });
  const decoded = await verifyBearerToken(req, res);
  if (!decoded) return;

  const orderRef = adminDb.collection('salesOrders').doc(req.params.orderId);
  const snap = await orderRef.get();
  if (!snap.exists) return res.status(404).json({ error: 'Sales Order not found.' });
  const order = snap.data();
  if (order.ownerId !== decoded.uid) return res.status(403).json({ error: 'Forbidden.' });

  const baseUrl = process.env.APP_BASE_URL || 'https://app.sectorbrief.com';
  const downpaymentCents = Math.round(Number(order.downpayment) * 100);
  const monthlyCents = Math.round(Number(order.perPayment) * 100);
  const conciergeCents = order.includeContentManagement ? 5000 : 0;
  const coreMonthlyCents = Math.max(0, monthlyCents - conciergeCents);

  // Create Checkout Session collecting upfront downpayment + storing payment method for 35 monthly installments
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer_email: decoded.email || undefined,
    metadata: {
      orderId: snap.id,
      orderNumber: String(order.orderNumber || ''),
      firmId: String(order.firmId || ''),
      ownerId: decoded.uid,
      paymentsLeft: String(order.paymentsLeft || 35),
    },
    line_items: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: downpaymentCents,
          product_data: {
            name: `SectorBrief Downpayment — ${order.clientName} (SO #${order.orderNumber})`,
            description: 'Upfront downpayment & white-glove 14-day onboarding',
          },
        },
        quantity: 1,
      },
      {
        price_data: {
          currency: 'usd',
          unit_amount: coreMonthlyCents,
          recurring: { interval: 'month' },
          product_data: {
            name: `SectorBrief ${order.editionLabel || 'Edition'} — Monthly Installment`,
          },
        },
        quantity: 1,
      },
      ...(conciergeCents > 0
        ? [
            {
              price_data: {
                currency: 'usd',
                unit_amount: conciergeCents,
                recurring: { interval: 'month' },
                product_data: {
                  name: 'Concierge Content Management Add-On (Cancel Anytime)',
                },
              },
              quantity: 1,
            },
          ]
        : []),
    ],
    subscription_data: {
      // Defer first recurring monthly billing cycle to firstDueDate (30 days out)
      trial_end: Math.floor(new Date(`${order.firstDueDate}T12:00:00Z`).getTime() / 1000),
      metadata: { orderId: snap.id, firmId: String(order.firmId || ''), ownerId: decoded.uid },
    },
    success_url: `${baseUrl}/?tab=sales-orders&checkout=success&orderId=${snap.id}`,
    cancel_url: `${baseUrl}/?tab=sales-orders&checkout=canceled&orderId=${snap.id}`,
  });

  await orderRef.update({
    stripeCheckoutSessionId: session.id,
    paymentStatus: 'checkout_pending',
    updatedAt: new Date().toISOString(),
  });

  return res.json({ ok: true, checkoutUrl: session.url, sessionId: session.id });
});
```

### Step 2.4 — Mount Raw-Body Stripe Webhook Handler (CRITICAL Ordering!)

> **Important Express Middleware Gotcha:** Stripe webhook signature verification **requires the raw request buffer**. Register `/api/webhooks/stripe` with `express.raw({ type: 'application/json' })` **BEFORE** `app.use(express.json())` in `server.js`!

```js
// Mount BEFORE app.use(express.json({ limit: '1mb' }))
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
    return res.status(503).send('Stripe webhook secret not configured.');
  }

  let event;
  try {
    const sig = req.headers['stripe-signature'];
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Stripe signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Idempotency guard in Firestore so replayed webhooks never duplicate tasks
  const eventDocRef = adminDb.collection('stripeEvents').doc(event.id);
  const existing = await eventDocRef.get();
  if (existing.exists) return res.json({ received: true, duplicate: true });

  const now = new Date().toISOString();
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const { orderId } = session.metadata || {};
      if (orderId) {
        await adminDb.collection('salesOrders').doc(orderId).update({
          status: 'active',
          paymentStatus: 'downpayment_paid',
          stripeCustomerId: session.customer,
          stripeSubscriptionId: session.subscription,
          paidAt: now,
          updatedAt: now,
        });
      }
      break;
    }
    case 'invoice.paid': {
      const invoice = event.data.object;
      const subId = invoice.subscription;
      if (subId) {
        const snap = await adminDb
          .collection('salesOrders')
          .where('stripeSubscriptionId', '==', subId)
          .limit(1)
          .get();
        if (!snap.empty) {
          await snap.docs[0].ref.update({
            paymentStatus: 'current',
            lastInvoicePaidAt: now,
            updatedAt: now,
          });
        }
      }
      break;
    }
    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      const subId = invoice.subscription;
      if (subId) {
        const snap = await adminDb
          .collection('salesOrders')
          .where('stripeSubscriptionId', '==', subId)
          .limit(1)
          .get();
        if (!snap.empty) {
          await snap.docs[0].ref.update({
            paymentStatus: 'past_due',
            updatedAt: now,
          });
        }
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const snap = await adminDb
        .collection('salesOrders')
        .where('stripeSubscriptionId', '==', sub.id)
        .limit(1)
        .get();
      if (!snap.empty) {
        await snap.docs[0].ref.update({
          paymentStatus: 'canceled',
          updatedAt: now,
        });
      }
      break;
    }
  }

  await eventDocRef.set({ type: event.type, processedAt: now });
  return res.json({ received: true });
});
```

### Step 2.5 — Verify Stripe Locally & Enable Live Mode

1. **Test locally with Stripe CLI:**
   ```bash
   stripe listen --forward-to http://localhost:8080/api/webhooks/stripe
   stripe trigger checkout.session.completed
   ```
2. **Configure Stripe Dashboard (Live Mode):**
   - Go to **Developers → Webhooks → Add endpoint**: `https://app.sectorbrief.com/api/webhooks/stripe`.
   - Select events: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`.
   - Copy the Signing Secret (`whsec_...`) into Secret Manager as `STRIPE_WEBHOOK_SECRET`.
   - Enable **Stripe Billing → Automatic Collection → Smart Retries** (retries failed installments automatically over 14 days + emails partner card-update link).

---

## 3. Connecting Live Email Delivery (Resend OR Custom SMTP)

SectorBrief already ships with `nodemailer` (`^11.4.1`) in `package.json` and an HTML compiler at `POST /api/newsletters/compile-html`. Choose **Option A (Resend — Recommended for Speed, Domains API & Webhook Telemetry)** or **Option B (Custom SMTP Relay via Nodemailer — Postmark, Amazon SES, SendGrid, Mailgun)**.

### Option A (Recommended): Resend REST API Integration

Resend provides built-in multi-tenant domain verification APIs, high B2B deliverability, clean JSON batch sending (up to 100 emails/request), and native bounce/complaint/open webhooks.

```bash
npm install resend
```

```js
import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

async function sendViaResend({ from, replyTo, to, subject, html, unsubscribeUrl, firmId, campaignId }) {
  const { data, error } = await resend.emails.send({
    from: from || process.env.EMAIL_FROM,
    replyTo,
    to,
    subject,
    html,
    headers: {
      // Mandatory RFC 8058 One-Click Unsubscribe (Google & Yahoo 2024+ bulk-sender requirement)
      'List-Unsubscribe': `<${unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
    tags: [
      { name: 'firm_id', value: String(firmId) },
      { name: 'campaign_id', value: String(campaignId) },
    ],
  });
  if (error) throw new Error(error.message || 'Resend send failed');
  return { provider: 'resend', messageId: data.id };
}
```

**Resend Webhook Setup (Automated Suppression & Partner Digest Analytics):**
1. In Resend Dashboard → **Webhooks**, create endpoint `https://app.sectorbrief.com/api/webhooks/resend`.
2. Subscribe to: `email.delivered`, `email.bounced`, `email.complained`, `email.opened`, `email.clicked`.
3. On `email.bounced` (hard bounce) or `email.complained`, immediately update the matching Firestore `contacts` document to `status: 'suppressed'` (`suppressionReason: event.type`, `suppressedAt: now`) so that address is never sent to again.

### Option B: Custom SMTP via Nodemailer (Already Installed!)

Use this when deploying through **Amazon SES**, **Postmark SMTP**, **SendGrid**, or an enterprise firm's dedicated SMTP relay. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`.

```js
import nodemailer from 'nodemailer';

const smtpTransporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465, // true for 465, false for 587 STARTTLS
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      rateDelta: 1000,
      rateLimit: 10, // Keep within ISP/relay burst limits
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  : null;

async function sendViaSmtp({ from, replyTo, to, subject, html, unsubscribeUrl }) {
  const info = await smtpTransporter.sendMail({
    from: from || process.env.EMAIL_FROM,
    replyTo,
    to,
    subject,
    html,
    headers: {
      'List-Unsubscribe': `<${unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
  return { provider: 'smtp', messageId: info.messageId };
}
```

### Unified Dispatch Guard Pattern (Never Send to Suppressed Contacts)

```js
export async function dispatchEmail(payload) {
  if (resend) return sendViaResend(payload);
  if (smtpTransporter) return sendViaSmtp(payload);
  throw new Error('No email transport configured. Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS.');
}
```

Before looping through contacts on any live send, always query Firestore strictly with:
`where('firmId', '==', firmId).where('status', '==', 'subscribed').where('consentAttested', '==', true)` — ensuring unsubscribed, bounced, complained, or unattested records are mathematically excluded.

---

## 4. Configuring Custom Sending Domains & Multi-Tenant Deliverability

### 4.1 Platform Domain vs. Per-Firm Subdomains

1. **Platform Transactional Domain (`mail.sectorbrief.com`):** Used for system emails (Welcome Kit, 48-Hour Concierge Proofs, Sales Order receipts, Partner Engagement Digests). Verify this first in Resend/SES with SPF, 2048-bit DKIM, and DMARC (`v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@sectorbrief.com`).
2. **Client Firm Newsletter Subdomains (`brief.<clientdomain>.com`):** Every active CPA, Law, or RIA firm sends from their own dedicated subdomain (e.g., `briefings@brief.mcelroycpa.com`).
   - **Why Subdomain Isolation Matters:** Protects the firm's primary corporate domain (`@mcelroycpa.com` on Microsoft 365 / Google Workspace) while allowing full cryptographic SPF/DKIM/DMARC alignment under the firm's brand name.
   - **Programmatic Onboarding (Resend Domains API):** Call `resend.domains.create({ name: 'brief.mcelroycpa.com' })`, copy the returned DNS records directly into the **IT DNS Handoff Email** (Doc 04, Section 2), and poll `resend.domains.verify(domainId)` until status = `verified`.

### 4.2 Dedicated IP Warming & Google/Yahoo Bulk Sender Checklist

- **0–50 Active Firms (< 100K emails/month):** Shared high-reputation transactional IP pools on Resend/Postmark outperform cold dedicated IPs.
- **50–500 Active Firms (> 250K emails/month):** Provision 1–2 dedicated IPs on Resend/SES and warm gradually over 21 days starting with your highest-engagement CPA client cohorts (Day 1: 1,000 → Day 7: 10,000 → Day 14: 40,000 → Day 21: full cohort volume).
- **Mandatory Bulk Sender Gate (Google & Yahoo Enforcement):**
  - [x] Valid SPF + 2048-bit DKIM passing and aligned with visible `From` domain.
  - [x] Published `_dmarc` TXT record on sending subdomain.
  - [x] Spam complaint rate monitored via **Google Postmaster Tools** kept strictly **< 0.10%** (hard cap 0.30%).
  - [x] RFC 8058 `List-Unsubscribe-Post: List-Unsubscribe=One-Click` header present on 100% of newsletter sends.

---

## 5. Upgrading Google Cloud Starter Tier to Production Scale

SectorBrief launches lean on **Google Cloud Starter Tier** (Cloud Run + Firebase Auth + Firestore `sectorbrief-db`). Plan your infrastructure graduation once you reach **~15–25 paying firms** (or immediately upon activating live Stripe & Resend production keys).

### 5.1 Phase 1 Upgrade: Migrate Secrets to Google Cloud Secret Manager

Never store live `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `RESEND_API_KEY`, or `SMTP_PASS` as plaintext flags in shell history or CI logs.

```bash
# 1. Enable Secret Manager API on your GCP project
gcloud services enable secretmanager.googleapis.com

# 2. Create production secrets (pipe via stdin to avoid shell history leakage)
printf '%s' "$STRIPE_SECRET_KEY"     | gcloud secrets create STRIPE_SECRET_KEY --data-file=-
printf '%s' "$STRIPE_WEBHOOK_SECRET" | gcloud secrets create STRIPE_WEBHOOK_SECRET --data-file=-
printf '%s' "$RESEND_API_KEY"        | gcloud secrets create RESEND_API_KEY --data-file=-

# 3. Grant the Cloud Run runtime service account least-privilege read access
PROJECT_NUMBER=$(gcloud projects describe "$GOOGLE_CLOUD_PROJECT" --format='value(projectNumber)')
RUN_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

for SECRET in STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET RESEND_API_KEY; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --member="serviceAccount:${RUN_SA}" \
    --role="roles/secretmanager.secretAccessor"
done

# 4. Bind secrets directly to your Cloud Run service
gcloud run services update sectorbrief-platform \
  --region us-central1 \
  --set-env-vars "APP_BASE_URL=https://app.sectorbrief.com,EMAIL_FROM=SectorBrief <briefings@mail.sectorbrief.com>" \
  --set-secrets "STRIPE_SECRET_KEY=STRIPE_SECRET_KEY:latest,STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET:latest,RESEND_API_KEY=RESEND_API_KEY:latest"
```

### 5.2 Phase 2 Upgrade: Cloud Run Autoscaling, Cold-Start Elimination & Custom Domain

Stripe webhooks time out aggressively if a serverless container suffers a slow cold start. Once live billing is active, upgrade Cloud Run sizing and set `--min-instances=1`:

```bash
gcloud run services update sectorbrief-platform \
  --region us-central1 \
  --min-instances=1 \
  --max-instances=20 \
  --concurrency=80 \
  --cpu=1 \
  --memory=1Gi \
  --timeout=300
```

| Scale Tier | Active Firms | Recommended Cloud Run Profile | Est. Monthly GCP Cost |
| :--- | :---: | :--- | :---: |
| **Launch / Starter** | 1–15 Firms | `min-instances=0`, `max=3`, 512Mi RAM | $0 – $15 / mo |
| **PMF / Live Billing** | 15–100 Firms | `min-instances=1`, `max=10`, 1Gi RAM + Secret Manager | $45 – $95 / mo |
| **Multi-Vertical Scale** | 100–500 Firms | `min-instances=2`, `max=25`, 2Gi RAM + Cloud Tasks Worker + Firestore PITR | $180 – $420 / mo |

### 5.3 Phase 3 Upgrade: Asynchronous Batch Send Queue (Cloud Tasks / Pub/Sub)

When a firm's subscriber list exceeds ~500 contacts (or when 19 Cohort A firms dispatch simultaneously at Tuesday 8:00 AM), **never send all emails synchronously inside a single HTTP request**.
1. `POST /api/campaigns/:id/send` creates a `sendJobs/{jobId}` doc in Firestore and enqueues chunked batches (50–100 contacts per task) into **Google Cloud Tasks** targeting an internal worker endpoint (`/api/internal/dispatch-batch`) secured by OIDC token verification.
2. Cloud Tasks automatically enforces per-second rate limiting (`--max-dispatches-per-second=5`), automatic exponential backoff on transient 429/5xx ESP errors, and dead-letter alerting.

### 5.4 Firestore (`sectorbrief-db`) Hardening & Observability Checklist

- [ ] **Point-in-Time Recovery (PITR) & Daily Backups:** Enable Firestore PITR on `sectorbrief-db` plus a weekly Cloud Scheduler export to a versioned Cloud Storage bucket (`gs://sectorbrief-backups/`).
- [ ] **Security Rules CI Enforcement:** Run `npm run lint:rules` (`eslint firestore.rules`) on every pull request before deploying rules.
- [ ] **Composite Indexes:** Maintain `firestore.indexes.json` for `(firmId, status, consentAttested)` on `contacts` and `(stripeSubscriptionId)` on `salesOrders`.
- [ ] **Uptime & Alerting:** Configure a Google Cloud Monitoring Uptime Check hitting `GET /api/health` every 60 seconds, plus Log-Based Metrics alerting Slack/PagerDuty on:
  - Any `5xx` error spike > 1% over 5 minutes
  - Any Stripe webhook signature or handler failure
  - Any newsletter batch with hard bounce rate ≥ 1.5% or complaint rate ≥ 0.15%

---

## 6. Production Go-Live Cutover Checklist

Execute these 10 gates sequentially before onboarding your first live paying firm:

1. [ ] Live Stripe account verified (business EIN, bank payout account, Smart Retries enabled).
2. [ ] `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` stored in Secret Manager and tested with a $1.00 live card transaction + refund.
3. [ ] Platform sending domain (`mail.sectorbrief.com`) verified in Resend or SMTP relay with 100% green SPF, DKIM, and DMARC.
4. [ ] Resend bounce/complaint webhook (or SMTP bounce processor) verified to automatically flip `contacts.status` → `suppressed`.
5. [ ] Custom app domain (`app.sectorbrief.com`) mapped to Cloud Run with managed TLS certificate active and added to Firebase Auth Authorized Domains.
6. [ ] Cloud Run updated to `--min-instances=1` so Stripe and Resend webhooks never hit cold-start timeouts.
7. [ ] Test end-to-end flow: Create Sales Order → `"I Agree"` acceptance → Stripe Checkout payment → automatic `conciergeTasks` creation → Compile HTML → Live test send to Outlook/Gmail/iOS.
8. [ ] Public subscribe form (`/subscribe/:slug`) verified end-to-end with `consentAttested: true` enforcement.
9. [ ] Firestore `sectorbrief-db` PITR backups & `/api/health` Cloud Monitoring uptime alert live.
10. [ ] Internal team briefed on Docs 01–04 and ready for Cohort A onboarding!
