export type IndianApplicantCategory =
  | 'General'
  | 'OBC'
  | 'SC'
  | 'ST'
  | 'EWS'
  | 'Farmer'
  | 'Student'
  | 'MSME / Business'
  | 'Woman Applicant'
  | 'Senior Citizen';

export interface RequiredDocumentSpec {
  order: number;
  docKey: string;
  documentName: string;
  issuingAuthority: string;
  mandatory: boolean;
  formatHint: string;
}

export interface IndianGovtScheme {
  id: string;
  code: string;
  title: string;
  ministry: string;
  level: 'Central Govt' | 'Central + State' | 'State e-District' | 'Custom Scheme';
  category:
    | 'Agriculture & Rural'
    | 'Health & Welfare'
    | 'Housing & Urban'
    | 'MSME & Loans'
    | 'Education & Scholarship'
    | 'Certificates & Identity'
    | 'Custom Scheme';
  officialPortal: string;
  benefitSummary: string;
  summary: string;
  defaultRequiredDocs: RequiredDocumentSpec[];
}

export interface SchemeRequirementsResponse {
  schemeId: string;
  schemeTitle: string;
  ministryOrDept: string;
  stateUt: string;
  officialPortal: string;
  governmentGuidelines: string;
  requiredDocs: RequiredDocumentSpec[];
}

export interface OrganizedFileDecision {
  fileIndex: number;
  originalFileName: string;
  detectedDocType: string;
  decision: 'required' | 'excluded';
  matchedRequirementKey: string;
  matchedRequirementName: string;
  assignedOrder: number;
  reason: string;
}

export interface OrganizeDocumentsResponse {
  arrangedFiles: OrganizedFileDecision[];
  excludedFiles: OrganizedFileDecision[];
  missingMandatoryDocs: string[];
  readinessSummary: string;
}

export const INDIAN_STATES_UTS: string[] = [
  'All India (Central Scheme)',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi (NCT)',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Chandigarh',
  'Puducherry',
];

export const APPLICANT_CATEGORIES: IndianApplicantCategory[] = [
  'General',
  'OBC',
  'SC',
  'ST',
  'EWS',
  'Farmer',
  'Student',
  'MSME / Business',
  'Woman Applicant',
  'Senior Citizen',
];

