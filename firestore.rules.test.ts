/**
 * AquaVision AI — Phase 0 Security Rules Verification Suite
 * Validates that the Dirty Dozen adversarial payloads defined in security_spec.md
 * are blocked by firestore.rules invariants.
 *
 * Run with Firebase Emulator Suite:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collection: string;
  docId: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read on Analyses',
    collection: 'analyses',
    docId: 'analysis_001',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn() gate',
  },
  {
    id: 2,
    name: 'Unverified Email Write on Species',
    collection: 'species',
    docId: 'species_001',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: { ownerId: 'user_a', name: 'Sazan' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser() email_verified == true gate',
  },
  {
    id: 3,
    name: 'Cross-Tenant Identity Spoofing',
    collection: 'analyses',
    docId: 'analysis_spoof',
    operation: 'create',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { ownerId: 'victim_uid', sourceType: 'photo', title: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidAnalysisSession() ownerId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Shadow Field Injection (isAdmin)',
    collection: 'users',
    docId: 'user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { uid: 'user_a', displayName: 'Op', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidUserProfile() keys().hasOnly([...])',
  },
  {
    id: 5,
    name: 'ID Poisoning with Invalid Characters',
    collection: 'species',
    docId: 'bad id with spaces!!!',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', name: 'Test' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(speciesId) regex and length check',
  },
  {
    id: 6,
    name: 'Orphaned Alert Creation (Non-Existent Analysis)',
    collection: 'alerts',
    docId: 'alert_orphan',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', analysisId: 'non_existent_999', diseaseName: 'Beyaz Benek' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/analyses/$(incoming().analysisId)) + owner check',
  },
  {
    id: 7,
    name: 'Timestamp Forgery on Create',
    collection: 'species',
    docId: 'species_time',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 8,
    name: 'Immutable Field Mutation (ownerId)',
    collection: 'species',
    docId: 'species_001',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().ownerId == existing().ownerId & affectedKeys().hasOnly(...)',
  },
  {
    id: 9,
    name: 'Terminal State Bypass on Closed Alert',
    collection: 'alerts',
    docId: 'alert_closed_001',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'Yeni' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: "existing().status != 'Kapatıldı' terminal lock",
  },
  {
    id: 10,
    name: 'Value Poisoning on Alert Status',
    collection: 'alerts',
    docId: 'alert_open_001',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'HackedStatus' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidDiseaseAlert() status enum validation',
  },
  {
    id: 11,
    name: 'Oversized Summary String DoW Attack',
    collection: 'analyses',
    docId: 'analysis_big',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', aiSummary: 'x'.repeat(5000) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.aiSummary.size() <= 2500',
  },
  {
    id: 12,
    name: 'PII Blanket Read on Another User Profile',
    collection: 'users',
    docId: 'victim_uid',
    operation: 'get',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'request.auth.uid == userId',
  },
];
