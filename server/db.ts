import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { hashPassword } from './auth.ts';
import type {
  AppointmentRecord,
  BusinessHour,
  BusinessRecord,
  DatabaseState,
  KnowledgeChunkRecord,
  LeadRecord,
  LeadStatus,
  RoiInputs,
  RoiOutputs,
  SourceCitation,
  WorkflowRecord,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'apexscale-db.json');

export const DEMO_BUSINESS_ID = '22222222-2222-4222-8222-222222222222';
export const DEMO_OWNER_ID = '11111111-1111-4111-8111-111111111111';
export const DEMO_STAFF_USER_ID = '11111111-1111-4111-8111-111111111112';

function makeDefaultHours(): BusinessHour[] {
  return [
    { dayOfWeek: 0, isOpen: false, openTime: '10:00', closeTime: '18:00' },
    { dayOfWeek: 1, isOpen: true, openTime: '09:30', closeTime: '20:30' },
    { dayOfWeek: 2, isOpen: true, openTime: '09:30', closeTime: '20:30' },
    { dayOfWeek: 3, isOpen: true, openTime: '09:30', closeTime: '20:30' },
    { dayOfWeek: 4, isOpen: true, openTime: '09:30', closeTime: '20:30' },
    { dayOfWeek: 5, isOpen: true, openTime: '09:30', closeTime: '21:00' },
    { dayOfWeek: 6, isOpen: true, openTime: '09:00', closeTime: '21:00' },
  ];
}

