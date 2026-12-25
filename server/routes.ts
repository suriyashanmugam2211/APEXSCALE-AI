import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  requireBusiness,
  sanitizeProfile,
  setSessionCookie,
  signSessionToken,
  verifyMutationOrigin,
  verifyPassword,
  type AuthedRequest,
} from './auth.ts';
import {
  calculateLeadScore,
  calculateRoi,
  chunkText,
  db,
  DEMO_BUSINESS_ID,
  DEMO_OWNER_ID,
  DEMO_STAFF_USER_ID,
  makeDefaultWorkflows,
} from './db.ts';
import {
  detectLanguage,
  generateEmbedding,
  generateMarketingContent,
  runAvaOrchestrator,
  synthesizeWithGemini,
  transcribeWithGemini,
} from './gemini.ts';
import {
  getProviderStatuses,
  isGeminiConfigured,
  isSarvamConfigured,
  mapLanguageToSarvamCode,
  synthesizeWithSarvam,
  transcribeWithSarvam,
} from './providers.ts';
import type { LeadStatus, SupportedLanguage } from './types.ts';

const router = express.Router();

// CSRF origin/header verification on mutations
router.use(verifyMutationOrigin);

// Multer in-memory upload with strict size limit (5MB) and extension filtering
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function extractTextFromUploadedFile(file: Express.Multer.File): string {
  const ext = (file.originalname.split('.').pop() || '').toLowerCase();
  if (!['txt', 'csv', 'md', 'json', 'pdf', 'docx'].includes(ext)) {
    throw new Error(`Unsupported file type ".${ext}". Allowed: PDF, TXT, DOCX, CSV.`);
  }
  const rawUtf8 = file.buffer.toString('utf8');
  if (ext === 'txt' || ext === 'csv' || ext === 'md' || ext === 'json') {
    return rawUtf8.replace(/\0/g, '').trim();
  }
  // Best-effort printable text extraction for simple PDF/DOCX binary buffers
  const readable = rawUtf8
    .replace(/[^\x20-\x7E\n\r\t\u0B80-\u0BFF\u0900-\u097F]/g, ' ')
    .replace(/\s{3,}/g, ' ')
    .trim();
  if (readable.length < 30) {
    throw new Error(
      `Could not extract readable text from ${file.originalname}. For complex scanned PDFs/DOCX, please copy-paste text or upload TXT/CSV.`,
    );
  }
  return readable.slice(0, 40000);
}

// ============================================================
// PUBLIC & HEALTH
// ============================================================
router.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    providers: getProviderStatuses(),
    timestamp: new Date().toISOString(),
  });
});

router.post('/public/contact', (req: Request, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    email: z.string().email(),
    businessName: z.string().min(2).max(150),
    phone: z.string().max(30).optional(),
    message: z.string().min(5).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required fields with a valid email.' });
    return;
  }
  const entry = {
    id: crypto.randomUUID(),
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  db.data.contactSubmissions.unshift(entry);
  db.commit();
  res.status(201).json({ ok: true, id: entry.id, message: 'Thank you. Our team received your enquiry.' });
});

