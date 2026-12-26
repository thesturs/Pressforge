import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_THEME_BLUEPRINT } from './themePresets';
import { buildBlueprintWithDriveUpdater } from './googleDrive';
import {
  bumpMinorVersion,
  bumpPatchVersion,
  createDuplicateThemeBlueprint,
  createFreshThemeBlueprint,
  filterTrackedThemes,
  getThemeTrackingSummary,
  mergeTrackedThemes,
  recordThemeRelease,
  updateThemeUpdateSources,
} from './themeTracker';

test('updateThemeUpdateSources remembers Google Drive folder name/URL and GitHub repo/branch independently per theme', () => {
  const alpha = updateThemeUpdateSources(
    { ...DEFAULT_THEME_BLUEPRINT, id: 'alpha', themeName: 'Alpha Studio', slug: 'alpha-studio' },
    {
      googleDriveFolderUrl: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing',
      googleDriveFolderName: 'Alpha Releases',
      githubRepoUrl: 'https://github.com/acme/alpha-theme',
      githubBranch: 'release',
      releaseNotes: 'Client site: alpha.example',
    },
  );

  const beta = updateThemeUpdateSources(
    { ...DEFAULT_THEME_BLUEPRINT, id: 'beta', themeName: 'Beta Shop', slug: 'beta-shop' },
    {
      githubRepoUrl: 'https://github.com/acme/beta-shop',
      githubBranch: 'main',
    },
  );

  const alphaSummary = getThemeTrackingSummary(alpha);
  assert.equal(alphaSummary.hasDrive, true);
  assert.equal(alphaSummary.driveFolderName, 'Alpha Releases');
  assert.equal(alphaSummary.driveFolderUrl, 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz');
  assert.equal(alphaSummary.hasGitHub, true);
  assert.equal(alphaSummary.githubRepoSlug, 'acme/alpha-theme');
  assert.equal(alphaSummary.githubBranch, 'release');
  assert.equal(alphaSummary.sourceMode, 'github-and-drive');
  assert.equal(alphaSummary.releaseNotes, 'Client site: alpha.example');

  const betaSummary = getThemeTrackingSummary(beta);
  assert.equal(betaSummary.hasDrive, false);
  assert.equal(betaSummary.driveFolderName, null);
  assert.equal(betaSummary.hasGitHub, true);
  assert.equal(betaSummary.githubRepoSlug, 'acme/beta-shop');
  assert.equal(betaSummary.sourceMode, 'github');
});

test('buildBlueprintWithDriveUpdater and recordThemeRelease log release history and cap at 12 entries', () => {
  const initial = {
    ...DEFAULT_THEME_BLUEPRINT,
    id: 'nord-1',
    themeName: 'Atelier Nord',
    slug: 'atelier-nord',
    version: '1.0.0',
  };

  const published = buildBlueprintWithDriveUpdater(
    initial,
    '1ZyXwVuTsRqPoNmLkJiHgFeDcBa',
    '1.0.1',
    {
      folderName: 'Atelier Nord Releases',
      zipFilename: 'atelier-nord-v1.0.1.zip',
      recordRelease: true,
    },
  );

  const summaryAfterDrive = getThemeTrackingSummary(published);
  assert.equal(summaryAfterDrive.driveFolderName, 'Atelier Nord Releases');
  assert.equal(summaryAfterDrive.lastPublishedVersion, '1.0.1');
  assert.equal(summaryAfterDrive.lastPublishedTarget, 'google-drive');
  assert.equal(summaryAfterDrive.lastReleaseZipName, 'atelier-nord-v1.0.1.zip');
  assert.equal(summaryAfterDrive.releaseCount, 1);
  assert.equal(summaryAfterDrive.needsVersionBump, true);
  assert.equal(summaryAfterDrive.suggestedNextVersion, '1.0.2');

  let chain = published;
  for (let i = 2; i <= 15; i += 1) {
    chain = recordThemeRelease(chain, {
      target: 'zip',
      version: `1.0.${i}`,
      zipFilename: `atelier-nord-v1.0.${i}.zip`,
    });
  }
  const capped = getThemeTrackingSummary(chain);
  assert.equal(capped.releaseCount, 12);
  assert.equal(capped.lastPublishedVersion, '1.0.15');
  assert.equal(capped.releaseHistory[0]?.zipFilename, 'atelier-nord-v1.0.15.zip');
});

test('createFreshThemeBlueprint, createDuplicateThemeBlueprint, filtering, and local/cloud merge keep all themes tracked', () => {
  const base = updateThemeUpdateSources(
    { ...DEFAULT_THEME_BLUEPRINT, id: 'theme-a', themeName: 'Theme A', slug: 'theme-a', updatedAt: '2026-01-01T00:00:00.000Z' },
    {
      googleDriveFolderUrl: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz',
      googleDriveFolderName: 'Drive A',
    },
  );

  const fresh = createFreshThemeBlueprint(DEFAULT_THEME_BLUEPRINT, [base]);
  assert.notEqual(fresh.id, base.id);
  assert.equal(fresh.themeUpdater?.googleDriveFolderUrl, '');

  const dup = createDuplicateThemeBlueprint(base, { preserveSources: false });
  assert.notEqual(dup.id, base.id);
  assert.equal(dup.themeName, 'Theme A Copy');
  assert.equal(dup.version, '1.0.0');
  assert.equal(dup.themeUpdater?.releaseHistory, undefined);

  const ghOnly = updateThemeUpdateSources(
    { ...DEFAULT_THEME_BLUEPRINT, id: 'theme-b', themeName: 'Theme B', slug: 'theme-b', updatedAt: '2026-01-02T00:00:00.000Z' },
    { githubRepoUrl: 'https://github.com/org/theme-b' },
  );

  const list = [base, ghOnly, fresh];
  assert.equal(filterTrackedThemes(list, '', 'drive').length, 1);
  assert.equal(filterTrackedThemes(list, '', 'github').length, 1);
  assert.equal(filterTrackedThemes(list, '', 'unconfigured').length, 1);
  assert.equal(filterTrackedThemes(list, 'Drive A', 'all').length, 1);
  assert.equal(filterTrackedThemes(list, 'org/theme-b', 'all').length, 1);

  // Local-only theme stays visible when cloud themes exist, and cloud version wins on id conflict
  const cloudA = { ...base, themeName: 'Theme A (Cloud)', updatedAt: '2026-01-05T00:00:00.000Z' };
  const merged = mergeTrackedThemes([base, fresh], [cloudA]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((t) => t.id === 'theme-a')?.themeName, 'Theme A (Cloud)');
  assert.ok(merged.some((t) => t.id === fresh.id));

  assert.equal(bumpPatchVersion('1.4.2'), '1.4.3');
  assert.equal(bumpMinorVersion('1.4.2'), '1.5.0');
});
