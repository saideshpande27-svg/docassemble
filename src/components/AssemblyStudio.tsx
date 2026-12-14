import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  Filter,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  APPLICANT_CATEGORIES,
  INDIAN_GOVT_SCHEMES,
  INDIAN_STATES_UTS,
  type IndianApplicantCategory,
  type IndianGovtScheme,
  type OrganizeDocumentsResponse,
  type OrganizedFileDecision,
  type RequiredDocumentSpec,
  type SchemeRequirementsResponse,
} from '../shared/schemes';
import {
  createStoredPacket,
  markPacketSubmitted,
  saveApplicantProfile,
  updatePacketOrganization,
  type ApplicantProfileDoc,
  type StoredPacket,
} from '../lib/firebase';
import {
  downloadArrangedPdfBundle,
  type UploadedLocalFile,
} from '../lib/pdfExport';

interface AssemblyStudioProps {
  user: User | null;
  profile: ApplicantProfileDoc | null;
  selectedScheme: IndianGovtScheme;
  initialCustomName?: string;
  initialStateUt?: string;
  initialCategory?: IndianApplicantCategory;
  activePacket: StoredPacket | null;
  onSchemeChange: (scheme: IndianGovtScheme) => void;
  onPacketCreated: (packet: StoredPacket) => void;
  onPacketUpdated: (packet: StoredPacket) => void;
  onProfileSaved: (profile: ApplicantProfileDoc) => void;
  onStartNewPacket: () => void;
}

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_FILES = 12;
const MAX_FILE_BYTES = 6 * 1024 * 1024;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function prepareFileForAiInspection(file: File): Promise<{
  fileName: string;
  mimeType: string;
  base64Data: string;
}> {
  if (file.type === 'application/pdf') {
    return {
      fileName: file.name,
      mimeType: file.type,
      base64Data: await fileToBase64(file),
    };
  }

  // Downscale large camera photos for fast, lightweight AI inspection while keeping originals for final PDF
  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('Canvas unavailable');
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const commaIdx = dataUrl.indexOf(',');
    return {
      fileName: file.name,
      mimeType: 'image/jpeg',
      base64Data: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
    };
  } catch {
    return {
      fileName: file.name,
      mimeType: file.type,
      base64Data: await fileToBase64(file),
    };
  }
}

