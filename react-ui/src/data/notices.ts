/**
 * MOCK DATA ONLY — fictional circulars shaped like the real `Notice` type
 * (ui/src/lib/types.ts). Dates are plausible; titles are invented.
 */
export interface NoticeLink {
  url: string;
  label: string;
}

export interface Notice {
  date: string;
  title: string;
  links: NoticeLink[];
}

const PDF = (label: string): NoticeLink => ({ url: '/mock/notice.pdf', label });
const PAGE = (label: string): NoticeLink => ({ url: '/mock/notice.html', label });

export const NOTICES: Notice[] = [
  { date: '2026-11-28', title: 'Renewal of pharmacist registration — 2026–27 cycle opens', links: [PDF('Circular'), PAGE('Fee schedule')] },
  { date: '2026-11-19', title: 'Revised fee structure for new registrations and renewals', links: [PDF('GO 214')] },
  { date: '2026-11-04', title: 'List of approved pharmacy institutions for the 2026–27 academic year', links: [PDF('Annexure A')] },
  { date: '2026-10-22', title: 'D.Pharm admission counselling — first phase schedule', links: [PDF('Schedule'), PDF('Instructions'), PAGE('Portal')] },
  { date: '2026-10-09', title: 'Clarification on continuing education credit requirements', links: [PDF('Clarification')] },
  { date: '2026-09-30', title: 'Suspension of three registrations under Section 42 — final order', links: [PDF('Order')] },
  { date: '2026-09-17', title: 'Display of registration certificate at the place of practice', links: [PDF('Circular'), PAGE('FAQ')] },
  { date: '2026-08-29', title: 'Verification drive for contact details of registered pharmacists', links: [PDF('Notice')] },
  { date: '2026-08-11', title: 'B.Pharm internship completion certificates — submission window', links: [PDF('Format'), PDF('Checklist')] },
  { date: '2026-07-24', title: 'Public hearing on draft continuing education rules', links: [PDF('Draft rules'), PAGE('Comments')] },
  { date: '2026-07-02', title: 'Results of the pharmacist registration examination, June 2026', links: [PDF('Results'), PDF('Toppers')] },
  { date: '2026-06-18', title: 'Holiday schedule for the council office, July–September 2026', links: [PDF('Calendar')] },
  { date: '2026-05-27', title: 'Mandatory Aadhaar linkage for new registrations', links: [PDF('Circular'), PAGE('Steps')] },
  { date: '2026-05-06', title: 'Transfer of registration from other state councils — procedure', links: [PDF('Procedure'), PDF('Form T')] },
  { date: '2025-12-19', title: 'Annual renewal window closes 31 December 2025', links: [PDF('Reminder')] },
  { date: '2025-12-02', title: 'List of registrations cancelled for non-renewal, 2025', links: [PDF('Annexure')] },
  { date: '2025-11-14', title: 'Pharm.D qualifying examination — centre list', links: [PDF('Centres')] },
  { date: '2025-10-21', title: 'Guidelines for pharmacy practice in rural primary health centres', links: [PDF('Guidelines'), PAGE('Summary')] },
  { date: '2025-09-08', title: 'Anti-ragging committee notification for pharmacy institutions', links: [PDF('Notification')] },
  { date: '2025-08-15', title: 'Independence Day — office closed', links: [] },
  { date: '2025-07-30', title: 'Online portal downtime: 2–4 August 2025', links: [PDF('Advisory')] },
  { date: '2025-06-25', title: 'Revised syllabus for the registration examination', links: [PDF('Syllabus'), PDF('Errata')] },
  { date: '2025-05-12', title: 'Vacancy notification: registrar and assistant registrar posts', links: [PDF('Notification'), PAGE('Apply')] },
  { date: '2025-04-03', title: 'Submission of annual practice returns for 2024–25', links: [PDF('Return format')] },
  { date: '2024-12-11', title: 'Renewal fee revision effective 1 January 2025', links: [PDF('GO 317')] },
  { date: '2024-10-28', title: 'Registration examination schedule, November 2024', links: [PDF('Schedule')] },
  { date: '2024-09-05', title: 'Notice to institutions offering unapproved D.Pharm courses', links: [PDF('Notice')] },
  { date: '2024-07-19', title: 'Counseling for qualified candidates — seat matrix', links: [PDF('Matrix'), PAGE('Portal')] },
  { date: '2024-05-22', title: 'Records retention policy for council examinations', links: [PDF('Policy')] },
  { date: '2024-03-08', title: 'International Women’s Day — office hours', links: [] },
  { date: '2024-01-16', title: 'Migration of legacy registration records completed', links: [PDF('Note')] },
];