export const INDIAN_GOVT_SCHEMES: IndianGovtScheme[] = [
  {
    id: 'pm-kisan',
    code: 'GOI-AGRI-PMKISAN',
    title: 'PM-KISAN Samman Nidhi Yojana',
    ministry: 'Ministry of Agriculture & Farmers Welfare',
    level: 'Central Govt',
    category: 'Agriculture & Rural',
    officialPortal: 'pmkisan.gov.in',
    benefitSummary: '₹6,000/year direct benefit transfer (DBT) in 3 installments',
    summary: 'Requires Aadhaar e-KYC, cultivable landholding record (7/12 Extract / Khasra-Khatauni), and Aadhaar-seeded bank passbook.',
    defaultRequiredDocs: [
      {
        order: 1,
        docKey: 'aadhaar_card',
        documentName: 'Aadhaar Card (e-KYC Linked)',
        issuingAuthority: 'UIDAI',
        mandatory: true,
        formatHint: 'Clear front & back scan; mobile number linked for OTP',
      },
      {
        order: 2,
        docKey: 'land_record',
        documentName: 'Land Ownership Record (7/12 Extract / RoR / Khasra-Khatauni)',
        issuingAuthority: 'State Revenue / Bhoomi / Mahabhulekh Portal',
        mandatory: true,
        formatHint: 'Latest digitally signed land mutation / RoR copy in applicant name',
      },
      {
        order: 3,
        docKey: 'bank_passbook',
        documentName: 'Aadhaar-Seeded Bank Passbook / Cancelled Cheque',
        issuingAuthority: 'Scheduled / Nationalized Bank',
        mandatory: true,
        formatHint: 'First page clearly showing Account Number, IFSC, and applicant name',
      },
      {
        order: 4,
        docKey: 'ration_card',
        documentName: 'Ration Card / Family ID',
        issuingAuthority: 'State Food & Civil Supplies Dept.',
        mandatory: false,
        formatHint: 'Optional family verification copy if requested by state nodal officer',
      },
    ],
  },
  {
    id: 'pm-awas-yojana',
    code: 'GOI-MOHUA-PMAY',
    title: 'Pradhan Mantri Awas Yojana (PMAY Urban / Gramin)',
    ministry: 'Ministry of Housing & Urban Affairs / Rural Development',
    level: 'Central + State',
    category: 'Housing & Urban',
    officialPortal: 'pmaymis.gov.in',
    benefitSummary: 'Subsidized pucca housing assistance & interest subsidy for EWS/LIG/MIG',
    summary: 'Requires Aadhaar, Tehsildar Income Certificate, Domicile/Address Proof, Bank Passbook, and Caste/EWS certificate if applicable.',
    defaultRequiredDocs: [
      {
        order: 1,
        docKey: 'aadhaar_card',
        documentName: 'Aadhaar Card of Applicant & Family Head',
        issuingAuthority: 'UIDAI',
        mandatory: true,
        formatHint: 'Self-attested copy with legible 12-digit number',
      },
      {
        order: 2,
        docKey: 'income_certificate',
        documentName: 'Annual Family Income Certificate',
        issuingAuthority: 'Tehsildar / SDM / State e-District Portal',
        mandatory: true,
        formatHint: 'Valid for current financial year (EWS/LIG/MIG slab verification)',
      },
      {
        order: 3,
        docKey: 'address_domicile',
        documentName: 'Domicile Certificate / Ration Card / Voter ID',
        issuingAuthority: 'State Revenue / Election Commission',
        mandatory: true,
        formatHint: 'Proof of residence in the municipal or gram panchayat jurisdiction',
      },
      {
        order: 4,
        docKey: 'bank_passbook',
        documentName: 'Bank Account Passbook (DBT Active)',
        issuingAuthority: 'Scheduled Bank',
        mandatory: true,
        formatHint: 'Front page with IFSC and account holder details',
      },
      {
        order: 5,
        docKey: 'passport_photo',
        documentName: 'Passport-Size Photograph of Applicant',
        issuingAuthority: 'Applicant',
        mandatory: true,
        formatHint: 'Recent clear colour photograph',
      },
      {
        order: 6,
        docKey: 'caste_category_cert',
        documentName: 'Caste / EWS Certificate (If Applicable)',
        issuingAuthority: 'Competent State Authority / SDM',
        mandatory: false,
        formatHint: 'Required only for SC/ST/OBC/EWS priority category claims',
      },
    ],
  },
  {
    id: 'ayushman-bharat-pmjay',
    code: 'GOI-NHA-PMJAY',
    title: 'Ayushman Bharat — PM-JAY Health Card',
    ministry: 'National Health Authority (Ministry of Health & Family Welfare)',
    level: 'Central + State',
    category: 'Health & Welfare',
    officialPortal: 'beneficiary.nha.gov.in',
    benefitSummary: '₹5 lakh/year cashless secondary & tertiary hospitalization cover',
    summary: 'Requires Aadhaar e-KYC, Ration Card / SECC Family ID, and Age/Senior Citizen proof (for 70+ Vaya Vandana cover).',
    defaultRequiredDocs: [
      {
        order: 1,
        docKey: 'aadhaar_card',
        documentName: 'Aadhaar Card',
        issuingAuthority: 'UIDAI',
        mandatory: true,
        formatHint: 'Mandatory for biometric/OTP e-KYC and age verification',
      },
      {
        order: 2,
        docKey: 'ration_card',
        documentName: 'NFSA Ration Card (Antyodaya / Priority Household)',
        issuingAuthority: 'State Food & Civil Supplies Dept.',
        mandatory: true,
        formatHint: 'All member pages clearly readable for family linking',
      },
      {
        order: 3,
        docKey: 'income_certificate',
        documentName: 'State BPL / Income Eligibility Proof (If Non-SECC)',
        issuingAuthority: 'Tehsildar / Municipal Authority',
        mandatory: false,
        formatHint: 'Required only where state extension schemes verify annual income',
      },
    ],
  },
  {
    id: 'udyam-msme-pmegp',
    code: 'GOI-MSME-UDYAM',
    title: 'Udyam MSME Registration & PMEGP Subsidy',
    ministry: 'Ministry of Micro, Small & Medium Enterprises (KVIC)',
    level: 'Central Govt',
    category: 'MSME & Loans',
    officialPortal: 'udyamregistration.gov.in',
    benefitSummary: 'Official MSME certificate + up to 35% PMEGP margin money subsidy',
    summary: 'Requires Proprietor Aadhaar, PAN Card, Bank Passbook/Cancelled Cheque, Education/EDP Proof, and Business Address Proof.',
    defaultRequiredDocs: [
      {
        order: 1,
        docKey: 'aadhaar_card',
        documentName: 'Proprietor / Managing Partner Aadhaar Card',
        issuingAuthority: 'UIDAI',
        mandatory: true,
        formatHint: 'Mobile-linked Aadhaar of proprietor/partner/director',
      },
      {
        order: 2,
        docKey: 'pan_card',
        documentName: 'PAN Card (Individual / Enterprise)',
        issuingAuthority: 'Income Tax Department',
        mandatory: true,
        formatHint: 'Mandatory for Udyam & PMEGP bank credit linkage',
      },
      {
        order: 3,
        docKey: 'bank_passbook',
        documentName: 'Enterprise / Proprietor Bank Passbook or Cancelled Cheque',
        issuingAuthority: 'Scheduled Bank',
        mandatory: true,
        formatHint: 'Shows active account number and IFSC code',
      },
      {
        order: 4,
        docKey: 'business_address_proof',
        documentName: 'Unit Address Proof (Electricity Bill / Rent Agreement / Shop Act)',
        issuingAuthority: 'DISCOM / Municipal Corporation',
        mandatory: true,
        formatHint: 'Recent utility bill or registered lease agreement',
      },
      {
        order: 5,
        docKey: 'education_certificate',
        documentName: 'Highest Education Certificate (8th Pass+ for PMEGP >₹10L)',
        issuingAuthority: 'Recognized Board / University',
        mandatory: false,
        formatHint: 'Required for PMEGP manufacturing/service projects above threshold',
      },
      {
        order: 6,
        docKey: 'caste_special_cert',
        documentName: 'SC/ST/OBC/Minority/Ex-Serviceman Certificate (If Claiming Higher Subsidy)',
        issuingAuthority: 'Tehsildar / Competent Authority',
        mandatory: false,
        formatHint: 'Unlocks higher 25%–35% PMEGP subsidy slab',
      },
    ],
  },
  {
    id: 'nsp-state-scholarship',
    code: 'GOI-EDU-NSP-DBT',
    title: 'National Scholarship Portal (NSP) / State MahaDBT Scholarship',
    ministry: 'Ministry of Education & State Social Justice Departments',
    level: 'Central + State',
    category: 'Education & Scholarship',
    officialPortal: 'scholarships.gov.in',
    benefitSummary: 'Tuition reimbursement, maintenance allowance & post-matric DBT grant',
    summary: 'Requires Student Aadhaar, Bonafide & Fee Receipt, Previous Marksheet, Family Income Certificate, Domicile, Caste Validity (if reserved), and Bank Passbook.',
    defaultRequiredDocs: [
      {
        order: 1,
        docKey: 'aadhaar_card',
        documentName: 'Student Aadhaar Card (NPCI DBT Seeded)',
        issuingAuthority: 'UIDAI',
        mandatory: true,
        formatHint: 'Name must match SSC/10th marksheet',
      },
      {
        order: 2,
        docKey: 'previous_marksheet',
        documentName: 'Previous Qualifying Examination Marksheet',
        issuingAuthority: 'State Board / CBSE / University',
        mandatory: true,
        formatHint: 'Clear scan of latest passed exam marksheet',
      },
      {
        order: 3,
        docKey: 'bonafide_fee_receipt',
        documentName: 'Current Year Bonafide Certificate & College Fee Receipt',
        issuingAuthority: 'Enrolled School / College / Institute',
        mandatory: true,
        formatHint: 'Stamped by Principal/Registrar for current academic year',
      },
      {
        order: 4,
        docKey: 'income_certificate',
        documentName: 'Family Income Certificate (Tehsildar)',
        issuingAuthority: 'State Revenue / e-District',
        mandatory: true,
        formatHint: 'Valid Tehsildar/SDM certificate for current financial year',
      },
      {
        order: 5,
        docKey: 'domicile_certificate',
        documentName: 'State Domicile Certificate',
        issuingAuthority: 'Tehsildar / Executive Magistrate',
        mandatory: true,
        formatHint: 'Digitally signed e-District domicile proof',
      },
      {
        order: 6,
        docKey: 'bank_passbook',
        documentName: 'Student Bank Passbook (Aadhaar Seeded)',
        issuingAuthority: 'Scheduled Bank',
        mandatory: true,
        formatHint: 'Student own account showing IFSC & Account No.',
      },
      {
        order: 7,
        docKey: 'caste_certificate',
        documentName: 'Caste / Non-Creamy Layer / EWS Certificate (If Applicable)',
        issuingAuthority: 'Sub-Divisional Officer (SDO / SDM)',
        mandatory: false,
        formatHint: 'Mandatory for SC/ST/OBC/SBC/EWS scholarship categories',
      },
    ],
  },
  {
    id: 'edistrict-income-domicile-caste',
    code: 'STATE-EDIST-CERT',
    title: 'State e-District Income, Domicile & Caste Certificate Pack',
    ministry: 'State Revenue Department (e-District / Aaple Sarkar / MeeSeva)',
    level: 'State e-District',
    category: 'Certificates & Identity',
    officialPortal: 'edistrict.gov.in',
    benefitSummary: 'Digitally signed Tehsildar/SDM statutory certificates for all schemes',
    summary: 'Requires Aadhaar, Ration Card / Residence Proof, School Leaving / Birth Certificate, Salary Slip / Talathi Report, and Passport Photo.',
    defaultRequiredDocs: [
      {
        order: 1,
        docKey: 'aadhaar_card',
        documentName: 'Applicant Aadhaar Card',
        issuingAuthority: 'UIDAI',
        mandatory: true,
        formatHint: 'Front and back scan',
      },
      {
        order: 2,
        docKey: 'ration_card_address',
        documentName: 'Ration Card / Electricity Bill (Residence Proof)',
        issuingAuthority: 'Food & Civil Supplies / DISCOM',
        mandatory: true,
        formatHint: 'Current residential address proof',
      },
      {
        order: 3,
        docKey: 'age_school_proof',
        documentName: 'Birth Certificate / School Leaving Certificate (LC)',
        issuingAuthority: 'Municipal Body / School',
        mandatory: true,
        formatHint: 'Establishes birth place, duration of stay, and caste entry',
      },
      {
        order: 4,
        docKey: 'income_proof_slip',
        documentName: 'Form 16 / Salary Slip / Talathi or Patwari Income Verification',
        issuingAuthority: 'Employer / Revenue Talathi / Patwari',
        mandatory: true,
        formatHint: 'Last financial year income proof',
      },
      {
        order: 5,
        docKey: 'passport_photo',
        documentName: 'Passport-Size Photograph',
        issuingAuthority: 'Applicant',
        mandatory: true,
        formatHint: 'Clear recent colour photo',
      },
    ],
  },
  {
    id: 'custom-indian-scheme',
    code: 'GOI-CUSTOM-AI',
    title: 'Any Other Central or State Government Scheme',
    ministry: 'User-Specified Central Ministry or State Department',
    level: 'Custom Scheme',
    category: 'Custom Scheme',
    officialPortal: 'myscheme.gov.in',
    benefitSummary: 'AI fetches the exact Indian Govt required document checklist for any scheme',
    summary: 'Enter any scheme name (e.g., PM Surya Ghar Muft Bijli, Ladki Bahin Yojana, PM-SVANidhi, Mudra Loan, Passport Seva, Driving Licence) and State/UT.',
    defaultRequiredDocs: [],
  },
];