// ============================================================
// AUTH (/api/auth)
// ============================================================
router.post('/auth/register', (req: Request, res: Response) => {
  const schema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    password: z.string().min(6).max(128),
    phone: z.string().max(30).optional(),
    businessName: z.string().min(2).max(140).optional(),
    category: z.string().max(60).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  const emailNorm = parsed.data.email.trim().toLowerCase();
  if (db.data.profiles.some((p) => p.email.toLowerCase() === emailNorm)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const profileId = crypto.randomUUID();
  const businessId = crypto.randomUUID();

  const profile = {
    id: profileId,
    email: emailNorm,
    passwordHash: hashPassword(parsed.data.password),
    fullName: parsed.data.fullName.trim(),
    phone: parsed.data.phone?.trim() || '',
    role: 'owner' as const,
    preferredLanguage: 'en' as const,
    createdAt: now,
    updatedAt: now,
  };
  const business = {
    id: businessId,
    ownerId: profileId,
    name: parsed.data.businessName?.trim() || `${parsed.data.fullName.trim()}'s Studio`,
    category: parsed.data.category || 'salon',
    description: '',
    address: '',
    phone: parsed.data.phone?.trim() || '',
    email: emailNorm,
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    preferredLanguage: 'en' as const,
    onboardingCompleted: false,
    aiReceptionistName: 'Ava',
    aiGreeting: `Vanakkam! Welcome to ${parsed.data.businessName?.trim() || 'our studio'}. I am Ava, your AI receptionist. How can I help you today?`,
    aiTone: 'warm_professional' as const,
    aiVoice: 'meera',
    aiCapabilities: { booking: true, leads: true, knowledge: true, handover: true },
    hours: [
      { dayOfWeek: 0, isOpen: false, openTime: '10:00', closeTime: '18:00' },
      { dayOfWeek: 1, isOpen: true, openTime: '09:30', closeTime: '20:30' },
      { dayOfWeek: 2, isOpen: true, openTime: '09:30', closeTime: '20:30' },
      { dayOfWeek: 3, isOpen: true, openTime: '09:30', closeTime: '20:30' },
      { dayOfWeek: 4, isOpen: true, openTime: '09:30', closeTime: '20:30' },
      { dayOfWeek: 5, isOpen: true, openTime: '09:30', closeTime: '20:30' },
      { dayOfWeek: 6, isOpen: true, openTime: '09:30', closeTime: '21:00' },
    ],
    holidays: [],
    breakPeriods: [{ label: 'Lunch Break', startTime: '13:30', endTime: '14:15' }],
    createdAt: now,
    updatedAt: now,
  };

  db.data.profiles.push(profile);
  db.data.businesses.push(business);
  db.data.businessMembers.push({
    id: crypto.randomUUID(),
    businessId,
    profileId,
    role: 'owner',
    active: true,
    createdAt: now,
  });
  db.data.workflows.push(...makeDefaultWorkflows(businessId));
  db.logAudit({
    businessId,
    actorId: profileId,
    action: 'account.registered',
    entityType: 'business',
    entityId: businessId,
    metadata: { email: emailNorm },
  });

  const token = signSessionToken({ userId: profile.id, email: profile.email, role: profile.role, businessId });
  setSessionCookie(res, token);
  res.status(201).json({
    token,
    user: sanitizeProfile(profile),
    business,
    providers: getProviderStatuses(),
  });
});

router.post('/auth/login', (req: Request, res: Response) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }
  const emailNorm = parsed.data.email.trim().toLowerCase();
  const profile = db.data.profiles.find((p) => p.email.toLowerCase() === emailNorm);
  if (!profile || !verifyPassword(parsed.data.password, profile.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const membership = db.data.businessMembers.find((m) => m.profileId === profile.id && m.active);
  const business = membership ? db.data.businesses.find((b) => b.id === membership.businessId) : undefined;
  const token = signSessionToken({
    userId: profile.id,
    email: profile.email,
    role: membership?.role || profile.role,
    businessId: business?.id,
  });
  setSessionCookie(res, token);
  res.json({
    token,
    user: sanitizeProfile(profile),
    business: business || null,
    providers: getProviderStatuses(),
  });
});

// One-click Glow Studio demo sign-in (explicitly labelled DEMO account)
router.post('/auth/demo-login', (req: Request, res: Response) => {
  const requestedRole = req.body?.role === 'staff' ? 'staff' : 'owner';
  const targetUserId = requestedRole === 'staff' ? DEMO_STAFF_USER_ID : DEMO_OWNER_ID;
  const profile = db.data.profiles.find((p) => p.id === targetUserId);
  const business = db.data.businesses.find((b) => b.id === DEMO_BUSINESS_ID);
  if (!profile || !business) {
    res.status(500).json({ error: 'Demo workspace unavailable.' });
    return;
  }
  const token = signSessionToken({
    userId: profile.id,
    email: profile.email,
    role: profile.role,
    businessId: business.id,
  });
  setSessionCookie(res, token);
  res.json({
    token,
    user: sanitizeProfile(profile),
    business,
    isDemoAccount: true,
    providers: getProviderStatuses(),
  });
});

router.post('/auth/logout', (_req: Request, res: Response) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.post('/auth/password-reset', (req: Request, res: Response) => {
  const schema = z.object({ email: z.string().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  res.json({
    ok: true,
    message:
      'If an account exists for that email, a reset instruction is queued (configure EMAIL_PROVIDER_API_KEY for live email delivery).',
  });
});

router.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const profile = db.data.profiles.find((p) => p.id === req.auth!.userId);
  if (!profile) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  const business = req.auth!.businessId
    ? db.data.businesses.find((b) => b.id === req.auth!.businessId)
    : undefined;
  res.json({
    user: sanitizeProfile(profile),
    business: business || null,
    isDemoAccount: business?.id === DEMO_BUSINESS_ID,
    providers: getProviderStatuses(),
  });
});

router.patch('/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    fullName: z.string().min(2).max(120).optional(),
    phone: z.string().max(30).optional(),
    preferredLanguage: z.enum(['en', 'ta', 'tanglish', 'hi']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update.' });
    return;
  }
  const profile = db.data.profiles.find((p) => p.id === req.auth!.userId);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  Object.assign(profile, parsed.data, { updatedAt: new Date().toISOString() });
  db.commit();
  res.json({ user: sanitizeProfile(profile) });
});

// ============================================================
// BUSINESS & ONBOARDING (/api/business)
// ============================================================
router.get('/business', requireBusiness, (req: AuthedRequest, res: Response) => {
  const business = db.data.businesses.find((b) => b.id === req.auth!.businessId);
  if (!business) {
    res.status(404).json({ error: 'Business not found.' });
    return;
  }
  const staff = db.data.staff.filter((s) => s.businessId === business.id);
  const services = db.data.services.filter((s) => s.businessId === business.id);
  res.json({ business, staff, services });
});

router.patch('/business', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(140).optional(),
    category: z.string().max(60).optional(),
    description: z.string().max(1500).optional(),
    address: z.string().max(300).optional(),
    phone: z.string().max(40).optional(),
    email: z.string().email().or(z.literal('')).optional(),
    timezone: z.string().max(60).optional(),
    currency: z.string().max(10).optional(),
    preferredLanguage: z.enum(['en', 'ta', 'tanglish', 'hi']).optional(),
    onboardingCompleted: z.boolean().optional(),
    aiReceptionistName: z.string().min(1).max(40).optional(),
    aiGreeting: z.string().max(800).optional(),
    aiTone: z.enum(['warm_professional', 'friendly_casual', 'luxury_concierge', 'concise_direct']).optional(),
    aiVoice: z.string().max(40).optional(),
    aiCapabilities: z
      .object({
        booking: z.boolean(),
        leads: z.boolean(),
        knowledge: z.boolean(),
        handover: z.boolean(),
      })
      .optional(),
    hours: z
      .array(
        z.object({
          dayOfWeek: z.number().int().min(0).max(6),
          isOpen: z.boolean(),
          openTime: z.string(),
          closeTime: z.string(),
        }),
      )
      .optional(),
    holidays: z.array(z.string()).optional(),
    breakPeriods: z
      .array(z.object({ label: z.string(), startTime: z.string(), endTime: z.string() }))
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid business update.' });
    return;
  }
  const business = db.data.businesses.find((b) => b.id === req.auth!.businessId);
  if (!business) {
    res.status(404).json({ error: 'Business not found.' });
    return;
  }
  Object.assign(business, parsed.data, { updatedAt: new Date().toISOString() });
  db.logAudit({
    businessId: business.id,
    actorId: req.auth!.userId,
    action: 'business.updated',
    entityType: 'business',
    entityId: business.id,
  });
  res.json({ business });
});

