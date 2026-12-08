import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import {
  DEMO_ACCOUNTS,
  INITIAL_CONSULTANTS,
  INITIAL_LEADS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROJECTS,
  INITIAL_RATE_LIST,
  SEED_TODAY_ISO,
} from '../data/seedData';
import { auth, db, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import {
  AppNotification,
  BOQLineItem,
  ConsultantProfile,
  EstimateStatus,
  EstimateVersion,
  GanttActivity,
  INSITE_COMPANY,
  LanguageCode,
  LeadRequest,
  PaymentMilestone,
  Project,
  ProjectDocument,
  ProjectReview,
  ProjectStatus,
  RateItem,
  ScheduleEvent,
  SiteUpdate,
  SupportTicket,
  TicketCategory,
  TicketStatus,
  UserAccount,
  UserRole,
} from '../types/portal';
import {
  addDays,
  buildBOQLineItem,
  calculateBOQTotals,
  calculateProjectProgress,
  createActivitiesFromTemplate,
  GANTT_TEMPLATES,
  recalculateGanttDates,
} from '../utils/construction';

const STORAGE_KEY = 'insite_build_portal_v1';
const LANG_STORAGE_KEY = 'insite_build_lang';
const AUTH_STORAGE_KEY = 'insite_build_user';

interface PersistedPortalState {
  projects: Project[];
  leads: LeadRequest[];
  rateList: RateItem[];
  consultants: ConsultantProfile[];
  notifications: AppNotification[];
}

function loadInitialState(): PersistedPortalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedPortalState;
      if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed data
  }
  return {
    projects: INITIAL_PROJECTS,
    leads: INITIAL_LEADS,
    rateList: INITIAL_RATE_LIST,
    consultants: INITIAL_CONSULTANTS,
    notifications: INITIAL_NOTIFICATIONS,
  };
}

interface PortalContextValue {
  user: UserAccount | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  todayISO: string;
  projects: Project[];
  leads: LeadRequest[];
  rateList: RateItem[];
  consultants: ConsultantProfile[];
  notifications: AppNotification[];
  unreadCount: number;
  cloudSynced: boolean;

