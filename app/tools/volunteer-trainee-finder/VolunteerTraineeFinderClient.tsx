"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { theme } from '@/lib/theme';
import JobCard, { JobUI } from '@/components/jobs/JobCard';
import MatchBreakdownModal, { MatchBreakdownModalData } from '@/components/jobs/MatchBreakdownModal';
import { Search, X, HeartHandshake } from 'lucide-react';
import { scoreJob, JobRow, UserOnboardingData } from '@/lib/matching/matchEngine';

const STORAGE_KEYS = { SAVED_JOBS: 'saved_jobs', APPLIED_JOBS: 'applied_jobs' };
const JOBS_PER_PAGE = 20;
const MAX_FETCH = 300;

type TypeTab = 'all' | 'volunteer' | 'trainee';
type SortKey = 'date' | 'closing' | 'match';

const TABS: { key: TypeTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'volunteer', label: 'Volunteer' },
  { key: 'trainee', label: 'Trainee / Training' },
];

const SECTORS = [
  'Technology', 'Marketing', 'Sales', 'Design', 'Finance', 'Healthcare', 'Education',
  'Engineering', 'Admin', 'Customer Service', 'Legal', 'HR', 'Media', 'Nonprofit',
];
const LOCATIONS = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Benin City', 'Remote'];

const companyName = (c: any): string =>
  typeof c === 'string' ? c : c?.name || 'Confidential Employer';

const locationText = (loc: any): string => {
  if (typeof loc === 'string') return loc;
  if (!loc) return 'Location not specified';
  if (loc.remote) return 'Remote';
  const parts = [loc.city, loc.state, loc.country].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Location not specified';
};

const isFeaturedNow = (job: any) =>
  !!job.is_featured && (!job.featured_until || new Date(job.featured_until).getTime() > Date.now());

export function VolunteerTraineeFinderClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [onboarding, setOnboarding] = useState<UserOnboardingData | null>(null);
  const [savedJobs, setSavedJobs] = useState<string[]>([]);
  const [appliedJobs, setAppliedJobs] = useState<string[]>([]);
  const [matchModalOpen, setMatchModalOpen] = useState(false);
  const [matchModalData, setMatchModalData] = useState<MatchBreakdownModalData | null>(null);

  const [tab, setTab] = useState<TypeTab>('all');
  const [sortBy, setSortBy] = useState<SortKey>('date');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sectorFilter, setSectorFilter] = useState<string[]>([]);
  const [locationFilter, setLocationFilter] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  // Restore state from the URL once.
  useEffect(() => {
    const t = searchParams.get('type');
    if (t === 'volunteer' || t === 'trainee') setTab(t);
    const q = searchParams.get('search');
    if (q) setSearchQuery(q);
    const s = searchParams.get('sector');
    if (s) setSectorFilter(s.split(','));
    const l = searchParams.get('location');
    if (l) setLocationFilter(l.split(','));
    const p = parseInt(searchParams.get('page') || '1', 10);
    if (p > 1) setPage(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SAVED_JOBS);
      if (saved) setSavedJobs(JSON.parse(saved));
      const applied = localStorage.getItem(STORAGE_KEYS.APPLIED_JOBS);
      if (applied) setAppliedJobs(JSON.parse(applied));
    } catch {}
  }, []);

  // Listings come straight from Supabase (not the jobs worker), so new
  // volunteer/trainee posts show up without waiting on the feed.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('jobs')
        .select(
          'id, slug, title, role, company, location, sector, employment_type, experience_level, ' +
          'skills_required, related_roles, ai_enhanced_roles, ai_enhanced_skills, posted_date, created_at, ' +
          'deadline, listing_type, stipend_type, duration_text, offers_certificate, is_featured, featured_until'
        )
        .in('listing_type', ['volunteer', 'trainee'])
        .eq('approval_status', 'approved')
        .eq('status', 'active')
        .order('posted_date', { ascending: false })
        .limit(MAX_FETCH);
      if (cancelled) return;
      if (error) console.error('Error fetching volunteer/trainee listings:', error);
      setRows(data || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!user) { setOnboarding(null); return; }
    (async () => {
      const { data } = await supabase.from('onboarding_data').select('*').eq('user_id', user.id).maybeSingle();
      if (data) {
        setOnboarding({
          target_roles: data.target_roles || [],
          cv_skills: data.cv_skills || [],
          preferred_locations: data.preferred_locations || [],
          experience_level: data.experience_level || null,
          salary_min: data.salary_min || null,
          salary_max: data.salary_max || null,
          job_type: data.job_type || null,
          sector: data.sector || null,
        });
      }
    })();
  }, [user]);

  // Filter -> score -> sort across the WHOLE result set, then paginate.
  // (Sorting after pagination would only reorder the current page.)
  const processed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = rows.filter((job) => {
      if (tab !== 'all' && job.listing_type !== tab) return false;
      if (q) {
        const hay = `${job.title || ''} ${companyName(job.company)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (sectorFilter.length && !sectorFilter.includes(job.sector)) return false;
      if (locationFilter.length) {
        const ok = locationFilter.some((f) => {
          if (f === 'Remote') return job.location?.remote === true;
          const fl = f.toLowerCase();
          return ['city', 'state', 'country'].some((k) => (job.location?.[k] || '').toLowerCase().includes(fl));
        });
        if (!ok) return false;
      }
      return true;
    });

    const scored = list.map((job) => {
      let score = 0;
      let breakdown: any = null;
      if (user && onboarding) {
        try {
          const jobRow: JobRow = {
            role: job.role || job.title,
            related_roles: job.related_roles,
            ai_enhanced_roles: job.ai_enhanced_roles,
            skills_required: job.skills_required,
            ai_enhanced_skills: job.ai_enhanced_skills,
            location: job.location,
            experience_level: job.experience_level,
            salary_range: null, // unpaid: salary must not skew the match
            employment_type: job.employment_type,
            sector: job.sector,
          };
          const r = scoreJob(jobRow, onboarding);
          breakdown = r.breakdown;
          const rs = Math.min(80, r.breakdown.rolesScore + r.breakdown.skillsScore + r.breakdown.sectorScore);
          score = Math.round(rs + r.breakdown.locationScore + r.breakdown.experienceScore + r.breakdown.typeScore);
        } catch {}
      }
      return { job, score, breakdown };
    });

    const time = (d: any) => (d ? new Date(d).getTime() : 0);
    scored.sort((a, b) => {
      // Promoted (featured) listings lead every sort.
      const fa = isFeaturedNow(a.job) ? 1 : 0;
      const fb = isFeaturedNow(b.job) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      if (sortBy === 'match') return b.score - a.score || time(b.job.posted_date) - time(a.job.posted_date);
      if (sortBy === 'closing') {
        const da = a.job.deadline ? time(a.job.deadline) : Infinity;
        const db = b.job.deadline ? time(b.job.deadline) : Infinity;
        return da - db;
      }
      return time(b.job.posted_date || b.job.created_at) - time(a.job.posted_date || a.job.created_at);
    });
    return scored;
  }, [rows, tab, searchQuery, sectorFilter, locationFilter, sortBy, user, onboarding]);

  const totalPages = Math.max(1, Math.ceil(processed.length / JOBS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = processed.slice((currentPage - 1) * JOBS_PER_PAGE, currentPage * JOBS_PER_PAGE);

  const toUI = (item: { job: any; score: number; breakdown: any }): JobUI => {
    const { job, score, breakdown } = item;
    const typeLabel = job.listing_type === 'volunteer' ? 'Volunteer' : 'Trainee';
    const extras = [
      job.stipend_type === 'allowance' ? 'Allowance' : 'Non-paid',
      job.duration_text || null,
    ].filter(Boolean).join(' · ');
    return {
      id: job.id,
      slug: job.slug || job.id,
      title: job.title || 'Untitled Listing',
      company: companyName(job.company),
      location: locationText(job.location),
      salary: extras,
      match: user ? score : 0,
      calculatedTotal: user ? score : 0,
      type: typeLabel,
      breakdown: user ? breakdown : null,
      postedDate: job.posted_date || job.created_at || null,
    };
  };

  const syncURL = (next: { type?: TypeTab; search?: string; sector?: string[]; location?: string[]; page?: number }) => {
    const params = new URLSearchParams();
    const t = next.type ?? tab;
    const q = next.search ?? searchQuery;
    const s = next.sector ?? sectorFilter;
    const l = next.location ?? locationFilter;
    const p = next.page ?? page;
    if (t !== 'all') params.set('type', t);
    if (q) params.set('search', q);
    if (s.length) params.set('sector', s.join(','));
    if (l.length) params.set('location', l.join(','));
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    router.replace(`/tools/volunteer-trainee-finder${qs ? `?${qs}` : ''}`, { scroll: false });
  };

  const toggle = (kind: 'sector' | 'location', value: string) => {
    const cur = kind === 'sector' ? sectorFilter : locationFilter;
    const next = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
    if (kind === 'sector') setSectorFilter(next); else setLocationFilter(next);
    setPage(1);
    syncURL(kind === 'sector' ? { sector: next, page: 1 } : { location: next, page: 1 });
  };

  const clearAll = () => {
    setSearchQuery(''); setSectorFilter([]); setLocationFilter([]); setPage(1);
    syncURL({ search: '', sector: [], location: [], page: 1 });
  };

  const persist = (key: string, ids: string[]) => {
    try { localStorage.setItem(key, JSON.stringify(ids)); } catch {}
  };
  const handleSave = (id: string) => {
    const next = savedJobs.includes(id) ? savedJobs.filter((x) => x !== id) : [...savedJobs, id];
    setSavedJobs(next); persist(STORAGE_KEYS.SAVED_JOBS, next);
  };
  const handleApply = (id: string) => {
    const next = appliedJobs.includes(id) ? appliedJobs.filter((x) => x !== id) : [...appliedJobs, id];
    setAppliedJobs(next); persist(STORAGE_KEYS.APPLIED_JOBS, next);
  };
  const handleShowBreakdown = (job: JobUI) => {
    setMatchModalData({
      breakdown: job.breakdown || {
        rolesScore: 0, skillsScore: 0, sectorScore: 0, locationScore: 0,
        experienceScore: 0, salaryScore: 0, typeScore: 0,
      },
      totalScore: job.calculatedTotal || job.match || 0,
      jobTitle: job.title,
      companyName: job.company,
    });
    setMatchModalOpen(true);
  };

  const hasFilters = !!searchQuery || sectorFilter.length > 0 || locationFilter.length > 0;
  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-sm transition-colors ${active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`;

  return (
    <>
      {/* Type tabs */}
      <div className="flex flex-wrap gap-2 mb-4">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => { setTab(key); setPage(1); syncURL({ type: key, page: 1 }); }}
            className={chip(tab === key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Search + filters */}
      <div className="bg-white rounded-2xl p-4 mb-6" style={{ border: `1px solid ${theme.colors.border.DEFAULT}` }}>
        <form
          onSubmit={(e) => { e.preventDefault(); setPage(1); syncURL({ search: searchQuery, page: 1 }); }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search volunteer and trainee listings..."
            className="flex-1 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button type="submit" aria-label="Search" className="px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 flex items-center justify-center">
            <Search size={18} />
          </button>
        </form>

        <button onClick={() => setFiltersOpen((o) => !o)} className="mt-3 text-sm text-blue-600 hover:underline">
          {filtersOpen ? 'Hide filters' : 'Filter by sector and location'}
        </button>

        {filtersOpen && (
          <div className="pt-4 mt-3 border-t space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Sector</label>
              <div className="flex flex-wrap gap-2">
                {SECTORS.map((s) => (
                  <button key={s} onClick={() => toggle('sector', s)} className={chip(sectorFilter.includes(s))}>{s}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
              <div className="flex flex-wrap gap-2">
                {LOCATIONS.map((l) => (
                  <button key={l} onClick={() => toggle('location', l)} className={chip(locationFilter.includes(l))}>{l}</button>
                ))}
              </div>
            </div>
            {hasFilters && (
              <button onClick={clearAll} className="text-sm text-red-600 hover:text-red-700 flex items-center gap-1">
                <X size={14} /> Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Summary + sort */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-600">
          {loading ? 'Loading...' : `${processed.length.toLocaleString()} listing${processed.length === 1 ? '' : 's'} found`}
          {hasFilters && ' (filtered)'}
        </p>
        <select
          value={sortBy}
          onChange={(e) => { setSortBy(e.target.value as SortKey); setPage(1); }}
          className="text-sm border border-gray-300 rounded-md px-3 py-1.5 outline-none cursor-pointer"
        >
          <option value="date">Newest first</option>
          <option value="closing">Closing soon</option>
          {user && onboarding && <option value="match">Best match</option>}
        </select>
      </div>

      {/* List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
        <div className="divide-y" style={{ borderColor: theme.colors.border.DEFAULT }}>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <p style={{ color: theme.colors.text.secondary }}>Loading listings...</p>
            </div>
          ) : pageItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
              <HeartHandshake size={48} className="text-gray-400 mb-4" />
              <p className="text-base font-medium mb-2" style={{ color: theme.colors.text.primary }}>
                {hasFilters ? 'No listings match your filters' : 'No volunteer or trainee listings yet'}
              </p>
              <p className="text-sm mb-4" style={{ color: theme.colors.text.secondary }}>
                {hasFilters ? 'Try adjusting your filters.' : 'Organisations are just getting started here. Check back soon, or post one yourself.'}
              </p>
              {hasFilters ? (
                <button onClick={clearAll} className="text-blue-600 hover:underline">Clear filters</button>
              ) : (
                <a href="/submit" className="text-blue-600 hover:underline">Post a volunteer or trainee listing</a>
              )}
            </div>
          ) : (
            pageItems.map((item) => (
              <JobCard
                key={item.job.id}
                job={toUI(item)}
                savedJobs={savedJobs}
                appliedJobs={appliedJobs}
                onSave={handleSave}
                onApply={handleApply}
                onShowBreakdown={handleShowBreakdown}
                showMatch={false}
              />
            ))
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mb-6">
          <button
            onClick={() => { const p = Math.max(1, currentPage - 1); setPage(p); syncURL({ page: p }); }}
            disabled={currentPage === 1}
            className="px-4 py-2 border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">Page {currentPage} of {totalPages}</span>
          <button
            onClick={() => { const p = Math.min(totalPages, currentPage + 1); setPage(p); syncURL({ page: p }); }}
            disabled={currentPage === totalPages}
            className="px-4 py-2 border rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      )}

      <MatchBreakdownModal open={matchModalOpen} onClose={() => setMatchModalOpen(false)} data={matchModalData} />
    </>
  );
}