router.post('/business/staff', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    roleTitle: z.string().min(2).max(100),
    phone: z.string().max(30).optional(),
    email: z.string().email().or(z.literal('')).optional(),
    specialties: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid staff member fields.' });
    return;
  }
  const record = {
    id: crypto.randomUUID(),
    businessId: req.auth!.businessId!,
    name: parsed.data.name,
    roleTitle: parsed.data.roleTitle,
    phone: parsed.data.phone || '',
    email: parsed.data.email || '',
    specialties: parsed.data.specialties,
    active: true,
    createdAt: new Date().toISOString(),
  };
  db.data.staff.push(record);
  db.commit();
  res.status(201).json({ staff: record });
});

router.delete('/business/staff/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const idx = db.data.staff.findIndex((s) => s.id === req.params.id && s.businessId === req.auth!.businessId);
  if (idx === -1) {
    res.status(404).json({ error: 'Staff member not found.' });
    return;
  }
  db.data.staff.splice(idx, 1);
  db.commit();
  res.json({ ok: true });
});

// ============================================================
// SERVICES (/api/services)
// ============================================================
router.get('/services', requireBusiness, (req: AuthedRequest, res: Response) => {
  const services = db.data.services.filter((s) => s.businessId === req.auth!.businessId);
  res.json({ services });
});

router.post('/services', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(140),
    category: z.string().max(60).default('General'),
    description: z.string().max(600).default(''),
    price: z.coerce.number().min(0).max(500000),
    durationMinutes: z.coerce.number().int().min(5).max(480),
    available: z.boolean().default(true),
    assignedStaffIds: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service data.' });
    return;
  }
  const now = new Date().toISOString();
  const service = {
    id: crypto.randomUUID(),
    businessId: req.auth!.businessId!,
    ...parsed.data,
    createdAt: now,
    updatedAt: now,
  };
  db.data.services.unshift(service);
  db.commit();
  res.status(201).json({ service });
});

router.patch('/services/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const service = db.data.services.find((s) => s.id === req.params.id && s.businessId === req.auth!.businessId);
  if (!service) {
    res.status(404).json({ error: 'Service not found.' });
    return;
  }
  const schema = z.object({
    name: z.string().min(2).max(140).optional(),
    category: z.string().max(60).optional(),
    description: z.string().max(600).optional(),
    price: z.coerce.number().min(0).max(500000).optional(),
    durationMinutes: z.coerce.number().int().min(5).max(480).optional(),
    available: z.boolean().optional(),
    assignedStaffIds: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid service update.' });
    return;
  }
  Object.assign(service, parsed.data, { updatedAt: new Date().toISOString() });
  db.commit();
  res.json({ service });
});

router.delete('/services/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const idx = db.data.services.findIndex((s) => s.id === req.params.id && s.businessId === req.auth!.businessId);
  if (idx === -1) {
    res.status(404).json({ error: 'Service not found.' });
    return;
  }
  db.data.services.splice(idx, 1);
  db.commit();
  res.json({ ok: true });
});

// ============================================================
// KNOWLEDGE BASE & RAG (/api/knowledge)
// ============================================================
router.get('/knowledge', requireBusiness, (req: AuthedRequest, res: Response) => {
  const documents = db.data.knowledgeDocuments.filter((d) => d.businessId === req.auth!.businessId);
  res.json({ documents });
});

router.post('/knowledge', requireBusiness, async (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    title: z.string().min(2).max(180),
    docType: z.enum(['faq', 'policy', 'service_info', 'txt', 'csv', 'pdf', 'docx']).default('faq'),
    content: z.string().min(10).max(40000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Provide a title and at least 10 characters of content.' });
    return;
  }

  const businessId = req.auth!.businessId!;
  const docId = crypto.randomUUID();
  const now = new Date().toISOString();
  const pieces = chunkText(parsed.data.content);

  // Generate optional Gemini embeddings on chunks (best effort, graceful fallback)
  for (let i = 0; i < pieces.length; i++) {
    const emb = i < 6 ? await generateEmbedding(pieces[i]) : undefined;
    db.data.knowledgeChunks.push({
      id: crypto.randomUUID(),
      businessId,
      documentId: docId,
      documentTitle: parsed.data.title.trim(),
      chunkIndex: i,
      content: pieces[i],
      embedding: emb,
      createdAt: now,
    });
  }

  const doc = {
    id: docId,
    businessId,
    title: parsed.data.title.trim(),
    docType: parsed.data.docType,
    rawContent: parsed.data.content.trim(),
    chunkCount: pieces.length,
    status: 'indexed' as const,
    createdAt: now,
    updatedAt: now,
  };
  db.data.knowledgeDocuments.unshift(doc);
  db.logAudit({
    businessId,
    actorId: req.auth!.userId,
    action: 'knowledge.added',
    entityType: 'knowledge_document',
    entityId: docId,
    metadata: { title: doc.title, chunks: pieces.length },
  });
  res.status(201).json({ document: doc });
});

