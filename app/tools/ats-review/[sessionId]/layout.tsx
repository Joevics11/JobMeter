import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// A person's own saved ATS report — private, personal, and useless in search.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ATSSessionLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
