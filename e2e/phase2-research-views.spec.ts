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
    const capView = page.getByTestId('capability-explorer-view');
    await expect(capView).toBeVisible();
    await expect(capView.getByText(/\d+ flagged discrepancies · 0 released/i)).toBeVisible();
    await expect(capView.getByText(/false \(BLOCKED\)/i).first()).toBeVisible();

    // 2. Experiment Studio — fail-closed authorization & lifecycle-jump refusal
    await page.getByRole('button', { name: 'Experiment Studio' }).click();
    const expView = page.getByTestId('experiment-studio-view');
    await expect(expView).toBeVisible();
    await expView.getByRole('button', { name: /Attempt EXECUTED/i }).click();
    await expect(expView.getByText(/REFUSED \(INVALID_LIFECYCLE_JUMP\)/i)).toBeVisible();
    await expView.getByRole('button', { name: /Attempt REPRODUCED \(Boolean Only\)/i }).click();
    await expect(expView.getByText(/REFUSED \(INVALID_LIFECYCLE_JUMP\)/i)).toBeVisible();
    await expView.getByRole('button', { name: /Attempt QUALIFIED \(Demo Fixture\)/i }).click();
    await expect(expView.getByText(/REFUSED \(INVALID_LIFECYCLE_JUMP\)/i)).toBeVisible();

    // 3. Mathematical Laboratory — interactive deterministic ECA instrument
    await page.getByRole('button', { name: 'Mathematical Laboratory' }).click();
    const mathView = page.getByTestId('math-lab-view');
    await expect(mathView).toBeVisible();
    await expect(mathView.getByText(/BROWSER-LOCAL COMPUTATION/i)).toBeVisible();
    await mathView.getByRole('button', { name: 'Rule 184', exact: true }).click();
    await expect(mathView.getByText(/Space-Time Matrix · Rule 184/i)).toBeVisible();
    await expect(mathView.getByText(/8\/8 vectors matched TS ↔ Python 3\.11/i)).toBeVisible();

    // 4. Evidence Journal — append-only log, adversarial refusal, corruption recovery
    await page.getByRole('button', { name: 'Evidence Journal' }).click();
    const evView = page.getByTestId('evidence-journal-view');
    await expect(evView).toBeVisible();
    await evView.getByRole('button', { name: 'Record Browser-Local Receipt' }).click();
    await expect(evView.getByText(/Chain integrity: VERIFIED/i)).toBeVisible();
    await evView.getByRole('button', { name: 'Probe Simulation as External Auth' }).click();
    await expect(evView.getByText(/failureCodes:.*SIMULATION_NOT_AUTHENTICATED/i)).toBeVisible();
    await evView.getByRole('button', { name: 'Probe Knowledge Provider Execution' }).click();
    await expect(evView.getByText(/failureCodes:.*UNAUTHORIZED_PROVIDER_ROLE/i)).toBeVisible();
    await evView.getByRole('button', { name: 'Probe Unknown Provider' }).click();
    await expect(evView.getByText(/failureCodes:.*UNKNOWN_PROVIDER/i)).toBeVisible();
    await evView.getByRole('button', { name: 'Test Corruption Recovery' }).click();
    await expect(evView.getByText(/forensic inspection|quarantine/i)).toBeVisible();

    // 5. Research Dynamics — explicit definitions & abstract metric labeling
    await page.getByRole('button', { name: 'Research Dynamics' }).click();
    const dynView = page.getByTestId('research-dynamics-view');
    await expect(dynView).toBeVisible();
    await expect(dynView.getByText('ABSTRACT_RESEARCH_METRIC').first()).toBeVisible();
    await expect(dynView.getByText(/Schema check: PASS/i)).toBeVisible();

    // 6. Composition Planner — valid plan + obstruction witnesses
    await page.getByRole('button', { name: 'Composition Planner' }).click();
    const compView = page.getByTestId('composition-planner-view');
    await expect(compView).toBeVisible();
    await expect(compView.getByText(/Composition Plan Admissible \(Planning-Only\)/i)).toBeVisible();
    await compView.getByRole('button', { name: /Invalid: SurfSense Knowledge → ECA Execution/i }).click();
    await expect(compView.getByText(/KNOWLEDGE_TO_EXECUTION_FORBIDDEN/i).first()).toBeVisible();
    await expect(compView.getByText(/DOMAIN_MISMATCH/i).first()).toBeVisible();

    // 7. Math Maze (Phase 3C: Laboratory, Constrained Maze, Research & Verification)
    await page.getByRole('button', { name: 'Math Maze', exact: true }).click();
    const mazeView = page.getByTestId('math-maze-view');
    await expect(mazeView).toBeVisible();
    await expect(mazeView.getByTestId('fano-line-6')).toHaveAttribute('data-line-kind', 'CIRCLE');
    await expect(mazeView.getByTestId('maze-goe-notice')).toBeVisible();
    await expect(mazeView.getByText(/14\/14 PASS/i)).toBeVisible();
    await mazeView.getByTestId('maze-apply-symmetry-btn').click();
    await mazeView.getByTestId('maze-step-forward-btn').click();
    await expect(mazeView.getByText(/ORBIT ≠ TRAJECTORY/i)).toBeVisible();
    await mazeView.getByTestId('mode-tab-maze').click();
    await expect(mazeView.getByTestId('mode-panel-maze')).toBeVisible();
    await mazeView.getByTestId('maze-action-DOOR_A').click();
    await mazeView.getByTestId('maze-action-DOOR_A').click();
    await expect(mazeView.getByText(/GOAL REACHED/i)).toBeVisible();
    await mazeView.getByTestId('mode-tab-research').click();
    await expect(mazeView.getByTestId('mode-panel-research')).toBeVisible();
    await expect(mazeView.getByText(/6 straight \+ 1 circle/i)).toBeVisible();
    await expect(mazeView.getByText(/WP3 — Symmetry Quotient V \/ GL\(3,2\)/i)).toBeVisible();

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