export function chunkText(text: string, maxChars = 480, overlap = 80): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const paragraphs = cleaned.split(/\n\n+/);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if ((current + '\n\n' + para).trim().length <= maxChars) {
      current = current ? `${current}\n\n${para}` : para;
    } else {
      if (current) chunks.push(current.trim());
      if (para.length <= maxChars) {
        current = para;
      } else {
        for (let i = 0; i < para.length; i += maxChars - overlap) {
          const slice = para.slice(i, i + maxChars).trim();
          if (slice) chunks.push(slice);
        }
        current = '';
      }
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export function makeDefaultWorkflows(businessId: string): WorkflowRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: crypto.randomUUID(),
      businessId,
      name: 'New Lead Capture & Alert',
      workflowType: 'new_lead',
      triggerDescription: 'Customer shares an enquiry or service interest with Ava',
      conditions: 'Valid customer name or contact detail provided',
      actionDescription: 'Create scored lead, assign status New, and notify business owner',
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      businessId,
      name: 'Appointment Confirmation Flow',
      workflowType: 'appointment',
      triggerDescription: 'Customer confirms a checked available slot',
      conditions: 'No overlapping staff appointment in database',
      actionDescription: 'Create booking reference, log internal confirmation, and notify staff',
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      businessId,
      name: 'Follow-up Reminder Scheduling',
      workflowType: 'followup',
      triggerDescription: 'Lead status changes to Follow-up Required or Interested',
      conditions: 'Next follow-up timestamp scheduled',
      actionDescription: 'Queue follow-up reminder and surface inside dashboard queue',
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      businessId,
      name: 'Human Staff Handover',
      workflowType: 'human_handover',
      triggerDescription: 'Customer asks for a human or Ava lacks verified business knowledge',
      conditions: 'Conversation status transitions to human_required',
      actionDescription: 'Pause AI auto-reply, preserve full transcript, alert staff in Inbox',
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function calculateLeadScore(input: {
  enquiry: string;
  interestedService?: string;
  phone?: string;
  email?: string;
  status: LeadStatus;
}): { score: number; explanation: string } {
  let score = 25;
  const reasons: string[] = ['Base enquiry score (+25)'];
  const text = `${input.enquiry} ${input.interestedService || ''}`.toLowerCase();

  if (/\b(book|appointment|slot|today|tomorrow|naalaiku|innaiku|evening|morning|available|price|rate|bridal|keratin)\b/.test(text)) {
    score += 25;
    reasons.push('High-intent booking/pricing signal (+25)');
  } else if (/\b(facial|haircut|spa|package|offer|details|consult)\b/.test(text)) {
    score += 15;
    reasons.push('Specific service intent (+15)');
  }

  if (input.interestedService) {
    if (/bridal|keratin|smoothen|color/i.test(input.interestedService)) {
      score += 20;
      reasons.push('High-value treatment interest (+20)');
    } else {
      score += 10;
      reasons.push('Named service selected (+10)');
    }
  }

  if (input.phone && input.phone.trim().length >= 8) {
    score += 15;
    reasons.push('Direct phone number captured (+15)');
  }
  if (input.email && input.email.includes('@')) {
    score += 5;
    reasons.push('Email address provided (+5)');
  }

  if (input.status === 'Interested') {
    score += 10;
    reasons.push('Marked Interested (+10)');
  } else if (input.status === 'Follow-up Required') {
    score += 5;
    reasons.push('Needs active follow-up (+5)');
  } else if (input.status === 'Converted') {
    score = 100;
    reasons.length = 0;
    reasons.push('Converted customer (100)');
  } else if (input.status === 'Not Interested') {
    score = Math.min(score, 15);
    reasons.push('Capped for Not Interested status');
  }

  const finalScore = Math.max(0, Math.min(100, score));
  return {
    score: finalScore,
    explanation: `Heuristic priority estimate (not a predictive ML score): ${reasons.join('; ')}.`,
  };
}

export function calculateRoi(inputs: RoiInputs): RoiOutputs {
  const automationShare = Math.min(0.85, Math.max(0.1, (inputs.automationSharePct ?? 60) / 100));
  const recoveryRate = Math.min(0.75, Math.max(0.1, (inputs.recoveryRatePct ?? 35) / 100));
  const monthlyEnquiries = inputs.dailyEnquiries * 30;
  const minutesHandledPerEnquiry = Math.min(inputs.avgResponseMinutes, 8);
  const hoursSavedMonthly = Number(
    ((monthlyEnquiries * automationShare * minutesHandledPerEnquiry) / 60).toFixed(1),
  );
  const operationalSavingsMonthly = Math.round(hoursSavedMonthly * inputs.employeeHourlyCost);
  const missedMonthly = (inputs.missedPerWeek / 7) * 30;
  const missedLeadsRecoveredMonthly = Number((missedMonthly * recoveryRate).toFixed(1));
  const potentialConversions = missedLeadsRecoveredMonthly * (inputs.conversionRatePct / 100);
  const potentialAdditionalRevenueMonthly = Math.round(potentialConversions * inputs.avgCustomerValue);
  const grossMonthlyBenefit = operationalSavingsMonthly + potentialAdditionalRevenueMonthly;
  const netMonthlyBenefit = Math.round(grossMonthlyBenefit - inputs.monthlyOperationalCost);
  const yearlyBenefit = netMonthlyBenefit * 12;
  const roiMultiple =
    inputs.monthlyOperationalCost > 0
      ? Number((grossMonthlyBenefit / inputs.monthlyOperationalCost).toFixed(1))
      : 0;

  return {
    hoursSavedMonthly,
    operationalSavingsMonthly,
    missedLeadsRecoveredMonthly,
    potentialAdditionalRevenueMonthly,
    netMonthlyBenefit,
    yearlyBenefit,
    roiMultiple,
    formulas: [
      {
        label: 'Monthly Hours Saved',
        formula: `(${inputs.dailyEnquiries} enquiries/day × 30 × ${Math.round(automationShare * 100)}% automated × ${minutesHandledPerEnquiry} min) ÷ 60`,
        value: `${hoursSavedMonthly} hrs`,
      },
      {
        label: 'Operational Cost Savings',
        formula: `${hoursSavedMonthly} hrs × ₹${inputs.employeeHourlyCost}/hr`,
        value: `₹${operationalSavingsMonthly.toLocaleString('en-IN')}`,
      },
      {
        label: 'Missed Enquiries Recovered',
        formula: `(${inputs.missedPerWeek}/wk × 30 ÷ 7) × ${Math.round(recoveryRate * 100)}% recovery`,
        value: `${missedLeadsRecoveredMonthly} enquiries`,
      },
      {
        label: 'Potential Additional Revenue',
        formula: `${missedLeadsRecoveredMonthly} recovered × ${inputs.conversionRatePct}% conv. × ₹${inputs.avgCustomerValue.toLocaleString('en-IN')}`,
        value: `₹${potentialAdditionalRevenueMonthly.toLocaleString('en-IN')}`,
      },
      {
        label: 'Net Monthly Benefit',
        formula: `Savings + Potential Revenue − ₹${inputs.monthlyOperationalCost.toLocaleString('en-IN')} platform cost`,
        value: `₹${netMonthlyBenefit.toLocaleString('en-IN')}`,
      },
    ],
  };
}

function isoOffset(daysFromNow: number, hourIST: number, minuteIST = 0): string {
  // Construct date in Asia/Kolkata (+05:30)
  const now = new Date();
  const istNow = new Date(now.getTime() + 5.5 * 3600 * 1000);
  const target = new Date(
    Date.UTC(
      istNow.getUTCFullYear(),
      istNow.getUTCMonth(),
      istNow.getUTCDate() + daysFromNow,
      hourIST - 5,
      minuteIST - 30,
      0,
      0,
    ),
  );
  return target.toISOString();
}

function daysAgo(days: number, hour = 11): string {
  return isoOffset(-days, hour, 0);
}

function createInitialSeedState(): DatabaseState {
  const now = new Date().toISOString();
  const demoDoc1Id = '55555555-5555-4555-8555-555555555501';
  const demoDoc2Id = '55555555-5555-4555-8555-555555555502';
  const demoDoc3Id = '55555555-5555-4555-8555-555555555503';

  const doc1Text = `Glow Studio Cancellation & Rescheduling Policy:
Appointments can be rescheduled free of charge up to 4 hours before the scheduled start time. Cancellations made within 2 hours of the appointment may forfeit a ₹250 bridal or keratin deposit. Please arrive 10 minutes prior to your slot. Late arrivals beyond 15 minutes may be shortened or shifted to the next available stylist slot.

Parking & Location Policy:
Glow Studio is located at 42 Khader Nawaz Khan Road, Nungambakkam, Chennai 600006, opposite the corner café. Complimentary valet parking is available for all confirmed studio guests. Wheelchair-accessible ground-floor seating is available on request.`;

  const doc2Text = `Frequently Asked Questions — Glow Studio Chennai:
Q: Do you offer bridal makeup trials?
A: Yes! Our Bridal Consultation & Trial is ₹2,500 for 90 minutes with Divya Lakshmi. It includes saree draping guidance, hair styling preview, and HD makeup trial. The trial fee is adjusted into the full bridal package if booked within 14 days.

Q: Is your Keratin Smooth Therapy formaldehyde-free?
A: Yes, we use a 100% formaldehyde-free botanical keratin formula safe for colored hair. Results last 3 to 4 months with sulfate-free home care. Price is ₹4,900 and duration is 150 minutes.

Q: Do you speak Tamil?
A: Yes, all our stylists and front-desk team speak fluent Tamil and English. You can also book in Tamil, English, Tanglish, or Hindi through Ava.

Q: What payment methods do you accept?
A: We accept UPI (GPay, PhonePe), credit/debit cards, and cash at the studio reception.`;

  const doc3Text = `Bridal & Festive Packages Guide:
Pre-Bridal Glow Package (₹8,500): Includes Radiance Gold Facial, Botanical Hair Spa, Express Gel Manicure, and threading/waxing session spread across 2 visits.
Muhurtham Bridal Makeup (₹18,000): Full South Indian bridal HD makeup, hairstyling with fresh flower setting, and silk saree draping. Requires ₹3,000 advance deposit to lock the date.`;

  const knowledgeChunks: KnowledgeChunkRecord[] = [];
  const rawDocs = [
    { id: demoDoc1Id, title: 'Studio Policies & Location', docType: 'policy' as const, content: doc1Text },
    { id: demoDoc2Id, title: 'Glow Studio FAQ', docType: 'faq' as const, content: doc2Text },
    { id: demoDoc3Id, title: 'Bridal & Festive Packages', docType: 'service_info' as const, content: doc3Text },
  ];

  const knowledgeDocuments = rawDocs.map((d) => {
    const pieces = chunkText(d.content);
    pieces.forEach((p, idx) => {
      knowledgeChunks.push({
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        documentId: d.id,
        documentTitle: d.title,
        chunkIndex: idx,
        content: p,
        createdAt: now,
      });
    });
    return {
      id: d.id,
      businessId: DEMO_BUSINESS_ID,
      title: d.title,
      docType: d.docType,
      rawContent: d.content,
      chunkCount: pieces.length,
      status: 'indexed' as const,
      createdAt: daysAgo(12),
      updatedAt: daysAgo(3),
    };
  });

  const business: BusinessRecord = {
    id: DEMO_BUSINESS_ID,
    ownerId: DEMO_OWNER_ID,
    name: 'Glow Studio',
    category: 'salon',
    description: 'Modern hair, skin, and South Indian bridal studio in Nungambakkam, Chennai.',
    address: '42 Khader Nawaz Khan Road, Nungambakkam, Chennai 600006',
    phone: '+91 44 4852 9910',
    email: 'hello@glowstudio.in',
    timezone: 'Asia/Kolkata',
    currency: 'INR',
    preferredLanguage: 'en',
    onboardingCompleted: true,
    aiReceptionistName: 'Ava',
    aiGreeting:
      'Vanakkam! Welcome to Glow Studio Chennai. I am Ava, your AI receptionist. Ask me about services, pricing, policies, or book an appointment in Tamil, English, Tanglish, or Hindi.',
    aiTone: 'warm_professional',
    aiVoice: 'meera',
    aiCapabilities: {
      booking: true,
      leads: true,
      knowledge: true,
      handover: true,
    },
    hours: makeDefaultHours(),
    holidays: ['2027-01-14', '2027-01-15'],
    breakPeriods: [{ label: 'Lunch Break', startTime: '13:30', endTime: '14:15' }],
    createdAt: daysAgo(30),
    updatedAt: now,
  };

  const conv1Id = '66666666-6666-4666-8666-666666666601';
  const conv2Id = '66666666-6666-4666-8666-666666666602';
  const conv3Id = '66666666-6666-4666-8666-666666666603';

  const lead1Score = calculateLeadScore({
    enquiry: 'Naalaiku evening Keratin treatment price & slot venum',
    interestedService: 'Keratin Smooth Therapy',
    phone: '+91 98409 44120',
    status: 'Interested',
  });
  const lead2Score = calculateLeadScore({
    enquiry: 'Bridal makeup trial booking for next Saturday',
    interestedService: 'Bridal Consultation & Trial',
    phone: '+91 98402 88311',
    email: 'anjali.m@gmail.com',
    status: 'Follow-up Required',
  });
  const lead3Score = calculateLeadScore({
    enquiry: 'Haircut and blowdry booking completed via Ava',
    interestedService: 'Precision Haircut & Blowdry',
    phone: '+91 97890 12044',
    status: 'Converted',
  });
  const lead4Score = calculateLeadScore({
    enquiry: 'Asking about botanical hair spa availability this week',
    interestedService: 'Botanical Hair Spa',
    phone: '+91 98841 66702',
    status: 'New',
  });
  const lead5Score = calculateLeadScore({
    enquiry: 'Wants Pre-Bridal Glow Package details in Tamil',
    interestedService: 'Radiance Gold Facial',
    phone: '+91 99401 30129',
    status: 'Contacted',
  });

  const sampleRoiInputs: RoiInputs = {
    dailyEnquiries: 35,
    avgResponseMinutes: 12,
    missedPerWeek: 18,
    avgCustomerValue: 1650,
    conversionRatePct: 35,
    employeeHourlyCost: 180,
    monthlyOperationalCost: 2499,
    automationSharePct: 60,
    recoveryRatePct: 35,
  };

  return {
    profiles: [
      {
        id: DEMO_OWNER_ID,
        email: 'owner@glowstudio.in',
        passwordHash: hashPassword('GlowStudioDemo!2026'),
        fullName: 'Priya Narayanan',
        phone: '+91 98401 55210',
        role: 'owner',
        preferredLanguage: 'en',
        createdAt: daysAgo(30),
        updatedAt: now,
      },
      {
        id: DEMO_STAFF_USER_ID,
        email: 'staff@glowstudio.in',
        passwordHash: hashPassword('GlowStaffDemo!2026'),
        fullName: 'Divya Lakshmi',
        phone: '+91 98401 11221',
        role: 'staff',
        preferredLanguage: 'ta',
        createdAt: daysAgo(25),
        updatedAt: now,
      },
    ],
    businesses: [business],
    businessMembers: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        profileId: DEMO_OWNER_ID,
        role: 'owner',
        active: true,
        createdAt: daysAgo(30),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        profileId: DEMO_STAFF_USER_ID,
        role: 'staff',
        active: true,
        createdAt: daysAgo(25),
      },
    ],
    staff: [
      {
        id: '33333333-3333-4333-8333-333333333301',
        businessId: DEMO_BUSINESS_ID,
        name: 'Karthik Rajan',
        roleTitle: 'Senior Hair Stylist',
        phone: '+91 98401 11220',
        email: 'karthik@glowstudio.in',
        specialties: ['Haircut', 'Keratin', 'Coloring'],
        active: true,
        createdAt: daysAgo(30),
      },
      {
        id: '33333333-3333-4333-8333-333333333302',
        businessId: DEMO_BUSINESS_ID,
        name: 'Divya Lakshmi',
        roleTitle: 'Bridal & Skin Specialist',
        phone: '+91 98401 11221',
        email: 'divya@glowstudio.in',
        specialties: ['Bridal', 'Facial', 'Cleanup'],
        active: true,
        createdAt: daysAgo(30),
      },
      {
        id: '33333333-3333-4333-8333-333333333303',
        businessId: DEMO_BUSINESS_ID,
        name: 'Meera Krishnan',
        roleTitle: 'Hair Spa & Texture Artist',
        phone: '+91 98401 11222',
        email: 'meera@glowstudio.in',
        specialties: ['Hair Spa', 'Smoothening', 'Nails'],
        active: true,
        createdAt: daysAgo(30),
      },
    ],
    services: [
      {
        id: '44444444-4444-4444-8444-444444444401',
        businessId: DEMO_BUSINESS_ID,
        name: 'Precision Haircut & Blowdry',
        category: 'Hair',
        description: 'Consultation, tailored haircut, relaxing wash, and blowdry finish.',
        price: 750,
        durationMinutes: 45,
        available: true,
        assignedStaffIds: ['33333333-3333-4333-8333-333333333301', '33333333-3333-4333-8333-333333333303'],
        createdAt: daysAgo(30),
        updatedAt: daysAgo(5),
      },
      {
        id: '44444444-4444-4444-8444-444444444402',
        businessId: DEMO_BUSINESS_ID,
        name: 'Botanical Hair Spa',
        category: 'Hair',
        description: 'Deep scalp massage with organic argan and hibiscus nourishing mask.',
        price: 1400,
        durationMinutes: 60,
        available: true,
        assignedStaffIds: ['33333333-3333-4333-8333-333333333303'],
        createdAt: daysAgo(30),
        updatedAt: daysAgo(5),
      },
      {
        id: '44444444-4444-4444-8444-444444444403',
        businessId: DEMO_BUSINESS_ID,
        name: 'Radiance Gold Facial',
        category: 'Skin',
        description: 'Brightening 60-minute facial for instant event glow and hydration.',
        price: 1850,
        durationMinutes: 60,
        available: true,
        assignedStaffIds: ['33333333-3333-4333-8333-333333333302'],
        createdAt: daysAgo(30),
        updatedAt: daysAgo(5),
      },
      {
        id: '44444444-4444-4444-8444-444444444404',
        businessId: DEMO_BUSINESS_ID,
        name: 'Keratin Smooth Therapy',
        category: 'Hair',
        description: 'Formaldehyde-free frizz control treatment lasting up to 4 months.',
        price: 4900,
        durationMinutes: 150,
        available: true,
        assignedStaffIds: ['33333333-3333-4333-8333-333333333301'],
        createdAt: daysAgo(30),
        updatedAt: daysAgo(5),
      },
      {
        id: '44444444-4444-4444-8444-444444444405',
        businessId: DEMO_BUSINESS_ID,
        name: 'Bridal Consultation & Trial',
        category: 'Bridal',
        description: 'Complete look planning, saree draping consultation, and HD makeup trial.',
        price: 2500,
        durationMinutes: 90,
        available: true,
        assignedStaffIds: ['33333333-3333-4333-8333-333333333302'],
        createdAt: daysAgo(30),
        updatedAt: daysAgo(5),
      },
      {
        id: '44444444-4444-4444-8444-444444444406',
        businessId: DEMO_BUSINESS_ID,
        name: 'Express Gel Manicure',
        category: 'Nails',
        description: 'Nail shaping, cuticle care, and chip-resistant gel polish finish.',
        price: 900,
        durationMinutes: 45,
        available: true,
        assignedStaffIds: ['33333333-3333-4333-8333-333333333303'],
        createdAt: daysAgo(30),
        updatedAt: daysAgo(5),
      },
    ],
    knowledgeDocuments,
    knowledgeChunks,
    customers: [
      {
        id: '77777777-7777-4777-8777-777777777701',
        businessId: DEMO_BUSINESS_ID,
        name: 'Kavya Subramanian',
        phone: '+91 98409 44120',
        email: 'kavya.s@example.com',
        preferredLanguage: 'tanglish',
        consentMarketing: true,
        createdAt: daysAgo(6),
        updatedAt: daysAgo(1),
      },
      {
        id: '77777777-7777-4777-8777-777777777702',
        businessId: DEMO_BUSINESS_ID,
        name: 'Anjali Menon',
        phone: '+91 98402 88311',
        email: 'anjali.m@gmail.com',
        preferredLanguage: 'en',
        consentMarketing: true,
        createdAt: daysAgo(4),
        updatedAt: daysAgo(1),
      },
      {
        id: '77777777-7777-4777-8777-777777777703',
        businessId: DEMO_BUSINESS_ID,
        name: 'Arun Prakash',
        phone: '+91 97890 12044',
        preferredLanguage: 'en',
        consentMarketing: false,
        createdAt: daysAgo(2),
        updatedAt: daysAgo(2),
      },
    ],
    conversations: [
      {
        id: conv1Id,
        businessId: DEMO_BUSINESS_ID,
        customerId: '77777777-7777-4777-8777-777777777701',
        customerName: 'Kavya Subramanian',
        customerPhone: '+91 98409 44120',
        channel: 'web_chat',
        detectedLanguage: 'tanglish',
        status: 'ai_active',
        summary: 'Enquired about Keratin Smooth Therapy pricing and formaldehyde-free safety.',
        lastMessageAt: daysAgo(0, 10),
        createdAt: daysAgo(1, 16),
        updatedAt: daysAgo(0, 10),
      },
      {
        id: conv2Id,
        businessId: DEMO_BUSINESS_ID,
        customerId: '77777777-7777-4777-8777-777777777702',
        customerName: 'Anjali Menon',
        customerPhone: '+91 98402 88311',
        channel: 'web_chat',
        detectedLanguage: 'en',
        status: 'human_required',
        summary: 'Requested custom Muhurtham bridal pricing for 6 bridesmaids — escalated to Divya.',
        lastMessageAt: daysAgo(0, 9),
        createdAt: daysAgo(1, 14),
        updatedAt: daysAgo(0, 9),
      },
      {
        id: conv3Id,
        businessId: DEMO_BUSINESS_ID,
        customerId: '77777777-7777-4777-8777-777777777703',
        customerName: 'Arun Prakash',
        customerPhone: '+91 97890 12044',
        channel: 'voice',
        detectedLanguage: 'ta',
        status: 'resolved',
        summary: 'Booked Precision Haircut & Blowdry with Karthik Rajan.',
        lastMessageAt: daysAgo(1, 18),
        createdAt: daysAgo(1, 18),
        updatedAt: daysAgo(1, 18),
      },
    ],
    messages: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        conversationId: conv1Id,
        senderRole: 'customer',
        content: 'Hi Ava, Keratin treatment rate enna? Safe ah irukkuma?',
        language: 'tanglish',
        createdAt: daysAgo(0, 10),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        conversationId: conv1Id,
        senderRole: 'ai',
        content:
          'Vanakkam Kavya! Glow Studio-la Keratin Smooth Therapy ₹4,900 (150 minutes). Adhu 100% formaldehyde-free botanical formula — colored hair-kum romba safe, 3 to 4 months last aagum. Tomorrow slot check pannattuma?',
        language: 'tanglish',
        agentUsed: 'Business Knowledge Agent',
        sources: [
          {
            documentId: demoDoc2Id,
            title: 'Glow Studio FAQ',
            snippet: '100% formaldehyde-free botanical keratin formula safe for colored hair. Price is ₹4,900 and duration is 150 minutes.',
            score: 0.94,
          },
        ],
        createdAt: daysAgo(0, 10),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        conversationId: conv2Id,
        senderRole: 'customer',
        content: 'Can I get a custom group discount for Muhurtham bridal makeup plus 6 bridesmaids on December 28?',
        language: 'en',
        createdAt: daysAgo(0, 9),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        conversationId: conv2Id,
        senderRole: 'ai',
        content:
          'Our standard Muhurtham Bridal Makeup is ₹18,000 (₹3,000 advance deposit). For custom bridesmaid group discounts, I do not have a verified rate sheet — I have handed this chat over to our Bridal Specialist Divya Lakshmi so she can confirm directly with you.',
        language: 'en',
        agentUsed: 'Receptionist Agent → Handover',
        toolCalls: [
          {
            name: 'transfer_to_human',
            args: { reason: 'Custom group bridal discount quote requested' },
            resultSummary: 'Conversation escalated to human_required',
            success: true,
          },
        ],
        createdAt: daysAgo(0, 9),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        conversationId: conv3Id,
        senderRole: 'customer',
        content: 'வணக்கம், நாளை மாலை ஹேர்கட் அப்பாயிண்ட்மென்ட் வேண்டும்.',
        language: 'ta',
        createdAt: daysAgo(1, 18),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        conversationId: conv3Id,
        senderRole: 'ai',
        content: 'உங்கள் Precision Haircut & Blowdry முன்பதிவு உறுதி செய்யப்பட்டது! Ref: GS-1042.',
        language: 'ta',
        agentUsed: 'Workflow Agent',
        createdAt: daysAgo(1, 18),
      },
    ],
    leads: [
      {
        id: '88888888-8888-4888-8888-888888888801',
        businessId: DEMO_BUSINESS_ID,
        customerId: '77777777-7777-4777-8777-777777777701',
        conversationId: conv1Id,
        customerName: 'Kavya Subramanian',
        phone: '+91 98409 44120',
        enquiry: 'Naalaiku evening Keratin treatment price & slot venum',
        interestedService: 'Keratin Smooth Therapy',
        source: 'ai_receptionist',
        status: 'Interested',
        priorityScore: lead1Score.score,
        scoreExplanation: lead1Score.explanation,
        nextFollowupAt: isoOffset(1, 11),
        createdAt: daysAgo(1),
        updatedAt: now,
      },
      {
        id: '88888888-8888-4888-8888-888888888802',
        businessId: DEMO_BUSINESS_ID,
        customerId: '77777777-7777-4777-8777-777777777702',
        conversationId: conv2Id,
        customerName: 'Anjali Menon',
        phone: '+91 98402 88311',
        email: 'anjali.m@gmail.com',
        enquiry: 'Bridal makeup trial booking for next Saturday + 6 bridesmaids',
        interestedService: 'Bridal Consultation & Trial',
        source: 'ai_receptionist',
        status: 'Follow-up Required',
        priorityScore: lead2Score.score,
        scoreExplanation: lead2Score.explanation,
        nextFollowupAt: isoOffset(0, 16),
        createdAt: daysAgo(2),
        updatedAt: now,
      },
      {
        id: '88888888-8888-4888-8888-888888888803',
        businessId: DEMO_BUSINESS_ID,
        customerId: '77777777-7777-4777-8777-777777777703',
        conversationId: conv3Id,
        customerName: 'Arun Prakash',
        phone: '+91 97890 12044',
        enquiry: 'Haircut and blowdry booking completed via Ava',
        interestedService: 'Precision Haircut & Blowdry',
        source: 'ai_receptionist',
        status: 'Converted',
        priorityScore: lead3Score.score,
        scoreExplanation: lead3Score.explanation,
        createdAt: daysAgo(3),
        updatedAt: daysAgo(1),
      },
      {
        id: '88888888-8888-4888-8888-888888888804',
        businessId: DEMO_BUSINESS_ID,
        customerName: 'Nithya Ramesh',
        phone: '+91 98841 66702',
        enquiry: 'Asking about botanical hair spa availability this week',
        interestedService: 'Botanical Hair Spa',
        source: 'website',
        status: 'New',
        priorityScore: lead4Score.score,
        scoreExplanation: lead4Score.explanation,
        nextFollowupAt: isoOffset(1, 14),
        createdAt: daysAgo(0),
        updatedAt: now,
      },
      {
        id: '88888888-8888-4888-8888-888888888805',
        businessId: DEMO_BUSINESS_ID,
        customerName: 'Shruti Venkatesh',
        phone: '+91 99401 30129',
        enquiry: 'Wants Pre-Bridal Glow Package details in Tamil',
        interestedService: 'Radiance Gold Facial',
        source: 'manual',
        status: 'Contacted',
        priorityScore: lead5Score.score,
        scoreExplanation: lead5Score.explanation,
        nextFollowupAt: isoOffset(2, 12),
        createdAt: daysAgo(5),
        updatedAt: daysAgo(2),
      },
    ],
    appointments: [
      {
        id: '99999999-9999-4999-8999-999999999901',
        businessId: DEMO_BUSINESS_ID,
        serviceId: '44444444-4444-4444-8444-444444444401',
        staffId: '33333333-3333-4333-8333-333333333301',
        bookingRef: 'GS-1042',
        customerName: 'Arun Prakash',
        customerPhone: '+91 97890 12044',
        serviceName: 'Precision Haircut & Blowdry',
        staffName: 'Karthik Rajan',
        price: 750,
        startTime: isoOffset(0, 11, 0),
        endTime: isoOffset(0, 11, 45),
        durationMinutes: 45,
        status: 'Confirmed',
        source: 'ai_receptionist',
        calendarSyncStatus: 'internal_only',
        createdAt: daysAgo(1),
        updatedAt: daysAgo(1),
      },
      {
        id: '99999999-9999-4999-8999-999999999902',
        businessId: DEMO_BUSINESS_ID,
        serviceId: '44444444-4444-4444-8444-444444444402',
        staffId: '33333333-3333-4333-8333-333333333303',
        bookingRef: 'GS-1043',
        customerName: 'Lakshmi Priya',
        customerPhone: '+91 98405 71234',
        serviceName: 'Botanical Hair Spa',
        staffName: 'Meera Krishnan',
        price: 1400,
        startTime: isoOffset(0, 15, 0),
        endTime: isoOffset(0, 16, 0),
        durationMinutes: 60,
        status: 'Confirmed',
        source: 'dashboard',
        calendarSyncStatus: 'internal_only',
        createdAt: daysAgo(2),
        updatedAt: daysAgo(2),
      },
      {
        id: '99999999-9999-4999-8999-999999999903',
        businessId: DEMO_BUSINESS_ID,
        serviceId: '44444444-4444-4444-8444-444444444405',
        staffId: '33333333-3333-4333-8333-333333333302',
        bookingRef: 'GS-1044',
        customerName: 'Anjali Menon',
        customerPhone: '+91 98402 88311',
        customerEmail: 'anjali.m@gmail.com',
        serviceName: 'Bridal Consultation & Trial',
        staffName: 'Divya Lakshmi',
        price: 2500,
        startTime: isoOffset(1, 10, 30),
        endTime: isoOffset(1, 12, 0),
        durationMinutes: 90,
        status: 'Requested',
        source: 'website',
        calendarSyncStatus: 'internal_only',
        createdAt: daysAgo(1),
        updatedAt: daysAgo(1),
      },
      {
        id: '99999999-9999-4999-8999-999999999904',
        businessId: DEMO_BUSINESS_ID,
        serviceId: '44444444-4444-4444-8444-444444444403',
        staffId: '33333333-3333-4333-8333-333333333302',
        bookingRef: 'GS-1039',
        customerName: 'Deepika Natarajan',
        customerPhone: '+91 98410 90211',
        serviceName: 'Radiance Gold Facial',
        staffName: 'Divya Lakshmi',
        price: 1850,
        startTime: isoOffset(-2, 16, 0),
        endTime: isoOffset(-2, 17, 0),
        durationMinutes: 60,
        status: 'Completed',
        source: 'dashboard',
        calendarSyncStatus: 'internal_only',
        createdAt: daysAgo(4),
        updatedAt: daysAgo(2),
      },
      {
        id: '99999999-9999-4999-8999-999999999905',
        businessId: DEMO_BUSINESS_ID,
        serviceId: '44444444-4444-4444-8444-444444444406',
        staffId: '33333333-3333-4333-8333-333333333303',
        bookingRef: 'GS-1040',
        customerName: 'Revathi Balasubramanian',
        customerPhone: '+91 94440 19822',
        serviceName: 'Express Gel Manicure',
        staffName: 'Meera Krishnan',
        price: 900,
        startTime: isoOffset(-1, 14, 30),
        endTime: isoOffset(-1, 15, 15),
        durationMinutes: 45,
        status: 'Completed',
        source: 'ai_receptionist',
        calendarSyncStatus: 'internal_only',
        createdAt: daysAgo(3),
        updatedAt: daysAgo(1),
      },
    ],
    followups: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        leadId: '88888888-8888-4888-8888-888888888802',
        leadName: 'Anjali Menon',
        title: 'Send custom bridesmaid group quote (6 guests)',
        dueAt: isoOffset(0, 16),
        status: 'pending',
        createdAt: daysAgo(0),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        leadId: '88888888-8888-4888-8888-888888888801',
        leadName: 'Kavya Subramanian',
        title: 'Confirm preferred slot for Keratin Smooth Therapy',
        dueAt: isoOffset(1, 11),
        status: 'pending',
        createdAt: daysAgo(1),
      },
    ],
    workflows: makeDefaultWorkflows(DEMO_BUSINESS_ID),
    workflowExecutions: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        workflowName: 'Appointment Confirmation Flow',
        triggerEvent: 'appointment.created',
        status: 'success',
        details: 'Created booking GS-1042 for Arun Prakash (Precision Haircut & Blowdry).',
        createdAt: daysAgo(1, 18),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        workflowName: 'Human Staff Handover',
        triggerEvent: 'conversation.escalated',
        status: 'success',
        details: 'Escalated Anjali Menon chat to human_required for custom bridal group quote.',
        createdAt: daysAgo(0, 9),
      },
    ],
    contentDrafts: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        title: 'Pongal Glow Package — Instagram Caption',
        contentType: 'Instagram Caption',
        platform: 'Instagram',
        language: 'Tanglish',
        tone: 'Warm & Festive',
        body: 'Indha Pongal-ku natural glow ready-aa? ✨ Glow Studio Nungambakkam-la Radiance Gold Facial + Botanical Hair Spa booking open! Limited festive slots mattum available — DM panni unga appointment confirm pannunga.',
        hashtags: ['#GlowStudioChennai', '#NungambakkamSalon', '#PongalGlow', '#ChennaiBeauty', '#TamilBridal'],
        callToAction: 'Book your festive slot via Ava AI Receptionist today.',
        status: 'ready',
        createdAt: daysAgo(2),
        updatedAt: daysAgo(1),
      },
    ],
    roiScenarios: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        name: 'Glow Studio — Baseline Chennai Salon',
        inputs: sampleRoiInputs,
        outputs: calculateRoi(sampleRoiInputs),
        createdAt: daysAgo(4),
      },
    ],
    integrations: [],
    notifications: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        title: 'Human assistance requested',
        body: 'Anjali Menon asked for a custom bridal group discount for 6 bridesmaids.',
        category: 'handover',
        isRead: false,
        createdAt: daysAgo(0, 9),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        title: 'New high-intent lead captured',
        body: 'Kavya Subramanian enquired about Keratin Smooth Therapy in Tanglish.',
        category: 'lead',
        isRead: false,
        createdAt: daysAgo(0, 10),
      },
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        title: 'Appointment confirmed (GS-1042)',
        body: 'Arun Prakash booked Precision Haircut & Blowdry with Karthik Rajan.',
        category: 'appointment',
        isRead: true,
        createdAt: daysAgo(1, 18),
      },
    ],
    auditLogs: [
      {
        id: crypto.randomUUID(),
        businessId: DEMO_BUSINESS_ID,
        actorId: DEMO_OWNER_ID,
        action: 'workspace.seeded',
        entityType: 'business',
        entityId: DEMO_BUSINESS_ID,
        metadata: { name: 'Glow Studio', category: 'salon' },
        createdAt: daysAgo(30),
      },
    ],
    contactSubmissions: [],
  };
}