router.post('/knowledge/upload', requireBusiness, upload.single('file'), async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please select a file (PDF, TXT, DOCX, or CSV).' });
      return;
    }
    const text = extractTextFromUploadedFile(req.file);
    const ext = (req.file.originalname.split('.').pop() || 'txt').toLowerCase() as
      | 'pdf'
      | 'txt'
      | 'docx'
      | 'csv';
    const title = (typeof req.body?.title === 'string' && req.body.title.trim()) || req.file.originalname;
    const businessId = req.auth!.businessId!;
    const docId = crypto.randomUUID();
    const now = new Date().toISOString();
    const pieces = chunkText(text);

    for (let i = 0; i < pieces.length; i++) {
      const emb = i < 6 ? await generateEmbedding(pieces[i]) : undefined;
      db.data.knowledgeChunks.push({
        id: crypto.randomUUID(),
        businessId,
        documentId: docId,
        documentTitle: title,
        chunkIndex: i,
        content: pieces[i],
        embedding: emb,
        createdAt: now,
      });
    }

    const doc = {
      id: docId,
      businessId,
      title,
      docType: ext,
      sourceFilename: req.file.originalname,
      rawContent: text,
      chunkCount: pieces.length,
      status: 'indexed' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.data.knowledgeDocuments.unshift(doc);
    db.commit();
    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'File upload failed.' });
  }
});

router.post('/knowledge/search', requireBusiness, async (req: AuthedRequest, res: Response) => {
  const query = String(req.body?.query || '').trim();
  if (!query) {
    res.status(400).json({ error: 'Enter a search query.' });
    return;
  }
  const embedding = await generateEmbedding(query);
  const results = db.searchKnowledge(req.auth!.businessId!, query, embedding, 5);
  res.json({ results });
});

router.delete('/knowledge/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const idx = db.data.knowledgeDocuments.findIndex(
    (d) => d.id === req.params.id && d.businessId === req.auth!.businessId,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }
  const [removed] = db.data.knowledgeDocuments.splice(idx, 1);
  db.data.knowledgeChunks = db.data.knowledgeChunks.filter((c) => c.documentId !== removed.id);
  db.commit();
  res.json({ ok: true });
});

// ============================================================
// AI RECEPTIONIST — AVA (/api/receptionist)
// ============================================================
router.post('/receptionist/chat', requireBusiness, async (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    conversationId: z.string().optional(),
    message: z.string().min(1).max(2000),
    channel: z.enum(['web_chat', 'voice', 'website']).default('web_chat'),
    preferredLanguage: z.enum(['en', 'ta', 'tanglish', 'hi']).optional(),
    customerName: z.string().max(120).optional(),
    customerPhone: z.string().max(30).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid message.' });
    return;
  }

  const businessId = req.auth!.businessId!;
  const now = new Date().toISOString();
  let conv = parsed.data.conversationId
    ? db.data.conversations.find((c) => c.id === parsed.data.conversationId && c.businessId === businessId)
    : undefined;

  if (!conv) {
    conv = {
      id: crypto.randomUUID(),
      businessId,
      customerName: parsed.data.customerName?.trim() || 'Guest Customer',
      customerPhone: parsed.data.customerPhone?.trim(),
      channel: parsed.data.channel,
      detectedLanguage: parsed.data.preferredLanguage || detectLanguage(parsed.data.message),
      status: 'ai_active',
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
    };
    db.data.conversations.unshift(conv);
  }

  // Record customer message
  const customerMsg = {
    id: crypto.randomUUID(),
    businessId,
    conversationId: conv.id,
    senderRole: 'customer' as const,
    content: parsed.data.message.trim(),
    language: parsed.data.preferredLanguage || detectLanguage(parsed.data.message),
    createdAt: now,
  };
  db.data.messages.push(customerMsg);
  conv.lastMessageAt = now;
  conv.updatedAt = now;
  conv.detectedLanguage = customerMsg.language;

  // Respect Human Handover state — pause auto-replies until resumed
  if (conv.status === 'human_required' || conv.status === 'human_active') {
    db.commit();
    res.json({
      conversation: conv,
      customerMessage: customerMsg,
      pausedForHuman: true,
      replyMessage: null,
      note: 'AI responses are paused because this conversation is handed over to human staff. Resume AI from Customer Inbox when ready.',
    });
    return;
  }

  try {
    const result = await runAvaOrchestrator({
      businessId,
      conversationId: conv.id,
      userMessage: parsed.data.message.trim(),
      preferredLanguage: parsed.data.preferredLanguage,
    });

    const aiMsg = {
      id: crypto.randomUUID(),
      businessId,
      conversationId: conv.id,
      senderRole: 'ai' as const,
      content: result.reply,
      language: result.language,
      agentUsed: result.agentUsed,
      toolCalls: result.toolCalls,
      sources: result.sources,
      mode: result.mode,
      createdAt: new Date().toISOString(),
    };
    db.data.messages.push(aiMsg);
    conv.lastMessageAt = aiMsg.createdAt;
    conv.updatedAt = aiMsg.createdAt;
    conv.detectedLanguage = result.language;
    db.commit();

    res.json({
      conversation: conv,
      customerMessage: customerMsg,
      replyMessage: aiMsg,
      toolCalls: result.toolCalls,
      sources: result.sources,
      escalated: result.escalated,
      bookingCreated: result.bookingCreated,
      leadCreated: result.leadCreated,
      mode: result.mode,
    });
  } catch (err) {
    db.commit();
    const message = err instanceof Error ? err.message : 'AI orchestrator error';
    res.status(502).json({
      error: message,
      conversation: conv,
      customerMessage: customerMsg,
    });
  }
});

