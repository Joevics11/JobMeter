// lib/locations/roleFamilies.ts
// Role groups used by the location pages ("Nursing jobs in Lekki").
// One definition shared by eligibility checks and by the page that lists jobs,
// so what qualifies a page is exactly what the page shows.
//
// Matching is done on the lowercase text "<title> <role_category>". Patterns are
// plain alternations (no lookaheads / word-boundary escapes) so they behave the
// same in JavaScript and in Postgres (~). `exclude` keeps overlapping groups
// apart (e.g. "sales manager" is not also a plain "sales" job).

export interface RoleFamily {
  key: string;     // url + db key
  label: string;   // "Nursing"
  noun: string;    // "nursing jobs" / "accountant jobs"
  include: string;
  exclude?: string;
}

export const ROLE_FAMILIES: RoleFamily[] = [
  { key: 'nursing', label: 'Nursing', noun: 'nursing jobs', include: 'nurse|nursing|midwife', exclude: 'nursery' },
  { key: 'teaching', label: 'Teaching', noun: 'teaching jobs', include: 'teacher|teaching|lecturer|tutor|instructor' },
  { key: 'accounting', label: 'Accounting', noun: 'accounting jobs', include: 'accountant|accounting|bookkeep' },
  { key: 'sales', label: 'Sales representative', noun: 'sales representative jobs', include: 'sales', exclude: 'manager|head of sales|engineer' },
  { key: 'sales-manager', label: 'Sales manager', noun: 'sales manager jobs', include: 'sales manager|head of sales' },
  { key: 'customer-service', label: 'Customer service', noun: 'customer service jobs', include: 'customer service|customer care|customer support|call cent|helpdesk|help desk', exclude: 'manager' },
  { key: 'marketing', label: 'Marketing', noun: 'marketing jobs', include: 'marketing', exclude: 'manager' },
  { key: 'marketing-manager', label: 'Marketing manager', noun: 'marketing manager jobs', include: 'marketing manager' },
  { key: 'social-media', label: 'Social media', noun: 'social media jobs', include: 'social media' },
  { key: 'administration', label: 'Administration', noun: 'administrative jobs', include: 'administrative|admin officer|office assistant|secretary|office manager' },
  { key: 'executive-assistant', label: 'Executive assistant', noun: 'executive and personal assistant jobs', include: 'executive assistant|personal assistant|virtual assistant' },
  { key: 'receptionist', label: 'Receptionist', noun: 'receptionist jobs', include: 'receptionist|front desk' },
  { key: 'software', label: 'Software development', noun: 'software developer jobs', include: 'software|developer|frontend|front-end|backend|back-end|full stack|full-stack|programmer|web dev', exclude: 'business developer|property developer|real estate developer' },
  { key: 'it-support', label: 'IT support', noun: 'IT support jobs', include: 'it support|network engineer|system admin|helpdesk' },
  { key: 'engineering', label: 'Engineering', noun: 'engineering jobs', include: 'engineer', exclude: 'software|sales engineer|network engineer' },
  { key: 'driving', label: 'Driving', noun: 'driver jobs', include: 'driver|chauffeur' },
  { key: 'security', label: 'Security', noun: 'security jobs', include: 'security officer|security guard|security manager|security supervisor' },
  { key: 'human-resources', label: 'Human resources', noun: 'HR jobs', include: 'human resources|hr officer|hr manager|hr assistant|hr executive|recruit|talent acquisition' },
  { key: 'finance-audit', label: 'Finance and audit', noun: 'finance and audit jobs', include: 'financ|audit' },
  { key: 'logistics', label: 'Logistics', noun: 'logistics jobs', include: 'logistics|supply chain|warehouse|dispatch|storekeeper' },
  { key: 'procurement', label: 'Procurement', noun: 'procurement jobs', include: 'procurement|purchasing' },
  { key: 'design', label: 'Design', noun: 'design jobs', include: 'graphic|designer|ui ux|illustrat' },
  { key: 'video-editing', label: 'Video editing', noun: 'video editor jobs', include: 'video editor|videograph|motion graphic' },
  { key: 'content', label: 'Content', noun: 'content and writing jobs', include: 'content creator|content writer|content manager|copywrit|content strateg' },
  { key: 'medical', label: 'Medical', noun: 'medical jobs', include: 'doctor|physician|pharmac|medical|clinic', exclude: 'nurse|nursing|doctoral' },
  { key: 'hospitality', label: 'Hospitality', noun: 'hospitality jobs', include: 'chef|cook|waiter|waitress|hotel|barista|restaurant|kitchen' },
  { key: 'internships', label: 'Internships', noun: 'internships', include: 'intern |intern$|interns|internship|trainee' },
  { key: 'data', label: 'Data', noun: 'data jobs', include: 'data analyst|data scientist|data entry|data annotat' },
  { key: 'project-management', label: 'Project management', noun: 'project manager jobs', include: 'project manager|project coordinator|program manager' },
  { key: 'operations-manager', label: 'Operations manager', noun: 'operations manager jobs', include: 'operations manager' },
  { key: 'business-development', label: 'Business development', noun: 'business development jobs', include: 'business development|sales development' },
  { key: 'product-manager', label: 'Product manager', noun: 'product manager jobs', include: 'product manager' },
  { key: 'account-management', label: 'Account management', noun: 'account manager jobs', include: 'account manager|relationship manager|client relations' },
  { key: 'real-estate', label: 'Real estate', noun: 'real estate jobs', include: 'real estate|property' },
  { key: 'legal', label: 'Legal', noun: 'legal jobs', include: 'lawyer|legal|counsel|paralegal|compliance' },
  { key: 'cashier', label: 'Cashier', noun: 'cashier jobs', include: 'cashier|teller' },
  { key: 'technician', label: 'Technician', noun: 'technician jobs', include: 'technician|electrician|mechanic|plumber' },
];

export const FAMILY_BY_KEY: Record<string, RoleFamily> = Object.fromEntries(ROLE_FAMILIES.map((f) => [f.key, f]));

const compiled = ROLE_FAMILIES.map((f) => ({
  key: f.key,
  inc: new RegExp(f.include),
  exc: f.exclude ? new RegExp(f.exclude) : null,
}));

/** Text a job is matched on. Must mirror the SQL used for eligibility counts. */
export function jobText(title: string | null | undefined, roleCategory: string | null | undefined): string {
  return `${title ?? ''} ${roleCategory ?? ''}`.toLowerCase();
}

export function matchesFamily(text: string, key: string): boolean {
  const f = compiled.find((c) => c.key === key);
  if (!f) return false;
  return f.inc.test(text) && !(f.exc && f.exc.test(text));
}

export function familiesForText(text: string): string[] {
  return compiled.filter((c) => c.inc.test(text) && !(c.exc && c.exc.test(text))).map((c) => c.key);
}