class LocalDatabase {
  private state: DatabaseState;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.state = this.load();
  }

  private load(): DatabaseState {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.businesses) && Array.isArray(parsed.profiles)) {
          return parsed;
        }
      }
    } catch {
      // fall through to seed
    }
    const seeded = createInitialSeedState();
    this.persistSync(seeded);
    return seeded;
  }

  private persistSync(state: DatabaseState): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmpPath, DB_FILE);
    } catch (err) {
      console.error('Database persist error:', err);
    }
  }

  public get data(): DatabaseState {
    return this.state;
  }

  public commit(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.persistSync(this.state);
  }

  public logAudit(entry: {
    businessId?: string;
    actorId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
  }): void {
    this.state.auditLogs.unshift({
      id: crypto.randomUUID(),
      businessId: entry.businessId,
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata || {},
      createdAt: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs.length = 500;
    }
    this.commit();
  }

  public notify(businessId: string, title: string, body: string, category: 'lead' | 'appointment' | 'handover' | 'followup' | 'system'): void {
    this.state.notifications.unshift({
      id: crypto.randomUUID(),
      businessId,
      title,
      body,
      category,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }

  public recordWorkflowExecution(
    businessId: string,
    workflowType: 'new_lead' | 'appointment' | 'followup' | 'human_handover',
    triggerEvent: string,
    details: string,
    status: 'success' | 'failed' | 'skipped' = 'success',
  ): void {
    const wf = this.state.workflows.find(
      (w) => w.businessId === businessId && w.workflowType === workflowType,
    );
    if (wf && !wf.enabled) {
      this.state.workflowExecutions.unshift({
        id: crypto.randomUUID(),
        businessId,
        workflowId: wf.id,
        workflowName: wf.name,
        triggerEvent,
        status: 'skipped',
        details: 'Workflow is currently disabled.',
        createdAt: new Date().toISOString(),
      });
      return;
    }
    this.state.workflowExecutions.unshift({
      id: crypto.randomUUID(),
      businessId,
      workflowId: wf?.id,
      workflowName: wf?.name || workflowType,
      triggerEvent,
      status,
      details,
      createdAt: new Date().toISOString(),
    });
  }

  // Strict conflict detection for anti-double-booking
  public hasBookingConflict(
    businessId: string,
    staffId: string | undefined,
    startTimeIso: string,
    endTimeIso: string,
    excludeAppointmentId?: string,
  ): AppointmentRecord | undefined {
    const startMs = new Date(startTimeIso).getTime();
    const endMs = new Date(endTimeIso).getTime();
    return this.state.appointments.find((appt) => {
      if (appt.businessId !== businessId) return false;
      if (excludeAppointmentId && appt.id === excludeAppointmentId) return false;
      if (appt.status === 'Cancelled' || appt.status === 'No-show') return false;
      if (staffId && appt.staffId && appt.staffId !== staffId) return false;
      const aStart = new Date(appt.startTime).getTime();
      const aEnd = new Date(appt.endTime).getTime();
      return startMs < aEnd && endMs > aStart;
    });
  }

  public getAvailableSlots(businessId: string, dateStr: string, serviceDurationMin: number, staffId?: string): string[] {
    const business = this.state.businesses.find((b) => b.id === businessId);
    if (!business) return [];
    if (business.holidays.includes(dateStr)) return [];

    // Parse date in IST (+05:30)
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return [];
    const noonUtc = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
    const dayOfWeek = new Date(noonUtc.getTime() + 5.5 * 3600 * 1000).getUTCDay();
    const hours = business.hours.find((h) => h.dayOfWeek === dayOfWeek);
    if (!hours || !hours.isOpen) return [];

    const [openH, openM] = hours.openTime.split(':').map(Number);
    const [closeH, closeM] = hours.closeTime.split(':').map(Number);
    const startMinOfDay = openH * 60 + openM;
    const endMinOfDay = closeH * 60 + closeM;

    const slots: string[] = [];
    for (let t = startMinOfDay; t + serviceDurationMin <= endMinOfDay; t += 30) {
      const slotH = Math.floor(t / 60);
      const slotM = t % 60;
      const slotEndTotal = t + serviceDurationMin;

      // Skip break periods
      const hitsBreak = business.breakPeriods.some((br) => {
        const [bsH, bsM] = br.startTime.split(':').map(Number);
        const [beH, beM] = br.endTime.split(':').map(Number);
        const bs = bsH * 60 + bsM;
        const be = beH * 60 + beM;
        return t < be && slotEndTotal > bs;
      });
      if (hitsBreak) continue;

      const slotStartIso = new Date(Date.UTC(y, m - 1, d, slotH - 5, slotM - 30, 0)).toISOString();
      const slotEndIso = new Date(new Date(slotStartIso).getTime() + serviceDurationMin * 60000).toISOString();

      const conflict = this.hasBookingConflict(businessId, staffId, slotStartIso, slotEndIso);
      if (!conflict) {
        const labelH = slotH.toString().padStart(2, '0');
        const labelM = slotM.toString().padStart(2, '0');
        slots.push(`${labelH}:${labelM}`);
      }
    }
    return slots;
  }

  public searchKnowledge(businessId: string, query: string, queryEmbedding?: number[], topK = 4): SourceCitation[] {
    const chunks = this.state.knowledgeChunks.filter((c) => c.businessId === businessId);
    if (chunks.length === 0) return [];

    const queryTokens = query
      .toLowerCase()
      .replace(/[^\w\s\u0B80-\u0BFF\u0900-\u097F]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    const scored = chunks.map((chunk) => {
      let score = 0;

      // 1. Vector cosine similarity when embeddings exist on both query and chunk
      if (queryEmbedding && chunk.embedding && queryEmbedding.length === chunk.embedding.length) {
        let dot = 0;
        let normA = 0;
        let normB = 0;
        for (let i = 0; i < queryEmbedding.length; i++) {
          dot += queryEmbedding[i] * chunk.embedding[i];
          normA += queryEmbedding[i] * queryEmbedding[i];
          normB += chunk.embedding[i] * chunk.embedding[i];
        }
        const denom = Math.sqrt(normA) * Math.sqrt(normB);
        if (denom > 0) score += (dot / denom) * 1.4;
      }

      // 2. Lexical + multilingual keyword overlap fallback/boost
      const lowerContent = `${chunk.documentTitle} ${chunk.content}`.toLowerCase();
      if (queryTokens.length > 0) {
        let matches = 0;
        for (const tok of queryTokens) {
          if (lowerContent.includes(tok)) {
            matches += tok.length >= 5 ? 1.25 : 0.85;
          }
        }
        score += Math.min(1, matches / Math.max(1, queryTokens.length * 0.65));
      }

      return {
        documentId: chunk.documentId,
        title: chunk.documentTitle,
        snippet: chunk.content.slice(0, 260),
        score: Number(score.toFixed(3)),
      };
    });

    return scored
      .filter((s) => s.score >= 0.28)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  public generateBookingRef(businessName: string): string {
    const prefix = businessName
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 2)
      .toUpperCase() || 'AX';
    const num = 1050 + this.state.appointments.length + Math.floor(Math.random() * 90);
    return `${prefix}-${num}`;
  }

  public getBusinessMetrics(businessId: string, rangeDays = 30) {
    const cutoff = Date.now() - rangeDays * 24 * 60 * 60 * 1000;
    const leads = this.state.leads.filter((l) => l.businessId === businessId);
    const filteredLeads = leads.filter((l) => new Date(l.createdAt).getTime() >= cutoff);
    const appointments = this.state.appointments.filter((a) => a.businessId === businessId);
    const filteredAppts = appointments.filter((a) => new Date(a.startTime).getTime() >= cutoff);
    const conversations = this.state.conversations.filter((c) => c.businessId === businessId);
    const followups = this.state.followups.filter((f) => f.businessId === businessId && f.status === 'pending');

    const totalEnquiries = Math.max(conversations.length, filteredLeads.length);
    const newLeads = filteredLeads.filter((l) => l.status === 'New').length;
    const convertedLeads = filteredLeads.filter((l) => l.status === 'Converted').length;
    const bookedAppointments = filteredAppts.filter((a) => a.status !== 'Cancelled').length;
    const completedAppointments = filteredAppts.filter((a) => a.status === 'Completed').length;
    const pendingHandovers = conversations.filter((c) => c.status === 'human_required').length;

    const conversionRate =
      filteredLeads.length > 0 ? Number(((convertedLeads / filteredLeads.length) * 100).toFixed(1)) : 0;
    const completionRate =
      bookedAppointments > 0 ? Number(((completedAppointments / bookedAppointments) * 100).toFixed(1)) : 0;

    // Conservative hours & cost saved derived directly from actual AI conversation/booking records
    const aiMsgs = this.state.messages.filter((m) => m.businessId === businessId && m.senderRole === 'ai').length;
    const estimatedHoursSaved = Number(((aiMsgs * 6) / 60).toFixed(1));
    const estimatedCostSavings = Math.round(estimatedHoursSaved * 180);

    // Lead status distribution
    const statuses: LeadStatus[] = ['New', 'Contacted', 'Interested', 'Follow-up Required', 'Converted', 'Not Interested'];
    const leadStatusDistribution = statuses.map((status) => ({
      name: status,
      count: leads.filter((l) => l.status === status).length,
    }));

    // Service popularity from appointments
    const serviceCounts = new Map<string, { service: string; bookings: number; revenue: number }>();
    for (const appt of appointments.filter((a) => a.status !== 'Cancelled')) {
      const existing = serviceCounts.get(appt.serviceName) || { service: appt.serviceName, bookings: 0, revenue: 0 };
      existing.bookings += 1;
      existing.revenue += appt.price;
      serviceCounts.set(appt.serviceName, existing);
    }
    const servicePopularity = Array.from(serviceCounts.values()).sort((a, b) => b.bookings - a.bookings);

    // Daily trend over last 7 days from actual records
    const trendDays: Array<{ date: string; enquiries: number; appointments: number; converted: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const label = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      const dayKey = d.toISOString().slice(0, 10);
      trendDays.push({
        date: label,
        enquiries: leads.filter((l) => l.createdAt.slice(0, 10) === dayKey).length +
          conversations.filter((c) => c.createdAt.slice(0, 10) === dayKey).length,
        appointments: appointments.filter((a) => a.startTime.slice(0, 10) === dayKey && a.status !== 'Cancelled').length,
        converted: leads.filter((l) => l.status === 'Converted' && l.updatedAt.slice(0, 10) === dayKey).length,
      });
    }

    return {
      summary: {
        totalEnquiries,
        totalLeads: leads.length,
        newLeads,
        convertedLeads,
        appointmentsBooked: bookedAppointments,
        completedAppointments,
        pendingFollowups: followups.length,
        pendingHandovers,
        avgResponseSeconds: aiMsgs > 0 ? 4 : 0,
        leadConversionRate: conversionRate,
        appointmentCompletionRate: completionRate,
        estimatedHoursSaved,
        estimatedCostSavings,
      },
      leadStatusDistribution,
      servicePopularity,
      trendDays,
      recentLeads: leads.slice(0, 5),
      upcomingAppointments: appointments
        .filter((a) => a.status === 'Confirmed' || a.status === 'Requested')
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
        .slice(0, 5),
    };
  }
}

export const db = new LocalDatabase();
export type { LeadRecord };