// ============================================================
// VOICE AI (/api/voice — Sarvam saaras:v4 & bulbul:v4-flash, or Gemini audio fallback)
// ============================================================
router.get('/voice/status', requireBusiness, (_req: AuthedRequest, res: Response) => {
  const sarvam = isSarvamConfigured();
  const gemini = isGeminiConfigured();
  res.json({
    voiceReady: sarvam || gemini,
    sarvamConfigured: sarvam,
    activeProvider: sarvam ? 'sarvam' : gemini ? 'gemini' : 'none',
    sttModel: sarvam ? 'saaras:v4' : gemini ? 'gemini-3.5-transcribe' : 'none',
    ttsModel: sarvam ? 'bulbul:v4-flash' : gemini ? 'gemini-3.8-flash-lite-tts' : 'none',
    note: sarvam
      ? 'Live Sarvam Voice AI active (saaras:v4 & bulbul:v4-flash).'
      : gemini
      ? 'Live Voice AI active via server Gemini Audio (gemini-3.5-transcribe & gemini-3.8-flash-lite-tts). Add SARVAM_API_KEY in Settings > Secrets to switch to Sarvam.'
      : 'No voice provider configured. Add SARVAM_API_KEY or GEMINI_API_KEY in Settings > Secrets.',
  });
});

