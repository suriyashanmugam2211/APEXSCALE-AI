export type UserRole = 'owner' | 'staff' | 'customer';
export type SupportedLanguage = 'en' | 'ta' | 'tanglish' | 'hi';
export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Interested'
  | 'Follow-up Required'
  | 'Converted'
  | 'Not Interested';
export type AppointmentStatus =
  | 'Requested'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'No-show';
export type ConversationStatus =
  | 'ai_active'
  | 'human_required'
  | 'human_active'
  | 'resolved';
export type ProviderStatus = 'connected' | 'demo_mode' | 'disconnected' | 'error';

export interface ProfileRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  preferredLanguage: SupportedLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessHour {
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface BreakPeriod {
  label: string;
  startTime: string;
  endTime: string;
}

export interface BusinessRecord {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  timezone: string;
  currency: string;
  preferredLanguage: SupportedLanguage;
  onboardingCompleted: boolean;
  aiReceptionistName: string;
  aiGreeting: string;
  aiTone: 'warm_professional' | 'friendly_casual' | 'luxury_concierge' | 'concise_direct';
  aiVoice: string;
  aiCapabilities: {
    booking: boolean;
    leads: boolean;
    knowledge: boolean;
    handover: boolean;
  };
  hours: BusinessHour[];
  holidays: string[];
  breakPeriods: BreakPeriod[];
  createdAt: string;
  updatedAt: string;
}

export interface BusinessMemberRecord {
  id: string;
  businessId: string;
  profileId: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface StaffRecord {
  id: string;
  businessId: string;
  name: string;
  roleTitle: string;
  phone: string;
  email: string;
  specialties: string[];
  active: boolean;
  createdAt: string;
}

export interface ServiceRecord {
  id: string;
  businessId: string;
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
  available: boolean;
  assignedStaffIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDocumentRecord {
  id: string;
  businessId: string;
  title: string;
  docType: 'faq' | 'policy' | 'pdf' | 'txt' | 'docx' | 'csv' | 'service_info';
  sourceFilename?: string;
  rawContent: string;
  chunkCount: number;
  status: 'processing' | 'indexed' | 'failed';
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeChunkRecord {
  id: string;
  businessId: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
  embedding?: number[];
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  preferredLanguage: SupportedLanguage;
  notes?: string;
  consentMarketing: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ToolExecutionLog {
  name: string;
  args: Record<string, unknown>;
  resultSummary: string;
  success: boolean;
}

export interface SourceCitation {
  documentId: string;
  title: string;
  snippet: string;
  score: number;
}

export interface MessageRecord {
  id: string;
  businessId: string;
  conversationId: string;
  senderRole: 'customer' | 'ai' | 'staff' | 'system';
  content: string;
  language?: SupportedLanguage;
  agentUsed?: string;
  toolCalls?: ToolExecutionLog[];
  sources?: SourceCitation[];
  mode?: 'live' | 'demo';
  createdAt: string;
}

export interface ConversationRecord {
  id: string;
  businessId: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  channel: 'web_chat' | 'voice' | 'whatsapp' | 'website';
  detectedLanguage: SupportedLanguage;
  status: ConversationStatus;
  summary?: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadRecord {
  id: string;
  businessId: string;
  customerId?: string;
  conversationId?: string;
  customerName: string;
  phone: string;
  email?: string;
  enquiry: string;
  interestedService?: string;
  source: 'ai_receptionist' | 'website' | 'manual' | 'whatsapp';
  status: LeadStatus;
  priorityScore: number;
  scoreExplanation: string;
  nextFollowupAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentRecord {
  id: string;
  businessId: string;
  customerId?: string;
  serviceId?: string;
  staffId?: string;
  bookingRef: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  serviceName: string;
  staffName?: string;
  price: number;
  startTime: string; // ISO string
  endTime: string; // ISO string
  durationMinutes: number;
  status: AppointmentStatus;
  source: 'ai_receptionist' | 'dashboard' | 'website';
  notes?: string;
  calendarSyncStatus: 'internal_only' | 'synced' | 'simulated' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface FollowupRecord {
  id: string;
  businessId: string;
  leadId?: string;
  leadName?: string;
  title: string;
  dueAt: string;
  status: 'pending' | 'completed' | 'cancelled';
  outcome?: string;
  createdAt: string;
}

export interface WorkflowRecord {
  id: string;
  businessId: string;
  name: string;
  workflowType: 'new_lead' | 'appointment' | 'followup' | 'human_handover';
  triggerDescription: string;
  conditions: string;
  actionDescription: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowExecutionRecord {
  id: string;
  businessId: string;
  workflowId?: string;
  workflowName: string;
  triggerEvent: string;
  status: 'success' | 'failed' | 'skipped';
  details: string;
  createdAt: string;
}

export interface ContentDraftRecord {
  id: string;
  businessId: string;
  title: string;
  contentType: string;
  platform: string;
  language: string;
  tone: string;
  body: string;
  hashtags: string[];
  callToAction: string;
  status: 'draft' | 'ready' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface RoiInputs {
  dailyEnquiries: number;
  avgResponseMinutes: number;
  missedPerWeek: number;
  avgCustomerValue: number;
  conversionRatePct: number;
  employeeHourlyCost: number;
  monthlyOperationalCost: number;
  automationSharePct?: number;
  recoveryRatePct?: number;
}

export interface RoiOutputs {
  hoursSavedMonthly: number;
  operationalSavingsMonthly: number;
  missedLeadsRecoveredMonthly: number;
  potentialAdditionalRevenueMonthly: number;
  netMonthlyBenefit: number;
  yearlyBenefit: number;
  roiMultiple: number;
  formulas: Array<{ label: string; formula: string; value: string }>;
}

export interface RoiScenarioRecord {
  id: string;
  businessId: string;
  name: string;
  inputs: RoiInputs;
  outputs: RoiOutputs;
  createdAt: string;
}

export interface IntegrationConfigRecord {
  id: string;
  businessId: string;
  provider: 'supabase' | 'gemini' | 'sarvam' | 'google_calendar' | 'whatsapp' | 'email';
  status: ProviderStatus;
  configMeta: Record<string, string | boolean>;
  lastCheckedAt: string;
}

export interface NotificationRecord {
  id: string;
  businessId: string;
  title: string;
  body: string;
  category: 'lead' | 'appointment' | 'handover' | 'followup' | 'system';
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  businessId?: string;
  actorId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PublicContactSubmission {
  id: string;
  name: string;
  email: string;
  businessName: string;
  phone?: string;
  message: string;
  createdAt: string;
}

export interface DatabaseState {
  profiles: ProfileRecord[];
  businesses: BusinessRecord[];
  businessMembers: BusinessMemberRecord[];
  staff: StaffRecord[];
  services: ServiceRecord[];
  knowledgeDocuments: KnowledgeDocumentRecord[];
  knowledgeChunks: KnowledgeChunkRecord[];
  customers: CustomerRecord[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  leads: LeadRecord[];
  appointments: AppointmentRecord[];
  followups: FollowupRecord[];
  workflows: WorkflowRecord[];
  workflowExecutions: WorkflowExecutionRecord[];
  contentDrafts: ContentDraftRecord[];
  roiScenarios: RoiScenarioRecord[];
  integrations: IntegrationConfigRecord[];
  notifications: NotificationRecord[];
  auditLogs: AuditLogRecord[];
  contactSubmissions: PublicContactSubmission[];
}
