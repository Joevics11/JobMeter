// Status of an in-app application. The recruiter sets it (a recruiter opening the application
// moves it from "applied" to "viewed" automatically) and the applicant sees it on My Applications.
export const APPLICATION_STATUSES = ['applied', 'viewed', 'shortlisted', 'not_selected'] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  viewed: 'Viewed',
  shortlisted: 'Shortlisted',
  not_selected: 'Not selected',
};

export const APPLICATION_STATUS_STYLE: Record<ApplicationStatus, { background: string; color: string }> = {
  applied: { background: '#F3F4F6', color: '#4B5563' },
  viewed: { background: '#EFF6FF', color: '#1D4ED8' },
  shortlisted: { background: '#ECFDF5', color: '#047857' },
  not_selected: { background: '#FEF2F2', color: '#B91C1C' },
};

export function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return typeof value === 'string' && (APPLICATION_STATUSES as readonly string[]).includes(value);
}
