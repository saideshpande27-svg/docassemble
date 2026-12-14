import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  FileText,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  APPLICANT_CATEGORIES,
  INDIAN_STATES_UTS,
} from '../shared/schemes';
import {
  deletePacket,
  saveApplicantProfile,
  type ApplicantProfileDoc,
  type StoredPacket,
} from '../lib/firebase';

interface DossiersVaultProps {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  profile: ApplicantProfileDoc | null;
  packets: StoredPacket[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPacket: (packet: StoredPacket) => void;
  onStartNewPacket: () => void;
  onPacketDeleted: (packetId: string) => void;
  onProfileSaved: (profile: ApplicantProfileDoc) => void;
}

export const DossiersVault: React.FC<DossiersVaultProps> = ({
  user,
  authReady,
  loadingData,
  profile,
  packets,
  onSignIn,
  onSignOut,
  onOpenPacket,
  onStartNewPacket,
  onPacketDeleted,
  onProfileSaved,
}) => {
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'checklist_ready' | 'arranged' | 'submitted'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileEditor, setShowProfileEditor] = useState(false);

  const [fullName, setFullName] = useState(profile?.fullName || user?.displayName || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [stateUt, setStateUt] = useState(profile?.stateUt || 'Maharashtra');
  const [district, setDistrict] = useState(profile?.district || '');
  const [applicantCategory, setApplicantCategory] = useState(
    profile?.applicantCategory || 'General'
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setEmail(profile.email);
      setPhone(profile.phone);
      setStateUt(profile.stateUt);
      setDistrict(profile.district);
      setApplicantCategory(profile.applicantCategory);
    } else if (user) {
      setFullName(user.displayName || '');
      setEmail(user.email || '');
    }
  }, [profile, user]);

  if (!authReady) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <FileText className="w-10 h-10 text-[#1D4ED8] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Sign in to view your Saved Scheme Packets
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed mb-7">
            Save your Indian State/UT profile, required scheme checklists, and AI-filtered document organization records privately in your account.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  const filteredPackets = packets.filter((p) => {
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.schemeTitle.toLowerCase().includes(q) ||
      p.stateUt.toLowerCase().includes(q) ||
      p.packetId.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSavedNotice(false);
    try {
      const updated = {
        fullName: fullName.trim() || user.displayName || 'Applicant',
        email: email.trim() || user.email || '',
        phone: phone.trim(),
        stateUt,
        district: district.trim(),
        applicantCategory,
      };
      await saveApplicantProfile(user.uid, updated, Boolean(profile));
      onProfileSaved({ uid: user.uid, ...updated });
      setProfileSavedNotice(true);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDelete = async (packetId: string) => {
    await deletePacket(packetId);
    onPacketDeleted(packetId);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            CivicDraft India / Saved Packets / {user.email}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Saved Scheme Checklists &amp; Organized Packets
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowProfileEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            {showProfileEditor ? 'Hide Citizen Profile' : 'Citizen Profile'}
          </button>
          <button
            type="button"
            onClick={onStartNewPacket}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Scheme Packet
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Saved Scheme Packets</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {packets.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Documents Arranged</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {packets.filter((p) => p.status === 'arranged').length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Marked Submitted</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {packets.filter((p) => p.status === 'submitted').length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Unnecessary Files Filtered</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {packets.reduce((sum, p) => sum + (p.excludedFiles?.length || 0), 0)}
          </p>
        </div>
      </div>

      {/* Collapsible Indian Citizen Profile */}
      {showProfileEditor && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900 mb-1">
            Default Citizen Profile
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Pre-fills your State/UT and applicant category when checking Indian Government scheme document lists.
          </p>
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                State / Union Territory
              </label>
              <select
                value={stateUt}
                onChange={(e) => setStateUt(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {INDIAN_STATES_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                District / Tehsil
              </label>
              <input
                type="text"
                maxLength={80}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="e.g. Pune / Lucknow"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Applicant Category
              </label>
              <select
                value={applicantCategory}
                onChange={(e) => setApplicantCategory(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {APPLICANT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3 flex items-center justify-end gap-3 pt-1">
              {profileSavedNotice && (
                <span className="text-xs text-[#15803D] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Profile saved
                </span>
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="h-10 px-4 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Packets Data Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                ['all', 'All Packets'],
                ['checklist_ready', 'Checklist Only'],
                ['arranged', 'Arranged'],
                ['submitted', 'Submitted'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === val
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by scheme or state..."
              className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {loadingData ? (
          <div className="p-6 space-y-3 animate-pulse">
            <div className="h-10 bg-slate-100 rounded" />
            <div className="h-10 bg-slate-100 rounded" />
          </div>
        ) : filteredPackets.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900 mb-1">
              {packets.length === 0
                ? 'No Indian Govt scheme packets saved yet'
                : 'No packets match your filter'}
            </p>
            <p className="text-xs text-slate-500 mb-5">
              Open the Document Organizer to fetch required scheme documents and sort your uploads.
            </p>
            <button
              type="button"
              onClick={onStartNewPacket}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              Open Document Organizer
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Indian Govt Scheme</th>
                  <th className="py-3 px-4">State / Category</th>
                  <th className="py-3 px-4">Documents Summary</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredPackets.map((pkt) => (
                  <tr key={pkt.packetId} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => onOpenPacket(pkt)}
                        className="text-left font-medium text-slate-900 hover:text-[#1D4ED8] cursor-pointer"
                      >
                        {pkt.schemeTitle}
                      </button>
                      <p className="text-xs font-mono text-slate-500 mt-0.5">
                        {pkt.officialPortal || pkt.packetId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {pkt.stateUt} · {pkt.applicantCategory}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 font-mono tabular-nums">
                      {pkt.arrangedFiles.length} kept / {pkt.excludedFiles.length} excluded ·{' '}
                      {pkt.requiredDocs.length} required
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      {pkt.status === 'submitted' ? (
                        <span className="text-[#15803D]">Submitted</span>
                      ) : pkt.status === 'arranged' ? (
                        <span className="text-[#1D4ED8]">Arranged</span>
                      ) : (
                        <span className="text-slate-600">Checklist Ready</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPacket(pkt)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                        >
                          Open
                        </button>
                        {pkt.status !== 'submitted' && (
                          <button
                            type="button"
                            aria-label={`Delete packet ${pkt.schemeTitle}`}
                            onClick={() => handleDelete(pkt.packetId)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
