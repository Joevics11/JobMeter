"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { theme } from '@/lib/theme';
import JobCard, { JobUI } from '@/components/jobs/JobCard';
import { Search, X, HeartHandshake } from 'lucide-react';

const JOBS_PER_PAGE = 20;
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
  return [loc.city, loc.state, loc.country].filter(Boolean).join(', ') || 'Location not specified';
};

export function VolunteerTraineeFinderClient() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedJobs, setSavedJobs] = useState<string[]>([]);
  const [appliedJobs, setAppliedJobs] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sectorFilter, setSectorFilter] = useState<string[]>([]);
  const [locationFilter, setLocationFilter] = useState<string[]>([]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('saved_jobs');
      if (saved) setSavedJobs(JSON.parse(saved));
      const applied = localStorage.getItem('applied_jobs');
      if (applied) setAppliedJobs(JSON.parse(applied));
    } catch {}
  }, []);

  // Fetch: active, approved jobs whose type is 'volunteer'.
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('id, slug, title, company, location, sector, employment_type, posted_date, created_at')
        .eq('listing_type', 'volunteer')
        .eq('approval_status', 'approved')
        .eq('status', 'active')
        .order('posted_date', { ascending: false })
        .limit(300);
      if (error) console.error('Error fetching volunteer listings:', error);
      setRows(data || []);
      setLoading(false);
    })();
  }, []);

  // Filter
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((job) => {
      if (q && !`${job.title || ''} ${companyName(job.company)}`.toLowerCase().includes(q)) return false;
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
  }, [rows, searchQuery, sectorFilter, locationFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / JOBS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * JOBS_PER_PAGE, currentPage * JOBS_PER_PAGE);

  const toUI = (job: any): JobUI => ({
    id: job.id,
    slug: job.slug || job.id,
    title: job.title || 'Untitled Listing',
    company: companyName(job.company),
    location: locationText(job.location),
    salary: 'Non-paid',
    match: 0,
    calculatedTotal: 0,
    type: job.employment_type || 'Volunteer',
    breakdown: null,
    postedDate: job.posted_date || job.created_at || null,
  });

  const toggle = (kind: 'sector' | 'location', value: string) => {
    const set = kind === 'sector' ? setSectorFilter : setLocationFilter;
    set((cur) => (cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]));
    setPage(1);
  };
  const hasFilters = !!searchQuery || sectorFilter.length > 0 || locationFilter.length > 0;
  const clearAll = () => { setSearchQuery(''); setSectorFilter([]); setLocationFilter([]); setPage(1); };

  const persist = (key: string, ids: string[]) => { try { localStorage.setItem(key, JSON.stringify(ids)); } catch {} };
  const handleSave = (id: string) => {
    const next = savedJobs.includes(id) ? savedJobs.filter((x) => x !== id) : [...savedJobs, id];
    setSavedJobs(next); persist('saved_jobs', next);
  };
  const handleApply = (id: string) => {
    const next = appliedJobs.includes(id) ? appliedJobs.filter((x) => x !== id) : [...appliedJobs, id];
    setAppliedJobs(next); persist('applied_jobs', next);
  };

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-sm transition-colors ${active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`;

  return (
    <>
      <div className="bg-white rounded-2xl p-4 mb-6" style={{ border: `1px solid ${theme.colors.border.DEFAULT}` }}>
        <div className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Search volunteer and trainee listings..."
            className="flex-1 px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <div className="px-4 py-3 bg-blue-600 text-white rounded-xl flex items-center justify-center"><Search size={18} /></div>
        </div>
        <button onClick={() => setFiltersOpen((o) => !o)} className="mt-3 text-sm text-blue-600 hover:underline">
          {filtersOpen ? 'Hide filters' : 'Filter by sector and location'}
        </button>
        {filtersOpen && (
          <div className="pt-4 mt-3 border-t space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Sector</label>
              <div className="flex flex-wrap gap-2">
                {SECTORS.map((s) => <button key={s} onClick={() => toggle('sector', s)} className={chip(sectorFilter.includes(s))}>{s}</button>)}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
              <div className="flex flex-wrap gap-2">
                {LOCATIONS.map((l) => <button key={l} onClick={() => toggle('location', l)} className={chip(locationFilter.includes(l))}>{l}</button>)}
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

      <p className="text-sm text-gray-600 mb-4">
        {loading ? 'Loading...' : `${filtered.length.toLocaleString()} listing${filtered.length === 1 ? '' : 's'} found`}
        {hasFilters && ' (filtered)'}
      </p>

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
              {hasFilters ? (
                <button onClick={clearAll} className="text-blue-600 hover:underline">Clear filters</button>
              ) : (
                <a href="/submit" className="text-blue-600 hover:underline">Post a volunteer or trainee listing</a>
              )}
            </div>
          ) : (
            pageItems.map((job) => (
              <JobCard
                key={job.id}
                job={toUI(job)}
                savedJobs={savedJobs}
                appliedJobs={appliedJobs}
                onSave={handleSave}
                onApply={handleApply}
                onShowBreakdown={() => {}}
                showMatch={false}
              />
            ))
          )}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mb-6">
          <button onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage === 1}
            className="px-4 py-2 border rounded-lg disabled:opacity-50 hover:bg-gray-50">Previous</button>
          <span className="text-sm text-gray-600">Page {currentPage} of {totalPages}</span>
          <button onClick={() => setPage(Math.min(totalPages, currentPage + 1))} disabled={currentPage === totalPages}
            className="px-4 py-2 border rounded-lg disabled:opacity-50 hover:bg-gray-50">Next</button>
        </div>
      )}
    </>
  );
}
