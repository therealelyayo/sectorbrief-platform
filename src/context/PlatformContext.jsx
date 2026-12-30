import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureAuthenticatedUser,
  getStandaloneSignInUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  POPUP_FALLBACK_CODES,
  signInWithGoogle,
  signOutUser,
} from '../firebase.js';
import { INDUSTRY_EDITIONS, SAMPLE_SEED_FIRMS, SEED_ARTICLES } from '../data/industriesAndLibrary.js';
import { REFERENCE_SALES_ORDER } from '../data/businessPlaybook.js';

const PlatformContext = createContext(null);

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sortByCreatedDesc(items) {
  return [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function cleanOptionalHttpUrl(val, maxLen = 300) {
  const s = String(val || '').trim();
  if (!s || /^https?:\/\/?$/i.test(s)) return '';
  const match = /^(https?):\/\/(.+)$/i.exec(s);
  const normalized = match ? `${match[1].toLowerCase()}://${match[2]}` : `https://${s}`;
  return normalized.slice(0, maxLen);
}

function cleanOptionalHex(val, fallback = '#0F5132') {
  const s = String(val || '').trim();
  return HEX_COLOR_RE.test(s) ? s : fallback;
}

function cleanOptionalEmail(val) {
  const s = String(val || '').trim();
  return s && s.length <= 160 && EMAIL_RE.test(s) ? s : '';
}

function toNonNegInt(val, maxVal = 1000000) {
  const n = Math.round(Number(val) || 0);
  return Math.max(0, Math.min(maxVal, n));
}

export function PlatformProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [needsBrowserSignIn, setNeedsBrowserSignIn] = useState(false);
  const [toast, setToast] = useState(null);

  const [firms, setFirms] = useState([]);
  const [customIndustries, setCustomIndustries] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [customArticles, setCustomArticles] = useState([]);
  const [newsletters, setNewsletters] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [socialPosts, setSocialPosts] = useState([]);
  const [conciergeTasks, setConciergeTasks] = useState([]);
  const [publicSignups, setPublicSignups] = useState([]);
  const [billingEvents, setBillingEvents] = useState([]);
  const [deliveryLogs, setDeliveryLogs] = useState([]);
  const [integrationsStatus, setIntegrationsStatus] = useState({
    stripe: { configured: false, webhookConfigured: false, mode: 'sandbox' },
    email: { provider: 'sandbox', resendConfigured: false, smtpConfigured: false, fromAddress: 'briefings@sectorbrief.io' },
  });

  const [activeIndustryId, setActiveIndustryId] = useState('accounting');
  const [activeFirmId, setActiveFirmId] = useState('');

  useEffect(() => {
    fetch('/api/integrations/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.stripe && data?.email) {
          setIntegrationsStatus({ stripe: data.stripe, email: data.email });
        }
      })
      .catch(() => {
        // default sandbox status remains active
      });
  }, []);

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(window.__sbToastTimer);
    window.__sbToastTimer = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    const unsubs = [];
    const clearListeners = () => {
      while (unsubs.length) {
        const fn = unsubs.pop();
        try {
          fn();
        } catch {
          // ignore cleanup errors
        }
      }
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      clearListeners();
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        setFirms([]);
        setCustomIndustries([]);
        setSalesOrders([]);
        setCustomArticles([]);
        setNewsletters([]);
        setContacts([]);
        setCampaigns([]);
        setSocialPosts([]);
        setConciergeTasks([]);
        setPublicSignups([]);
        setBillingEvents([]);
        setDeliveryLogs([]);
        return;
      }

      setAuthError(null);
      setNeedsBrowserSignIn(false);

      const bind = (colName, setter) => {
        const q = query(collection(db, colName), where('ownerId', '==', currentUser.uid));
        const unsub = onSnapshot(
          q,
          (snap) => {
            const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            setter(sortByCreatedDesc(rows));
          },
          (err) => {
            console.error(`Listener error on ${colName}:`, err);
            try {
              handleFirestoreError(err, OperationType.LIST, colName);
            } catch (formatted) {
              setAuthError(formatted.message);
            }
          }
        );
        unsubs.push(unsub);
      };

      bind('firms', setFirms);
      bind('industries', setCustomIndustries);
      bind('salesOrders', setSalesOrders);
      bind('articles', setCustomArticles);
      bind('newsletters', setNewsletters);
      bind('contacts', setContacts);
      bind('campaigns', setCampaigns);
      bind('socialPosts', setSocialPosts);
      bind('conciergeTasks', setConciergeTasks);
      bind('publicSignups', setPublicSignups);
      bind('billingEvents', setBillingEvents);
      bind('deliveryLogs', setDeliveryLogs);
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (firms.length > 0 && !firms.some((f) => f.id === activeFirmId)) {
      setActiveFirmId(firms[0].id);
      if (firms[0].industryId) {
        setActiveIndustryId(firms[0].industryId);
      }
    }
  }, [firms, activeFirmId]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    if (isEmbeddedPreview()) {
      setNeedsBrowserSignIn(true);
    }
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        setNeedsBrowserSignIn(false);
        showToast(`Signed in as ${signedIn.email || signedIn.displayName}`);
      }
      return signedIn;
    } catch (err) {
      const code = err?.code || '';
      if (POPUP_FALLBACK_CODES.has(code)) {
        setNeedsBrowserSignIn(true);
        setAuthError('Sign-in popup was blocked or closed. Open this app in a standalone browser tab to sign in with Google.');
      } else {
        setAuthError(err?.message || 'Unable to sign in with Google right now.');
      }
      return null;
    }
  }, [showToast]);

  const requireUser = useCallback(async () => {
    if (auth.currentUser) return auth.currentUser;
    if (isEmbeddedPreview()) {
      setNeedsBrowserSignIn(true);
    }
    try {
      const u = await ensureAuthenticatedUser();
      if (!u) return null;
      return u;
    } catch (err) {
      const code = err?.code || '';
      if (POPUP_FALLBACK_CODES.has(code)) {
        setNeedsBrowserSignIn(true);
        setAuthError('Sign-in popup was blocked or closed. Open this app in a standalone browser tab to sign in and save.');
      } else {
        setAuthError(err?.message || 'Google Sign-In is required before saving.');
      }
      return null;
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
    setActiveFirmId('');
    showToast('Signed out.');
  }, [showToast]);

  const allIndustries = useMemo(() => {
    const normalizedCustom = customIndustries.map((ci) => ({
      id: ci.slug || ci.id,
      firestoreId: ci.id,
      isCustom: true,
      name: ci.name,
      shortName: ci.name.replace(/\s*Edition$/i, ''),
      tagline: ci.tagline || 'Custom industry newsletter edition',
      baseAnnualPrice: Number(ci.baseAnnualPrice) || 3800,
      threeYearYear1: Math.round((Number(ci.baseAnnualPrice) || 3800) * 0.8),
      threeYearYear2: Math.round((Number(ci.baseAnnualPrice) || 3800) * 0.9),
      threeYearYear3: Number(ci.baseAnnualPrice) || 3800,
      contentMgmtMonthly: Number(ci.contentMgmtMonthly) || 50,
      accentColor: ci.accentColor || '#0F5132',
      secondaryColor: '#B45309',
      complianceBadge: ci.complianceBadge || 'Opt-In Verified Publishing',
      serviceOfferings: Array.isArray(ci.serviceOfferings) ? ci.serviceOfferings : [],
      categories: (Array.isArray(ci.categories) ? ci.categories : []).map((name, idx) => ({
        id: `${ci.slug || ci.id}-cat-${idx + 1}`,
        name,
        group: idx % 3 === 0 ? 'General' : idx % 3 === 1 ? 'Target' : 'Trigger',
      })),
    }));
    return [...INDUSTRY_EDITIONS, ...normalizedCustom];
  }, [customIndustries]);

  const activeIndustry = useMemo(
    () => allIndustries.find((ind) => ind.id === activeIndustryId) || allIndustries[0],
    [allIndustries, activeIndustryId]
  );

  const activeFirm = useMemo(() => {
    if (firms.length > 0) {
      return firms.find((f) => f.id === activeFirmId) || firms[0];
    }
    return SAMPLE_SEED_FIRMS.find((f) => f.industryId === activeIndustryId) || SAMPLE_SEED_FIRMS[0];
  }, [firms, activeFirmId, activeIndustryId]);

  const resolveOwnedFirmId = useCallback(
    (candidateId) => {
      if (candidateId && firms.some((f) => f.id === candidateId)) return candidateId;
      if (firms[0]?.id) return firms[0].id;
      return 'default-firm';
    },
    [firms]
  );

  // Atomically create both /firms/{firmId} and /firmSlugs/{slug} to enforce global slug uniqueness
  const createFirm = useCallback(
    async (firmInput) => {
      const u = await requireUser();
      if (!u) return null;
      const now = new Date().toISOString();
      const baseSlug =
        (firmInput.slug || firmInput.name || 'firm')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 56) || 'firm';
      const uniqueSuffix = `${u.uid.slice(0, 4).toLowerCase()}${Date.now().toString(36).slice(-4)}`;
      const slug = `${baseSlug}-${uniqueSuffix}`.slice(0, 80);

      const firmRef = doc(collection(db, 'firms'));
      const slugRef = doc(db, 'firmSlugs', slug);

      const payload = {
        ownerId: u.uid,
        name: String(firmInput.name || '').trim().slice(0, 160),
        slug,
        industryId: String(firmInput.industryId || activeIndustryId).slice(0, 64),
        customIndustryName: String(firmInput.customIndustryName || '').trim().slice(0, 100),
        tagline: String(firmInput.tagline || '').trim().slice(0, 240),
        websiteUrl: cleanOptionalHttpUrl(firmInput.websiteUrl, 300),
        phone: String(firmInput.phone || '').trim().slice(0, 40),
        address: String(firmInput.address || '').trim().slice(0, 240),
        accentColor: cleanOptionalHex(firmInput.accentColor, '#0F5132'),
        cadence: ['bi-weekly', 'monthly', 'custom'].includes(firmInput.cadence) ? firmInput.cadence : 'bi-weekly',
        sendDay: String(firmInput.sendDay || 'Tuesday').slice(0, 32),
        sendTime: String(firmInput.sendTime || '09:00 AM').slice(0, 32),
        serviceOfferings: Array.isArray(firmInput.serviceOfferings) ? firmInput.serviceOfferings.slice(0, 20) : [],
        contentManagementActive: Boolean(firmInput.contentManagementActive),
        antiSpamAttested: Boolean(firmInput.antiSpamAttested ?? true),
        signupHeading: String(firmInput.signupHeading || `Subscribe to ${firmInput.name}'s Client Briefing`).slice(0, 160),
        signupDescription: String(
          firmInput.signupDescription ||
            'Actionable industry updates, deadline reminders, and planning insights from our advisory team.'
        ).slice(0, 400),
        createdAt: now,
        updatedAt: now,
      };

      const batch = writeBatch(db);
      batch.set(firmRef, payload);
      batch.set(slugRef, {
        ownerId: u.uid,
        firmId: firmRef.id,
        createdAt: now,
      });

      try {
        await batch.commit();
        setActiveFirmId(firmRef.id);
        setActiveIndustryId(payload.industryId);
        showToast(`Created workspace for ${payload.name}.`);
        return { id: firmRef.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'firms');
      }
    },
    [requireUser, activeIndustryId, showToast]
  );

  const updateFirm = useCallback(
    async (firmId, updates) => {
      const u = await requireUser();
      if (!u) return false;
      const safeUpdates = { ...updates };
      delete safeUpdates.ownerId;
      delete safeUpdates.createdAt;
      delete safeUpdates.slug;
      if ('websiteUrl' in safeUpdates) safeUpdates.websiteUrl = cleanOptionalHttpUrl(safeUpdates.websiteUrl, 300);
      if ('accentColor' in safeUpdates) safeUpdates.accentColor = cleanOptionalHex(safeUpdates.accentColor, '#0F5132');
      try {
        await updateDoc(doc(db, 'firms', firmId), {
          ...safeUpdates,
          updatedAt: new Date().toISOString(),
        });
        showToast('Firm settings saved.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `firms/${firmId}`);
      }
    },
    [requireUser, showToast]
  );

  const createCustomIndustry = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      const slug =
        String(input.slug || input.name || 'vertical')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 64) || `vertical-${Date.now().toString(36)}`;
      const payload = {
        ownerId: u.uid,
        slug,
        name: String(input.name || '').trim().slice(0, 120),
        tagline: String(input.tagline || '').trim().slice(0, 240),
        baseAnnualPrice: Math.max(0, Math.min(100000, Number(input.baseAnnualPrice) || 3800)),
        contentMgmtMonthly: Math.max(0, Math.min(10000, Number(input.contentMgmtMonthly) || 50)),
        accentColor: cleanOptionalHex(input.accentColor, '#0F5132'),
        complianceBadge: String(input.complianceBadge || 'Opt-In Verified Vertical').slice(0, 120),
        categories: Array.isArray(input.categories) ? input.categories.slice(0, 100) : [],
        serviceOfferings: Array.isArray(input.serviceOfferings) ? input.serviceOfferings.slice(0, 20) : [],
        createdAt: new Date().toISOString(),
      };
      try {
        const ref = await addDoc(collection(db, 'industries'), payload);
        setActiveIndustryId(payload.slug);
        showToast(`Added custom vertical: ${payload.name}.`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'industries');
      }
    },
    [requireUser, showToast]
  );

  const createSalesOrder = useCallback(
    async (orderInput) => {
      const u = await requireUser();
      if (!u) return null;
      const now = new Date().toISOString();
      const payload = {
        ownerId: u.uid,
        orderNumber: String(orderInput.orderNumber || Math.floor(45000 + Math.random() * 50000)).slice(0, 32),
        firmId: orderInput.firmId && firms.some((f) => f.id === orderInput.firmId) ? orderInput.firmId : '',
        clientName: String(orderInput.clientName || '').trim().slice(0, 160),
        clientAddress: String(orderInput.clientAddress || '').trim().slice(0, 240),
        industryId: String(orderInput.industryId || 'accounting').slice(0, 64),
        editionLabel: String(orderInput.editionLabel || 'Accounting & CPA Edition').slice(0, 120),
        termYears: Math.max(1, Math.min(5, Math.round(Number(orderInput.termYears) || 3))),
        year1Price: Math.max(0, Number(orderInput.year1Price) || 0),
        year2Price: Math.max(0, Number(orderInput.year2Price) || 0),
        year3Price: Math.max(0, Number(orderInput.year3Price) || 0),
        coreTotal: Math.max(0, Number(orderInput.coreTotal) || 0),
        includeContentManagement: Boolean(orderInput.includeContentManagement),
        contentMgmtTotal: Math.max(0, Number(orderInput.contentMgmtTotal) || 0),
        contractTotal: Math.max(0, Number(orderInput.contractTotal) || 0),
        downpayment: Math.max(0, Number(orderInput.downpayment) || 0),
        balance: Math.max(0, Number(orderInput.balance) || 0),
        billingFrequency: String(orderInput.billingFrequency || 'Monthly').slice(0, 32),
        paymentsLeft: toNonNegInt(orderInput.paymentsLeft ?? 35, 120),
        perPayment: Math.max(0, Number(orderInput.perPayment) || 0),
        startDate: String(orderInput.startDate || '').slice(0, 32),
        endDate: String(orderInput.endDate || '').slice(0, 32),
        firstDueDate: String(orderInput.firstDueDate || '').slice(0, 32),
        yearEndIncentive: Boolean(orderInput.yearEndIncentive),
        bonusMonths: toNonNegInt(orderInput.bonusMonths || 0, 12),
        salesRepName: String(orderInput.salesRepName || '').slice(0, 120),
        salesRepEmail: cleanOptionalEmail(orderInput.salesRepEmail),
        salesRepPhone: String(orderInput.salesRepPhone || '').slice(0, 40),
        status: 'sent',
        agreementPhrase: '',
        acceptedBy: '',
        acceptedAt: '',
        createdAt: now,
        updatedAt: now,
      };
      try {
        const ref = await addDoc(collection(db, 'salesOrders'), payload);
        showToast(`Sales Order #${payload.orderNumber} saved.`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'salesOrders');
      }
    },
    [requireUser, firms, showToast]
  );

  const acceptSalesOrder = useCallback(
    async (orderId, { agreementPhrase, acceptedBy }) => {
      const u = await requireUser();
      if (!u) return null;
      const token = await u.getIdToken();
      const resp = await fetch(`/api/orders/${encodeURIComponent(orderId)}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ agreementPhrase, acceptedBy }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not accept sales order.');
      }
      showToast('Agreement recorded ("I Agree") and onboarding task queued.');
      return data;
    },
    [requireUser, showToast]
  );

  const saveArticle = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      const now = new Date().toISOString();
      const payload = {
        ownerId: u.uid,
        firmId: resolveOwnedFirmId(input.firmId),
        industryId: String(input.industryId || activeIndustryId).slice(0, 64),
        title: String(input.title || '').trim().slice(0, 200),
        subtitle: String(input.subtitle || '').trim().slice(0, 280),
        category: String(input.category || 'General Advisory').slice(0, 100),
        articleType: ['General', 'Target', 'Trigger', 'Custom', 'Banner'].includes(input.articleType)
          ? input.articleType
          : 'Custom',
        summary: String(input.summary || '').trim().slice(0, 500),
        body: String(input.body || '').trim().slice(0, 12000),
        linkUrl: cleanOptionalHttpUrl(input.linkUrl, 300),
        tags: Array.isArray(input.tags) ? input.tags.slice(0, 10) : [],
        createdAt: now,
        updatedAt: now,
      };
      try {
        const ref = await addDoc(collection(db, 'articles'), payload);
        showToast(`Saved "${payload.title}" to your library.`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'articles');
      }
    },
    [requireUser, resolveOwnedFirmId, activeIndustryId, showToast]
  );

  const deleteArticle = useCallback(
    async (articleId) => {
      const u = await requireUser();
      if (!u) return;
      try {
        await deleteDoc(doc(db, 'articles', articleId));
        showToast('Removed custom article.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `articles/${articleId}`);
      }
    },
    [requireUser, showToast]
  );

  const saveNewsletter = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      const now = new Date().toISOString();
      const payload = {
        ownerId: u.uid,
        firmId: resolveOwnedFirmId(input.firmId),
        industryId: String(input.industryId || activeIndustryId).slice(0, 64),
        title: String(input.title || '').trim().slice(0, 200),
        subjectLine: String(input.subjectLine || input.title || '').trim().slice(0, 200),
        cadence: ['bi-weekly', 'monthly', 'custom'].includes(input.cadence) ? input.cadence : 'bi-weekly',
        scheduledFor: String(input.scheduledFor || '').slice(0, 40),
        status: ['draft', 'in_concierge_review', 'approved', 'scheduled', 'sent'].includes(input.status)
          ? input.status
          : 'scheduled',
        articleIds: Array.isArray(input.articleIds) ? input.articleIds.slice(0, 12) : [],
        bannerHeadline: String(input.bannerHeadline || '').trim().slice(0, 200),
        bannerCta: String(input.bannerCta || '').trim().slice(0, 80),
        bannerLinkUrl: cleanOptionalHttpUrl(input.bannerLinkUrl, 300),
        conciergeNotes: String(input.conciergeNotes || '').trim().slice(0, 1500),
        recipientCount: toNonNegInt(input.recipientCount, 1000000),
        openRate: Math.max(0, Math.min(100, Number(input.openRate) || 0)),
        clickRate: Math.max(0, Math.min(100, Number(input.clickRate) || 0)),
        createdAt: now,
        updatedAt: now,
      };
      try {
        const ref = await addDoc(collection(db, 'newsletters'), payload);
        showToast(`Newsletter edition "${payload.title}" saved (${payload.status.replace(/_/g, ' ')}).`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'newsletters');
      }
    },
    [requireUser, resolveOwnedFirmId, activeIndustryId, showToast]
  );

  const updateNewsletter = useCallback(
    async (newsletterId, updates) => {
      const u = await requireUser();
      if (!u) return;
      const safeUpdates = { ...updates };
      delete safeUpdates.ownerId;
      delete safeUpdates.createdAt;
      delete safeUpdates.firmId;
      if ('bannerLinkUrl' in safeUpdates) {
        safeUpdates.bannerLinkUrl = cleanOptionalHttpUrl(safeUpdates.bannerLinkUrl, 300);
      }
      try {
        await updateDoc(doc(db, 'newsletters', newsletterId), {
          ...safeUpdates,
          updatedAt: new Date().toISOString(),
        });
        showToast('Newsletter edition updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `newsletters/${newsletterId}`);
      }
    },
    [requireUser, showToast]
  );

  const addContact = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      if (!input.consentAttested) {
        throw new Error('Anti-spam attestation is required. Purchased or harvested lists are prohibited.');
      }
      const cleanEmail = String(input.email || '').trim().toLowerCase().slice(0, 180);
      if (!EMAIL_RE.test(cleanEmail)) {
        throw new Error('Please enter a valid email address.');
      }
      const payload = {
        ownerId: u.uid,
        firmId: resolveOwnedFirmId(input.firmId),
        email: cleanEmail,
        firstName: String(input.firstName || '').trim().slice(0, 80),
        lastName: String(input.lastName || '').trim().slice(0, 80),
        company: String(input.company || '').trim().slice(0, 140),
        segmentType: ['client', 'prospect', 'referral_source'].includes(input.segmentType)
          ? input.segmentType
          : 'client',
        tags: Array.isArray(input.tags) ? input.tags.slice(0, 12) : [],
        customFieldLabel: String(input.customFieldLabel || '').trim().slice(0, 80),
        customFieldValue: String(input.customFieldValue || '').trim().slice(0, 120),
        source: input.source === 'csv_import' ? 'csv_import' : 'manual',
        consentAttested: true,
        status: 'subscribed',
        createdAt: new Date().toISOString(),
      };
      try {
        const ref = await addDoc(collection(db, 'contacts'), payload);
        showToast(`Added ${payload.email} to member database.`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'contacts');
      }
    },
    [requireUser, resolveOwnedFirmId, showToast]
  );

  const importContactsBulk = useCallback(
    async (rows, firmId) => {
      const u = await requireUser();
      if (!u) return 0;
      const now = new Date().toISOString();
      const targetFirmId = resolveOwnedFirmId(firmId);
      const batch = writeBatch(db);
      let count = 0;
      for (const row of rows.slice(0, 100)) {
        const email = String(row.email || '').trim().toLowerCase().slice(0, 180);
        if (!EMAIL_RE.test(email)) continue;
        const ref = doc(collection(db, 'contacts'));
        batch.set(ref, {
          ownerId: u.uid,
          firmId: targetFirmId,
          email,
          firstName: String(row.firstName || '').trim().slice(0, 80),
          lastName: String(row.lastName || '').trim().slice(0, 80),
          company: String(row.company || '').trim().slice(0, 140),
          segmentType: ['client', 'prospect', 'referral_source'].includes(row.segmentType)
            ? row.segmentType
            : 'client',
          tags: Array.isArray(row.tags) ? row.tags.slice(0, 10) : ['CSV Import'],
          customFieldLabel: String(row.customFieldLabel || 'Service Line').slice(0, 80),
          customFieldValue: String(row.customFieldValue || '').slice(0, 120),
          source: 'csv_import',
          consentAttested: true,
          status: 'subscribed',
          createdAt: now,
        });
        count += 1;
      }
      if (count === 0) return 0;
      try {
        await batch.commit();
        showToast(`Imported ${count} verified opt-in contacts.`);
        return count;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'contacts');
      }
    },
    [requireUser, resolveOwnedFirmId, showToast]
  );

  const toggleContactStatus = useCallback(
    async (contactId, nextStatus) => {
      const u = await requireUser();
      if (!u) return;
      try {
        await updateDoc(doc(db, 'contacts', contactId), { status: nextStatus });
        showToast(`Contact marked ${nextStatus}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `contacts/${contactId}`);
      }
    },
    [requireUser, showToast]
  );

  const saveCampaign = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      const payload = {
        ownerId: u.uid,
        firmId: resolveOwnedFirmId(input.firmId),
        industryId: String(input.industryId || activeIndustryId).slice(0, 64),
        category: String(input.category || 'Update & News').slice(0, 80),
        subject: String(input.subject || '').trim().slice(0, 200),
        preheader: String(input.preheader || '').trim().slice(0, 240),
        body: String(input.body || '').trim().slice(0, 10000),
        targetTags: Array.isArray(input.targetTags) ? input.targetTags.slice(0, 10) : [],
        customFieldFilter: String(input.customFieldFilter || '').trim().slice(0, 120),
        recipientCount: toNonNegInt(input.recipientCount, 1000000),
        status: ['draft', 'scheduled', 'sent'].includes(input.status) ? input.status : 'sent',
        scheduledFor: String(input.scheduledFor || '').slice(0, 40),
        opens: toNonNegInt(input.opens, 1000000),
        clicks: toNonNegInt(input.clicks, 1000000),
        createdAt: new Date().toISOString(),
      };
      try {
        const ref = await addDoc(collection(db, 'campaigns'), payload);
        showToast(`OnTarget email "${payload.subject}" ${payload.status}.`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'campaigns');
      }
    },
    [requireUser, resolveOwnedFirmId, activeIndustryId, showToast]
  );

  const saveSocialPost = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      const payload = {
        ownerId: u.uid,
        firmId: resolveOwnedFirmId(input.firmId),
        articleId: String(input.articleId || '').slice(0, 128),
        articleTitle: String(input.articleTitle || '').trim().slice(0, 200),
        platform: ['linkedin', 'facebook', 'x'].includes(input.platform) ? input.platform : 'linkedin',
        caption: String(input.caption || '').trim().slice(0, 2000),
        linkUrl: cleanOptionalHttpUrl(input.linkUrl, 300),
        scheduledFor: String(input.scheduledFor || '').slice(0, 40),
        status: ['scheduled', 'published'].includes(input.status) ? input.status : 'scheduled',
        clicks: toNonNegInt(input.clicks, 10000000),
        impressions: toNonNegInt(input.impressions, 100000000),
        createdAt: new Date().toISOString(),
      };
      try {
        const ref = await addDoc(collection(db, 'socialPosts'), payload);
        showToast(`Scheduled ${payload.platform.toUpperCase()} share for "${payload.articleTitle}".`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'socialPosts');
      }
    },
    [requireUser, resolveOwnedFirmId, showToast]
  );

  const recordSocialClick = useCallback(
    async (postId, currentClicks, currentImpressions) => {
      const u = await requireUser();
      if (!u) return;
      const nextClicks = toNonNegInt(currentClicks, 10000000) + 1;
      const nextImpressions = Math.max(toNonNegInt(currentImpressions, 100000000) + 12, nextClicks + 15);
      try {
        await updateDoc(doc(db, 'socialPosts', postId), {
          clicks: nextClicks,
          impressions: nextImpressions,
          status: 'published',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `socialPosts/${postId}`);
      }
    },
    [requireUser]
  );

  const saveConciergeTask = useCallback(
    async (input) => {
      const u = await requireUser();
      if (!u) return null;
      const now = new Date().toISOString();
      const payload = {
        ownerId: u.uid,
        firmId: input.firmId && firms.some((f) => f.id === input.firmId) ? input.firmId : '',
        firmName: String(input.firmName || activeFirm?.name || 'Client Firm').slice(0, 160),
        industryId: String(input.industryId || activeIndustryId).slice(0, 64),
        taskType: ['edition_curation', 'onboarding_setup', 'support_ticket'].includes(input.taskType)
          ? input.taskType
          : 'edition_curation',
        title: String(input.title || '').trim().slice(0, 200),
        description: String(input.description || '').trim().slice(0, 2000),
        priority: input.priority === 'high' ? 'high' : 'normal',
        status: ['queued', 'in_review', 'completed'].includes(input.status) ? input.status : 'queued',
        assignedEditor: String(input.assignedEditor || 'Editorial Concierge Desk').slice(0, 100),
        notes: String(input.notes || '').trim().slice(0, 2000),
        createdAt: now,
        updatedAt: now,
      };
      try {
        const ref = await addDoc(collection(db, 'conciergeTasks'), payload);
        showToast(`Created concierge task: ${payload.title}`);
        return { id: ref.id, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'conciergeTasks');
      }
    },
    [requireUser, firms, activeFirm, activeIndustryId, showToast]
  );

  const updateConciergeTask = useCallback(
    async (taskId, updates) => {
      const u = await requireUser();
      if (!u) return;
      const safeUpdates = { ...updates };
      delete safeUpdates.ownerId;
      delete safeUpdates.createdAt;
      delete safeUpdates.firmId;
      try {
        await updateDoc(doc(db, 'conciergeTasks', taskId), {
          ...safeUpdates,
          updatedAt: new Date().toISOString(),
        });
        showToast('Concierge task updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `conciergeTasks/${taskId}`);
      }
    },
    [requireUser, showToast]
  );

  const seedStarterWorkspace = useCallback(async () => {
    const u = await requireUser();
    if (!u) return;
    const now = new Date().toISOString();
    const uidTag = `${u.uid.slice(0, 5).toLowerCase()}-${Date.now().toString(36).slice(-4)}`;
    const batch = writeBatch(db);

    const firmRefs = SAMPLE_SEED_FIRMS.map((sample) => {
      const ref = doc(collection(db, 'firms'));
      const slug = `${sample.slug}-${uidTag}`.slice(0, 80);
      batch.set(ref, {
        ownerId: u.uid,
        name: sample.name,
        slug,
        industryId: sample.industryId,
        customIndustryName: '',
        tagline: sample.tagline,
        websiteUrl: cleanOptionalHttpUrl(sample.websiteUrl, 300),
        phone: sample.phone,
        address: sample.address,
        accentColor: cleanOptionalHex(sample.accentColor, '#0F5132'),
        cadence: sample.cadence,
        sendDay: sample.sendDay,
        sendTime: sample.sendTime,
        serviceOfferings: sample.serviceOfferings,
        contentManagementActive: sample.contentManagementActive,
        antiSpamAttested: true,
        signupHeading: `Subscribe to ${sample.name}'s Client Briefing`,
        signupDescription: `Bi-weekly ${sample.industryId} planning intelligence, deadlines, and client updates.`,
        createdAt: now,
        updatedAt: now,
      });
      batch.set(doc(db, 'firmSlugs', slug), {
        ownerId: u.uid,
        firmId: ref.id,
        createdAt: now,
      });
      return { ref, sample };
    });

    const cpaFirmId = firmRefs[0].ref.id;
    const legalFirmId = firmRefs[1]?.ref.id || cpaFirmId;

    const orderRef = doc(collection(db, 'salesOrders'));
    batch.set(orderRef, {
      ownerId: u.uid,
      orderNumber: REFERENCE_SALES_ORDER.orderNumber,
      firmId: cpaFirmId,
      clientName: REFERENCE_SALES_ORDER.client.companyName,
      clientAddress: '5002 Morris Ave, Addison TX 75001',
      industryId: 'accounting',
      editionLabel: 'Accounting Edition - 3 years',
      termYears: 3,
      year1Price: 3040,
      year2Price: 3420,
      year3Price: 3800,
      coreTotal: 10260,
      includeContentManagement: true,
      contentMgmtTotal: 1800,
      contractTotal: 12060,
      downpayment: 2085,
      balance: 9975,
      billingFrequency: 'Monthly',
      paymentsLeft: 35,
      perPayment: 285,
      startDate: '2026-12-29',
      endDate: '2030-03-29',
      firstDueDate: '2027-01-29',
      yearEndIncentive: true,
      bonusMonths: 3,
      salesRepName: 'Laurie Friedman',
      salesRepEmail: 'Lfriedman@sectorbrief.io',
      salesRepPhone: '(240) 356-1023',
      status: 'sent',
      agreementPhrase: '',
      acceptedBy: '',
      acceptedAt: '',
      createdAt: now,
      updatedAt: now,
    });

    const starterContacts = [
      { email: 'cfo@lonestarmanufacturing.com', firstName: 'Hannah', lastName: 'Brooks', company: 'Lone Star Manufacturing', segmentType: 'client', tags: ['S-Corp', 'Tax Planning', 'CAS'], customFieldLabel: 'Entity Type', customFieldValue: 'S-Corp' },
      { email: 'm.delgado@addisondentalgroup.com', firstName: 'Marco', lastName: 'Delgado', company: 'Addison Dental Group', segmentType: 'client', tags: ['Healthcare', 'Payroll', 'Tax Planning'], customFieldLabel: 'Entity Type', customFieldValue: 'Partnership' },
      { email: 'rachel@parkcitieswealth.com', firstName: 'Rachel', lastName: 'Vance', company: 'Park Cities Wealth Partners', segmentType: 'referral_source', tags: ['COI / Referral Partner', 'Estate Tax'], customFieldLabel: 'Partner Role', customFieldValue: 'CFP Advisor' },
      { email: 'david.chen@northtexaslogistics.io', firstName: 'David', lastName: 'Chen', company: 'North Texas Logistics', segmentType: 'prospect', tags: ['Business Owner', 'R&D Credits'], customFieldLabel: 'Annual Revenue', customFieldValue: '$5M-$15M' },
      { email: 'linda@trinitycommercialre.com', firstName: 'Linda', lastName: 'Okafor', company: 'Trinity Commercial Realty', segmentType: 'client', tags: ['Real Estate', '1031 Exchange'], customFieldLabel: 'Entity Type', customFieldValue: 'LLC' },
    ];
    for (const c of starterContacts) {
      batch.set(doc(collection(db, 'contacts')), {
        ownerId: u.uid,
        firmId: cpaFirmId,
        ...c,
        source: 'manual',
        consentAttested: true,
        status: 'subscribed',
        createdAt: now,
      });
    }

    const accArticles = SEED_ARTICLES.filter((a) => a.industryId === 'accounting');
    batch.set(doc(collection(db, 'newsletters')), {
      ownerId: u.uid,
      firmId: cpaFirmId,
      industryId: 'accounting',
      title: 'January Year-End & Q1 Tax Readiness Briefing',
      subjectLine: 'Q1 Estimated Tax Checkpoints, 1099 Deadlines & S-Corp Planning',
      cadence: 'bi-weekly',
      scheduledFor: '2027-01-12T09:00',
      status: 'in_concierge_review',
      articleIds: accArticles.slice(0, 3).map((a) => a.id),
      bannerHeadline: 'Book Your 2027 Tax Strategy Review Before January 31',
      bannerCta: 'Schedule Partner Call',
      bannerLinkUrl: 'https://mcelroycpa.example.com/tax-review',
      conciergeNotes: 'Selected S-Corp, CAS cash-flow, and 1099 compliance articles aligned with firm service offerings.',
      recipientCount: 412,
      openRate: 0,
      clickRate: 0,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(collection(db, 'newsletters')), {
      ownerId: u.uid,
      firmId: cpaFirmId,
      industryId: 'accounting',
      title: 'December Year-End Tax Moves & Bonus Depreciation',
      subjectLine: '5 Year-End Tax Moves Before December 31 — McElroy & Company PC',
      cadence: 'bi-weekly',
      scheduledFor: '2026-12-15T09:00',
      status: 'sent',
      articleIds: accArticles.slice(3, 6).map((a) => a.id),
      bannerHeadline: 'Complimentary Entity-Structure Health Check for Business Owners',
      bannerCta: 'Request Review',
      bannerLinkUrl: 'https://mcelroycpa.example.com/entity-check',
      conciergeNotes: 'Approved & delivered cleanly; zero spam complaints.',
      recipientCount: 408,
      openRate: 51.4,
      clickRate: 14.8,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(collection(db, 'campaigns')), {
      ownerId: u.uid,
      firmId: cpaFirmId,
      industryId: 'accounting',
      category: 'Reminder',
      subject: 'Reminder: Q4 Estimated Tax & 1099-NEC Information Due Jan 15',
      preheader: 'Action items for business owners and S-Corp shareholders',
      body: 'Hello {{first_name}},\n\nAs we approach January 15, please upload your 1099-NEC vendor W-9s and confirm your Q4 estimated tax payment schedule with our team.\n\nWarm regards,\nMcElroy & Company PC, CPAs',
      targetTags: ['S-Corp', 'Tax Planning'],
      customFieldFilter: 'Entity Type: S-Corp',
      recipientCount: 146,
      status: 'sent',
      scheduledFor: '2026-12-18T08:30',
      opens: 94,
      clicks: 31,
      createdAt: now,
    });

    const socialSeeds = [
      { article: accArticles[0], platform: 'linkedin', clicks: 68, impressions: 1420 },
      { article: accArticles[0], platform: 'facebook', clicks: 24, impressions: 640 },
      { article: accArticles[1], platform: 'linkedin', clicks: 51, impressions: 1180 },
      { article: accArticles[1], platform: 'x', clicks: 19, impressions: 510 },
    ].filter((s) => s.article);

    for (const s of socialSeeds) {
      batch.set(doc(collection(db, 'socialPosts')), {
        ownerId: u.uid,
        firmId: cpaFirmId,
        articleId: s.article.id,
        articleTitle: s.article.title,
        platform: s.platform,
        caption: s.article.socialCaptions?.[s.platform] || s.article.summary,
        linkUrl: `https://mcelroycpa.example.com/insights/${s.article.id}`,
        scheduledFor: '2026-12-20T10:00',
        status: 'published',
        clicks: s.clicks,
        impressions: s.impressions,
        createdAt: now,
      });
    }

    batch.set(doc(collection(db, 'conciergeTasks')), {
      ownerId: u.uid,
      firmId: cpaFirmId,
      firmName: 'McElroy & Company PC, CPAs',
      industryId: 'accounting',
      taskType: 'edition_curation',
      title: 'Curate Jan 12 Edition — Swap R&D Credit Feature for Tax Planning Clients',
      description: 'Review upcoming bi-weekly Accounting Edition against McElroy service offerings (Tax Planning, CAS, Healthcare, Real Estate) and ensure top relevance.',
      priority: 'high',
      status: 'in_review',
      assignedEditor: 'Laurie Friedman · Editorial Concierge',
      notes: 'Swapped general bookkeeping piece for S-Corp Reasonable Compensation & Q1 Estimated Tax Trigger.',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(collection(db, 'conciergeTasks')), {
      ownerId: u.uid,
      firmId: legalFirmId,
      firmName: 'Caldwell, Vance & Mercer LLP',
      industryId: 'legal',
      taskType: 'onboarding_setup',
      title: 'Legal Edition Brand Setup & Contact Import Hygiene Audit',
      description: 'Verify zero purchased lists, import 620 client/COI contacts, embed website sign-up form, and run 30-min Admin Center walkthrough.',
      priority: 'normal',
      status: 'queued',
      assignedEditor: 'Onboarding Specialist',
      notes: 'Logo and website palette received.',
      createdAt: now,
      updatedAt: now,
    });

    try {
      await batch.commit();
      setActiveFirmId(cpaFirmId);
      setActiveIndustryId('accounting');
      showToast('Multi-industry starter workspace seeded to your cloud account.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [requireUser, showToast]);

  const createOrderCheckout = useCallback(
    async (orderId, customerEmail = '') => {
      const u = await requireUser();
      if (!u) return null;
      const token = await u.getIdToken();
      const resp = await fetch('/api/billing/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId, customerEmail: customerEmail || u.email || '' }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to start billing checkout.');
      }
      if (data.mode === 'live' && data.checkoutUrl) {
        showToast('Redirecting to Stripe Checkout...');
        window.open(data.checkoutUrl, '_blank', 'noopener,noreferrer');
      } else {
        showToast(`Billing invoice ${data.invoiceNumber} recorded.`);
      }
      return data;
    },
    [requireUser, showToast]
  );

  const dispatchEmail = useCallback(
    async (payload) => {
      const u = await requireUser();
      if (!u) return null;
      const token = await u.getIdToken();
      const resp = await fetch('/api/email/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to dispatch email.');
      }
      showToast(data.message || 'Email dispatch recorded.');
      return data;
    },
    [requireUser, showToast]
  );

  const value = {
    user,
    authReady,
    authError,
    setAuthError,
    needsBrowserSignIn,
    standaloneSignInUrl: getStandaloneSignInUrl(),
    handleSignIn,
    handleSignOut,
    requireUser,
    toast,
    showToast,
    firms,
    activeFirm,
    activeFirmId,
    setActiveFirmId,
    allIndustries,
    activeIndustry,
    activeIndustryId,
    setActiveIndustryId,
    customIndustries,
    salesOrders,
    customArticles,
    newsletters,
    contacts,
    campaigns,
    socialPosts,
    conciergeTasks,
    publicSignups,
    billingEvents,
    deliveryLogs,
    integrationsStatus,
    createFirm,
    updateFirm,
    createCustomIndustry,
    createSalesOrder,
    acceptSalesOrder,
    createOrderCheckout,
    dispatchEmail,
    saveArticle,
    deleteArticle,
    saveNewsletter,
    updateNewsletter,
    addContact,
    importContactsBulk,
    toggleContactStatus,
    saveCampaign,
    saveSocialPost,
    recordSocialClick,
    saveConciergeTask,
    updateConciergeTask,
    seedStarterWorkspace,
  };

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
