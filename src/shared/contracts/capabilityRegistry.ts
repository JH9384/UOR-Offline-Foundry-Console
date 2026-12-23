import { PINNED_REPOSITORY_MANIFEST } from '../data/toolchainPinManifest.ts';
import { VERDANT_AQM_CAPABILITY_INVENTORY } from '../data/verdantAqmProgramData.ts';
import type { FoundryProviderRole } from './foundryProviders.ts';

/**
 * Universal Capability Registry (v1)
 *
 * Built against provider-independent role separation (`knowledge`, `execution`,
 * `advisory_ai`, `verification_authority`). Migrates Verdant AQM (AQ-01..AQ-23)
 * as the first concrete capability family while preserving every existing source
 * pin and discrepancy flag unchanged.
 */

export const CAPABILITY_REGISTRY_SCHEMA = 'uor.foundry.capability-registry.v1' as const;

export type CapabilityMaturityState =
  | 'registered'
  | 'documented'
  | 'available'
  | 'executable'
  | 'tested'
  | 'qualified'
  | 'released';

export interface CapabilityRegistryEntry {
  capabilityId: string;
  family: string;
  title: string;
  sourceId: string;
  repository?: string;
  pinnedCommitSha?: string;
  licenseSpdx: string;
  providerRole: FoundryProviderRole;
  preferredProviderId: string;
  maturity: CapabilityMaturityState;
  availableInBrowserSandbox: boolean;
  executionEnabled: boolean;
  dependencies: readonly string[];
  discrepancyFlagged: boolean;
  discrepancySummary?: string;
  contracts: readonly string[];
}

export interface CapabilityFilterQuery {
  family?: string;
  sourceId?: string;
  providerRole?: FoundryProviderRole;
  maturity?: CapabilityMaturityState;
  discrepancyOnly?: boolean;
  search?: string;
}

const SOURCE_PROVIDER_ROLE_MAP: Record<
  string,
  { role: FoundryProviderRole; providerId: string }
> = {
  surfsense: { role: 'knowledge', providerId: 'surfsense-local' },
  foundry: { role: 'verification_authority', providerId: 'uor-independent-verifier' },
  prismpm: { role: 'execution', providerId: 'windmill-local' },
  lexlean: { role: 'execution', providerId: 'windmill-local' },
  'hologram-live': { role: 'execution', providerId: 'windmill-local' },
  uorust: { role: 'execution', providerId: 'windmill-local' },
  'prism-devrel': { role: 'execution', providerId: 'windmill-local' },
  rule30: { role: 'verification_authority', providerId: 'uor-independent-verifier' },
  stitch: { role: 'verification_authority', providerId: 'uor-independent-verifier' },
  'verdant-aqm': { role: 'execution', providerId: 'windmill-local' },
};

export function buildUniversalCapabilityRegistry(): readonly CapabilityRegistryEntry[] {
  const entries: CapabilityRegistryEntry[] = [];

  // 1. Register all pinned source capabilities preserving exact commits & licenses
  for (const repo of PINNED_REPOSITORY_MANIFEST) {
    const binding = SOURCE_PROVIDER_ROLE_MAP[repo.sourceId] ?? {
      role: 'execution' as const,
      providerId: 'windmill-local',
    };
    entries.push({
      capabilityId: `source:${repo.sourceId}`,
      family: 'pinned-source-engine',
      title: repo.repository,
      sourceId: repo.sourceId,
      repository: repo.repository,
      pinnedCommitSha: repo.pinnedCommitSha,
      licenseSpdx: repo.licenseSpdx,
      providerRole: binding.role,
      preferredProviderId: binding.providerId,
      maturity: 'documented',
      availableInBrowserSandbox: false,
      executionEnabled: false,
      dependencies: [],
      discrepancyFlagged: false,
      contracts: [...repo.producedContracts],
    });
  }

  // 2. Register optional Windmill execution provider explicitly as unbound/registered
  entries.push({
    capabilityId: 'provider:windmill-local',
    family: 'execution-provider',
    title: 'Windmill Local Orchestration & Execution Adapter (Optional)',
    sourceId: 'windmill-local',
    repository: 'windmill-labs/windmill',
    licenseSpdx: 'AGPL-3.0 (external server)',
    providerRole: 'execution',
    preferredProviderId: 'windmill-local',
    maturity: 'registered',
    availableInBrowserSandbox: false,
    executionEnabled: false,
    dependencies: [],
    discrepancyFlagged: false,
    contracts: [
      'u/admin/worker_smoke_test',
      'u/admin/runtime_health',
      'u/admin/intake_validate',
      'u/admin/job_status',
    ],
  });

  // 3. Migrate Verdant AQM (AQ-01..AQ-23) as first migrated capability family
  for (const claim of VERDANT_AQM_CAPABILITY_INVENTORY) {
    entries.push({
      capabilityId: `verdant-aqm:${claim.id}`,
      family: 'verdant-aqm',
      title: `${claim.id} · ${claim.formalLeanTheoremName}`,
      sourceId: 'verdant-aqm',
      repository: 'afflom/verdant-aqm',
      pinnedCommitSha: '14894d5ade9e6d8bb75d6be1efecaf0d27853a8d',
      licenseSpdx: 'Apache-2.0',
      providerRole: 'execution',
      preferredProviderId: 'windmill-local',
      maturity: claim.evidenceClass === 'TESTED' ? 'tested' : 'documented',
      availableInBrowserSandbox: false,
      executionEnabled: false,
      dependencies: ['source:verdant-aqm', 'source:lexlean', 'source:prismpm'],
      discrepancyFlagged: claim.inconsistencyFlagged,
      discrepancySummary: claim.inconsistencySummary,
      contracts: [claim.bddFeatureScenarioRef, `utqc:${claim.utqcHonestyTier}`],
    });
  }

  return entries;
}

export function queryCapabilityRegistry(
  registry: readonly CapabilityRegistryEntry[],
  query: CapabilityFilterQuery = {}
): CapabilityRegistryEntry[] {
  const q = query.search?.trim().toLowerCase() ?? '';
  return registry.filter((entry) => {
    if (query.family && entry.family !== query.family) return false;
    if (query.sourceId && entry.sourceId !== query.sourceId) return false;
    if (query.providerRole && entry.providerRole !== query.providerRole) return false;
    if (query.maturity && entry.maturity !== query.maturity) return false;
    if (query.discrepancyOnly && !entry.discrepancyFlagged) return false;
    if (q) {
      const hay = [
        entry.capabilityId,
        entry.title,
        entry.sourceId,
        entry.discrepancySummary ?? '',
        entry.contracts.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function analyzeCapabilityCompatibility(
  registry: readonly CapabilityRegistryEntry[],
  capabilityId: string
): {
  found: boolean;
  missingDependencies: string[];
  hasDiscrepancy: boolean;
  providerRole?: FoundryProviderRole;
  canExecuteInBrowser: false;
  qualifiedForRelease: false;
} {
  const target = registry.find((c) => c.capabilityId === capabilityId);
  if (!target) {
    return {
      found: false,
      missingDependencies: [],
      hasDiscrepancy: false,
      canExecuteInBrowser: false,
      qualifiedForRelease: false,
    };
  }
  const knownIds = new Set(registry.map((c) => c.capabilityId));
  const missingDependencies = target.dependencies.filter((dep) => !knownIds.has(dep));
  return {
    found: true,
    missingDependencies,
    hasDiscrepancy: target.discrepancyFlagged,
    providerRole: target.providerRole,
    canExecuteInBrowser: false,
    qualifiedForRelease: false,
  };
}
