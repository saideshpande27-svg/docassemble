import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  Filter,
  FolderUp,
  Scale,
} from 'lucide-react';
import {
  APPLICANT_CATEGORIES,
  INDIAN_GOVT_SCHEMES,
  INDIAN_STATES_UTS,
  type IndianApplicantCategory,
  type IndianGovtScheme,
} from '../shared/schemes';

interface LandingViewProps {
  onSelectScheme: (
    scheme: IndianGovtScheme,
    options?: { customName?: string; stateUt?: string; category?: IndianApplicantCategory }
  ) => void;
  onStartOrganizer: () => void;
}

const CATEGORIES = [
  'All',
  'Agriculture & Rural',
  'Housing & Urban',
  'Health & Welfare',
  'MSME & Loans',
  'Education & Scholarship',
  'Certificates & Identity',
] as const;

const HERO_IMAGE = '/src/assets/images/hero_civic_architecture_1797178261920.jpg';
const GRANT_IMAGE = '/src/assets/images/scheme_business_grant_1797178263951.jpg';
const HOUSING_IMAGE = '/src/assets/images/scheme_housing_welfare_1797178263200.jpg';

export const LandingView: React.FC<LandingViewProps> = ({
  onSelectScheme,
  onStartOrganizer,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [grantImgFailed, setGrantImgFailed] = useState(false);
  const [housingImgFailed, setHousingImgFailed] = useState(false);

  // Quick Indian Govt scheme finder bar
  const [quickSchemeInput, setQuickSchemeInput] = useState('');
  const [quickState, setQuickState] = useState('Maharashtra');
  const [quickCategory, setQuickCategory] = useState<IndianApplicantCategory>('General');

  const filteredSchemes =
    selectedCategory === 'All'
      ? INDIAN_GOVT_SCHEMES
      : INDIAN_GOVT_SCHEMES.filter((s) => s.category === selectedCategory);

  const handleQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const customTemplate = INDIAN_GOVT_SCHEMES[INDIAN_GOVT_SCHEMES.length - 1];
    const query = quickSchemeInput.trim();
    if (!query) {
      onSelectScheme(INDIAN_GOVT_SCHEMES[0], {
        stateUt: quickState,
        category: quickCategory,
      });
      return;
    }

    const exactMatch = INDIAN_GOVT_SCHEMES.find(
      (s) =>
        s.id !== 'custom-indian-scheme' &&
        s.title.toLowerCase().includes(query.toLowerCase())
    );
    if (exactMatch) {
      onSelectScheme(exactMatch, { stateUt: quickState, category: quickCategory });
    } else {
      onSelectScheme(customTemplate, {
        customName: query,
        stateUt: quickState,
        category: quickCategory,
      });
    }
  };

  const featuredUdyam = INDIAN_GOVT_SCHEMES[3]; // Udyam MSME
  const featuredPmay = INDIAN_GOVT_SCHEMES[1]; // PMAY Housing

  return (
    <div className="bg-[#F8FAFC]">
      {/* Hero Section: Balanced 2-Column Split */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#1D4ED8] mb-3">
              Indian Central &amp; State Government Document Organizer
            </p>
            <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] font-bold tracking-tight text-slate-900 leading-[1.08] mb-5">
              Know the exact documents required. Upload once, arrange strictly what matters.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Select any Central Ministry or State e-District scheme to get its exact required document checklist. Upload your Aadhaar, PAN, income, caste, land, or bank scans—AI inspects each file, filters out unnecessary documents, and arranges only the required proofs into one ready-to-submit A4 PDF packet.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onStartOrganizer}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Document Organizer
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#schemes"
                className="text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 decoration-slate-300 hover:decoration-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Browse Indian Govt schemes
              </a>
            </div>
            <p className="mt-6 text-xs text-slate-500">
              Built for Central Ministries, State e-District, CSC &amp; Seva Kendra submissions · Completely free to use
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="w-full h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Organized statutory dossiers on a bright public service desk"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
                  <Scale className="w-10 h-10 text-[#1D4ED8] mb-3" />
                  <p className="font-display text-lg font-semibold text-slate-900">
                    CivicDraft India
                  </p>
                  <p className="text-sm text-slate-600 mt-1">
                    Indian Government Document Checklist &amp; Arranger
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Capability Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white rounded-xl border">
          <div className="p-5">
            <p className="font-mono text-2xl font-medium text-slate-900 tabular-nums">
              36 States / UTs
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Central Ministries &amp; State e-District portals supported
            </p>
          </div>
          <div className="p-5">
            <p className="font-mono text-2xl font-medium text-slate-900 tabular-nums">
              Required Only
            </p>
            <p className="text-xs text-slate-500 mt-1">
              AI filters out unrelated or duplicate uploaded files
            </p>
          </div>
          <div className="p-5">
            <p className="font-mono text-2xl font-medium text-slate-900 tabular-nums">
              Official Order
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Auto-sorted from Aadhaar &amp; eligibility proofs to bank DBT
            </p>
          </div>
          <div className="p-5">
            <p className="font-mono text-2xl font-medium text-slate-900 tabular-nums">
              A4 PDF Packet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Merged index sheet + required uploads ready for upload/print
            </p>
          </div>
        </div>
      </section>

      {/* Quick Scheme Checklist Lookup Bar */}
      <section className="max-w-7xl mx-auto px-6 py-8">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="max-w-2xl mb-6">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              01. Look Up Required Documents for Any Indian Govt Scheme
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Enter any Central or State scheme—such as PM Surya Ghar, Ladki Bahin Yojana, PM-SVANidhi, Mudra Loan, or MahaDBT—and immediately get its official Indian Government document list.
            </p>
          </div>

          <form onSubmit={handleQuickLookup} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4">
              <label
                htmlFor="quick-scheme-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Scheme Name (Central or State)
              </label>
              <input
                id="quick-scheme-name"
                type="text"
                value={quickSchemeInput}
                onChange={(e) => setQuickSchemeInput(e.target.value)}
                placeholder="e.g. PM Surya Ghar, Ladki Bahin, PM-KISAN, Mudra"
                maxLength={180}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="quick-state"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                State / Union Territory
              </label>
              <select
                id="quick-state"
                value={quickState}
                onChange={(e) => setQuickState(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {INDIAN_STATES_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="quick-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Applicant Category
              </label>
              <select
                id="quick-category"
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value as IndianApplicantCategory)}
                className="w-full h-11 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {APPLICANT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Get Checklist
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* How It Works: 3-Step Workflow */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-10">
        <div className="max-w-2xl mb-6">
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            02. How Document Filtering &amp; Arrangement Works
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <FileSearch className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h3 className="text-base font-bold text-slate-900 mb-1.5">
              1. Fetch Official Checklist
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              AI lists every mandatory and conditional document required for your Indian scheme, state portal, and category—along with issuing authorities like UIDAI, Tehsildar, or e-District.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <FolderUp className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h3 className="text-base font-bold text-slate-900 mb-1.5">
              2. Upload Your Documents
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Drop all your JPG, PNG, WebP, or PDF scans together—even if your folder has extra files like old bills, unrelated IDs, or duplicate scans.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <Filter className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h3 className="text-base font-bold text-slate-900 mb-1.5">
              3. Keep Required &amp; Merge PDF
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              AI inspects every file visually, excludes unnecessary uploads automatically, sorts only the required proofs into official sequence, and merges them into one clean A4 PDF.
            </p>
          </div>
        </div>
      </section>

      {/* Supported Indian Govt Schemes Catalog */}
      <section id="schemes" className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              03. Popular Indian Government Schemes
            </h2>
            <p className="text-sm text-slate-600 mt-2 max-w-2xl">
              Pick a scheme below to inspect its exact required document order and upload your files for automatic filtering and arrangement.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter Indian government schemes"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Asymmetric Editorial Spotlight Pair */}
        {selectedCategory === 'All' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
            <article className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:flex-row">
              <div className="sm:w-5/12 h-56 sm:h-auto bg-slate-100 shrink-0">
                {!grantImgFailed ? (
                  <img
                    src={GRANT_IMAGE}
                    alt="Applicant organizing MSME registration and bank documents"
                    referrerPolicy="no-referrer"
                    onError={() => setGrantImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-500">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-mono mb-2">
                    {featuredUdyam.code} · {featuredUdyam.officialPortal}
                  </p>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">
                    {featuredUdyam.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {featuredUdyam.summary}
                  </p>
                  <p className="text-xs text-slate-700 font-medium mb-4">
                    Scheme benefit: {featuredUdyam.benefitSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectScheme(featuredUdyam)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                >
                  Check Required Docs &amp; Upload
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>

            <article className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="h-44 bg-slate-100 shrink-0">
                {!housingImgFailed ? (
                  <img
                    src={HOUSING_IMAGE}
                    alt="Contemporary affordable housing residential complex"
                    referrerPolicy="no-referrer"
                    onError={() => setHousingImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-500">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                )}
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-mono mb-1.5">
                    {featuredPmay.code} · {featuredPmay.officialPortal}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    {featuredPmay.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">
                    {featuredPmay.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectScheme(featuredPmay)}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer"
                >
                  Check Required Docs &amp; Upload
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </article>
          </div>
        )}

        {/* Structured Indian Govt Scheme List */}
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredSchemes.map((scheme) => (
            <div
              key={scheme.id}
              className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:bg-slate-50/70 transition-colors"
            >
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
                  <span className="font-mono text-slate-700">{scheme.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{scheme.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{scheme.ministry}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{scheme.officialPortal}</span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900 mb-1">
                  {scheme.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-2">
                  {scheme.summary}
                </p>
                {scheme.defaultRequiredDocs.length > 0 && (
                  <p className="text-xs text-slate-500">
                    Key proofs:{' '}
                    {scheme.defaultRequiredDocs
                      .map((d) => d.documentName)
                      .slice(0, 4)
                      .join(' / ')}
                  </p>
                )}
              </div>

              <div className="flex sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                <p className="text-xs font-medium text-slate-700 lg:text-right max-w-xs">
                  {scheme.benefitSummary}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectScheme(scheme)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Checklist &amp; Upload
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white no-print mt-8">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-bold text-slate-900 text-sm mr-3">
              CivicDraft
            </span>
            <span>
              Indian Government Scheme Document Checklist, Filter &amp; PDF Organizer.
            </span>
          </div>
          <p>
            Verify state-specific notifications on the official portal before final submission.
          </p>
        </div>
      </footer>
    </div>
  );
};
