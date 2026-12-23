/**
 * Shared UOR Offline Foundry Studio library entrypoint.
 * Consumed by the primary Vite web application (`/src/main.tsx`) with
 * local read-only SurfSense integration (`/api/surfsense/*`).
 */
export { default as ConsoleApp, default } from './App';
export * from './types/foundry';
export { foundryService, PROJECT_TEMPLATES, computeDeterministicPureStateHash } from './services/foundryService';
export { verificationAuthorityService } from './services/verificationAuthorityService';
export { sourceComplianceService } from './services/sourceComplianceService';
export { foundrySyncService, sanitizeExportBundle, AIR_GAPPED_EXPORT_ALLOWLIST_SCHEMA } from './services/syncService';
export { durableLocalStore, DURABLE_EXPORT_ALLOWLIST_SCHEMA } from './services/durableLocalStore';
export { artifactsService, ArtifactsService } from './services/artifactsService';
export { hologramService, parseHologramV4Header, buildHologramV4Buffer } from './services/hologramService';
