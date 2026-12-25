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

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  preferredLanguage: SupportedLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessHour {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface BreakPeriod {
  label: string;
  startTime: string;
  endTime: string;
}

export interface Business {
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
}

export interface StaffMember {
  id: string;
  businessId: string;
  name: string;
  roleTitle: string;
  phone: string;
  email: string;
  specialties: string[];
  active: boolean;
}

export interface BusinessService {
  id: string;
  businessId: string;
  name: string;
  category: string;
  description: string;
  price: number;
  durationMinutes: number;
  available: boolean;
  assignedStaffIds: string[];
}

export interface KnowledgeDocument {
  id: string;
  businessId: string;
  title: string;
  docType: 'faq' | 'policy' | 'pdf' | 'txt' | 'docx' | 'csv' | 'service_info';
  sourceFilename?: string;
  rawContent: string;
  chunkCount: number;
  status: 'processing' | 'indexed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface SourceCitation {
  documentId: string;
  title: string;
  snippet: string;
  score: number;
}

export interface ToolExecutionLog {
  name: string;
  args: Record<string, unknown>;
  resultSummary: string;
  success: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderRole: 'customer' | 'ai' | 'staff' | 'system';
  content: string;
  language?: SupportedLanguage;
  agentUsed?: string;
  toolCalls?: ToolExecutionLog[];
  sources?: SourceCitation[];
  createdAt: string;
}

export interface Conversation {
  id: string;
  customerName: string;
  customerPhone?: string;
  channel: 'web_chat' | 'voice' | 'whatsapp' | 'website';
  detectedLanguage: SupportedLanguage;
  status: ConversationStatus;
  summary?: string;
  lastMessageAt: string;
  messageCount?: number;
  lastMessage?: string;
}

export interface Lead {
  id: string;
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

export interface Appointment {
  id: string;
  bookingRef: string;
  serviceId?: string;
  staffId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  serviceName: string;
  staffName?: string;
  price: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  status: AppointmentStatus;
  source: 'ai_receptionist' | 'dashboard' | 'website';
  notes?: string;
  calendarSyncStatus: 'internal_only' | 'synced' | 'simulated' | 'failed';
}

export interface Followup {
  id: string;
  leadId?: string;
  leadName?: string;
  title: string;
  dueAt: string;
  status: 'pending' | 'completed' | 'cancelled';
  outcome?: string;
}

export interface Workflow {
  id: string;
  name: string;
  workflowType: 'new_lead' | 'appointment' | 'followup' | 'human_handover';
  triggerDescription: string;
  conditions: string;
  actionDescription: string;
  enabled: boolean;
}

export interface WorkflowExecution {
  id: string;
  workflowName: string;
  triggerEvent: string;
  status: 'success' | 'failed' | 'skipped';
  details: string;
  createdAt: string;
}

export interface ContentDraft {
  id: string;
  title: string;
  contentType: string;
  platform: string;
  language: string;
  tone: string;
  body: string;
  hashtags: string[];
  callToAction: string;
  status: 'draft' | 'ready' | 'archived';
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

export interface RoiScenario {
  id: string;
  name: string;
  inputs: RoiInputs;
  outputs: RoiOutputs;
  createdAt: string;
}

export interface ProviderSummary {
  provider: 'supabase' | 'gemini' | 'sarvam' | 'google_calendar' | 'whatsapp' | 'email';
  name: string;
  status: ProviderStatus;
  mode: 'live' | 'demo' | 'disconnected';
  description: string;
  requiredEnv: string[];
  details: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'lead' | 'appointment' | 'handover' | 'followup' | 'system';
  isRead: boolean;
  createdAt: string;
}

export interface AnalyticsPayload {
  summary: {
    totalEnquiries: number;
    totalLeads: number;
    newLeads: number;
    convertedLeads: number;
    appointmentsBooked: number;
    completedAppointments: number;
    pendingFollowups: number;
    pendingHandovers: number;
    avgResponseSeconds: number;
    leadConversionRate: number;
    appointmentCompletionRate: number;
    estimatedHoursSaved: number;
    estimatedCostSavings: number;
  };
  leadStatusDistribution: Array<{ name: string; count: number }>;
  servicePopularity: Array<{ service: string; bookings: number; revenue: number }>;
  trendDays: Array<{ date: string; enquiries: number; appointments: number; converted: number }>;
  recentLeads: Lead[];
  upcomingAppointments: Appointment[];
}

export type AppPage =
  | 'dashboard'
  | 'receptionist'
  | 'inbox'
  | 'leads'
  | 'appointments'
  | 'knowledge'
  | 'content'
  | 'analytics'
  | 'roi'
  | 'workflows'
  | 'integrations'
  | 'settings'
  | 'profile';
