/**
 * CivicDraft Firestore Rules Verification Spec (Dirty Dozen)
 * Run against Firebase Rules Unit Testing emulator when validating rules locally.
 */
export interface DirtyDozenCase {
  id: string;
  title: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    title: 'Identity Spoofing on Dossier Create',
    collectionPath: '/dossiers/dos_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'victim_uid', dossierId: 'dos_spoof', status: 'assembled', paymentStatus: 'unpaid' },
  },
  {
    id: 'DD-02',
    title: 'Unverified Email Profile Write',
    collectionPath: '/users/unverified_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'unverified_uid', fullName: 'Unverified', email: 'test@example.com' },
  },
  {
    id: 'DD-03',
    title: 'Cross-User PII Profile Read',
    collectionPath: '/users/other_uid',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    title: 'Users Collection Enumeration',
    collectionPath: '/users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    title: 'Shadow Ghost Field Injection',
    collectionPath: '/dossiers/dos_ghost',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uid_a', dossierId: 'dos_ghost', isAdminApproved: true },
  },
  {
    id: 'DD-06',
    title: 'State Shortcutting to Paid on Create',
    collectionPath: '/dossiers/dos_shortcut',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uid_a', dossierId: 'dos_shortcut', status: 'paid', paymentStatus: 'paid' },
  },
  {
    id: 'DD-07',
    title: 'Client Timestamp Forgery',
    collectionPath: '/dossiers/dos_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uid_a', dossierId: 'dos_time', createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-08',
    title: 'Path ID Poisoning',
    collectionPath: '/dossiers/invalid$id!chars',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerId: 'uid_a', dossierId: 'invalid$id!chars' },
  },
  {
    id: 'DD-09',
    title: 'Terminal Filed State Tampering',
    collectionPath: '/dossiers/dos_filed',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'assembled' },
  },
  {
    id: 'DD-10',
    title: 'Value Poisoning on Checklist Update',
    collectionPath: '/dossiers/dos_valid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { checklist: true },
  },
  {
    id: 'DD-11',
    title: 'Orphaned Non-Atomic Payment Record',
    collectionPath: '/payments/pay_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { paymentId: 'pay_orphan', ownerId: 'uid_a', dossierId: 'missing_dossier', amountCents: 4900 },
  },
  {
    id: 'DD-12',
    title: 'Immutable Payment Receipt Modification',
    collectionPath: '/payments/pay_valid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { amountCents: 100 },
  },
];