async function safePostJson<T>(url: string, body: unknown): Promise<T> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    const text = await res.text();
    const trimmed = text.trim();
    const looksLikeHtml =
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<html');

    if (looksLikeHtml) {
      if (attempt === 1 && (res.status >= 500 || res.status === 404)) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
      throw new Error(
        `The server returned an HTML page instead of JSON (HTTP ${res.status}). Please refresh the page and try again.`
      );
    }

    let parsed: (T & { error?: string }) | null = null;
    try {
      parsed = JSON.parse(trimmed) as T & { error?: string };
    } catch {
      throw new Error(
        `Unexpected response from server (HTTP ${res.status}). Please try again.`
      );
    }

    if (!res.ok) {
      throw new Error(parsed?.error || `Request failed with status ${res.status}.`);
    }

    return parsed;
  }
  throw new Error('Request failed after retry. Please refresh and try again.');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AssemblyStudio: React.FC<AssemblyStudioProps> = ({
  user,
  profile,
  selectedScheme,
  initialCustomName,
  initialStateUt,
  initialCategory,
  activePacket,
  onSchemeChange,
  onPacketCreated,
  onPacketUpdated,
  onProfileSaved,
  onStartNewPacket,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 1: Scheme & Indian applicant criteria
  const [customSchemeName, setCustomSchemeName] = useState(initialCustomName || '');
  const [stateUt, setStateUt] = useState(
    initialStateUt || profile?.stateUt || 'Maharashtra'
  );
  const [applicantCategory, setApplicantCategory] = useState<IndianApplicantCategory>(
    (initialCategory || profile?.applicantCategory || 'General') as IndianApplicantCategory
  );
  const [applicantName, setApplicantName] = useState(
    profile?.fullName || user?.displayName || ''
  );
  const [additionalContext, setAdditionalContext] = useState('');

  // Step 2: Required Document Checklist state
  const [checklistData, setChecklistData] = useState<SchemeRequirementsResponse | null>(() => {
    if (activePacket) {
      return {
        schemeId: activePacket.schemeId,
        schemeTitle: activePacket.schemeTitle,
        ministryOrDept: activePacket.ministryOrDept,
        stateUt: activePacket.stateUt,
        officialPortal: activePacket.officialPortal,
        governmentGuidelines: activePacket.governmentGuidelines,
        requiredDocs: activePacket.requiredDocs,
      };
    }
    if (selectedScheme.defaultRequiredDocs.length > 0) {
      return {
        schemeId: selectedScheme.id,
        schemeTitle: selectedScheme.title,
        ministryOrDept: selectedScheme.ministry,
        stateUt: initialStateUt || profile?.stateUt || 'Maharashtra',
        officialPortal: selectedScheme.officialPortal,
        governmentGuidelines:
          'Arrange self-attested copies in exact official sequence below. Click "Fetch Tailored AI Checklist" to customize for your State/UT and category.',
        requiredDocs: selectedScheme.defaultRequiredDocs,
      };
    }
    return null;
  });

  const [fetchingChecklist, setFetchingChecklist] = useState(false);
  const [checklistError, setChecklistError] = useState<string | null>(null);

  // Step 3: Uploaded Local Files & AI Organization Results
  const [uploadedFiles, setUploadedFiles] = useState<UploadedLocalFile[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [organizing, setOrganizing] = useState(false);
  const [organizeError, setOrganizeError] = useState<string | null>(null);

  const [arrangedFiles, setArrangedFiles] = useState<OrganizedFileDecision[]>(
    activePacket?.arrangedFiles || []
  );
  const [excludedFiles, setExcludedFiles] = useState<OrganizedFileDecision[]>(
    activePacket?.excludedFiles || []
  );
  const [missingDocs, setMissingDocs] = useState<string[]>(
    activePacket?.missingDocs || []
  );
  const [readinessSummary, setReadinessSummary] = useState<string>(
    activePacket?.readinessSummary || ''
  );

  const [exportingPdf, setExportingPdf] = useState(false);
  const [savingPacket, setSavingPacket] = useState(false);

  // Sync profile defaults
  useEffect(() => {
    if (profile) {
      setApplicantName((prev) => prev || profile.fullName);
      if (!initialStateUt) setStateUt(profile.stateUt);
      if (!initialCategory) {
        setApplicantCategory(profile.applicantCategory as IndianApplicantCategory);
      }
    } else if (user) {
      setApplicantName((prev) => prev || user.displayName || '');
    }
  }, [profile, user, initialStateUt, initialCategory]);

  // Sync when opening a saved packet from Vault
  useEffect(() => {
    if (activePacket) {
      setChecklistData({
        schemeId: activePacket.schemeId,
        schemeTitle: activePacket.schemeTitle,
        ministryOrDept: activePacket.ministryOrDept,
        stateUt: activePacket.stateUt,
        officialPortal: activePacket.officialPortal,
        governmentGuidelines: activePacket.governmentGuidelines,
        requiredDocs: activePacket.requiredDocs,
      });
      setStateUt(activePacket.stateUt);
      setApplicantCategory(activePacket.applicantCategory as IndianApplicantCategory);
      setApplicantName(activePacket.applicantName);
      setArrangedFiles(activePacket.arrangedFiles || []);
      setExcludedFiles(activePacket.excludedFiles || []);
      setMissingDocs(activePacket.missingDocs || []);
      setReadinessSummary(activePacket.readinessSummary || '');
    }
  }, [activePacket]);

  // Sync when switching preset schemes from Landing or dropdown
  useEffect(() => {
    if (activePacket) return;
    if (initialCustomName) {
      setCustomSchemeName(initialCustomName);
    }
    if (selectedScheme.defaultRequiredDocs.length > 0) {
      setChecklistData({
        schemeId: selectedScheme.id,
        schemeTitle: selectedScheme.title,
        ministryOrDept: selectedScheme.ministry,
        stateUt,
        officialPortal: selectedScheme.officialPortal,
        governmentGuidelines:
          'Standard Indian Government required document sequence shown below. Use "Get AI Checklist" to customize for your exact State/UT and applicant category.',
        requiredDocs: selectedScheme.defaultRequiredDocs,
      });
    } else {
      setChecklistData(null);
    }
    setArrangedFiles([]);
    setExcludedFiles([]);
    setMissingDocs([]);
    setReadinessSummary('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedScheme.id, initialCustomName]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      uploadedFiles.forEach((u) => URL.revokeObjectURL(u.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFetchAiChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecklistError(null);

    if (selectedScheme.id === 'custom-indian-scheme' && customSchemeName.trim().length < 3) {
      setChecklistError('Enter the Indian Central or State scheme name (at least 3 characters).');
      return;
    }

    setFetchingChecklist(true);
    try {
      const data = await safePostJson<SchemeRequirementsResponse>(
        '/api/schemes/requirements',
        {
          schemeId: selectedScheme.id,
          customSchemeName: customSchemeName.trim(),
          stateUt,
          applicantCategory,
          additionalContext: additionalContext.trim(),
        }
      );

      setChecklistData(data);
      setArrangedFiles([]);
      setExcludedFiles([]);
      setMissingDocs([]);
      setReadinessSummary('');

      if (user) {
        if (applicantName.trim()) {
          await saveApplicantProfile(
            user.uid,
            {
              fullName: applicantName.trim(),
              email: user.email || profile?.email || '',
              phone: profile?.phone || '',
              stateUt,
              district: profile?.district || '',
              applicantCategory,
            },
            Boolean(profile)
          );
          onProfileSaved({
            uid: user.uid,
            fullName: applicantName.trim(),
            email: user.email || profile?.email || '',
            phone: profile?.phone || '',
            stateUt,
            district: profile?.district || '',
            applicantCategory,
          });
        }

        const saved = await createStoredPacket(user.uid, {
          schemeId: data.schemeId,
          schemeTitle: data.schemeTitle,
          ministryOrDept: data.ministryOrDept,
          stateUt: data.stateUt,
          applicantName: applicantName.trim() || user.displayName || 'Applicant',
          applicantCategory,
          officialPortal: data.officialPortal,
          governmentGuidelines: data.governmentGuidelines,
          requiredDocs: data.requiredDocs,
          arrangedFiles: [],
          excludedFiles: [],
          missingDocs: data.requiredDocs.filter((d) => d.mandatory).map((d) => d.documentName),
          readinessSummary: 'Required document list generated. Upload files to filter and arrange.',
          status: 'checklist_ready',
        });
        onPacketCreated(saved);
      }
    } catch (err) {
      setChecklistError(err instanceof Error ? err.message : 'Checklist fetch failed.');
    } finally {
      setFetchingChecklist(false);
    }
  };

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const incoming = Array.from(fileList);
    const next: UploadedLocalFile[] = [];

    for (const file of incoming) {
      if (uploadedFiles.length + next.length >= MAX_FILES) {
        setUploadError(`Maximum ${MAX_FILES} documents can be uploaded in one batch.`);
        break;
      }
      if (!ALLOWED_TYPES.has(file.type)) {
        setUploadError(`Unsupported file "${file.name}". Upload JPG, PNG, WebP, or PDF files only.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(`"${file.name}" exceeds 6 MB. Please upload a smaller scan.`);
        continue;
      }
      next.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (next.length > 0) {
      setUploadedFiles((prev) => [...prev, ...next]);
    }
  };

  const handleRemoveUploadedFile = (id: string) => {
    setUploadedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
    // Reset previous AI indices when source upload list changes
    setArrangedFiles([]);
    setExcludedFiles([]);
    setReadinessSummary('');
  };

  const handleOrganizeWithAi = async () => {
    if (!checklistData || checklistData.requiredDocs.length === 0) {
      setOrganizeError('Fetch the required document list first.');
      return;
    }
    if (uploadedFiles.length === 0) {
      setOrganizeError('Upload at least one document (JPG, PNG, WebP, or PDF) to filter and arrange.');
      return;
    }

    setOrganizing(true);
    setOrganizeError(null);
    try {
      const encodedFiles = await Promise.all(
        uploadedFiles.map((item) => prepareFileForAiInspection(item.file))
      );

      const totalBase64Bytes = encodedFiles.reduce((acc, f) => acc + f.base64Data.length, 0);
      if (totalBase64Bytes > 24_000_000) {
        throw new Error(
          'Combined uploaded files are too large for one batch (over ~18 MB). Please upload fewer PDFs at once.'
        );
      }

      const result = await safePostJson<OrganizeDocumentsResponse>(
        '/api/documents/organize',
        {
          schemeTitle: checklistData.schemeTitle,
          stateUt,
          applicantCategory,
          requiredDocs: checklistData.requiredDocs,
          files: encodedFiles,
        }
      );

      setArrangedFiles(result.arrangedFiles);
      setExcludedFiles(result.excludedFiles);
      setMissingDocs(result.missingMandatoryDocs);
      setReadinessSummary(result.readinessSummary);

      // Persist organized summary to Firestore if signed in
      if (user) {
        const nextStatus = result.arrangedFiles.length > 0 ? 'arranged' : 'checklist_ready';
        if (activePacket && activePacket.status !== 'submitted') {
          await updatePacketOrganization(activePacket.packetId, {
            arrangedFiles: result.arrangedFiles,
            excludedFiles: result.excludedFiles,
            missingDocs: result.missingMandatoryDocs,
            readinessSummary: result.readinessSummary,
            status: nextStatus,
          });
          onPacketUpdated({
            ...activePacket,
            arrangedFiles: result.arrangedFiles,
            excludedFiles: result.excludedFiles,
            missingDocs: result.missingMandatoryDocs,
            readinessSummary: result.readinessSummary,
            status: nextStatus,
          });
        } else if (!activePacket) {
          const created = await createStoredPacket(user.uid, {
            schemeId: checklistData.schemeId,
            schemeTitle: checklistData.schemeTitle,
            ministryOrDept: checklistData.ministryOrDept,
            stateUt,
            applicantName: applicantName.trim() || user.displayName || 'Applicant',
            applicantCategory,
            officialPortal: checklistData.officialPortal,
            governmentGuidelines: checklistData.governmentGuidelines,
            requiredDocs: checklistData.requiredDocs,
            arrangedFiles: result.arrangedFiles,
            excludedFiles: result.excludedFiles,
            missingDocs: result.missingMandatoryDocs,
            readinessSummary: result.readinessSummary,
            status: nextStatus,
          });
          onPacketCreated(created);
        }
      }
    } catch (err) {
      setOrganizeError(err instanceof Error ? err.message : 'Unable to inspect uploaded documents.');
    } finally {
      setOrganizing(false);
    }
  };

  const handleMoveArranged = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= arrangedFiles.length) return;
    const copy = [...arrangedFiles];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    setArrangedFiles(copy.map((item, i) => ({ ...item, assignedOrder: i + 1 })));
  };

  const handleDownloadPdf = async () => {
    if (!checklistData || arrangedFiles.length === 0) return;
    const hasLocalFiles = arrangedFiles.some((f) => Boolean(uploadedFiles[f.fileIndex]));
    if (!hasLocalFiles) {
      setOrganizeError('Re-upload your local files to merge and download the A4 PDF bundle.');
      return;
    }

    setExportingPdf(true);
    setOrganizeError(null);
    try {
      await downloadArrangedPdfBundle({
        schemeTitle: checklistData.schemeTitle,
        ministryOrDept: checklistData.ministryOrDept,
        stateUt,
        applicantName: applicantName.trim() || user?.displayName || 'Applicant',
        applicantCategory,
        officialPortal: checklistData.officialPortal,
        requiredDocs: checklistData.requiredDocs,
        arrangedFiles,
        excludedCount: excludedFiles.length,
        missingDocs,
        uploadedFiles,
      });
    } catch (err) {
      setOrganizeError(err instanceof Error ? err.message : 'Failed to build merged PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleMarkSubmitted = async () => {
    if (!activePacket || activePacket.status !== 'arranged') return;
    setSavingPacket(true);
    try {
      await markPacketSubmitted(activePacket.packetId);
      onPacketUpdated({ ...activePacket, status: 'submitted' });
    } finally {
      setSavingPacket(false);
    }
  };

  const requiredDocs: RequiredDocumentSpec[] = checklistData?.requiredDocs || [];
  const canDownloadMergedPdf =
    arrangedFiles.length > 0 && arrangedFiles.some((f) => Boolean(uploadedFiles[f.fileIndex]));

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      {/* Studio Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 mb-8 no-print">
        <div>
          <p className="text-xs text-slate-500 mb-1">
            CivicDraft India / Document Organizer / {stateUt}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {checklistData ? checklistData.schemeTitle : 'Indian Government Scheme Document Organizer'}
          </h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              uploadedFiles.forEach((u) => URL.revokeObjectURL(u.previewUrl));
              setUploadedFiles([]);
              setArrangedFiles([]);
              setExcludedFiles([]);
              setMissingDocs([]);
              setReadinessSummary('');
              onStartNewPacket();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Organizer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (4 cols): Scheme & State/Category Selector */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-1">
              01. Select Indian Govt Scheme
            </h2>
            <p className="text-xs text-slate-500">
              AI retrieves the exact required document list—no letters drafted.
            </p>
          </div>

          <form onSubmit={handleFetchAiChecklist} className="space-y-4">
            <div>
              <label
                htmlFor="org-scheme"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Central / State Scheme
              </label>
              <select
                id="org-scheme"
                value={selectedScheme.id}
                onChange={(e) => {
                  const found = INDIAN_GOVT_SCHEMES.find((s) => s.id === e.target.value);
                  if (found) {
                    onStartNewPacket();
                    onSchemeChange(found);
                  }
                }}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {INDIAN_GOVT_SCHEMES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            {selectedScheme.id === 'custom-indian-scheme' && (
              <div>
                <label
                  htmlFor="org-custom-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Exact Scheme Name *
                </label>
                <input
                  id="org-custom-name"
                  type="text"
                  required
                  maxLength={180}
                  value={customSchemeName}
                  onChange={(e) => setCustomSchemeName(e.target.value)}
                  placeholder="e.g. Mukhyamantri Majhi Ladki Bahin Yojana"
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="org-state"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                State / Union Territory
              </label>
              <select
                id="org-state"
                value={stateUt}
                onChange={(e) => setStateUt(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {INDIAN_STATES_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="org-category"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Applicant Category
              </label>
              <select
                id="org-category"
                value={applicantCategory}
                onChange={(e) =>
                  setApplicantCategory(e.target.value as IndianApplicantCategory)
                }
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
              >
                {APPLICANT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="org-applicant-name"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Applicant Name (for PDF Index Cover)
              </label>
              <input
                id="org-applicant-name"
                type="text"
                maxLength={120}
                value={applicantName}
                onChange={(e) => setApplicantName(e.target.value)}
                placeholder="e.g. Rajesh Kumar Sharma"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="org-context"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Specific Situation (Optional)
              </label>
              <textarea
                id="org-context"
                rows={2}
                maxLength={500}
                value={additionalContext}
                onChange={(e) => setAdditionalContext(e.target.value)}
                placeholder="e.g. Post-matric engineering student, or rural BPL family, or new MSME unit"
                className="w-full p-2.5 text-sm border border-slate-300 rounded-lg resize-y"
              />
            </div>

            {checklistError && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                {checklistError}
              </div>
            )}

            <button
              type="submit"
              disabled={fetchingChecklist}
              className="w-full py-2.5 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {fetchingChecklist ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Fetching Official Checklist...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Get AI Required Document List
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right Column (8 cols): Required Checklist + Multi-File Upload + AI Filtered Arrangement */}
        <div className="lg:col-span-8 space-y-6">
          {/* Panel A: Official Indian Govt Required Document Checklist */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-200 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  02. Required Documents List (Official Submission Order)
                </h2>
                {checklistData ? (
                  <p className="text-xs text-slate-500 mt-1">
                    {checklistData.ministryOrDept} · {checklistData.stateUt} · Portal:{' '}
                    <span className="font-mono text-slate-700">{checklistData.officialPortal}</span>
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 mt-1">
                    Enter your scheme name on the left and click &ldquo;Get AI Required Document List&rdquo;.
                  </p>
                )}
              </div>
              {requiredDocs.length > 0 && (
                <p className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                  {requiredDocs.filter((d) => d.mandatory).length} Mandatory ·{' '}
                  {requiredDocs.filter((d) => !d.mandatory).length} Optional
                </p>
              )}
            </div>

            {fetchingChecklist ? (
              <div className="space-y-3 animate-pulse py-2">
                <div className="h-10 bg-slate-100 rounded-lg" />
                <div className="h-10 bg-slate-100 rounded-lg" />
                <div className="h-10 bg-slate-100 rounded-lg" />
              </div>
            ) : requiredDocs.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No scheme checklist loaded yet. Specify your Indian Central or State scheme on the left to retrieve the exact required documents.
              </div>
            ) : (
              <>
                <ol className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                  {requiredDocs.map((docSpec) => {
                    const isMatched = arrangedFiles.some(
                      (f) => f.matchedRequirementKey === docSpec.docKey
                    );
                    return (
                      <li
                        key={`${docSpec.docKey}-${docSpec.order}`}
                        className="p-3.5 flex items-start justify-between gap-4"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="font-mono text-xs font-semibold text-[#1D4ED8] mt-0.5 tabular-nums shrink-0">
                            {String(docSpec.order).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">
                              {docSpec.documentName}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Issuing Authority: {docSpec.issuingAuthority} · {docSpec.formatHint}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {isMatched ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Matched
                            </span>
                          ) : (
                            <span
                              className={`text-xs font-medium ${
                                docSpec.mandatory ? 'text-slate-900' : 'text-slate-500'
                              }`}
                            >
                              {docSpec.mandatory ? 'Mandatory' : 'Conditional'}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>

                {checklistData?.governmentGuidelines && (
                  <p className="mt-4 text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <span className="font-semibold text-slate-900">Portal Guidelines: </span>
                    {checklistData.governmentGuidelines}
                  </p>
                )}
              </>
            )}
          </section>

          {/* Panel B: Multi-File Document Upload & AI Strict Filter */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  03. Upload Your Documents for AI Filtering &amp; Arrangement
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload all your scans (JPG, PNG, WebP, or PDF). AI inspects each file, keeps ONLY required scheme documents in exact order, and removes unnecessary ones.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                {uploadedFiles.length}/{MAX_FILES} files
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleFilesAdded(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-[#1D4ED8] transition-colors bg-[#F8FAFC]"
            >
              <Upload className="w-6 h-6 text-[#1D4ED8] mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-900">
                Drop Aadhaar, PAN, Income/Caste Certificates, Bank Passbook, or PDF scans here
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Extra or unrelated files are safe to drop—AI automatically excludes documents not needed for this scheme.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => {
                  handleFilesAdded(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Choose Files from Device
              </button>
            </div>

            {uploadError && (
              <div className="mt-3 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                {uploadError}
              </div>
            )}

            {/* Uploaded Files Tray */}
            {uploadedFiles.length > 0 && (
              <div className="mt-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                  {uploadedFiles.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3 border border-slate-200 rounded-lg bg-white"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.mimeType === 'application/pdf' ? (
                          <div className="w-10 h-10 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-[#1D4ED8]" />
                          </div>
                        ) : (
                          <img
                            src={item.previewUrl}
                            alt={item.fileName}
                            className="w-10 h-10 rounded-md object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 truncate">
                            {item.fileName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {item.mimeType === 'application/pdf' ? 'PDF' : 'Image'} ·{' '}
                            {formatBytes(item.sizeBytes)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${item.fileName}`}
                        onClick={() => handleRemoveUploadedFile(item.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {organizeError && (
                  <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
                    {organizeError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={organizing || requiredDocs.length === 0}
                  onClick={handleOrganizeWithAi}
                  className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {organizing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Inspecting Uploads, Filtering Unnecessary Files &amp; Arranging...
                    </>
                  ) : (
                    <>
                      <Filter className="w-4 h-4" />
                      Inspect, Filter Required Only &amp; Arrange in Official Order
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* Panel C: AI-Arranged Required Packet & Excluded Unnecessary Files */}
          {(arrangedFiles.length > 0 || excludedFiles.length > 0 || readinessSummary) && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    04. Final Arranged Packet (Required Documents Only)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">{readinessSummary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {canDownloadMergedPdf && (
                    <button
                      type="button"
                      disabled={exportingPdf}
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {exportingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      Download Arranged A4 PDF
                    </button>
                  )}

                  {activePacket && activePacket.status === 'arranged' && (
                    <button
                      type="button"
                      disabled={savingPacket}
                      onClick={handleMarkSubmitted}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#15803D] bg-white border border-emerald-300 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      Mark Submitted
                    </button>
                  )}
                </div>
              </div>

              {/* Included Required Documents (Sorted) */}
              <div>
                <p className="text-xs font-semibold text-[#15803D] mb-2.5">
                  Included in Official Packet ({arrangedFiles.length} Required Document
                  {arrangedFiles.length === 1 ? '' : 's'} — Ordered)
                </p>

                {arrangedFiles.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 border border-slate-200 rounded-lg">
                    None of the uploaded files matched the required documents for this scheme. Upload the required proofs listed in Step 02 above.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {arrangedFiles.map((docDecision, idx) => {
                      const localFile = uploadedFiles[docDecision.fileIndex];
                      return (
                        <div
                          key={`${docDecision.fileIndex}-${docDecision.originalFileName}`}
                          className="p-4 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <span className="font-mono text-sm font-bold text-[#1D4ED8] mt-1 tabular-nums shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>

                            {localFile &&
                              (localFile.mimeType === 'application/pdf' ? (
                                <div className="w-11 h-11 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                  <FileText className="w-5 h-5 text-[#1D4ED8]" />
                                </div>
                              ) : (
                                <img
                                  src={localFile.previewUrl}
                                  alt={docDecision.originalFileName}
                                  className="w-11 h-11 rounded-md object-cover border border-slate-200 shrink-0"
                                />
                              ))}

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">
                                {docDecision.matchedRequirementName || docDecision.detectedDocType}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Detected: {docDecision.detectedDocType} · File:{' '}
                                <span className="font-mono">{docDecision.originalFileName}</span>
                              </p>
                              <p className="text-xs text-slate-600 mt-1">{docDecision.reason}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label="Move up"
                              disabled={idx === 0}
                              onClick={() => handleMoveArranged(idx, -1)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Move down"
                              disabled={idx === arrangedFiles.length - 1}
                              onClick={() => handleMoveArranged(idx, 1)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Excluded Unnecessary Documents */}
              {excludedFiles.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-700 mb-2.5 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 text-[#B45309]" />
                    Excluded Automatically — Not Required for This Scheme ({excludedFiles.length}{' '}
                    File{excludedFiles.length === 1 ? '' : 's'} Left Out of PDF)
                  </p>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-slate-50/70">
                    {excludedFiles.map((item) => (
                      <div
                        key={`ex-${item.fileIndex}-${item.originalFileName}`}
                        className="p-3.5 flex items-start justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800">
                            {item.originalFileName}{' '}
                            <span className="font-normal text-slate-500">
                              — Detected as {item.detectedDocType}
                            </span>
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">{item.reason}</p>
                        </div>
                        <span className="text-xs font-medium text-[#B45309] shrink-0">
                          Excluded
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Still Missing Mandatory Documents */}
              {missingDocs.length > 0 && (
                <div className="p-4 rounded-lg border border-red-200 bg-red-50/60">
                  <p className="text-xs font-semibold text-red-800 mb-1.5 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Still Missing Mandatory Documents ({missingDocs.length})
                  </p>
                  <ul className="space-y-1 text-xs text-red-900">
                    {missingDocs.map((m, i) => (
                      <li key={i}>• {m}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
