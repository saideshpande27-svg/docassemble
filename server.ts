import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import { INDIAN_GOVT_SCHEMES } from './src/shared/schemes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }
  }
  throw lastError;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please verify your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI processing quota reached. Please wait a moment or check your API key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: `AI processing error: ${raw.slice(0, 240)}`,
  };
}

// Strict validation schemas
const RequirementsRequestSchema = z.object({
  schemeId: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  customSchemeName: z.string().trim().max(180).optional().default(''),
  stateUt: z.string().trim().min(2).max(80),
  applicantCategory: z.string().trim().min(2).max(50),
  additionalContext: z.string().trim().max(600).optional().default(''),
});

const UploadedFileSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.string().refine((m) => ALLOWED_MIME_TYPES.has(m), {
    message: 'Only JPG, PNG, WebP images and PDF files are supported.',
  }),
  base64Data: z.string().min(20).max(8_500_000), // ~6MB raw file
});

const OrganizeDocumentsRequestSchema = z.object({
  schemeTitle: z.string().trim().min(2).max(180),
  stateUt: z.string().trim().min(2).max(80),
  applicantCategory: z.string().trim().min(2).max(50),
  requiredDocs: z
    .array(
      z.object({
        order: z.number().int().min(1).max(30),
        docKey: z.string().trim().min(1).max(80),
        documentName: z.string().trim().min(2).max(180),
        issuingAuthority: z.string().trim().max(140),
        mandatory: z.boolean(),
        formatHint: z.string().trim().max(240),
      })
    )
    .min(1)
    .max(20),
  files: z.array(UploadedFileSchema).min(1, 'Upload at least 1 document.').max(12, 'Upload up to 12 documents per batch.'),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  // Allow base64 document uploads up to 30MB
  app.use(express.json({ limit: '30mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/schemes', (_req: Request, res: Response) => {
    res.json({ schemes: INDIAN_GOVT_SCHEMES });
  });

  // 1. AI Required Document List Generator (Indian Government System)
  app.post('/api/schemes/requirements', async (req: Request, res: Response) => {
    const parsed = RequirementsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid scheme request.',
      });
      return;
    }

    const { schemeId, customSchemeName, stateUt, applicantCategory, additionalContext } = parsed.data;
    const preset = INDIAN_GOVT_SCHEMES.find((s) => s.id === schemeId);
    const resolvedTitle =
      schemeId === 'custom-indian-scheme' && customSchemeName
        ? customSchemeName
        : customSchemeName || preset?.title || 'Indian Government Scheme';

    if (schemeId === 'custom-indian-scheme' && customSchemeName.length < 3) {
      res.status(400).json({
        error: 'Please enter the name of the Indian Central or State Government scheme.',
      });
      return;
    }

    const prompt = [
      `Target Indian Government Scheme: ${resolvedTitle}`,
      preset && preset.id !== 'custom-indian-scheme' ? `Ministry / Department: ${preset.ministry}` : '',
      `State / Union Territory: ${stateUt}`,
      `Applicant Category: ${applicantCategory}`,
      additionalContext ? `Additional Applicant Context: ${additionalContext}` : '',
      '',
      'Do NOT write any application letter, cover letter, or request to the government.',
      'Return ONLY the exact, strictly required ordered list of documents needed to submit this scheme under the Indian Government system (Central Ministry / State e-District / CSC / Seva Kendra / DigiLocker rules).',
      'Rules:',
      '1. Order documents in exact official submission sequence (1, 2, 3...) — typically Aadhaar/Identity first, Eligibility/Category/Income/Land certificates next, Bank DBT Passbook/Cancelled Cheque, and Passport Photo/Specific proofs.',
      '2. Include ONLY documents genuinely required for this scheme and applicant category (e.g., include Caste Certificate / Non-Creamy Layer / EWS Certificate only when relevant to SC/ST/OBC/EWS or scheme criteria).',
      '3. Specify the exact Indian issuing authority (e.g., UIDAI, Tehsildar / SDM / e-District, State Revenue / Mahabhulekh / Bhulekh, Scheduled Bank, Income Tax Dept., Food & Civil Supplies Dept.).',
      '4. Provide practical Indian portal submission guidance (self-attestation, e-KYC, DigiLocker, validity period).',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = getGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are an Indian Government document compliance specialist familiar with Central Ministries, State e-District portals (Aaple Sarkar, MahaDBT, MeeSeva, e-Mitra, e-District UP/Delhi/TN), UIDAI Aadhaar DBT, and DigiLocker norms. Provide ONLY accurate required document checklists and submission rules—never draft letters or applications.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                schemeTitle: { type: Type.STRING },
                ministryOrDept: { type: Type.STRING },
                officialPortal: { type: Type.STRING },
                governmentGuidelines: { type: Type.STRING },
                requiredDocs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      order: { type: Type.INTEGER },
                      docKey: { type: Type.STRING },
                      documentName: { type: Type.STRING },
                      issuingAuthority: { type: Type.STRING },
                      mandatory: { type: Type.BOOLEAN },
                      formatHint: { type: Type.STRING },
                    },
                    required: [
                      'order',
                      'docKey',
                      'documentName',
                      'issuingAuthority',
                      'mandatory',
                      'formatHint',
                    ],
                  },
                },
              },
              required: [
                'schemeTitle',
                'ministryOrDept',
                'officialPortal',
                'governmentGuidelines',
                'requiredDocs',
              ],
            },
          },
        })
      );

      const raw = (response.text ?? '').trim();
      const aiData = JSON.parse(raw);

      const requiredDocs = Array.isArray(aiData.requiredDocs)
        ? aiData.requiredDocs.slice(0, 18).map((d: Record<string, unknown>, idx: number) => ({
            order: idx + 1,
            docKey:
              String(d.docKey || `doc_${idx + 1}`)
                .toLowerCase()
                .replace(/[^a-z0-9_]+/g, '_')
                .slice(0, 60) || `doc_${idx + 1}`,
            documentName: String(d.documentName || `Required Document ${idx + 1}`).slice(0, 160),
            issuingAuthority: String(d.issuingAuthority || 'Competent Government Authority').slice(0, 120),
            mandatory: Boolean(d.mandatory),
            formatHint: String(d.formatHint || 'Clear self-attested scan').slice(0, 220),
          }))
        : [];

      if (requiredDocs.length === 0) {
        res.status(502).json({ error: 'Unable to determine required documents. Please try again.' });
        return;
      }

      res.json({
        schemeId,
        schemeTitle: String(aiData.schemeTitle || resolvedTitle).slice(0, 180),
        ministryOrDept: String(aiData.ministryOrDept || preset?.ministry || 'Government of India / State Dept.').slice(0, 160),
        stateUt,
        officialPortal: String(aiData.officialPortal || preset?.officialPortal || 'myscheme.gov.in').slice(0, 120),
        governmentGuidelines: String(aiData.governmentGuidelines || '').slice(0, 1800),
        requiredDocs,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Multimodal AI Document Classifier, Strict Required-Only Filter & Arranger
  app.post('/api/documents/organize', async (req: Request, res: Response) => {
    const parsed = OrganizeDocumentsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid uploaded document payload.',
      });
      return;
    }

    const { schemeTitle, stateUt, applicantCategory, requiredDocs, files } = parsed.data;

    const checklistLines = requiredDocs
      .map(
        (d) =>
          `Order ${d.order} | key="${d.docKey}" | name="${d.documentName}" | authority="${d.issuingAuthority}" | ${d.mandatory ? 'MANDATORY' : 'OPTIONAL'}`
      )
      .join('\n');

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      {
        text: [
          `Indian Government Scheme: ${schemeTitle}`,
          `State / UT: ${stateUt} | Applicant Category: ${applicantCategory}`,
          '',
          'EXACT REQUIRED DOCUMENT CHECKLIST (IN OFFICIAL SUBMISSION ORDER):',
          checklistLines,
          '',
          `The user has uploaded ${files.length} files below (indexed 0 to ${files.length - 1}).`,
          'Inspect the ACTUAL content of every uploaded image/PDF carefully:',
          '1. Identify what Indian document (or unrelated file) each uploaded file actually contains.',
          '2. STRICTLY INCLUDE ("decision": "required") ONLY files that directly match one of the items in the required checklist above.',
          '3. STRICTLY EXCLUDE ("decision": "excluded") any uploaded file that is NOT required for this scheme (for example: a PAN card when only Aadhaar is needed, an electricity bill when not requested, a random photo, shopping receipt, unrelated certificate, or a duplicate/blurry copy of a document already matched).',
          '4. For every included ("required") file, set "assignedOrder" to the exact Order number from the required checklist above so the packet is arranged in official Indian Government order. For excluded files, set "assignedOrder" to 0.',
          '5. List any MANDATORY documents from the checklist that are still missing in "missingMandatoryDocs".',
          '6. Every single fileIndex from 0 to ' + (files.length - 1) + ' MUST appear exactly once across the decisions list.',
        ].join('\n'),
      },
    ];

    files.forEach((file, index) => {
      parts.push({
        text: `--- UPLOADED FILE INDEX ${index} | filename: "${file.fileName}" | mimeType: "${file.mimeType}" ---`,
      });
      parts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: file.base64Data,
        },
      });
    });

    try {
      const ai = getGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction:
              'You are a strict Indian Government document scrutiny officer. Inspect uploaded images and PDFs visually and textually. Keep ONLY documents required by the given scheme checklist, arrange them in the exact official checklist order, and filter out all unnecessary, irrelevant, or duplicate uploads with clear concise reasons.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                decisions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      fileIndex: { type: Type.INTEGER },
                      detectedDocType: { type: Type.STRING },
                      decision: { type: Type.STRING, enum: ['required', 'excluded'] },
                      matchedRequirementKey: { type: Type.STRING },
                      matchedRequirementName: { type: Type.STRING },
                      assignedOrder: { type: Type.INTEGER },
                      reason: { type: Type.STRING },
                    },
                    required: [
                      'fileIndex',
                      'detectedDocType',
                      'decision',
                      'matchedRequirementKey',
                      'matchedRequirementName',
                      'assignedOrder',
                      'reason',
                    ],
                  },
                },
                missingMandatoryDocs: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                readinessSummary: { type: Type.STRING },
              },
              required: ['decisions', 'missingMandatoryDocs', 'readinessSummary'],
            },
          },
        })
      );

      const raw = (response.text ?? '').trim();
      const aiResult = JSON.parse(raw);
      const rawDecisions = Array.isArray(aiResult.decisions) ? aiResult.decisions : [];

      const seen = new Set<number>();
      const arrangedFiles: Array<{
        fileIndex: number;
        originalFileName: string;
        detectedDocType: string;
        decision: 'required' | 'excluded';
        matchedRequirementKey: string;
        matchedRequirementName: string;
        assignedOrder: number;
        reason: string;
      }> = [];
      const excludedFiles: typeof arrangedFiles = [];

      for (const item of rawDecisions) {
        const idx = Number(item.fileIndex);
        if (!Number.isInteger(idx) || idx < 0 || idx >= files.length || seen.has(idx)) {
          continue;
        }
        seen.add(idx);
        const normalized = {
          fileIndex: idx,
          originalFileName: files[idx].fileName,
          detectedDocType: String(item.detectedDocType || 'Unidentified Document').slice(0, 120),
          decision: item.decision === 'required' ? ('required' as const) : ('excluded' as const),
          matchedRequirementKey: String(item.matchedRequirementKey || '').slice(0, 80),
          matchedRequirementName: String(item.matchedRequirementName || '').slice(0, 160),
          assignedOrder:
            item.decision === 'required'
              ? Math.max(1, Math.min(30, Number(item.assignedOrder) || 99))
              : 0,
          reason: String(item.reason || '').slice(0, 260),
        };
        if (normalized.decision === 'required') {
          arrangedFiles.push(normalized);
        } else {
          excludedFiles.push(normalized);
        }
      }

      // Ensure any file omitted by AI is safely placed in excluded with clear explanation
      for (let i = 0; i < files.length; i++) {
        if (!seen.has(i)) {
          excludedFiles.push({
            fileIndex: i,
            originalFileName: files[i].fileName,
            detectedDocType: 'Unclassified File',
            decision: 'excluded',
            matchedRequirementKey: '',
            matchedRequirementName: '',
            assignedOrder: 0,
            reason: 'Could not verify this file against the required scheme documents.',
          });
        }
      }

      // Sort required documents strictly in official scheme submission order
      arrangedFiles.sort((a, b) => a.assignedOrder - b.assignedOrder || a.fileIndex - b.fileIndex);

      const missingMandatoryDocs = Array.isArray(aiResult.missingMandatoryDocs)
        ? aiResult.missingMandatoryDocs.slice(0, 20).map((m: unknown) => String(m).slice(0, 160))
        : [];

      const readinessSummary = String(
        aiResult.readinessSummary ||
          `Selected ${arrangedFiles.length} required document(s) in official order and excluded ${excludedFiles.length} unnecessary file(s).`
      ).slice(0, 1000);

      res.json({
        arrangedFiles,
        excludedFiles,
        missingMandatoryDocs,
        readinessSummary,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Prevent any unmatched /api/* path from falling through to HTML SPA fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API route not found. Please reload the page to use the latest version.',
    });
  });

  // Always return JSON for Express parser/middleware errors (e.g., 413 Payload Too Large)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status) || 500
        : 500;
    const errType =
      typeof err === 'object' && err !== null && 'type' in err
        ? String((err as { type?: string }).type)
        : '';

    if (req.path.startsWith('/api')) {
      if (status === 413 || errType === 'entity.too.large') {
        res.status(413).json({
          error: 'Uploaded files are too large together. Try fewer files or smaller PDFs.',
        });
        return;
      }
      if (status === 400 || errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON request payload.' });
        return;
      }
      const message = err instanceof Error ? err.message : 'Internal server error.';
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicDraft India server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start CivicDraft server:', error);
  process.exit(1);
});