router.post('/voice/transcribe', requireBusiness, upload.single('audio'), async (req: AuthedRequest, res: Response) => {
  if (!req.file || req.file.size < 200) {
    res.status(400).json({ error: 'Audio recording appears empty. Please speak clearly and try again.' });
    return;
  }
  const langCode = typeof req.body?.languageCode === 'string' ? req.body.languageCode : 'unknown';

  try {
    if (isSarvamConfigured()) {
      const result = await transcribeWithSarvam(req.file.buffer, req.file.mimetype, langCode);
      if (!result.transcript) {
        res.status(422).json({ error: 'No clear speech detected in the recording. Please try again.' });
        return;
      }
      res.json({ ...result, provider: 'sarvam', model: 'saaras:v4' });
      return;
    }

    if (isGeminiConfigured()) {
      const result = await transcribeWithGemini(req.file.buffer, req.file.mimetype);
      if (!result.transcript) {
        res.status(422).json({ error: 'No clear speech detected in the recording. Please try again.' });
        return;
      }
      res.json({ ...result, provider: 'gemini', model: 'gemini-3.5-transcribe' });
      return;
    }

    res.status(503).json({
      error: 'Voice transcription requires SARVAM_API_KEY or GEMINI_API_KEY in Settings > Secrets.',
      configured: false,
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Transcription failed.' });
  }
});

router.post('/voice/synthesize', requireBusiness, async (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    text: z.string().min(1).max(1500),
    language: z.enum(['en', 'ta', 'tanglish', 'hi']).default('en'),
    speaker: z.string().max(40).default('simran_en_customer'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide valid text to synthesize.' });
    return;
  }

  try {
    if (isSarvamConfigured()) {
      const result = await synthesizeWithSarvam(
        parsed.data.text,
        mapLanguageToSarvamCode(parsed.data.language),
        parsed.data.speaker,
      );
      res.json({ ...result, provider: 'sarvam', model: 'bulbul:v4-flash' });
      return;
    }

    if (isGeminiConfigured()) {
      const result = await synthesizeWithGemini(parsed.data.text, parsed.data.language);
      res.json({ ...result, provider: 'gemini', model: 'gemini-3.8-flash-lite-tts' });
      return;
    }

    res.status(503).json({
      error: 'Speech synthesis requires SARVAM_API_KEY or GEMINI_API_KEY in Settings > Secrets.',
      configured: false,
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Speech synthesis failed.' });
  }
});

// ============================================================
// CUSTOMER INBOX & HUMAN HANDOVER (/api/inbox)
// ============================================================
router.get('/inbox/conversations', requireBusiness, (req: AuthedRequest, res: Response) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
  const convs = db.data.conversations
    .filter((c) => c.businessId === req.auth!.businessId)
    .filter((c) => statusFilter === 'all' || c.status === statusFilter)
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
    .map((c) => {
      const msgs = db.data.messages.filter((m) => m.conversationId === c.id);
      return {
        ...c,
        messageCount: msgs.length,
        lastMessage: msgs[msgs.length - 1]?.content || '',
      };
    });
  res.json({ conversations: convs });
});

router.get('/inbox/conversations/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const conv = db.data.conversations.find((c) => c.id === req.params.id && c.businessId === req.auth!.businessId);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const messages = db.data.messages.filter((m) => m.conversationId === conv.id);
  res.json({ conversation: conv, messages });
});

router.post('/inbox/conversations/:id/reply', requireBusiness, (req: AuthedRequest, res: Response) => {
  const conv = db.data.conversations.find((c) => c.id === req.params.id && c.businessId === req.auth!.businessId);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const content = String(req.body?.content || '').trim();
  if (!content) {
    res.status(400).json({ error: 'Reply cannot be empty.' });
    return;
  }
  const now = new Date().toISOString();
  const msg = {
    id: crypto.randomUUID(),
    businessId: req.auth!.businessId!,
    conversationId: conv.id,
    senderRole: 'staff' as const,
    content,
    language: conv.detectedLanguage,
    createdAt: now,
  };
  db.data.messages.push(msg);
  conv.status = 'human_active';
  conv.lastMessageAt = now;
  conv.updatedAt = now;
  db.commit();
  res.status(201).json({ message: msg, conversation: conv });
});

router.patch('/inbox/conversations/:id/status', requireBusiness, (req: AuthedRequest, res: Response) => {
  const conv = db.data.conversations.find((c) => c.id === req.params.id && c.businessId === req.auth!.businessId);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  const schema = z.object({
    status: z.enum(['ai_active', 'human_required', 'human_active', 'resolved']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid conversation status.' });
    return;
  }
  conv.status = parsed.data.status;
  conv.updatedAt = new Date().toISOString();
  db.commit();
  res.json({ conversation: conv });
});

// ============================================================
// LEADS (/api/leads)
// ============================================================
router.get('/leads', requireBusiness, (req: AuthedRequest, res: Response) => {
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const leads = db.data.leads
    .filter((l) => l.businessId === req.auth!.businessId)
    .filter((l) => status === 'all' || l.status === status)
    .filter(
      (l) =>
        !q ||
        l.customerName.toLowerCase().includes(q) ||
        l.enquiry.toLowerCase().includes(q) ||
        (l.interestedService || '').toLowerCase().includes(q) ||
        l.phone.includes(q),
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ leads });
});

router.post('/leads', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    customerName: z.string().min(2).max(120),
    phone: z.string().min(7).max(30),
    email: z.string().email().or(z.literal('')).optional(),
    enquiry: z.string().min(3).max(1000),
    interestedService: z.string().max(140).optional(),
    source: z.enum(['ai_receptionist', 'website', 'manual', 'whatsapp']).default('manual'),
    status: z
      .enum(['New', 'Contacted', 'Interested', 'Follow-up Required', 'Converted', 'Not Interested'])
      .default('New'),
    nextFollowupAt: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid lead details.' });
    return;
  }
  const businessId = req.auth!.businessId!;
  const scored = calculateLeadScore({
    enquiry: parsed.data.enquiry,
    interestedService: parsed.data.interestedService,
    phone: parsed.data.phone,
    email: parsed.data.email || undefined,
    status: parsed.data.status,
  });
  const now = new Date().toISOString();
  const lead = {
    id: crypto.randomUUID(),
    businessId,
    customerName: parsed.data.customerName.trim(),
    phone: parsed.data.phone.trim(),
    email: parsed.data.email || undefined,
    enquiry: parsed.data.enquiry.trim(),
    interestedService: parsed.data.interestedService,
    source: parsed.data.source,
    status: parsed.data.status,
    priorityScore: scored.score,
    scoreExplanation: scored.explanation,
    nextFollowupAt: parsed.data.nextFollowupAt,
    createdAt: now,
    updatedAt: now,
  };
  db.data.leads.unshift(lead);
  if (lead.nextFollowupAt) {
    db.data.followups.unshift({
      id: crypto.randomUUID(),
      businessId,
      leadId: lead.id,
      leadName: lead.customerName,
      title: `Follow up with ${lead.customerName} (${lead.interestedService || 'Enquiry'})`,
      dueAt: lead.nextFollowupAt,
      status: 'pending',
      createdAt: now,
    });
  }
  db.recordWorkflowExecution(businessId, 'new_lead', 'lead.created_manual', `Created lead for ${lead.customerName}`);
  db.commit();
  res.status(201).json({ lead });
});

router.patch('/leads/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const lead = db.data.leads.find((l) => l.id === req.params.id && l.businessId === req.auth!.businessId);
  if (!lead) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }
  const schema = z.object({
    status: z
      .enum(['New', 'Contacted', 'Interested', 'Follow-up Required', 'Converted', 'Not Interested'])
      .optional(),
    nextFollowupAt: z.string().optional(),
    notes: z.string().max(1000).optional(),
    interestedService: z.string().max(140).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid lead update.' });
    return;
  }
  if (parsed.data.status) lead.status = parsed.data.status as LeadStatus;
  if (parsed.data.nextFollowupAt !== undefined) lead.nextFollowupAt = parsed.data.nextFollowupAt;
  if (parsed.data.notes !== undefined) lead.notes = parsed.data.notes;
  if (parsed.data.interestedService !== undefined) lead.interestedService = parsed.data.interestedService;

  const rescored = calculateLeadScore({
    enquiry: lead.enquiry,
    interestedService: lead.interestedService,
    phone: lead.phone,
    email: lead.email,
    status: lead.status,
  });
  lead.priorityScore = rescored.score;
  lead.scoreExplanation = rescored.explanation;
  lead.updatedAt = new Date().toISOString();

  if (parsed.data.status === 'Follow-up Required' && parsed.data.nextFollowupAt) {
    db.data.followups.unshift({
      id: crypto.randomUUID(),
      businessId: req.auth!.businessId!,
      leadId: lead.id,
      leadName: lead.customerName,
      title: `Follow up with ${lead.customerName}`,
      dueAt: parsed.data.nextFollowupAt,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    db.recordWorkflowExecution(
      req.auth!.businessId!,
      'followup',
      'lead.followup_scheduled',
      `Scheduled follow-up for ${lead.customerName}`,
    );
  }
  db.commit();
  res.json({ lead });
});

router.delete('/leads/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const idx = db.data.leads.findIndex((l) => l.id === req.params.id && l.businessId === req.auth!.businessId);
  if (idx === -1) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }
  db.data.leads.splice(idx, 1);
  db.commit();
  res.json({ ok: true });
});

// ============================================================
// APPOINTMENTS (/api/appointments)
// ============================================================
router.get('/appointments', requireBusiness, (req: AuthedRequest, res: Response) => {
  const appointments = db.data.appointments
    .filter((a) => a.businessId === req.auth!.businessId)
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  res.json({ appointments });
});

