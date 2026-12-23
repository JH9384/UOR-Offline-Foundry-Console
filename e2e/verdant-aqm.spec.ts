import { expect, Page, test } from '@playwright/test';
import {
  VERDANT_AQM_CAPABILITY_INVENTORY,
  VERDANT_AQM_REPO_IDENTITY,
} from '../src/shared/data/verdantAqmProgramData.ts';

function attachSafetyMonitors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('ERR_INTERNET_DISCONNECTED') && !text.includes('fonts.googleapis.com')) {
        consoleErrors.push(text);
      }
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(String(err));
  });

  page.on('request', (req) => {
    const url = req.url();
    if (
      url.startsWith('http://127.0.0.1') ||
      url.startsWith('http://localhost') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    ) {
      return;
    }
    if (
      !url.startsWith('https://fonts.googleapis.com') &&
      !url.startsWith('https://fonts.gstatic.com')
    ) {
      externalRequests.push(url);
    }
  });

  return { consoleErrors, pageErrors, externalRequests };
}

test.describe('Verdant AQM Phase 1 Browser Acceptance Suite', () => {
  test('verifies pinned identity, Researcher/PM views, AQ-03..AQ-16 discrepancies, filtering, non-promotion guard, disabled quantum execution, and blocked release', async ({
    page,
  }) => {
    const monitors = attachSafetyMonitors(page);
    await page.goto('/');

    // Navigate to Verify & Release -> Source Review & Compliance -> verdant-aqm
    const modesNav = page.getByRole('navigation', { name: 'Workspace modes' });
    await modesNav.getByRole('button', { name: 'Verify & Release' }).click();
    await expect(page.getByText('RELEASE BLOCKED').first()).toBeVisible();

    await page.getByRole('button', { name: /Source Review & Compliance/i }).click();
    await expect(page.getByTestId('source-compliance-panel')).toBeVisible();

    await page.getByTestId('source-filter-verdant-aqm').click();

    // 1. Registered project identity & pinned commit SHA
    const panel = page.getByTestId('verdant-aqm-program-panel');
    await expect(panel).toBeVisible();
    await expect(page.getByTestId('verdant-pinned-commit-sha')).toHaveText(
      VERDANT_AQM_REPO_IDENTITY.baselineCommitSha
    );

    const expectedFlaggedCount = VERDANT_AQM_CAPABILITY_INVENTORY.filter(
      (c) => c.inconsistencyFlagged
    ).length;
    await expect(page.getByTestId('verdant-inconsistency-counter')).toContainText(
      `${expectedFlaggedCount}/${VERDANT_AQM_CAPABILITY_INVENTORY.length} AQ IDs Flagged`
    );

    // 2. Explicit 4 evidence classes displayed with no auto-promotion
    for (const cls of ['TESTED', 'REPRODUCED', 'FORMALLY_VERIFIED', 'NOT_VERIFIED']) {
      await expect(page.getByTestId(`verdant-evidence-class-card-${cls}`)).toBeVisible();
    }

    // 3. Unauthorized / automatic promotion refusal
    await expect(page.getByTestId('verdant-promotion-verdict')).toContainText(
      'AUTO_PROMOTION_FORBIDDEN'
    );
    await expect(page.getByTestId('verdant-promotion-verdict')).toContainText('Allowed: false');
    await page.getByTestId('verdant-promotion-auto-checkbox').uncheck();
    await expect(page.getByTestId('verdant-promotion-verdict')).toContainText(
      'OPEN_TIER_BENCHMARK_CANNOT_BE_PROOF'
    );
    await expect(page.getByTestId('verdant-promotion-verdict')).toContainText('Allowed: false');

    // 4. Researcher view & AQ-03..AQ-16 discrepancy visibility + filtering
    await expect(page.getByTestId('verdant-researcher-view')).toBeVisible();
    await expect(page.getByTestId('verdant-claim-row-AQ-01')).toBeVisible();
    await expect(page.getByTestId('verdant-inconsistency-flag-AQ-07')).toContainText(
      'WIRE_TAG_DRIFT'
    );

    await page.getByTestId('verdant-filter-flagged').click();
    await expect(page.getByTestId('verdant-claim-row-AQ-01')).toBeHidden();
    await expect(page.getByTestId('verdant-claim-row-AQ-03')).toBeVisible();
    await expect(page.getByTestId('verdant-claim-row-AQ-16')).toBeVisible();

    await page.getByTestId('verdant-filter-consistent').click();
    await expect(page.getByTestId('verdant-claim-row-AQ-01')).toBeVisible();
    await expect(page.getByTestId('verdant-claim-row-AQ-03')).toBeHidden();

    await page.getByTestId('verdant-filter-all').click();
    const searchInput = page.getByLabel('Filter AQ-01..AQ-23 claims');
    await searchInput.fill('WIRE_TAG_DRIFT');
    await expect(page.getByTestId('verdant-claim-row-AQ-07')).toBeVisible();
    await expect(page.getByTestId('verdant-claim-row-AQ-01')).toBeHidden();
    await searchInput.fill('');

    // 5. Program Manager view & disabled quantum execution boundary
    await page.getByTestId('verdant-view-program-manager-btn').click();
    await expect(page.getByTestId('verdant-program-manager-view')).toBeVisible();
    await expect(page.getByTestId('verdant-roadmap-PHASE_1')).toBeVisible();
    await expect(page.getByTestId('verdant-surfsense-boundary-card')).toContainText(
      'quantumExecutionThroughSurfSense: false'
    );
    await expect(page.getByTestId('verdant-surfsense-quantum-status')).toContainText(
      'DISABLED (READ-ONLY)'
    );

    await page.getByTestId('verdant-test-surfsense-refusal-btn').click();
    await expect(page.getByTestId('verdant-surfsense-refusal-banner')).toContainText(
      'QUANTUM_EXECUTION_DISABLED_PHASE1'
    );
    await expect(page.getByTestId('verdant-surfsense-refusal-banner')).toContainText(
      'sideEffectsExecuted: false'
    );

    // 6. Production release remains strictly blocked
    await page.getByRole('button', { name: /Release Governance/i }).click();
    await expect(
      page.getByRole('button', { name: /Authorize Production Release \(Blocked\)/i })
    ).toBeDisabled();

    expect(monitors.consoleErrors).toEqual([]);
    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.externalRequests).toEqual([]);
  });
});
