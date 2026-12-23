import { expect, Page, test } from '@playwright/test';

function attachStrictOfflineMonitors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('ERR_INTERNET_DISCONNECTED')) {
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
    externalRequests.push(url);
  });

  return { consoleErrors, pageErrors, externalRequests };
}

test.describe('Phase 2 Research & Instruments Browser Acceptance Suite', () => {
  test('verifies all six Phase 2 views, strict offline operation, instrument execution, fail-closed auth, and evidence journal recovery', async ({
    page,
  }) => {
    const monitors = attachStrictOfflineMonitors(page);
    await page.goto('/');

    // Enter Advanced Workspace (Operator Console where Research & Instruments navigation group lives)
    await page.getByRole('button', { name: 'Advanced Workspace' }).first().click();

    // 1. Capability Explorer
    await page.getByRole('button', { name: 'Capability Explorer' }).click();
    await expect(page.getByTestId('capability-explorer-view')).toBeVisible();
    await expect(page.getByText(/flagged discrepancies/i)).toBeVisible();
    await expect(page.getByText(/false \(BLOCKED\)/i).first()).toBeVisible();

    // 2. Experiment Studio — fail-closed authorization & lifecycle-jump refusal
    await page.getByRole('button', { name: 'Experiment Studio' }).click();
    await expect(page.getByTestId('experiment-studio-view')).toBeVisible();
    await page.getByRole('button', { name: /Attempt EXECUTED/i }).click();
    await expect(page.getByText(/REFUSED \(INVALID_LIFECYCLE_JUMP\)/i)).toBeVisible();
    await page.getByRole('button', { name: /Attempt REPRODUCED \(Boolean Only\)/i }).click();
    await expect(page.getByText(/REFUSED \(INVALID_LIFECYCLE_JUMP\)/i)).toBeVisible();
    await page.getByRole('button', { name: /Attempt QUALIFIED \(Demo Fixture\)/i }).click();
    await expect(page.getByText(/REFUSED \(INVALID_LIFECYCLE_JUMP\)/i)).toBeVisible();

    // 3. Mathematical Laboratory — interactive deterministic ECA instrument
    await page.getByRole('button', { name: 'Mathematical Laboratory' }).click();
    await expect(page.getByTestId('math-lab-view')).toBeVisible();
    await expect(page.getByText(/BROWSER-LOCAL COMPUTATION/i)).toBeVisible();
    await page.getByRole('button', { name: 'Rule 184' }).click();
    await expect(page.getByText(/Space-Time Matrix · Rule 184/i)).toBeVisible();
    await expect(page.getByText(/8\/8 vectors matched TS ↔ Python 3\.11/i)).toBeVisible();

    // 4. Evidence Journal — append-only log, adversarial refusal, corruption recovery
    await page.getByRole('button', { name: 'Evidence Journal' }).click();
    await expect(page.getByTestId('evidence-journal-view')).toBeVisible();
    await page.getByRole('button', { name: 'Record Browser-Local Receipt' }).click();
    await expect(page.getByText(/Chain integrity: VERIFIED/i)).toBeVisible();
    await page.getByRole('button', { name: 'Probe Simulation as External Auth' }).click();
    await expect(page.getByText(/SIMULATION_NOT_AUTHENTICATED/i)).toBeVisible();
    await page.getByRole('button', { name: 'Probe Knowledge Provider Execution' }).click();
    await expect(page.getByText(/UNAUTHORIZED_PROVIDER_ROLE/i)).toBeVisible();
    await page.getByRole('button', { name: 'Probe Unknown Provider' }).click();
    await expect(page.getByText(/UNKNOWN_PROVIDER/i)).toBeVisible();
    await page.getByRole('button', { name: 'Test Corruption Recovery' }).click();
    await expect(page.getByText(/forensic inspection|quarantine/i)).toBeVisible();

    // 5. Research Dynamics — explicit definitions & abstract metric labeling
    await page.getByRole('button', { name: 'Research Dynamics' }).click();
    await expect(page.getByTestId('research-dynamics-view')).toBeVisible();
    await expect(page.getByText('ABSTRACT_RESEARCH_METRIC').first()).toBeVisible();
    await expect(page.getByText(/Schema check: PASS/i)).toBeVisible();

    // 6. Composition Planner — valid plan + obstruction witnesses
    await page.getByRole('button', { name: 'Composition Planner' }).click();
    await expect(page.getByTestId('composition-planner-view')).toBeVisible();
    await expect(page.getByText(/Composition Plan Admissible \(Planning-Only\)/i)).toBeVisible();
    await page.getByRole('button', { name: /Invalid: SurfSense Knowledge → ECA Execution/i }).click();
    await expect(page.getByText(/KNOWLEDGE_TO_EXECUTION_FORBIDDEN/i)).toBeVisible();
    await expect(page.getByText(/DOMAIN_MISMATCH/i)).toBeVisible();

    expect(monitors.externalRequests).toEqual([]);
    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.consoleErrors).toEqual([]);
  });

  test('migrates legacy v1 persisted workspace snapshot cleanly without crashing or external requests', async ({
    page,
  }) => {
    const monitors = attachStrictOfflineMonitors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem(
        'uor_foundry_console_state_v1',
        JSON.stringify({
          schemaVersion: 1,
          projects: [
            {
              id: 'proj-legacy-acceptance',
              name: 'Legacy Persisted Project',
              productFamily: 'formal-verification',
              componentId: 'legacy-core',
              workflowId: 'lexlean-verify',
              purpose: 'Legacy migration acceptance test',
              sourceRevision: 'legacy@0000000000000000000000000000000000000000',
              status: 'DRAFT',
              legacyWindmillJobId: 'wm-legacy-123',
            },
          ],
          conversations: [],
          previews: {},
          checkpoints: [],
          artifacts: [],
          verifications: [],
          approvals: [],
        })
      );
    });

    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
    expect(monitors.externalRequests).toEqual([]);
    expect(monitors.pageErrors).toEqual([]);
  });
});