router.get('/appointments/availability', requireBusiness, (req: AuthedRequest, res: Response) => {
  const dateStr = String(req.query.date || '').trim();
  const serviceId = String(req.query.serviceId || '').trim();
  const staffId = typeof req.query.staffId === 'string' && req.query.staffId ? req.query.staffId : undefined;
  const service = db.data.services.find((s) => s.id === serviceId && s.businessId === req.auth!.businessId);
  const duration = service?.durationMinutes || 45;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    res.status(400).json({ error: 'Provide date in YYYY-MM-DD format.' });
    return;
  }
  const slots = db.getAvailableSlots(req.auth!.businessId!, dateStr, duration, staffId);
  res.json({ date: dateStr, durationMinutes: duration, slots });
});

router.post('/appointments', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    serviceId: z.string().min(1),
    staffId: z.string().optional(),
    customerName: z.string().min(2).max(120),
    customerPhone: z.string().min(7).max(30),
    customerEmail: z.string().email().or(z.literal('')).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    notes: z.string().max(600).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid booking details.' });
    return;
  }

  const businessId = req.auth!.businessId!;
  const business = db.data.businesses.find((b) => b.id === businessId)!;
  const service = db.data.services.find((s) => s.id === parsed.data.serviceId && s.businessId === businessId);
  if (!service) {
    res.status(404).json({ error: 'Selected service not found.' });
    return;
  }
  const staff = parsed.data.staffId
    ? db.data.staff.find((st) => st.id === parsed.data.staffId && st.businessId === businessId)
    : db.data.staff.find((st) => st.id === service.assignedStaffIds[0] && st.businessId === businessId);

  const [y, m, d] = parsed.data.date.split('-').map(Number);
  const [hh, mm] = parsed.data.time.split(':').map(Number);
  const startIso = new Date(Date.UTC(y, m - 1, d, hh - 5, mm - 30, 0)).toISOString();
  const endIso = new Date(new Date(startIso).getTime() + service.durationMinutes * 60000).toISOString();

  const conflict = db.hasBookingConflict(businessId, staff?.id, startIso, endIso);
  if (conflict) {
    res.status(409).json({
      error: `Time slot conflicts with existing booking ${conflict.bookingRef} (${conflict.serviceName}). Please select another time.`,
    });
    return;
  }

  const now = new Date().toISOString();
  const bookingRef = db.generateBookingRef(business.name);
  const appt = {
    id: crypto.randomUUID(),
    businessId,
    serviceId: service.id,
    staffId: staff?.id,
    bookingRef,
    customerName: parsed.data.customerName.trim(),
    customerPhone: parsed.data.customerPhone.trim(),
    customerEmail: parsed.data.customerEmail || undefined,
    serviceName: service.name,
    staffName: staff?.name,
    price: service.price,
    startTime: startIso,
    endTime: endIso,
    durationMinutes: service.durationMinutes,
    status: 'Confirmed' as const,
    source: 'dashboard' as const,
    notes: parsed.data.notes,
    calendarSyncStatus: 'internal_only' as const,
    createdAt: now,
    updatedAt: now,
  };
  db.data.appointments.unshift(appt);
  db.recordWorkflowExecution(
    businessId,
    'appointment',
    'appointment.created_dashboard',
    `Created booking ${bookingRef} for ${appt.customerName}`,
  );
  db.notify(businessId, `Booking confirmed (${bookingRef})`, `${appt.customerName} — ${appt.serviceName}`, 'appointment');
  db.commit();
  res.status(201).json({ appointment: appt });
});

router.patch('/appointments/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const appt = db.data.appointments.find((a) => a.id === req.params.id && a.businessId === req.auth!.businessId);
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  const schema = z.object({
    status: z.enum(['Requested', 'Confirmed', 'Completed', 'Cancelled', 'No-show']).optional(),
    notes: z.string().max(600).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid appointment update.' });
    return;
  }
  Object.assign(appt, parsed.data, { updatedAt: new Date().toISOString() });
  db.commit();
  res.json({ appointment: appt });
});

// ============================================================
// FOLLOWUPS & WORKFLOWS (/api/followups, /api/workflows)
// ============================================================
router.get('/followups', requireBusiness, (req: AuthedRequest, res: Response) => {
  const followups = db.data.followups
    .filter((f) => f.businessId === req.auth!.businessId)
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  res.json({ followups });
});

router.patch('/followups/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const item = db.data.followups.find((f) => f.id === req.params.id && f.businessId === req.auth!.businessId);
  if (!item) {
    res.status(404).json({ error: 'Follow-up not found.' });
    return;
  }
  if (req.body?.status && ['pending', 'completed', 'cancelled'].includes(req.body.status)) {
    item.status = req.body.status;
  }
  if (typeof req.body?.outcome === 'string') item.outcome = req.body.outcome;
  db.commit();
  res.json({ followup: item });
});

router.get('/workflows', requireBusiness, (req: AuthedRequest, res: Response) => {
  const workflows = db.data.workflows.filter((w) => w.businessId === req.auth!.businessId);
  const executions = db.data.workflowExecutions
    .filter((e) => e.businessId === req.auth!.businessId)
    .slice(0, 30);
  res.json({ workflows, executions });
});

router.patch('/workflows/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const wf = db.data.workflows.find((w) => w.id === req.params.id && w.businessId === req.auth!.businessId);
  if (!wf) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  if (typeof req.body?.enabled === 'boolean') {
    wf.enabled = req.body.enabled;
    wf.updatedAt = new Date().toISOString();
    db.commit();
  }
  res.json({ workflow: wf });
});

