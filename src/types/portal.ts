export type UserRole = 'client' | 'consultant' | 'admin';
export type LanguageCode = 'en' | 'hi' | 'mr';

export type ProjectStatus =
  | 'Enquiry'
  | 'Site Visit Scheduled'
  | 'Estimate Sent'
  | 'Approved'
  | 'Work in Progress'
  | 'Completed'
  | 'Under Warranty';

export type ServiceType =
  | 'Civil work'
  | 'Waterproofing'
  | 'Plumbing'
  | 'Painting'
  | 'Restoration'
  | 'AutoCAD drafting';

export type EstimateStatus =
  | 'Draft'
  | 'Sent'
  | 'Approved'
  | 'Revision Requested'
  | 'Rejected';

export type TicketCategory =
  | 'Extra Work'
  | 'Change Request'
  | 'Leakage After Work'
  | 'Delay Complaint';

export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';

export type PaymentStage = 'Advance' | 'Mid-work' | 'Final';
export type PaymentStatus = 'Pending' | 'Submitted' | 'Paid';

export interface UserAccount {
  uid: string;
  name: string;
  phone: string;
  email?: string;
  role: UserRole;
  language?: LanguageCode;
}

export interface ProjectStage {
  id: string;
  name: string;
  progress: number;
  status: 'Pending' | 'In Progress' | 'Completed';
}

export interface ActivityComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: string;
}

export interface GanttActivity {
  id: string;
  projectId: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  durationDays: number;
  endDate: string; // YYYY-MM-DD
  dependencyId?: string;
  assignedCrew: string;
  progress: number; // 0-100
  order: number;
  comments: ActivityComment[];
}

export interface SiteUpdate {
  id: string;
  projectId: string;
  title: string;
  notes: string;
  photoUrl?: string;
  category: 'progress' | 'before' | 'after';
  authorName: string;
  createdAt: string;
}

export interface BOQLineItem {
  id: string;
  item: string;
  description: string;
  qty: number;
  unit: string;
  rate: number;
  gstPercent: number;
  amount: number;
  gstAmount: number;
  total: number;
}

export interface EstimateVersion {
  id: string;
  projectId: string;
  version: number;
  status: EstimateStatus;
  clientComment?: string;
  changeNote?: string;
  items: BOQLineItem[];
  subtotal: number;
  gstTotal: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMilestone {
  id: string;
  projectId: string;
  title: string;
  stage: PaymentStage;
  amount: number;
  dueDate: string;
  status: PaymentStatus;
  screenshotUrl?: string;
  receiptNumber?: string;
  paidAt?: string;
}

export interface TicketMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: 'client' | 'admin';
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  projectId: string;
  category: TicketCategory;
  subject: string;
  description: string;
  status: TicketStatus;
  authorUid: string;
  createdAt: string;
  messages: TicketMessage[];
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  title: string;
  docType: 'Drawing (PDF/DWG)' | 'Agreement' | 'Invoice' | 'Receipt';
  fileName: string;
  fileUrl: string;
  createdAt: string;
}

export interface ScheduleEvent {
  id: string;
  projectId: string;
  title: string;
  eventType: 'Site Visit' | 'Work Day' | 'Inspection' | 'Handover';
  date: string;
  timeSlot: string;
  assignedWorkers: string;
}

export interface ProjectReview {
  rating: number;
  comment: string;
  photoUrl?: string;
  submittedAt: string;
  sharedToGoogle?: boolean;
}

export interface WarrantyCard {
  id: string;
  serviceCategory: string;
  warrantyYears: number;
  startDate: string;
  expiryDate: string;
  certificateNo: string;
  claimStatus: 'None' | 'Claimed' | 'Resolved';
  claimReason?: string;
  claimedAt?: string;
}

export interface Project {
  id: string;
  title: string;
  clientName: string;
  clientPhone: string;
  clientUid: string;
  address: string;
  mapsPinUrl?: string;
  serviceTypes: ServiceType[];
  status: ProjectStatus;
  overallProgress: number;
  startDate: string;
  expectedCompletionDate: string;
  shareToken: string;
  consultantUids: string[];
  consultantPhones: string[];
  stages: ProjectStage[];
  activities: GanttActivity[];
  updates: SiteUpdate[];
  estimates: EstimateVersion[];
  payments: PaymentMilestone[];
  tickets: SupportTicket[];
  documents: ProjectDocument[];
  scheduleEvents: ScheduleEvent[];
  review?: ProjectReview;
  warranty?: WarrantyCard;
}

export interface RoomMeasurement {
  id: string;
  roomName: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  manualAreaSqFt?: number;
}

export interface LeadRequest {
  id: string;
  requestType: 'site_request' | 'measurement_request';
  clientUid: string;
  name: string;
  phone: string;
  address: string;
  mapsPinUrl?: string;
  serviceTypes: ServiceType[];
  description: string;
  preferredDate?: string;
  timeSlot?: string;
  photoUrls: string[];
  rooms: RoomMeasurement[];
  totalAreaSqFt: number;
  status: 'New' | 'Visit Scheduled' | 'Converted';
  convertedProjectId?: string;
  createdAt: string;
}

export interface RateItem {
  id: string;
  category: ServiceType;
  item: string;
  description: string;
  unit: string;
  rate: number;
  gstPercent: number;
}

export interface ConsultantProfile {
  id: string;
  uid: string;
  name: string;
  phone: string;
  specialty: string;
  invitedProjectIds: string[];
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  channel: 'push' | 'whatsapp';
  projectId?: string;
  read: boolean;
  createdAt: string;
}

export const INSITE_COMPANY = {
  name: 'InSite Build',
  subtitle: 'Engineers & Contractors (Mumbai)',
  fullName: 'InSite Build – Engineers & Contractors (Mumbai)',
  proprietor: 'Rahul Mahto, Civil Engineer',
  phone: '9321854419',
  phoneIntl: '+91 93218 54419',
  whatsappNumber: '919321854419',
  email: 'insitebuildinfo@gmail.com',
  adminEmail: 'rahul1997mahto@gmail.com',
  address: 'D77 Samta Nagar, Rawalpada, S.N. Dubey Road, Dahisar East, Mumbai',
  logoPath: '/assets/aistudio/insite_icon_only_HQ_black_330841c2.png',
  googleReviewUrl: 'https://www.google.com/search?q=InSite+Build+Dahisar+East+Mumbai+Reviews',
} as const;