  // Auth actions
  loginDemoRole: (role: UserRole) => void;
  sendOtp: (phone: string) => Promise<{ mode: 'firebase' | 'demo'; message: string }>;
  verifyOtp: (phone: string, otp: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  syncSeedToFirestore: () => Promise<void>;

  // Project & Gantt actions
  updateProjectStatus: (projectId: string, status: ProjectStatus) => void;
  addGanttActivity: (
    projectId: string,
    input: {
      name: string;
      startDate: string;
      durationDays: number;
      dependencyId?: string;
      assignedCrew: string;
      progress: number;
    }
  ) => void;
  updateGanttActivity: (
    projectId: string,
    activityId: string,
    patch: Partial<Pick<GanttActivity, 'name' | 'startDate' | 'durationDays' | 'dependencyId' | 'assignedCrew' | 'progress'>>
  ) => void;
  deleteGanttActivity: (projectId: string, activityId: string) => void;
  applyGanttTemplate: (
    projectId: string,
    templateKey: keyof typeof GANTT_TEMPLATES,
    startDate: string
  ) => void;
  addActivityComment: (projectId: string, activityId: string, text: string) => void;
  inviteConsultantToProject: (projectId: string, name: string, phone: string, specialty: string) => string;

  // Updates, Schedule, Docs
  addSiteUpdate: (
    projectId: string,
    input: { title: string; notes: string; photoUrl?: string; category: SiteUpdate['category'] }
  ) => void;
  addScheduleEvent: (projectId: string, input: Omit<ScheduleEvent, 'id' | 'projectId'>) => void;
  addProjectDocument: (projectId: string, input: Omit<ProjectDocument, 'id' | 'projectId' | 'createdAt'>) => void;

  // Estimates
  respondToEstimate: (
    projectId: string,
    estimateId: string,
    status: Extract<EstimateStatus, 'Approved' | 'Revision Requested' | 'Rejected'>,
    clientComment?: string
  ) => void;
  createEstimateVersion: (
    projectId: string,
    items: BOQLineItem[],
    changeNote: string,
    sendImmediately: boolean
  ) => void;

  // Leads & Rate list
  submitLeadRequest: (
    lead: Omit<LeadRequest, 'id' | 'clientUid' | 'status' | 'createdAt'>
  ) => LeadRequest;
  convertLeadToProject: (leadId: string) => Project | null;
  addRateItem: (item: Omit<RateItem, 'id'>) => void;
  updateRateItem: (rateId: string, patch: Partial<Omit<RateItem, 'id'>>) => void;

  // Payments, Tickets, Review, Warranty, Notifications
  uploadPaymentScreenshot: (projectId: string, paymentId: string, screenshotUrl: string) => void;
  markPaymentPaid: (projectId: string, paymentId: string) => void;
  createTicket: (
    projectId: string,
    input: { category: TicketCategory; subject: string; description: string }
  ) => void;
  replyToTicket: (projectId: string, ticketId: string, text: string) => void;
  updateTicketStatus: (projectId: string, ticketId: string, status: TicketStatus) => void;
  submitProjectReview: (projectId: string, review: Omit<ProjectReview, 'submittedAt'>) => void;
  claimProjectWarranty: (projectId: string, reason: string) => void;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedPortalState>(loadInitialState);
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'hi' || saved === 'mr' || saved === 'en' ? saved : 'en';
  });
  const [user, setUser] = useState<UserAccount | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const share = params.get('share');
    if (share) {
      return DEMO_ACCOUNTS.consultant;
    }
    try {
      const saved = localStorage.getItem(AUTH_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as UserAccount) : null;
    } catch {
      return null;
    }
  });
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const todayISO = SEED_TODAY_ISO;

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        const isRahul =
          fbUser.email?.toLowerCase() === INSITE_COMPANY.adminEmail && fbUser.emailVerified;
        const phoneDigits = (fbUser.phoneNumber || '').replace(/\D/g, '').slice(-10);
        const role: UserRole = isRahul
          ? 'admin'
          : phoneDigits === DEMO_ACCOUNTS.consultant.phone
          ? 'consultant'
          : 'client';
        const account: UserAccount = {
          uid: fbUser.uid,
          name: fbUser.displayName || (isRahul ? 'Rahul Mahto' : 'Portal User'),
          phone: phoneDigits || DEMO_ACCOUNTS.client.phone,
          email: fbUser.email || undefined,
          role,
        };
        setUser(account);
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(account));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota overflow
    }
  }, [state]);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  }, []);

  const pushNotification = useCallback(
    (input: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) => {
      const notif: AppNotification = {
        ...input,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        read: false,
        createdAt: todayISO,
      };
      setState((prev) => ({
        ...prev,
        notifications: [notif, ...prev.notifications].slice(0, 50),
      }));
    },
    [todayISO]
  );

  const loginDemoRole = useCallback((role: UserRole) => {
    const account = DEMO_ACCOUNTS[role];
    setUser(account);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(account));
  }, []);

  const sendOtp = useCallback(
    async (phone: string): Promise<{ mode: 'firebase' | 'demo'; message: string }> => {
      const digits = phone.replace(/\D/g, '').slice(-10);
      if (digits.length < 10) {
        throw new Error('Please enter a valid 10-digit mobile number.');
      }
      // Attempt Firebase Phone Auth when recaptcha container exists; fallback cleanly if Phone provider isn't enabled yet
      try {
        const containerId = 'recaptcha-container';
        let el = document.getElementById(containerId);
        if (!el) {
          el = document.createElement('div');
          el.id = containerId;
          el.style.display = 'none';
          document.body.appendChild(el);
        }
        const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
        const result = await signInWithPhoneNumber(auth, `+91${digits}`, verifier);
        setConfirmationResult(result);
        return { mode: 'firebase', message: `OTP sent via SMS to +91 ${digits}` };
      } catch {
        setConfirmationResult(null);
        return {
          mode: 'demo',
          message: `Demo OTP ready for +91 ${digits} — enter 123456 to sign in.`,
        };
      }
    },
    []
  );

  const verifyOtp = useCallback(
    async (phone: string, otp: string): Promise<boolean> => {
      const digits = phone.replace(/\D/g, '').slice(-10);
      if (confirmationResult) {
        try {
          await confirmationResult.confirm(otp.trim());
          return true;
        } catch {
          return false;
        }
      }
      if (otp.trim() !== '123456') {
        return false;
      }
      let account: UserAccount;
      if (digits === DEMO_ACCOUNTS.admin.phone) {
        account = DEMO_ACCOUNTS.admin;
      } else if (digits === DEMO_ACCOUNTS.consultant.phone) {
        account = DEMO_ACCOUNTS.consultant;
      } else if (digits === DEMO_ACCOUNTS.client.phone) {
        account = DEMO_ACCOUNTS.client;
      } else {
        account = {
          uid: `client-${digits}`,
          name: `Client (+91 ${digits})`,
          phone: digits,
          role: 'client',
        };
      }
      setUser(account);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(account));
      return true;
    },
    [confirmationResult]
  );

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const fbUser = cred.user;
    const isRahul =
      fbUser.email?.toLowerCase() === INSITE_COMPANY.adminEmail && fbUser.emailVerified;
    const account: UserAccount = {
      uid: fbUser.uid,
      name: fbUser.displayName || 'Portal User',
      phone: DEMO_ACCOUNTS.client.phone,
      email: fbUser.email || undefined,
      role: isRahul ? 'admin' : 'client',
    };
    try {
      await setDoc(
        doc(db, 'users', fbUser.uid),
        {
          uid: fbUser.uid,
          name: account.name,
          phone: account.phone,
          email: account.email || '',
          role: account.role,
          language,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
    }
    setUser(account);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(account));
  }, [language]);

  const logout = useCallback(async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore signout error
    }
    setUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }, []);

  const syncSeedToFirestore = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const batch = writeBatch(db);
      for (const proj of state.projects.slice(0, 2)) {
        const projRef = doc(db, 'projects', proj.id);
        batch.set(projRef, {
          title: proj.title,
          clientName: proj.clientName,
          clientPhone: proj.clientPhone,
          clientUid: proj.clientUid,
          address: proj.address,
          mapsPinUrl: proj.mapsPinUrl || '',
          serviceTypes: proj.serviceTypes,
          status: proj.status,
          overallProgress: proj.overallProgress,
          startDate: proj.startDate,
          expectedCompletionDate: proj.expectedCompletionDate,
          shareToken: proj.shareToken,
          consultantUids: proj.consultantUids,
          consultantPhones: proj.consultantPhones,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setCloudSynced(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'projects');
    }
  }, [state.projects]);

  const updateProjectStatus = useCallback((projectId: string, status: ProjectStatus) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
    }));
  }, []);

  const addGanttActivity = useCallback(
    (
      projectId: string,
      input: {
        name: string;
        startDate: string;
        durationDays: number;
        dependencyId?: string;
        assignedCrew: string;
        progress: number;
      }
    ) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const newAct: GanttActivity = {
            id: `act-${Date.now()}`,
            projectId,
            name: input.name.trim(),
            startDate: input.startDate,
            durationDays: Math.max(1, input.durationDays),
            endDate: addDays(input.startDate, Math.max(1, input.durationDays) - 1),
            dependencyId: input.dependencyId || undefined,
            assignedCrew: input.assignedCrew.trim() || 'Site Crew',
            progress: input.progress,
            order: p.activities.length + 1,
            comments: [],
          };
          const updatedActs = recalculateGanttDates([...p.activities, newAct]);
          const overallProgress = calculateProjectProgress(updatedActs);
          return { ...p, activities: updatedActs, overallProgress };
        }),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.consultant.uid,
        recipientRole: 'consultant',
        title: 'Bar Chart Updated',
        message: `New activity "${input.name}" added to schedule.`,
        channel: 'push',
        projectId,
      });
    },
    [pushNotification]
  );

  const updateGanttActivity = useCallback(
    (
      projectId: string,
      activityId: string,
      patch: Partial<
        Pick<
          GanttActivity,
          'name' | 'startDate' | 'durationDays' | 'dependencyId' | 'assignedCrew' | 'progress'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const modified = p.activities.map((a) =>
            a.id === activityId ? { ...a, ...patch } : a
          );
          const updatedActs = recalculateGanttDates(modified);
          const overallProgress = calculateProjectProgress(updatedActs);
          return { ...p, activities: updatedActs, overallProgress };
        }),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.consultant.uid,
        recipientRole: 'consultant',
        title: 'Live Gantt Progress Synced',
        message: `Bar chart progress updated by Rahul Mahto.`,
        channel: 'push',
        projectId,
      });
    },
    [pushNotification]
  );

  const deleteGanttActivity = useCallback((projectId: string, activityId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const filtered = p.activities
          .filter((a) => a.id !== activityId)
          .map((a) => (a.dependencyId === activityId ? { ...a, dependencyId: undefined } : a));
        const recalculated = recalculateGanttDates(filtered);
        return {
          ...p,
          activities: recalculated,
          overallProgress: calculateProjectProgress(recalculated),
        };
      }),
    }));
  }, []);

  const applyGanttTemplate = useCallback(
    (projectId: string, templateKey: keyof typeof GANTT_TEMPLATES, startDate: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const templated = createActivitiesFromTemplate(
            projectId,
            templateKey,
            startDate,
            p.activities.length + 1
          );
          const merged = recalculateGanttDates([...p.activities, ...templated]);
          return {
            ...p,
            activities: merged,
            overallProgress: calculateProjectProgress(merged),
          };
        }),
      }));
    },
    []
  );

  const addActivityComment = useCallback(
    (projectId: string, activityId: string, text: string) => {
      if (!user || !text.trim()) return;
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            activities: p.activities.map((a) => {
              if (a.id !== activityId) return a;
              return {
                ...a,
                comments: [
                  ...a.comments,
                  {
                    id: `cmt-${Date.now()}`,
                    authorUid: user.uid,
                    authorName: user.name,
                    authorRole: user.role,
                    text: text.trim(),
                    createdAt: todayISO,
                  },
                ],
              };
            }),
          };
        }),
      }));
    },
    [todayISO, user]
  );

  const inviteConsultantToProject = useCallback(
    (projectId: string, name: string, phone: string, specialty: string): string => {
      const digits = phone.replace(/\D/g, '').slice(-10);
      const consultantUid =
        digits === DEMO_ACCOUNTS.consultant.phone
          ? DEMO_ACCOUNTS.consultant.uid
          : `consultant-${digits}`;
      let shareToken = '';

      setState((prev) => {
        const projects = prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          shareToken = p.shareToken;
          return {
            ...p,
            consultantUids: Array.from(new Set([...p.consultantUids, consultantUid])),
            consultantPhones: Array.from(new Set([...p.consultantPhones, digits])),
          };
        });

        const existingCons = prev.consultants.find((c) => c.phone === digits);
        const consultants = existingCons
          ? prev.consultants.map((c) =>
              c.phone === digits
                ? {
                    ...c,
                    invitedProjectIds: Array.from(new Set([...c.invitedProjectIds, projectId])),
                  }
                : c
            )
          : [
              ...prev.consultants,
              {
                id: `cons-${Date.now()}`,
                uid: consultantUid,
                name: name.trim(),
                phone: digits,
                specialty: specialty.trim() || 'Consultant',
                invitedProjectIds: [projectId],
              },
            ];

        return { ...prev, projects, consultants };
      });

      pushNotification({
        recipientUid: consultantUid,
        recipientRole: 'consultant',
        title: 'Invited to Project Bar Chart',
        message: `${name} invited with read-only access to live Gantt chart.`,
        channel: 'whatsapp',
        projectId,
      });

      return `${window.location.origin}/?share=${shareToken}`;
    },
    [pushNotification]
  );

  const addSiteUpdate = useCallback(
    (
      projectId: string,
      input: { title: string; notes: string; photoUrl?: string; category: SiteUpdate['category'] }
    ) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const upd: SiteUpdate = {
            id: `upd-${Date.now()}`,
            projectId,
            title: input.title.trim(),
            notes: input.notes.trim(),
            photoUrl: input.photoUrl,
            category: input.category,
            authorName: user?.name || 'Rahul Mahto',
            createdAt: todayISO,
          };
          return { ...p, updates: [upd, ...p.updates] };
        }),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.client.uid,
        recipientRole: 'client',
        title: 'New Site Update Posted',
        message: input.title,
        channel: 'whatsapp',
        projectId,
      });
    },
    [pushNotification, todayISO, user]
  );

  const addScheduleEvent = useCallback(
    (projectId: string, input: Omit<ScheduleEvent, 'id' | 'projectId'>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                scheduleEvents: [
                  ...p.scheduleEvents,
                  { ...input, id: `sch-${Date.now()}`, projectId },
                ],
              }
            : p
        ),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.client.uid,
        recipientRole: 'client',
        title: 'Site Visit / Work Scheduled',
        message: `${input.title} on ${input.date} (${input.timeSlot})`,
        channel: 'whatsapp',
        projectId,
      });
    },
    [pushNotification]
  );

  const addProjectDocument = useCallback(
    (projectId: string, input: Omit<ProjectDocument, 'id' | 'projectId' | 'createdAt'>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                documents: [
                  { ...input, id: `doc-${Date.now()}`, projectId, createdAt: todayISO },
                  ...p.documents,
                ],
              }
            : p
        ),
      }));
    },
    [todayISO]
  );

  const respondToEstimate = useCallback(
    (
      projectId: string,
      estimateId: string,
      status: Extract<EstimateStatus, 'Approved' | 'Revision Requested' | 'Rejected'>,
      clientComment?: string
    ) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            status: status === 'Approved' && p.status === 'Estimate Sent' ? 'Approved' : p.status,
            estimates: p.estimates.map((est) =>
              est.id === estimateId
                ? { ...est, status, clientComment: clientComment?.trim() || est.clientComment, updatedAt: todayISO }
                : est
            ),
          };
        }),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.admin.uid,
        recipientRole: 'admin',
        title: `Estimate ${status}`,
        message: clientComment || `Client marked estimate as ${status}.`,
        channel: 'push',
        projectId,
      });
    },
    [pushNotification, todayISO]
  );

  const createEstimateVersion = useCallback(
    (projectId: string, items: BOQLineItem[], changeNote: string, sendImmediately: boolean) => {
      const normalized = items.map((i) => buildBOQLineItem(i));
      const totals = calculateBOQTotals(normalized);
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const nextVer = p.estimates.reduce((m, e) => Math.max(m, e.version), 0) + 1;
          const newEst: EstimateVersion = {
            id: `est-${Date.now()}`,
            projectId,
            version: nextVer,
            status: sendImmediately ? 'Sent' : 'Draft',
            changeNote: changeNote.trim() || `Version ${nextVer} BOQ estimate`,
            items: normalized,
            ...totals,
            createdAt: todayISO,
            updatedAt: todayISO,
          };
          return {
            ...p,
            status: sendImmediately && p.status === 'Enquiry' ? 'Estimate Sent' : p.status,
            estimates: [...p.estimates, newEst],
          };
        }),
      }));
      if (sendImmediately) {
        pushNotification({
          recipientUid: DEMO_ACCOUNTS.client.uid,
          recipientRole: 'client',
          title: 'New BOQ Estimate Sent',
          message: `Estimate sent for review (${changeNote || 'BOQ Ready'}).`,
          channel: 'whatsapp',
          projectId,
        });
      }
    },
    [pushNotification, todayISO]
  );

  const submitLeadRequest = useCallback(
    (leadInput: Omit<LeadRequest, 'id' | 'clientUid' | 'status' | 'createdAt'>): LeadRequest => {
      const newLead: LeadRequest = {
        ...leadInput,
        id: `lead-${Date.now()}`,
        clientUid: user?.uid || DEMO_ACCOUNTS.client.uid,
        status: 'New',
        createdAt: todayISO,
      };
      setState((prev) => ({ ...prev, leads: [newLead, ...prev.leads] }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.admin.uid,
        recipientRole: 'admin',
        title:
          leadInput.requestType === 'measurement_request'
            ? 'New Measurement Request'
            : 'New Site / Repair Lead',
        message: `${leadInput.name} (${leadInput.serviceTypes.join(', ')})`,
        channel: 'whatsapp',
      });
      return newLead;
    },
    [pushNotification, todayISO, user]
  );

  const convertLeadToProject = useCallback(
    (leadId: string): Project | null => {
      let created: Project | null = null;
      setState((prev) => {
        const lead = prev.leads.find((l) => l.id === leadId);
        if (!lead) return prev;
        const projId = `proj-${Date.now()}`;
        const primaryService = lead.serviceTypes[0] || 'Civil work';
        const templateKey: keyof typeof GANTT_TEMPLATES =
          primaryService === 'Waterproofing' ||
          primaryService === 'Painting' ||
          primaryService === 'Plumbing' ||
          primaryService === 'Restoration'
            ? primaryService
            : 'Civil repair';
        const startDate = lead.preferredDate || todayISO;
        const activities = createActivitiesFromTemplate(projId, templateKey, startDate, 1);
        const endDate = activities[activities.length - 1]?.endDate || addDays(startDate, 14);

        const newProject: Project = {
          id: projId,
          title: `${primaryService} – ${lead.name}`,
          clientName: lead.name,
          clientPhone: lead.phone,
          clientUid: lead.clientUid,
          address: lead.address,
          mapsPinUrl: lead.mapsPinUrl,
          serviceTypes: lead.serviceTypes.length ? lead.serviceTypes : ['Civil work'],
          status: 'Site Visit Scheduled',
          overallProgress: 0,
          startDate,
          expectedCompletionDate: endDate,
          shareToken: `isb-${Date.now()}`,
          consultantUids: [],
          consultantPhones: [],
          stages: [
            { id: `st-${Date.now()}-1`, name: 'Site Inspection & Measurements', progress: 0, status: 'Pending' },
            { id: `st-${Date.now()}-2`, name: 'Execution & Material Application', progress: 0, status: 'Pending' },
            { id: `st-${Date.now()}-3`, name: 'QA Check & Handover', progress: 0, status: 'Pending' },
          ],
          activities,
          updates: [],
          estimates: [],
          payments: [
            {
              id: `pay-${Date.now()}-1`,
              projectId: projId,
              title: '40% Advance on Approval',
              stage: 'Advance',
              amount: 25000,
              dueDate: addDays(startDate, 2),
              status: 'Pending',
            },
          ],
          tickets: [],
          documents: [],
          scheduleEvents: [
            {
              id: `sch-${Date.now()}`,
              projectId: projId,
              title: 'Initial Site Inspection Visit',
              eventType: 'Site Visit',
              date: startDate,
              timeSlot: lead.timeSlot || '11:00 AM – 01:00 PM',
              assignedWorkers: 'Rahul Mahto',
            },
          ],
        };
        created = newProject;
        return {
          ...prev,
          projects: [newProject, ...prev.projects],
          leads: prev.leads.map((l) =>
            l.id === leadId ? { ...l, status: 'Converted', convertedProjectId: projId } : l
          ),
        };
      });
      return created;
    },
    [todayISO]
  );

  const addRateItem = useCallback((item: Omit<RateItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      rateList: [...prev.rateList, { ...item, id: `rate-${Date.now()}` }],
    }));
  }, []);

  const updateRateItem = useCallback((rateId: string, patch: Partial<Omit<RateItem, 'id'>>) => {
    setState((prev) => ({
      ...prev,
      rateList: prev.rateList.map((r) => (r.id === rateId ? { ...r, ...patch } : r)),
    }));
  }, []);

  const uploadPaymentScreenshot = useCallback(
    (projectId: string, paymentId: string, screenshotUrl: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                payments: p.payments.map((pay) =>
                  pay.id === paymentId
                    ? { ...pay, screenshotUrl, status: 'Submitted' }
                    : pay
                ),
              }
            : p
        ),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.admin.uid,
        recipientRole: 'admin',
        title: 'Payment Proof Uploaded',
        message: 'Client uploaded payment screenshot for verification.',
        channel: 'push',
        projectId,
      });
    },
    [pushNotification]
  );

  const markPaymentPaid = useCallback(
    (projectId: string, paymentId: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                payments: p.payments.map((pay) =>
                  pay.id === paymentId
                    ? {
                        ...pay,
                        status: 'Paid',
                        receiptNumber:
                          pay.receiptNumber || `ISB-RCP-2026-${String(Date.now()).slice(-3)}`,
                        paidAt: todayISO,
                      }
                    : pay
                ),
              }
            : p
        ),
      }));
    },
    [todayISO]
  );

  const createTicket = useCallback(
    (
      projectId: string,
      input: { category: TicketCategory; subject: string; description: string }
    ) => {
      if (!user) return;
      const tkt: SupportTicket = {
        id: `tkt-${Date.now()}`,
        projectId,
        category: input.category,
        subject: input.subject.trim(),
        description: input.description.trim(),
        status: 'Open',
        authorUid: user.uid,
        createdAt: todayISO,
        messages: [
          {
            id: `msg-${Date.now()}`,
            senderUid: user.uid,
            senderName: user.name,
            senderRole: user.role === 'admin' ? 'admin' : 'client',
            text: input.description.trim(),
            createdAt: todayISO,
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId ? { ...p, tickets: [tkt, ...p.tickets] } : p
        ),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.admin.uid,
        recipientRole: 'admin',
        title: `New ${input.category} Ticket`,
        message: input.subject,
        channel: 'whatsapp',
        projectId,
      });
    },
    [pushNotification, todayISO, user]
  );

  const replyToTicket = useCallback(
    (projectId: string, ticketId: string, text: string) => {
      if (!user || !text.trim()) return;
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          return {
            ...p,
            tickets: p.tickets.map((tkt) =>
              tkt.id === ticketId
                ? {
                    ...tkt,
                    messages: [
                      ...tkt.messages,
                      {
                        id: `msg-${Date.now()}`,
                        senderUid: user.uid,
                        senderName: user.name,
                        senderRole: user.role === 'admin' ? 'admin' : 'client',
                        text: text.trim(),
                        createdAt: todayISO,
                      },
                    ],
                  }
                : tkt
            ),
          };
        }),
      }));
      if (user.role === 'admin') {
        pushNotification({
          recipientUid: DEMO_ACCOUNTS.client.uid,
          recipientRole: 'client',
          title: 'Ticket Reply from Rahul Mahto',
          message: text.trim(),
          channel: 'whatsapp',
          projectId,
        });
      }
    },
    [pushNotification, todayISO, user]
  );

  const updateTicketStatus = useCallback(
    (projectId: string, ticketId: string, status: TicketStatus) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                tickets: p.tickets.map((tkt) =>
                  tkt.id === ticketId ? { ...tkt, status } : tkt
                ),
              }
            : p
        ),
      }));
    },
    []
  );

  const submitProjectReview = useCallback(
    (projectId: string, review: Omit<ProjectReview, 'submittedAt'>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? { ...p, review: { ...review, submittedAt: todayISO } }
            : p
        ),
      }));
    },
    [todayISO]
  );

  const claimProjectWarranty = useCallback(
    (projectId: string, reason: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId || !p.warranty) return p;
          return {
            ...p,
            warranty: {
              ...p.warranty,
              claimStatus: 'Claimed',
              claimReason: reason.trim(),
              claimedAt: todayISO,
            },
          };
        }),
      }));
      pushNotification({
        recipientUid: DEMO_ACCOUNTS.admin.uid,
        recipientRole: 'admin',
        title: 'Warranty Claim Submitted',
        message: reason.trim(),
        channel: 'whatsapp',
        projectId,
      });
    },
    [pushNotification, todayISO]
  );

  const markNotificationRead = useCallback((notifId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    setState({
      projects: INITIAL_PROJECTS,
      leads: INITIAL_LEADS,
      rateList: INITIAL_RATE_LIST,
      consultants: INITIAL_CONSULTANTS,
      notifications: INITIAL_NOTIFICATIONS,
    });
  }, []);

  const unreadCount = state.notifications.filter(
    (n) => !n.read && (!user || n.recipientRole === user.role || user.role === 'admin')
  ).length;

  return (
    <PortalContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        language,
        setLanguage,
        todayISO,
        projects: state.projects,
        leads: state.leads,
        rateList: state.rateList,
        consultants: state.consultants,
        notifications: state.notifications,
        unreadCount,
        cloudSynced,
        loginDemoRole,
        sendOtp,
        verifyOtp,
        signInWithGoogle,
        logout,
        syncSeedToFirestore,
        updateProjectStatus,
        addGanttActivity,
        updateGanttActivity,
        deleteGanttActivity,
        applyGanttTemplate,
        addActivityComment,
        inviteConsultantToProject,
        addSiteUpdate,
        addScheduleEvent,
        addProjectDocument,
        respondToEstimate,
        createEstimateVersion,
        submitLeadRequest,
        convertLeadToProject,
        addRateItem,
        updateRateItem,
        uploadPaymentScreenshot,
        markPaymentPaid,
        createTicket,
        replyToTicket,
        updateTicketStatus,
        submitProjectReview,
        claimProjectWarranty,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