// ============================================================
// AI CONTENT STUDIO (/api/content)
// ============================================================
router.get('/content', requireBusiness, (req: AuthedRequest, res: Response) => {
  const drafts = db.data.contentDrafts
    .filter((d) => d.businessId === req.auth!.businessId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  res.json({ drafts });
});

router.post('/content/generate', requireBusiness, async (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    contentType: z.string().min(2).max(80),
    service: z.string().min(2).max(120),
    targetAudience: z.string().min(2).max(180),
    objective: z.string().min(2).max(180),
    language: z.string().min(2).max(40).default('English'),
    platform: z.string().min(2).max(40).default('Instagram'),
    tone: z.string().min(2).max(60).default('Warm & Professional'),
    specialOffer: z.string().max(180).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete the content brief fields.' });
    return;
  }
  const business = db.data.businesses.find((b) => b.id === req.auth!.businessId)!;
  try {
    const generated = await generateMarketingContent({
      businessName: business.name,
      businessCategory: business.category,
      ...parsed.data,
    });
    res.json({ generated, meta: parsed.data });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Content generation failed.' });
  }
});

router.post('/content/drafts', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    title: z.string().min(2).max(180),
    contentType: z.string().min(2).max(80),
    platform: z.string().min(2).max(40),
    language: z.string().min(2).max(40),
    tone: z.string().min(2).max(60),
    body: z.string().min(5).max(5000),
    hashtags: z.array(z.string()).default([]),
    callToAction: z.string().max(300).default(''),
    status: z.enum(['draft', 'ready', 'archived']).default('draft'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid draft payload.' });
    return;
  }
  const now = new Date().toISOString();
  const draft = {
    id: crypto.randomUUID(),
    businessId: req.auth!.businessId!,
    ...parsed.data,
    createdAt: now,
    updatedAt: now,
  };
  db.data.contentDrafts.unshift(draft);
  db.commit();
  res.status(201).json({ draft });
});

router.delete('/content/drafts/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const idx = db.data.contentDrafts.findIndex(
    (d) => d.id === req.params.id && d.businessId === req.auth!.businessId,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Draft not found.' });
    return;
  }
  db.data.contentDrafts.splice(idx, 1);
  db.commit();
  res.json({ ok: true });
});

// ============================================================
// ANALYTICS (/api/analytics)
// ============================================================
router.get('/analytics', requireBusiness, (req: AuthedRequest, res: Response) => {
  const rangeDays = Math.min(365, Math.max(7, Number(req.query.days) || 30));
  const data = db.getBusinessMetrics(req.auth!.businessId!, rangeDays);
  res.json(data);
});

// ============================================================
// ROI CALCULATOR (/api/roi)
// ============================================================
router.get('/roi/scenarios', requireBusiness, (req: AuthedRequest, res: Response) => {
  const scenarios = db.data.roiScenarios.filter((s) => s.businessId === req.auth!.businessId);
  res.json({ scenarios });
});

router.post('/roi/scenarios', requireBusiness, (req: AuthedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    inputs: z.object({
      dailyEnquiries: z.coerce.number().min(1).max(10000),
      avgResponseMinutes: z.coerce.number().min(1).max(120),
      missedPerWeek: z.coerce.number().min(0).max(1000),
      avgCustomerValue: z.coerce.number().min(10).max(1000000),
      conversionRatePct: z.coerce.number().min(1).max(100),
      employeeHourlyCost: z.coerce.number().min(10).max(10000),
      monthlyOperationalCost: z.coerce.number().min(0).max(500000),
      automationSharePct: z.coerce.number().min(10).max(85).optional(),
      recoveryRatePct: z.coerce.number().min(10).max(75).optional(),
    }),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ROI inputs.' });
    return;
  }
  const outputs = calculateRoi(parsed.data.inputs);
  const scenario = {
    id: crypto.randomUUID(),
    businessId: req.auth!.businessId!,
    name: parsed.data.name.trim(),
    inputs: parsed.data.inputs,
    outputs,
    createdAt: new Date().toISOString(),
  };
  db.data.roiScenarios.unshift(scenario);
  db.commit();
  res.status(201).json({ scenario });
});

router.delete('/roi/scenarios/:id', requireBusiness, (req: AuthedRequest, res: Response) => {
  const idx = db.data.roiScenarios.findIndex(
    (s) => s.id === req.params.id && s.businessId === req.auth!.businessId,
  );
  if (idx === -1) {
    res.status(404).json({ error: 'Scenario not found.' });
    return;
  }
  db.data.roiScenarios.splice(idx, 1);
  db.commit();
  res.json({ ok: true });
});

// ============================================================
// INTEGRATIONS & NOTIFICATIONS (/api/integrations, /api/notifications)
// ============================================================
router.get('/integrations', requireBusiness, (req: AuthedRequest, res: Response) => {
  res.json({
    providers: getProviderStatuses(),
    auditLogs: db.data.auditLogs.filter((l) => l.businessId === req.auth!.businessId).slice(0, 15),
  });
});

router.get('/notifications', requireBusiness, (req: AuthedRequest, res: Response) => {
  const notifications = db.data.notifications
    .filter((n) => n.businessId === req.auth!.businessId)
    .slice(0, 30);
  res.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
});

router.post('/notifications/mark-read', requireBusiness, (req: AuthedRequest, res: Response) => {
  db.data.notifications
    .filter((n) => n.businessId === req.auth!.businessId)
    .forEach((n) => {
      n.isRead = true;
    });
  db.commit();
  res.json({ ok: true });
});

export { router as apiRouter };
export type { SupportedLanguage };
