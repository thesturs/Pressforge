import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Structural & Dirty-Dozen Guard Verification Suite
 * Verifies all 8 Pillars and all 12 Dirty Dozen security assertions against firestore.rules.
 */
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const DRAFT_PATH = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const activePath = fs.existsSync(RULES_PATH) ? RULES_PATH : DRAFT_PATH;
const rulesSource = fs.readFileSync(activePath, 'utf8');

test('Dirty Dozen #1 & Pillar 0: Default-deny catch-all blocks unauthenticated access', () => {
  assert.match(rulesSource, /rules_version\s*=\s*'2';/);
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('Dirty Dozen #2 & #3 & Pillar 6: PII Isolation blocks cross-tenant user reads and listing /users', () => {
  assert.match(rulesSource, /match \/users\/\{userId\}/);
  assert.match(rulesSource, /allow get: if isVerifiedOwner\(userId\) && isValidId\(userId\);/);
  assert.match(rulesSource, /allow list: if false;/);
});

test('Dirty Dozen #4: Verified email check is enforced on all authenticated access', () => {
  assert.match(
    rulesSource,
    /request\.auth\.token\.email_verified == true/,
    'Rules must require verified email addresses',
  );
});

test('Dirty Dozen #5: Strict key allowlisting prevents shadow/ghost field injection', () => {
  assert.match(rulesSource, /data\.keys\(\)\.hasAll\(\[/);
  assert.match(rulesSource, /data\.keys\(\)\.hasOnly\(\[/);
  assert.match(rulesSource, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\[/);
});

test('Dirty Dozen #6 & Pillar 1: Master Gate verifies parent /users/{userId} exists on theme writes', () => {
  assert.match(
    rulesSource,
    /exists(?:After)?\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/,
  );
});

test('Dirty Dozen #7 & #10: Identity integrity & immutability lock ownerId, uid, id, and createdAt', () => {
  assert.match(rulesSource, /data\.ownerId == request\.auth\.uid/);
  assert.match(rulesSource, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
});

test('Dirty Dozen #8 & Pillar 3: Path variable ID poisoning guard enforces regex & max length', () => {
  assert.match(
    rulesSource,
    /function isValidId\(id\)\s*\{\s*return id is string && id\.size\(\) >= 1 && id\.size\(\) <= 128 && id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\);\s*\}/,
  );
});

test('Dirty Dozen #9: Server timestamp integrity enforces request.time on create and update', () => {
  assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
});

test('Dirty Dozen #11 & Pillar 2 & 5: Validation helper wraps update and bounds strings & lists', () => {
  assert.match(
    rulesSource,
    /allow update: if isVerifiedOwner\(userId\)\s+&& isValidId\(userId\)\s+&& isValidId\(themeId\)\s+&& isValidSavedTheme\(incoming\(\), userId, themeId\)/,
  );
  assert.match(rulesSource, /bp\.tags is list && bp\.tags\.size\(\) <= 10/);
  assert.match(rulesSource, /bp\.navItems is list && bp\.navItems\.size\(\) >= 1 && bp\.navItems\.size\(\) <= 5/);
});

test('Dirty Dozen #12 & Pillar 8: Secure list query enforces resource.data.ownerId without client trust', () => {
  assert.match(
    rulesSource,
    /allow list: if isVerifiedOwner\(userId\) && existing\(\)\.ownerId == request\.auth\.uid;/,
  );
});

test('Regression: allow get on theme document safely handles non-existent docs (resource == null)', () => {
  assert.match(
    rulesSource,
    /allow get: if isVerifiedOwner\(userId\)\s+&& isValidId\(userId\)\s+&& isValidId\(themeId\)\s+&& \(resource == null \|\| existing\(\)\.ownerId == request\.auth\.uid\);/,
  );
});

test('Preferences defaultStack rule enforces singleton ID, owner-only access, key allowlisting & parent profile', () => {
  assert.match(rulesSource, /match \/preferences\/\{prefId\}/);
  assert.match(rulesSource, /prefId == 'defaultStack'/);
  assert.match(rulesSource, /isValidDefaultStackDoc\(incoming\(\), userId, prefId\)/);
  assert.match(
    rulesSource,
    /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['label', 'stack', 'updatedAt'\]\)/,
  );
  assert.match(
    rulesSource,
    /allow get: if isVerifiedOwner\(userId\)\s+&& isValidId\(userId\)\s+&& prefId == 'defaultStack'\s+&& \(resource == null \|\| existing\(\)\.ownerId == request\.auth\.uid\);/,
  );
});

test('Layout allowlist permits full-width-hero-slider on both blueprint and saved theme documents', () => {
  assert.match(
    rulesSource,
    /bp\.layoutStyle in \['full-width-hero-slider', 'editorial-grid', 'asymmetric-split', 'minimal-studio', 'magazine-hub'\]/,
  );
  assert.match(
    rulesSource,
    /data\.layoutStyle in \['full-width-hero-slider', 'editorial-grid', 'asymmetric-split', 'minimal-studio', 'magazine-hub'\]/,
  );
});
