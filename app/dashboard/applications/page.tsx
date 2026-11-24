"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { authFetch } from '@/lib/authFetch';
import { theme } from '@/lib/theme';
import { getCountrySlug } from '@/lib/countrySlugMap';
import {
  APPLICATION_STATUS_LABEL,
  APPLICATION_STATUS_STYLE,
  isApplicationStatus,
} from '@/lib/constants/applicationStatus';
import { Loader2, Mail, Phone, ExternalLink, FileCheck, ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';

interface Application {
  id: string;
  appliedAt: string;
  method: 'in_app' | 'email' | 'phone' | 'link';
  hasCoverLetter: boolean;
  status: string | null;
  sent: {
    name: string | null;
    email: string | null;
    phone: string | null;
    coverLetter: string | null;
    answers: { question: string; answer: string }[];
  } | null;
  job: {
    id: string;
    title: string;
    company: string | null;
    slug: string;
    country: string[] | null;
    status: string;
  } | null;
}

function buildJobUrl(slug: string, country?: string[] | null): string {
  const first = (country || []).find((c) => c.toLowerCase() !== 'global');
  if (!first) return `/jobs/${slug}`;
  return `/jobs/${getCountrySlug(first)}/${slug}`;
}

const METHOD_LABELS: Record<string, { label: string; icon: React.ElementType }> = {
  in_app: { label: 'In-app', icon: FileCheck },
  email: { label: 'Email', icon: Mail },
  phone: { label: 'WhatsApp', icon: Phone },
  link: { label: 'External site', icon: ExternalLink },
};

export default function MyApplicationsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<Application[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/auth?redirect=/dashboard/applications'); return; }
      const res = await authFetch('/api/applications/mine');
      const data = await res.json();
      setApplications(data.applications || []);
      setLoading(false);
    };
    init();
  }, [router]);

  const withdraw = async (app: Application) => {
    if (!window.confirm(`Withdraw your application${app.job ? ` for ${app.job.title}` : ''}? The employer will no longer see it. You can apply again later.`)) return;
    setWithdrawingId(app.id);
    setError(null);
    try {
      const res = await authFetch(`/api/applications/${app.id}`, { method: 'DELETE' });
      if (res.ok) {
        setApplications((prev) => prev.filter((a) => a.id !== app.id));
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Could not withdraw this application. Please try again.');
      }
    } finally {
      setWithdrawingId(null);
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" /></div>;
  }

  return (
    <div className="min-h-screen px-4 py-8" style={{ backgroundColor: '#EEF1F7' }}>
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => router.push('/dashboard')} className="p-2 -ml-2 rounded-lg hover:bg-gray-200/50">
            <ArrowLeft size={20} className="text-gray-500" />
          </button>
          <h1 className="text-2xl font-bold text-gray-900">My Applications</h1>
        </div>

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

        {applications.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-500 shadow-sm">
            You haven&apos;t applied to any jobs yet.{' '}
            <Link prefetch={false} href="/jobs" className="font-medium underline" style={{ color: theme.colors.primary.DEFAULT }}>
              Browse jobs
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => {
              const methodInfo = METHOD_LABELS[app.method] || METHOD_LABELS.link;
              const MethodIcon = methodInfo.icon;
              const jobIsLive = app.job?.status === 'active';
              const isOpen = openId === app.id;
              const status = isApplicationStatus(app.status) ? app.status : null;
              return (
                <div key={app.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      {app.job ? (
                        <Link prefetch={false} href={buildJobUrl(app.job.slug, app.job.country)} className="font-medium text-gray-900 hover:underline truncate block">
                          {app.job.title}
                        </Link>
                      ) : (
                        <span className="font-medium text-gray-400">Job no longer available</span>
                      )}
                      <div className="text-sm text-gray-500 truncate">
                        {app.job?.company || 'Confidential Employer'}
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
                        <span>{new Date(app.appliedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        {app.job && !jobIsLive && (
                          <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">Job closed</span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      {status && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-medium" style={APPLICATION_STATUS_STYLE[status]}>
                          {APPLICATION_STATUS_LABEL[status]}
                        </span>
                      )}
                      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-50 text-gray-600">
                        <MethodIcon size={13} />
                        {methodInfo.label}
                      </div>
                    </div>
                  </div>

                  {app.sent && (
                    <>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => setOpenId(isOpen ? null : app.id)}
                          className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900"
                        >
                          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          {isOpen ? 'Hide what I sent' : 'View what I sent'}
                        </button>
                        <button
                          type="button"
                          onClick={() => withdraw(app)}
                          disabled={withdrawingId === app.id}
                          className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                        >
                          {withdrawingId === app.id ? 'Withdrawing...' : 'Withdraw'}
                        </button>
                      </div>
                      {isOpen && (
                        <div className="mt-3 space-y-3 text-sm text-gray-700">
                          <div className="text-xs text-gray-500 space-y-0.5">
                            {app.sent.name && <div>Name: {app.sent.name}</div>}
                            {app.sent.email && <div>Email: {app.sent.email}</div>}
                            {app.sent.phone && <div>Phone: {app.sent.phone}</div>}
                          </div>
                          {app.sent.coverLetter && (
                            <div>
                              <div className="text-xs font-medium text-gray-500 mb-1">Cover letter</div>
                              <p className="whitespace-pre-wrap">{app.sent.coverLetter}</p>
                            </div>
                          )}
                          {app.sent.answers.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-xs font-medium text-gray-500">Your answers</div>
                              {app.sent.answers.map((a, i) => (
                                <div key={i}>
                                  <div className="text-xs text-gray-500">{i + 1}. {a.question}</div>
                                  <p className="whitespace-pre-wrap">{a.answer || '—'}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
