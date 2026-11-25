"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { companyToSlug } from '@/lib/quizCompanies';
import { supabase } from '@/lib/supabase';
import { theme } from '@/lib/theme';
import { useCredits } from '@/context/CreditContext';
import { ApplyPaymentModal } from '@/components/payment/ApplyPaymentModal';
import { useAuth } from '@/context/AuthContext';
import AdUnit from '@/components/ads/AdUnit';
import QuizCrossLinks from '@/components/quiz/QuizCrossLinks';
import {
  ClipboardList,
  FileText,
  ArrowLeft,
  Crown,
  Zap,
  Target,
  CheckCircle2,
} from 'lucide-react';

interface CompanyData {
  id?: string;
  name?: string;
  description?: string;
}

// Flag read by ObjectiveQuizClient so a 20-question run can't be started just by
// editing ?count=20 in the URL. Client-side only — a soft guard, not real enforcement.
export const STANDARD_FLAG = (slug: string) => `quiz_standard_ok_${slug}`;

export default function CompanyQuizClient({
  company,
  companyData,
  objectiveCount = 0,
  sections = [],
}: {
  company: string;
  companyData?: CompanyData | null;
  objectiveCount?: number;
  sections?: string[];
}) {
  const router = useRouter();
  const { credits, isPro, loading: creditsLoading, deductCredit } = useCredits();
  const { openAuthModal } = useAuth();

  // Flow: 1) choose a section  ->  2) choose a quiz type.
  // Companies with no sections (or no questions yet) skip straight to step 2.
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [useTimer, setUseTimer] = useState(false);
  const [showAllSections, setShowAllSections] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const slug = companyToSlug(company);
  const needsSection = sections.length > 0 && selectedSection === null;
  const sectionLabel = selectedSection === 'general' ? 'General (Mixed)' : selectedSection;

  /**
   * Pricing:
   *  - Quick Sprint (10 MCQ): free, no login.
   *  - Standard (20 MCQ): 1 credit, login required.
   *  - Theory AI: 1 credit, login required.
   */
  const handleQuizSelection = async (type: 'objective' | 'theory', count: number) => {
    setIsProcessing(true);

    const needsCredit = type === 'theory' || count === 20;
    if (needsCredit) {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        openAuthModal('signin');
        setIsProcessing(false);
        return;
      }
      const result = await deductCredit(1);
      if (!result.success) {
        setShowPaymentModal(true);
        setIsProcessing(false);
        return;
      }
    }

    if (type === 'objective') {
      if (count === 20) {
        try { sessionStorage.setItem(STANDARD_FLAG(slug), '1'); } catch {}
      }
      const section = selectedSection ?? 'general';
      router.push(`/tools/quiz/${slug}/objective?timer=${useTimer ? '1' : '0'}&section=${encodeURIComponent(section)}&count=${count}`);
    } else {
      router.push(`/tools/quiz/${slug}/theory${useTimer ? '?timer=1' : ''}`);
    }
    setIsProcessing(false);
  };

  const noQuestions = objectiveCount === 0;
  const paidLabel = isPro ? 'Unlimited' : '1 Credit';

  return (
    <div className="min-h-screen" style={{ backgroundColor: theme.colors.background.muted }}>
      {/* Header */}
      <div className="px-4 py-3" style={{ backgroundColor: theme.colors.primary.DEFAULT }}>
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link prefetch={false} href="/tools/quiz" className="flex items-center gap-2 text-white/80 hover:text-white text-sm">
            <ArrowLeft size={18} /> All Companies
          </Link>
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full border border-white/20">
            {isPro ? <Crown size={14} className="text-amber-300" /> : <Zap size={14} className="text-blue-200" />}
            <span className="text-white text-xs font-bold tracking-tight">
              {creditsLoading ? '…' : isPro ? 'PRO PLAN' : `${credits ?? 0} CREDITS`}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="lg:hidden mb-6"><AdUnit slot="9639744264" format="auto" /></div>

        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-sm" style={{ backgroundColor: `${theme.colors.primary.DEFAULT}15` }}>
            <span className="text-3xl font-bold" style={{ color: theme.colors.primary.DEFAULT }}>{company.charAt(0)}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900">{company}</h1>
          <p className="text-sm text-gray-500">Professional Aptitude Assessment</p>
        </div>

        {needsSection ? (
          /* ── Step 1: choose a section ─────────────────────────────── */
          <div className="mb-8">
            <h2 className="text-xl font-extrabold text-gray-900 mb-1">Choose a Section</h2>
            <p className="text-sm text-gray-500 mb-6">Pick a topic to focus on, or take a mixed set covering everything.</p>

            <button
              onClick={() => setSelectedSection('general')}
              className="w-full mb-6 px-6 py-6 rounded-2xl text-white flex items-center justify-between shadow-sm hover:shadow-md transition-all active:scale-[0.99]"
              style={{ backgroundColor: theme.colors.primary.DEFAULT }}
            >
              <span className="flex items-center gap-3">
                <span className="text-2xl">⚡</span>
                <span className="text-left">
                  <span className="block font-bold text-base">General (Mixed)</span>
                  <span className="block text-white/70 text-xs">All topics combined</span>
                </span>
              </span>
              <span className="text-white/80 text-sm font-semibold">Select →</span>
            </button>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(showAllSections ? sections : sections.slice(0, 5)).map((section) => (
                <button
                  key={section}
                  onClick={() => setSelectedSection(section)}
                  className="bg-white border border-gray-200 rounded-2xl p-5 text-left hover:border-blue-300 hover:shadow-md transition-all active:scale-[0.98] flex flex-col justify-between min-h-[110px]"
                >
                  <span className="font-bold text-gray-900 text-sm leading-snug">{section}</span>
                  <span className="text-blue-600 font-semibold text-xs mt-3">Select →</span>
                </button>
              ))}
            </div>

            {sections.length > 5 && (
              <button onClick={() => setShowAllSections((prev) => !prev)} className="mt-5 text-sm font-semibold underline" style={{ color: theme.colors.primary.DEFAULT }}>
                {showAllSections ? '▴ Show less' : `▾ See all ${sections.length} sections`}
              </button>
            )}
          </div>
        ) : (
          /* ── Step 2: choose a quiz type ───────────────────────────── */
          <>
            {selectedSection !== null && (
              <div className="flex items-center justify-between gap-3 mb-4 p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Section</p>
                  <p className="text-sm font-bold text-gray-900 truncate">{sectionLabel}</p>
                </div>
                <button onClick={() => setSelectedSection(null)} className="text-sm font-semibold shrink-0" style={{ color: theme.colors.primary.DEFAULT }}>
                  Change
                </button>
              </div>
            )}

            <div className="flex items-center gap-3 mb-8 p-4 bg-white rounded-xl border border-gray-100 shadow-sm">
              <input type="checkbox" id="useTimer" checked={useTimer} onChange={(e) => setUseTimer(e.target.checked)} className="w-4 h-4 rounded" style={{ accentColor: theme.colors.primary.DEFAULT }} />
              <label htmlFor="useTimer" className="text-sm font-semibold text-gray-700 cursor-pointer">Enable Countdown Timer</label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <ModeCard
                title="Quick Sprint"
                desc="10 Multiple Choice"
                icon={<Target size={22} className="text-emerald-600" />}
                cost={noQuestions ? 'Coming soon' : 'Free'}
                onClick={() => handleQuizSelection('objective', 10)}
                disabled={isProcessing || noQuestions}
              />
              <ModeCard
                title="Standard"
                desc="20 Multiple Choice"
                icon={<ClipboardList size={22} className="text-blue-600" />}
                cost={noQuestions ? 'Coming soon' : paidLabel}
                onClick={() => handleQuizSelection('objective', 20)}
                disabled={isProcessing || noQuestions}
              />
              <ModeCard
                title="Theory AI"
                desc="Written Questions"
                icon={<FileText size={22} className="text-purple-600" />}
                cost={paidLabel}
                onClick={() => handleQuizSelection('theory', 5)}
                disabled={isProcessing}
              />
            </div>
          </>
        )}

        {/* Disclaimer */}
        <div className="rounded-xl p-4 bg-blue-50/50 border border-blue-100 mb-8">
          <div className="flex items-start gap-3">
            <CheckCircle2 size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-900/80 leading-relaxed">
              <strong>About these questions:</strong> Carefully crafted to reflect <strong>{company}</strong>'s test style. JobMeter is independent and not affiliated with the company.
            </p>
          </div>
        </div>

        {/* Clear ad break before the cross-link widget */}
        <div className="mt-10 pt-8 border-t border-gray-200">
          <AdUnit slot="9918945860" format="auto" />
        </div>

        <QuizCrossLinks currentCompany={company} />
      </div>

      {/* Payment Modal (auth modal is global — see RootLayoutClient) */}
      <ApplyPaymentModal
        open={showPaymentModal}
        onOpenChange={setShowPaymentModal}
        onAuthRequired={() => openAuthModal('signin')}
      />
    </div>
  );
}

function ModeCard({ title, desc, icon, cost, onClick, disabled }: any) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="bg-white border border-gray-100 p-6 rounded-2xl text-left hover:border-blue-300 hover:shadow-md transition-all group active:scale-[0.98] disabled:opacity-70 flex flex-col"
    >
      <div className="mb-5 bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center group-hover:bg-blue-50 transition-colors shadow-inner">
        {icon}
      </div>
      <h3 className="font-bold text-gray-900 mb-1">{title}</h3>
      <p className="text-xs text-gray-500 mb-6 flex-grow">{desc}</p>
      <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{cost}</span>
        <span className="text-blue-600 font-bold text-xs group-hover:translate-x-1 transition-transform">Start →</span>
      </div>
    </button>
  );
}
