import {
  EngineeringIntakePayload,
  SurfSenseConnectionDiagnostic,
  SurfSenseDocumentRecord,
  SurfSenseEgressRule,
  SurfSenseJobRecord,
  SurfSenseJobState,
  SurfSenseWorkspaceSummary,
} from '../types/foundry.ts';
import { SURFSENSE_ENDPOINTS, SURFSENSE_TARGET_CONFIG } from './surfsenseAdapter.ts';
import { ALLOWED_LOCAL_WORKSPACE } from './surfsenseCommandRegistry.ts';
import {
  REQUIRED_READONLY_CAPABILITIES,
  SurfSenseIntakeValidationInput,
  SurfSenseIntakeValidationResult,
  SurfSenseReadOnlyHealthProbeResult,
  SurfSenseReadOnlyJobFetchFailure,
  SurfSenseReadOnlyJobFetchSuccess,
  SurfSenseReadOnlyRuntimeTransport,
  SurfSenseSourcePackageSummaryInput,
} from './surfsenseExecutionService.ts';

/**
 * Minimal Local Server-Side Read-Only SurfSense Adapter & Client Proxy Transport
 *
 * Security & Operational Invariants:
 * 1. Keeps optional `SURFSENSE_API_TOKEN` strictly server-side (`process.env.SURFSENSE_API_TOKEN`);
 *    never exposes tokens to browser code, responses, or logs.
 * 2. Restricts server-side outbound requests strictly to loopback (`127.0.0.1` or `localhost`)
 *    with `redirect: 'error'` and workspace `uor-offline-foundry`.
 * 3. Read-only operations only: health, workspaces, documents, job-runs, and egress rules.
 * 4. `POST` is permitted ONLY for `/api/surfsense/intake/validate` (strictly local non-executing
 *    schema validation with `sideEffectsExecuted: false`, 64 KB limit, field allowlist).
 * 5. Preserves rejection of unauthorized workspaces, duplicate responses, and stale out-of-order job responses.
 */

export function redactServerSurfSenseToken(text: string, token?: string): string {
  const raw = String(text ?? '');
  if (!token || typeof token !== 'string' || token.trim().length === 0) {
    return raw;
  }
  return raw.split(token.trim()).join('[REDACTED_SURFSENSE_TOKEN]');
}

export function validateServerLoopbackOrigin(
  baseUrl: string = SURFSENSE_TARGET_CONFIG.baseUrl,
  expectedPort: string = '8000'
): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error(
      `Invalid SurfSense base URL "${baseUrl}". Expected "http://127.0.0.1:${expectedPort}".`
    );
  }
  if (parsed.username || parsed.password) {
    throw new Error(
      `Refused credential-bearing SurfSense endpoint "${baseUrl}". Credentials are not permitted in loopback URLs.`
    );
  }
  if (
    parsed.protocol !== 'http:' ||
    (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost')
  ) {
    throw new Error(
      `Refused non-loopback SurfSense endpoint "${baseUrl}". Server adapter only permits http://127.0.0.1:${expectedPort} or http://localhost:${expectedPort}.`
    );
  }
  if (parsed.port !== expectedPort) {
    throw new Error(
      `Refused unexpected port on SurfSense endpoint "${baseUrl}". Server adapter only permits port ${expectedPort} (got "${parsed.port || 'default'}").`
    );
  }
  if (parsed.search || parsed.hash || (parsed.pathname !== '/' && parsed.pathname !== '')) {
    throw new Error(
      `Refused SurfSense base URL with extra path, query, or fragment "${baseUrl}". Provide origin only (http://127.0.0.1:${expectedPort}).`
    );
  }
  return parsed.origin;
}

export interface NormalizedLiveSurfSenseJob {
  workspace: string;
  sequence: number;
  updatedAt: string;
  record: SurfSenseJobRecord;
}

export const MAX_INTAKE_VALIDATE_BODY_BYTES = 64 * 1024; // 64 KB strict limit

const ALLOWED_INTAKE_INPUT_KEYS = new Set<string>([
  'projectName',
  'productFamily',
  'componentId',
  'workflowId',
  'purpose',
  'declaredInputs',
  'environmentDeclaration',
  'sourceRevision',
  'acknowledgeBoundary',
  'sourcePackage',
]);

const ALLOWED_SOURCE_PACKAGE_KEYS = new Set<string>([
  'schema',
  'packageId',
  'packageClassification',
  'isHoloArchive',
  'reviewConfirmed',
  'targetWorkspace',
  'packageDigestSha256',
  'expectedPackageDigestSha256',
  'lockfileRefs',
  'files',
]);

const ALLOWED_SOURCE_PACKAGE_FILE_KEYS = new Set<string>([
  'path',
  'sha256',
  'expectedSha256',
]);

const FORBIDDEN_DISPATCH_OVERRIDE_KEYS = new Set<string>([
  'scriptPath',
  'script_path',
  'flowPath',
  'flow_path',
  'runnable',
  'commandId',
  'rawCommandString',
  'endpoint',
  'url',
  'token',
  'authorization',
]);

const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/i;

export function mapEngineeringIntakeFormToValidationInput(
  form:
    | Pick<
        EngineeringIntakePayload,
        | 'projectName'
        | 'productFamily'
        | 'componentId'
        | 'workflowId'
        | 'purpose'
        | 'declaredInputs'
        | 'environmentDeclaration'
        | 'sourceRevision'
        | 'acknowledgeBoundary'
      >
    | SurfSenseIntakeValidationInput,
  sourcePackage?: SurfSenseSourcePackageSummaryInput
): SurfSenseIntakeValidationInput {
  return {
    projectName: String(form.projectName ?? ''),
    productFamily: String(form.productFamily ?? ''),
    componentId: String(form.componentId ?? ''),
    workflowId: String(form.workflowId ?? ''),
    purpose: String(form.purpose ?? ''),
    declaredInputs: String(form.declaredInputs ?? ''),
    environmentDeclaration: String(form.environmentDeclaration ?? ''),
    sourceRevision: String(form.sourceRevision ?? ''),
    acknowledgeBoundary: Boolean(form.acknowledgeBoundary),
    ...(sourcePackage !== undefined
      ? { sourcePackage }
      : 'sourcePackage' in form && form.sourcePackage !== undefined
        ? { sourcePackage: form.sourcePackage }
        : {}),
  };
}

export type SanitizedIntakeProxyRequestResult =
  | {
      ok: true;
      workspace: typeof ALLOWED_LOCAL_WORKSPACE;
      input: SurfSenseIntakeValidationInput;
    }
  | {
      ok: false;
      httpStatus: 400 | 403 | 413;
      code:
        | 'MALFORMED_PAYLOAD'
        | 'PAYLOAD_TOO_LARGE'
        | 'UNAUTHORIZED_WORKSPACE'
        | 'FORBIDDEN_SCRIPT_OVERRIDE';
      message: string;
    };

/**
 * Strictly validates and sanitizes an incoming request body for
 * `POST /api/surfsense/intake/validate`.
 */
export function validateAndSanitizeIntakeProxyRequest(
  rawBody: string | unknown,
  maxBytes: number = MAX_INTAKE_VALIDATE_BODY_BYTES
): SanitizedIntakeProxyRequestResult {
  const serialized =
    typeof rawBody === 'string'
      ? rawBody
      : rawBody !== undefined
        ? JSON.stringify(rawBody)
        : '';

  const byteLength = new TextEncoder().encode(serialized).byteLength;
  if (byteLength > maxBytes) {
    return {
      ok: false,
      httpStatus: 413,
      code: 'PAYLOAD_TOO_LARGE',
      message: `Intake validation request body (${byteLength} bytes) exceeds maximum limit of ${maxBytes} bytes.`,
    };
  }

  let parsed: unknown = rawBody;
  if (typeof rawBody === 'string') {
    if (rawBody.trim().length === 0) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'MALFORMED_PAYLOAD',
        message: 'Intake validation request body cannot be empty.',
      };
    }
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return {
        ok: false,
        httpStatus: 400,
        code: 'MALFORMED_PAYLOAD',
        message: 'Intake validation request body is not valid JSON.',
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'MALFORMED_PAYLOAD',
      message: 'Intake validation request payload must be a JSON object.',
    };
  }

  const topObj = parsed as Record<string, unknown>;

  for (const key of Object.keys(topObj)) {
    if (FORBIDDEN_DISPATCH_OVERRIDE_KEYS.has(key)) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'FORBIDDEN_SCRIPT_OVERRIDE',
        message: `Forbidden property "${key}": arbitrary script or flow paths are not permitted on /api/surfsense/intake/validate.`,
      };
    }
  }

  if (topObj.workspace !== undefined) {
    if (
      typeof topObj.workspace !== 'string' ||
      topObj.workspace.trim() !== ALLOWED_LOCAL_WORKSPACE
    ) {
      return {
        ok: false,
        httpStatus: 403,
        code: 'UNAUTHORIZED_WORKSPACE',
        message: `Refused unauthorized workspace "${String(topObj.workspace)}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`,
      };
    }
  }

  const candidateObj: Record<string, unknown> =
    topObj.input && typeof topObj.input === 'object' && !Array.isArray(topObj.input)
      ? (topObj.input as Record<string, unknown>)
      : topObj;

  if (topObj.input !== undefined) {
    for (const key of Object.keys(topObj)) {
      if (key !== 'input' && key !== 'workspace' && !ALLOWED_INTAKE_INPUT_KEYS.has(key)) {
        return {
          ok: false,
          httpStatus: 400,
          code: 'MALFORMED_PAYLOAD',
          message: `Unknown top-level property "${key}" in intake validation request.`,
        };
      }
    }
  }

  for (const key of Object.keys(candidateObj)) {
    if (FORBIDDEN_DISPATCH_OVERRIDE_KEYS.has(key)) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'FORBIDDEN_SCRIPT_OVERRIDE',
        message: `Forbidden property "${key}": arbitrary script or flow paths are not permitted.`,
      };
    }
    if (key === 'workspace') {
      if (
        typeof candidateObj.workspace !== 'string' ||
        candidateObj.workspace.trim() !== ALLOWED_LOCAL_WORKSPACE
      ) {
        return {
          ok: false,
          httpStatus: 403,
          code: 'UNAUTHORIZED_WORKSPACE',
          message: `Refused unauthorized workspace "${String(candidateObj.workspace)}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`,
        };
      }
      continue;
    }
    if (!ALLOWED_INTAKE_INPUT_KEYS.has(key)) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'MALFORMED_PAYLOAD',
        message: `Unknown intake property "${key}". Only canonical IntakeValidationInput fields are permitted.`,
      };
    }
  }

  const requiredStringFields = [
    'projectName',
    'productFamily',
    'componentId',
    'workflowId',
    'purpose',
    'declaredInputs',
    'environmentDeclaration',
    'sourceRevision',
  ] as const;

  for (const field of requiredStringFields) {
    if (typeof candidateObj[field] !== 'string') {
      return {
        ok: false,
        httpStatus: 400,
        code: 'MALFORMED_PAYLOAD',
        message: `Field "${field}" must be a string in IntakeValidationInput.`,
      };
    }
  }

  if (typeof candidateObj.acknowledgeBoundary !== 'boolean') {
    return {
      ok: false,
      httpStatus: 400,
      code: 'MALFORMED_PAYLOAD',
      message: 'Field "acknowledgeBoundary" must be a boolean in IntakeValidationInput.',
    };
  }

  let sanitizedSourcePackage: SurfSenseSourcePackageSummaryInput | undefined;
  if (candidateObj.sourcePackage !== undefined) {
    if (
      !candidateObj.sourcePackage ||
      typeof candidateObj.sourcePackage !== 'object' ||
      Array.isArray(candidateObj.sourcePackage)
    ) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'MALFORMED_PAYLOAD',
        message: 'Field "sourcePackage" must be a JSON object when provided.',
      };
    }
    const rawPkg = candidateObj.sourcePackage as Record<string, unknown>;
    for (const k of Object.keys(rawPkg)) {
      if (!ALLOWED_SOURCE_PACKAGE_KEYS.has(k)) {
        return {
          ok: false,
          httpStatus: 400,
          code: 'MALFORMED_PAYLOAD',
          message: `Unknown sourcePackage property "${k}".`,
        };
      }
    }
    if (
      typeof rawPkg.schema !== 'string' ||
      typeof rawPkg.packageId !== 'string' ||
      typeof rawPkg.packageClassification !== 'string' ||
      typeof rawPkg.isHoloArchive !== 'boolean' ||
      typeof rawPkg.reviewConfirmed !== 'boolean' ||
      typeof rawPkg.targetWorkspace !== 'string' ||
      typeof rawPkg.packageDigestSha256 !== 'string' ||
      !Array.isArray(rawPkg.lockfileRefs) ||
      !rawPkg.lockfileRefs.every((r) => typeof r === 'string') ||
      !Array.isArray(rawPkg.files)
    ) {
      return {
        ok: false,
        httpStatus: 400,
        code: 'MALFORMED_PAYLOAD',
        message: 'Malformed "sourcePackage" structure in IntakeValidationInput.',
      };
    }
    const sanitizedFiles: SurfSenseSourcePackageSummaryInput['files'] = [];
    for (const f of rawPkg.files) {
      if (!f || typeof f !== 'object' || Array.isArray(f)) {
        return {
          ok: false,
          httpStatus: 400,
          code: 'MALFORMED_PAYLOAD',
          message: 'Each entry in "sourcePackage.files" must be an object.',
        };
      }
      const fObj = f as Record<string, unknown>;
      for (const fk of Object.keys(fObj)) {
        if (!ALLOWED_SOURCE_PACKAGE_FILE_KEYS.has(fk)) {
          return {
            ok: false,
            httpStatus: 400,
            code: 'MALFORMED_PAYLOAD',
            message: `Unknown property "${fk}" in sourcePackage.files entry.`,
          };
        }
      }
      if (typeof fObj.path !== 'string' || typeof fObj.sha256 !== 'string') {
        return {
          ok: false,
          httpStatus: 400,
          code: 'MALFORMED_PAYLOAD',
          message: 'Each file in "sourcePackage.files" requires string "path" and "sha256".',
        };
      }
      sanitizedFiles.push({
        path: fObj.path,
        sha256: fObj.sha256,
        ...(typeof fObj.expectedSha256 === 'string'
          ? { expectedSha256: fObj.expectedSha256 }
          : {}),
      });
    }

    sanitizedSourcePackage = {
      schema: rawPkg.schema,
      packageId: rawPkg.packageId,
      packageClassification: rawPkg.packageClassification,
      isHoloArchive: rawPkg.isHoloArchive,
      reviewConfirmed: rawPkg.reviewConfirmed,
      targetWorkspace: rawPkg.targetWorkspace,
      packageDigestSha256: rawPkg.packageDigestSha256,
      ...(typeof rawPkg.expectedPackageDigestSha256 === 'string'
        ? { expectedPackageDigestSha256: rawPkg.expectedPackageDigestSha256 }
        : {}),
      lockfileRefs: rawPkg.lockfileRefs as string[],
      files: sanitizedFiles,
    };
  }

  return {
    ok: true,
    workspace: ALLOWED_LOCAL_WORKSPACE,
    input: {
      projectName: candidateObj.projectName as string,
      productFamily: candidateObj.productFamily as string,
      componentId: candidateObj.componentId as string,
      workflowId: candidateObj.workflowId as string,
      purpose: candidateObj.purpose as string,
      declaredInputs: candidateObj.declaredInputs as string,
      environmentDeclaration: candidateObj.environmentDeclaration as string,
      sourceRevision: candidateObj.sourceRevision as string,
      acknowledgeBoundary: candidateObj.acknowledgeBoundary as boolean,
      ...(sanitizedSourcePackage !== undefined
        ? { sourcePackage: sanitizedSourcePackage }
        : {}),
    },
  };
}

/**
 * Pure non-executing local intake validation contract (always `sideEffectsExecuted: false`).
 * Never claims authoritative compilation, verification, or release acceptance.
 */
export function evaluateLocalIntakeValidation(
  input: SurfSenseIntakeValidationInput
): SurfSenseIntakeValidationResult {
  const errors: Record<string, string> = {};
  if (!input.projectName.trim()) {
    errors.projectName = 'Project name is required.';
  }
  if (!input.productFamily.trim()) {
    errors.productFamily = 'Product family is required.';
  }
  if (!input.componentId.trim()) {
    errors.componentId = 'Component ID is required.';
  }
  if (!input.workflowId.trim()) {
    errors.workflowId = 'Workflow ID is required.';
  }
  if (!input.purpose.trim()) {
    errors.purpose = 'Engineering purpose is required.';
  }
  if (!input.declaredInputs.trim()) {
    errors.declaredInputs = 'Declared inputs are required.';
  }
  if (!input.environmentDeclaration.trim()) {
    errors.environmentDeclaration = 'Environment declaration is required.';
  }
  if (!input.sourceRevision.trim()) {
    errors.sourceRevision = 'Source revision is required.';
  }
  if (!input.acknowledgeBoundary) {
    errors.acknowledgeBoundary = 'Operator must acknowledge the fail-closed offline boundary.';
  }

  let sourcePackageValidated: boolean | undefined;
  let verifiedFileCount: number | undefined;

  if (input.sourcePackage) {
    const pkg = input.sourcePackage;
    if (pkg.targetWorkspace !== ALLOWED_LOCAL_WORKSPACE) {
      errors.sourcePackage = `Refused unauthorized targetWorkspace "${pkg.targetWorkspace}".`;
    } else if (pkg.isHoloArchive) {
      errors.sourcePackage = 'Authored source packages cannot claim to be binary .holo archives.';
    } else if (!pkg.reviewConfirmed) {
      errors.sourcePackage = 'Source package requires explicit operator review confirmation.';
    } else if (!SHA256_HEX_REGEX.test(pkg.packageDigestSha256)) {
      errors.sourcePackage = 'Invalid packageDigestSha256 format (expected 64 lowercase/hex chars).';
    } else if (
      pkg.expectedPackageDigestSha256 &&
      pkg.expectedPackageDigestSha256.toLowerCase() !== pkg.packageDigestSha256.toLowerCase()
    ) {
      errors.sourcePackage = 'packageDigestSha256 does not match expectedPackageDigestSha256.';
    } else {
      for (const file of pkg.files) {
        if (!file.path || file.path.startsWith('/') || file.path.includes('..') || file.path.includes('\\')) {
          errors.sourcePackage = `Unsafe source package path "${file.path}".`;
          break;
        }
        if (!SHA256_HEX_REGEX.test(file.sha256)) {
          errors.sourcePackage = `Invalid sha256 digest for file "${file.path}".`;
          break;
        }
        if (
          file.expectedSha256 &&
          file.expectedSha256.toLowerCase() !== file.sha256.toLowerCase()
        ) {
          errors.sourcePackage = `File digest mismatch for "${file.path}".`;
          break;
        }
      }
    }
    if (!errors.sourcePackage) {
      sourcePackageValidated = true;
      verifiedFileCount = pkg.files.length;
    } else {
      sourcePackageValidated = false;
      verifiedFileCount = 0;
    }
  }

  const valid = Object.keys(errors).length === 0;
  return {
    ok: true,
    outcome: valid ? 'LIVE VALIDATION' : 'REJECTED',
    valid,
    errors,
    validatedAt: new Date().toISOString(),
    sideEffectsExecuted: false,
    workspace: ALLOWED_LOCAL_WORKSPACE,
    ...(sourcePackageValidated !== undefined ? { sourcePackageValidated } : {}),
    ...(verifiedFileCount !== undefined ? { verifiedFileCount } : {}),
  };
}

export function mapRawSurfSenseJobToRecord(
  raw: Record<string, unknown>,
  fallbackProjectId: string = 'proj-prism-calc'
): NormalizedLiveSurfSenseJob {
  const jobId = String(raw.artifact_id ?? raw.id ?? raw.jobId ?? '').trim();
  const workspace = String(
    raw.workspace_id ?? raw.workspace ?? ALLOWED_LOCAL_WORKSPACE
  ).trim();

  const rawStatus = String(raw.status ?? raw.state ?? '').toUpperCase();
  let state: SurfSenseJobState = 'FAILED';
  if (rawStatus === 'QUEUED' || rawStatus === 'PENDING') state = 'QUEUED';
  else if (rawStatus === 'RUNNING' || rawStatus === 'IN_PROGRESS' || rawStatus === 'PROCESSING') state = 'RUNNING';
  else if (rawStatus === 'CANCELLED' || rawStatus === 'CANCELED') state = 'CANCELLED';
  else if (rawStatus === 'COMPLETED' || rawStatus === 'READY' || rawStatus === 'SUCCEEDED' || rawStatus === 'DONE') state = 'COMPLETED';
  else if (rawStatus === 'INTERRUPTED') state = 'INTERRUPTED';

  const startedAt =
    typeof raw.created_at === 'string'
      ? raw.created_at
      : typeof raw.started_at === 'string'
        ? raw.started_at
        : typeof raw.startedAt === 'string'
          ? raw.startedAt
          : new Date(0).toISOString();
  const completedAt =
    typeof raw.completed_at === 'string'
      ? raw.completed_at
      : typeof raw.finished_at === 'string'
        ? raw.finished_at
        : typeof raw.completedAt === 'string'
          ? raw.completedAt
          : undefined;
  const updatedAt =
    typeof raw.updated_at === 'string'
      ? raw.updated_at
      : typeof raw.updatedAt === 'string'
        ? raw.updatedAt
        : completedAt ?? startedAt;

  const sequence =
    typeof raw.sequence === 'number' && Number.isFinite(raw.sequence)
      ? raw.sequence
      : state === 'COMPLETED' || state === 'FAILED' || state === 'CANCELLED'
        ? 2
        : 1;

  const durationMs =
    typeof raw.duration_ms === 'number' && Number.isFinite(raw.duration_ms)
      ? raw.duration_ms
      : typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs)
        ? raw.durationMs
        : undefined;

  const jobKind = String(raw.job_type ?? raw.job_name ?? raw.kind ?? raw.title ?? 'surfsense.job-run').trim();
  const flowPath = String(raw.flowPath ?? `surfsense/job-runs/${jobKind}`).trim();

  let structuredResult: Record<string, unknown> | undefined;
  if (raw.result && typeof raw.result === 'object' && !Array.isArray(raw.result)) {
    structuredResult = raw.result as Record<string, unknown>;
  } else if (raw.structuredResult && typeof raw.structuredResult === 'object' && !Array.isArray(raw.structuredResult)) {
    structuredResult = raw.structuredResult as Record<string, unknown>;
  }

  let logs: string[] = [];
  if (Array.isArray(raw.logs)) {
    logs = raw.logs.map((line) => String(line));
  } else if (typeof raw.logs === 'string' && raw.logs.trim().length > 0) {
    logs = raw.logs.split(/\r?\n/).filter((line) => line.length > 0);
  } else if (typeof raw.message === 'string' && raw.message.trim().length > 0) {
    logs = [raw.message];
  } else if (structuredResult !== undefined) {
    logs = [`Result: ${JSON.stringify(structuredResult)}`];
  }

  const artifactRefs = Array.isArray(raw.artifactRefs)
    ? raw.artifactRefs.map((r) => String(r))
    : [];
  const evidenceRefs = Array.isArray(raw.evidenceRefs)
    ? raw.evidenceRefs.map((r) => String(r))
    : [];

  return {
    workspace,
    sequence,
    updatedAt,
    record: {
      jobId,
      projectId: String(raw.projectId ?? fallbackProjectId),
      workflowId: String(raw.workflowId ?? 'wf-surfsense-readonly'),
      workflowName: String(raw.title ?? raw.workflowName ?? jobKind),
      flowPath,
      flowVersion: String(raw.version ?? SURFSENSE_TARGET_CONFIG.version),
      sourceRevision: String(raw.sourceRevision ?? 'surfsense-local@2.4.0'),
      idempotencyKey: String(raw.idempotencyKey ?? `ss-live-${jobId}`),
      state,
      startedAt,
      completedAt,
      durationMs,
      logs,
      structuredResult,
      artifactRefs,
      evidenceRefs,
      retryAvailable: false,
      isSyntheticFixture: false,
      flowRegisteredInWorkspace: true,
    },
  };
}

function mapRawWorkspaces(rawPayload: unknown): SurfSenseWorkspaceSummary[] {
  const items = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as Record<string, unknown>).workspaces)
      ? ((rawPayload as Record<string, unknown>).workspaces as unknown[])
      : [];
  return items
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((ws) => ({
      id: String(ws.id ?? ws.workspace_id ?? '').trim(),
      name: String(ws.name ?? ws.id ?? 'workspace').trim(),
      description: typeof ws.description === 'string' ? ws.description : undefined,
      documentCount: typeof ws.document_count === 'number' ? ws.document_count : undefined,
      createdAt: typeof ws.created_at === 'string' ? ws.created_at : undefined,
    }))
    .filter((ws) => ws.id.length > 0);
}

function mapRawDocuments(rawPayload: unknown, workspaceId: string): SurfSenseDocumentRecord[] {
  const items = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as Record<string, unknown>).documents)
      ? ((rawPayload as Record<string, unknown>).documents as unknown[])
      : [];
  return items
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((doc) => ({
      id: String(doc.id ?? doc.document_id ?? '').trim(),
      workspaceId: String(doc.workspace_id ?? workspaceId).trim(),
      title: String(doc.title ?? doc.filename ?? doc.id ?? 'Untitled document').trim(),
      documentType: typeof doc.document_type === 'string' ? doc.document_type : typeof doc.kind === 'string' ? doc.kind : undefined,
      status: typeof doc.status === 'string' ? doc.status : undefined,
      createdAt: typeof doc.created_at === 'string' ? doc.created_at : undefined,
      updatedAt: typeof doc.updated_at === 'string' ? doc.updated_at : undefined,
      sha256: typeof doc.sha256 === 'string' ? doc.sha256 : undefined,
    }))
    .filter((doc) => doc.id.length > 0);
}

function mapRawEgressRules(rawPayload: unknown): SurfSenseEgressRule[] {
  const items = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as Record<string, unknown>).rules)
      ? ((rawPayload as Record<string, unknown>).rules as unknown[])
      : rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as Record<string, unknown>).providers)
        ? ((rawPayload as Record<string, unknown>).providers as unknown[])
        : [];
  return items
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((rule) => ({
      id: String(rule.id ?? rule.provider ?? rule.key ?? '').trim(),
      host: String(rule.host ?? rule.endpoint ?? rule.domain ?? rule.provider ?? 'unspecified').trim(),
      allowed: rule.allowed === true || rule.enabled === true,
      scope: typeof rule.scope === 'string' ? rule.scope : undefined,
    }))
    .filter((rule) => rule.id.length > 0);
}

export interface ServerSideSurfSenseAdapterConfig {
  baseUrl?: string;
  workspace?: string;
  getToken?: () => string | undefined;
  fetchImpl?: typeof fetch;
}

/**
 * Creates a server-side `SurfSenseReadOnlyRuntimeTransport` targeting local
 * `surfsense_local` v2.4.0 (`http://127.0.0.1:8000`, workspace `uor-offline-foundry`).
 *
 * Strictly read-only: document ingest, RAG chat/synthesis, compiler execution,
 * triggers, and release authority remain disabled.
 */
export function createServerSideSurfSenseReadOnlyTransport(
  config: ServerSideSurfSenseAdapterConfig = {}
): SurfSenseReadOnlyRuntimeTransport {
  const targetWorkspace = (config.workspace ?? ALLOWED_LOCAL_WORKSPACE).trim();
  const fetchFn = config.fetchImpl ?? globalThis.fetch;
  const resolveBaseUrl = () =>
    config.baseUrl ??
    (typeof process !== 'undefined' && process?.env?.SURFSENSE_LOCAL_URL
      ? process.env.SURFSENSE_LOCAL_URL
      : SURFSENSE_TARGET_CONFIG.baseUrl);
  const resolveToken =
    config.getToken ??
    (() =>
      typeof process !== 'undefined' && process?.env
        ? process.env.SURFSENSE_API_TOKEN
        : undefined);

  const buildHeaders = (token?: string): Record<string, string> => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token && token.trim().length > 0) {
      headers.Authorization = `Bearer ${token.trim()}`;
    }
    return headers;
  };

  const watermarks = new Map<
    string,
    { sequence: number; updatedAt: string; state: SurfSenseJobState; seenKeys: Set<string> }
  >();

  return {
    async probeHealth(): Promise<SurfSenseReadOnlyHealthProbeResult> {
      if (targetWorkspace !== ALLOWED_LOCAL_WORKSPACE) {
        return {
          reachable: true,
          workspace: targetWorkspace,
          authenticated: false,
          permissionsValidated: false,
          registeredCapabilities: [],
          registeredFlows: [],
          diagnosticMessage: `Refused unauthorized SurfSense workspace "${targetWorkspace}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`,
        };
      }

      let origin: string;
      try {
        origin = validateServerLoopbackOrigin(resolveBaseUrl());
      } catch (err) {
        return {
          reachable: false,
          workspace: targetWorkspace,
          authenticated: false,
          permissionsValidated: false,
          registeredCapabilities: [],
          registeredFlows: [],
          diagnosticMessage: err instanceof Error ? err.message : String(err),
        };
      }

      const token = resolveToken()?.trim();
      try {
        const healthRes = await fetchFn(`${origin}${SURFSENSE_ENDPOINTS.health()}`, {
          method: 'GET',
          redirect: 'error',
          headers: buildHeaders(token),
        });

        if (healthRes.status === 401 || healthRes.status === 403) {
          return {
            reachable: true,
            workspace: targetWorkspace,
            authenticated: false,
            permissionsValidated: false,
            registeredCapabilities: [],
            registeredFlows: [],
            diagnosticMessage: `SurfSense rejected credentials (HTTP ${healthRes.status}).`,
          };
        }

        if (!healthRes.ok) {
          const safeErr = redactServerSurfSenseToken(await healthRes.text(), token);
          return {
            reachable: true,
            workspace: targetWorkspace,
            authenticated: false,
            permissionsValidated: false,
            registeredCapabilities: [],
            registeredFlows: [],
            diagnosticMessage: `SurfSense /health failed closed (HTTP ${healthRes.status}): ${safeErr}`,
          };
        }

        const healthBody = (await healthRes.json()) as Record<string, unknown>;
        const wsRes = await fetchFn(`${origin}${SURFSENSE_ENDPOINTS.listWorkspaces()}`, {
          method: 'GET',
          redirect: 'error',
          headers: buildHeaders(token),
        });

        if (wsRes.status === 401 || wsRes.status === 403) {
          return {
            reachable: true,
            workspace: targetWorkspace,
            authenticated: false,
            permissionsValidated: false,
            registeredCapabilities: [],
            registeredFlows: [],
            diagnosticMessage: `SurfSense rejected workspace listing credentials (HTTP ${wsRes.status}).`,
          };
        }

        if (!wsRes.ok) {
          const safeErr = redactServerSurfSenseToken(await wsRes.text(), token);
          return {
            reachable: true,
            workspace: targetWorkspace,
            authenticated: false,
            permissionsValidated: false,
            registeredCapabilities: [],
            registeredFlows: [],
            diagnosticMessage: `SurfSense /workspaces failed closed (HTTP ${wsRes.status}): ${safeErr}`,
          };
        }

        const workspaces = mapRawWorkspaces(await wsRes.json());
        const matchedWorkspace = workspaces.find(
          (w) => w.id === ALLOWED_LOCAL_WORKSPACE || w.name === ALLOWED_LOCAL_WORKSPACE
        );

        if (!matchedWorkspace) {
          return {
            reachable: true,
            workspace: targetWorkspace,
            authenticated: true,
            permissionsValidated: false,
            workspaceCount: workspaces.length,
            registeredCapabilities: [],
            registeredFlows: [],
            diagnosticMessage: `SurfSense backend is reachable at ${origin}, but workspace "${ALLOWED_LOCAL_WORKSPACE}" was not found among ${workspaces.length} workspace(s).`,
          };
        }

        return {
          reachable: true,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          authenticated: true,
          permissionsValidated: true,
          version: typeof healthBody.version === 'string' ? healthBody.version : SURFSENSE_TARGET_CONFIG.version,
          workspaceCount: workspaces.length,
          registeredCapabilities: [...REQUIRED_READONLY_CAPABILITIES],
          registeredFlows: [],
          contractStatus: 'LOCAL_PROXY_VALIDATED',
          diagnosticMessage:
            `Authenticated read-only LOCAL SurfSense connection active ("${ALLOWED_LOCAL_WORKSPACE}" @ ${origin}). Document ingest, RAG synthesis, compiler execution, and release remain disabled.`,
        };
      } catch (err) {
        const safeErr = redactServerSurfSenseToken(
          err instanceof Error ? err.message : String(err),
          token
        );
        return {
          reachable: false,
          workspace: targetWorkspace,
          authenticated: false,
          permissionsValidated: false,
          registeredCapabilities: [],
          registeredFlows: [],
          diagnosticMessage: `Local SurfSense backend at ${origin} is unreachable: ${safeErr}`,
        };
      }
    },

    async listWorkspaces() {
      let origin: string;
      try {
        origin = validateServerLoopbackOrigin(resolveBaseUrl());
      } catch (err) {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: err instanceof Error ? err.message : String(err),
        };
      }
      const token = resolveToken()?.trim();
      try {
        const res = await fetchFn(`${origin}${SURFSENSE_ENDPOINTS.listWorkspaces()}`, {
          method: 'GET',
          redirect: 'error',
          headers: buildHeaders(token),
        });
        if (res.status === 401 || res.status === 403) {
          return {
            ok: false as const,
            code: 'AUTH_NOT_VALIDATED' as const,
            message: `SurfSense rejected /workspaces credentials (HTTP ${res.status}).`,
          };
        }
        if (!res.ok) {
          const safeErr = redactServerSurfSenseToken(await res.text(), token);
          return {
            ok: false as const,
            code: 'NOT_CONNECTED' as const,
            message: `SurfSense /workspaces HTTP ${res.status}: ${safeErr}`,
          };
        }
        return { ok: true as const, workspaces: mapRawWorkspaces(await res.json()) };
      } catch (err) {
        const safeErr = redactServerSurfSenseToken(err instanceof Error ? err.message : String(err), token);
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: `Failed to retrieve SurfSense workspaces from ${origin}: ${safeErr}`,
        };
      }
    },

    async listDocuments(workspaceId?: string) {
      const ws = (workspaceId ?? targetWorkspace).trim();
      if (ws !== ALLOWED_LOCAL_WORKSPACE) {
        return {
          ok: false as const,
          code: 'AUTH_NOT_VALIDATED' as const,
          message: `Refused document listing for unauthorized workspace "${ws}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`,
        };
      }
      let origin: string;
      try {
        origin = validateServerLoopbackOrigin(resolveBaseUrl());
      } catch (err) {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: err instanceof Error ? err.message : String(err),
        };
      }
      const token = resolveToken()?.trim();
      try {
        const res = await fetchFn(`${origin}${SURFSENSE_ENDPOINTS.listDocuments(ws)}`, {
          method: 'GET',
          redirect: 'error',
          headers: buildHeaders(token),
        });
        if (res.status === 401 || res.status === 403) {
          return {
            ok: false as const,
            code: 'AUTH_NOT_VALIDATED' as const,
            message: `SurfSense rejected document listing credentials (HTTP ${res.status}).`,
          };
        }
        if (!res.ok) {
          const safeErr = redactServerSurfSenseToken(await res.text(), token);
          return {
            ok: false as const,
            code: 'NOT_CONNECTED' as const,
            message: `SurfSense documents HTTP ${res.status}: ${safeErr}`,
          };
        }
        return {
          ok: true as const,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          documents: mapRawDocuments(await res.json(), ws),
        };
      } catch (err) {
        const safeErr = redactServerSurfSenseToken(err instanceof Error ? err.message : String(err), token);
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: `Failed to retrieve SurfSense documents from ${origin}: ${safeErr}`,
        };
      }
    },

    async getEgressPolicy() {
      let origin: string;
      try {
        origin = validateServerLoopbackOrigin(resolveBaseUrl());
      } catch (err) {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: err instanceof Error ? err.message : String(err),
        };
      }
      const token = resolveToken()?.trim();
      try {
        const res = await fetchFn(`${origin}${SURFSENSE_ENDPOINTS.getEgressPolicy()}`, {
          method: 'GET',
          redirect: 'error',
          headers: buildHeaders(token),
        });
        if (res.status === 401 || res.status === 403) {
          return {
            ok: false as const,
            code: 'AUTH_NOT_VALIDATED' as const,
            message: `SurfSense rejected /egress credentials (HTTP ${res.status}).`,
          };
        }
        if (!res.ok) {
          const safeErr = redactServerSurfSenseToken(await res.text(), token);
          return {
            ok: false as const,
            code: 'NOT_CONNECTED' as const,
            message: `SurfSense /egress HTTP ${res.status}: ${safeErr}`,
          };
        }
        return { ok: true as const, rules: mapRawEgressRules(await res.json()) };
      } catch (err) {
        const safeErr = redactServerSurfSenseToken(err instanceof Error ? err.message : String(err), token);
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: `Failed to retrieve SurfSense egress policy from ${origin}: ${safeErr}`,
        };
      }
    },

    async listJobs(projectId?: string) {
      if (targetWorkspace !== ALLOWED_LOCAL_WORKSPACE) {
        return {
          ok: false as const,
          code: 'AUTH_NOT_VALIDATED' as const,
          message: `Refused job-run listing for unauthorized workspace "${targetWorkspace}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`,
        };
      }

      let origin: string;
      try {
        origin = validateServerLoopbackOrigin(resolveBaseUrl());
      } catch (err) {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: err instanceof Error ? err.message : String(err),
        };
      }

      const token = resolveToken()?.trim();
      try {
        const listUrl = `${origin}${SURFSENSE_ENDPOINTS.listJobRuns(targetWorkspace)}`;
        const res = await fetchFn(listUrl, {
          method: 'GET',
          redirect: 'error',
          headers: buildHeaders(token),
        });

        if (res.status === 401 || res.status === 403) {
          return {
            ok: false as const,
            code: 'AUTH_NOT_VALIDATED' as const,
            message: `SurfSense rejected job-run listing credentials (HTTP ${res.status}).`,
          };
        }

        if (!res.ok) {
          const safeErr = redactServerSurfSenseToken(await res.text(), token);
          return {
            ok: false as const,
            code: 'NOT_CONNECTED' as const,
            message: `SurfSense job-runs listing HTTP ${res.status}: ${safeErr}`,
          };
        }

        const rawBody = (await res.json()) as unknown;
        const rawList = Array.isArray(rawBody)
          ? rawBody
          : rawBody && typeof rawBody === 'object' && Array.isArray((rawBody as Record<string, unknown>).job_runs)
            ? ((rawBody as Record<string, unknown>).job_runs as unknown[])
            : null;
        if (!rawList) {
          return {
            ok: false as const,
            code: 'NOT_CONNECTED' as const,
            message: 'SurfSense job-runs returned an unexpected payload format.',
          };
        }

        const records: SurfSenseJobRecord[] = [];
        const seenIds = new Set<string>();

        for (const item of rawList) {
          if (!item || typeof item !== 'object') continue;
          const normalized = mapRawSurfSenseJobToRecord(
            item as Record<string, unknown>,
            projectId ?? 'proj-prism-calc'
          );
          if (!normalized.record.jobId) continue;

          if (normalized.workspace !== ALLOWED_LOCAL_WORKSPACE) {
            return {
              ok: false as const,
              code: 'AUTH_NOT_VALIDATED' as const,
              message: `Refused job run "${normalized.record.jobId}" from unauthorized workspace "${normalized.workspace}".`,
            };
          }

          if (seenIds.has(normalized.record.jobId)) {
            continue;
          }
          seenIds.add(normalized.record.jobId);

          if (
            projectId &&
            (item as Record<string, unknown>).projectId &&
            normalized.record.projectId !== projectId
          ) {
            continue;
          }

          records.push({
            ...normalized.record,
            logs: normalized.record.logs.map((l) => redactServerSurfSenseToken(l, token)),
            isSyntheticFixture: false,
          });
        }

        return {
          ok: true as const,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          records,
        };
      } catch (err) {
        const safeErr = redactServerSurfSenseToken(
          err instanceof Error ? err.message : String(err),
          token
        );
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: `Failed to retrieve SurfSense job runs from ${origin}: ${safeErr}`,
        };
      }
    },

    async fetchJobById(
      jobId: string
    ): Promise<SurfSenseReadOnlyJobFetchSuccess | SurfSenseReadOnlyJobFetchFailure> {
      const trimmedId = (jobId ?? '').trim();
      if (!trimmedId) {
        return {
          ok: false,
          code: 'NOT_CONNECTED',
          message: 'Job run ID is required for read-only SurfSense lookup.',
        };
      }

      if (targetWorkspace !== ALLOWED_LOCAL_WORKSPACE) {
        return {
          ok: false,
          code: 'AUTH_NOT_VALIDATED',
          message: `Refused job-run lookup in unauthorized workspace "${targetWorkspace}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`,
        };
      }

      let origin: string;
      try {
        origin = validateServerLoopbackOrigin(resolveBaseUrl());
      } catch (err) {
        return {
          ok: false,
          code: 'NOT_CONNECTED',
          message: err instanceof Error ? err.message : String(err),
        };
      }

      const token = resolveToken()?.trim();
      try {
        const jobRes = await fetchFn(
          `${origin}${SURFSENSE_ENDPOINTS.getJobRun(targetWorkspace, trimmedId)}`,
          {
            method: 'GET',
            redirect: 'error',
            headers: buildHeaders(token),
          }
        );

        if (jobRes.status === 401 || jobRes.status === 403) {
          return {
            ok: false,
            code: 'AUTH_NOT_VALIDATED',
            message: `SurfSense rejected job-run lookup credentials (HTTP ${jobRes.status}).`,
          };
        }

        if (jobRes.status === 404) {
          return {
            ok: false,
            code: 'NOT_CONNECTED',
            message: `Job run "${trimmedId}" was not found in workspace "${ALLOWED_LOCAL_WORKSPACE}".`,
          };
        }

        if (!jobRes.ok) {
          const safeErr = redactServerSurfSenseToken(await jobRes.text(), token);
          return {
            ok: false,
            code: 'NOT_CONNECTED',
            message: `SurfSense job-run lookup HTTP ${jobRes.status}: ${safeErr}`,
          };
        }

        const rawJob = (await jobRes.json()) as Record<string, unknown>;
        const normalized = mapRawSurfSenseJobToRecord(rawJob);
        if (normalized.workspace !== ALLOWED_LOCAL_WORKSPACE) {
          return {
            ok: false,
            code: 'AUTH_NOT_VALIDATED',
            message: `Refused job run "${trimmedId}" belonging to unauthorized workspace "${normalized.workspace}".`,
          };
        }

        const sig = `${normalized.record.jobId}:${normalized.sequence}:${normalized.updatedAt}:${normalized.record.state}`;
        const prev = watermarks.get(trimmedId);
        if (prev) {
          if (prev.seenKeys.has(sig)) {
            return {
              ok: false,
              code: 'DUPLICATE_JOB_RESPONSE',
              message: `Rejected duplicate job response (${sig}) for job "${trimmedId}".`,
            };
          }
          const prevTs = Date.parse(prev.updatedAt);
          const nextTs = Date.parse(normalized.updatedAt);
          const isTerminal =
            prev.state === 'COMPLETED' ||
            prev.state === 'FAILED' ||
            prev.state === 'CANCELLED';
          const regressedState =
            isTerminal &&
            (normalized.record.state === 'QUEUED' ||
              normalized.record.state === 'RUNNING');

          if (
            normalized.sequence < prev.sequence ||
            (!Number.isNaN(prevTs) && !Number.isNaN(nextTs) && nextTs < prevTs) ||
            regressedState
          ) {
            return {
              ok: false,
              code: 'STALE_JOB_RESPONSE',
              message: `Rejected stale out-of-order job response for "${trimmedId}" (seq ${normalized.sequence} @ ${normalized.updatedAt}).`,
            };
          }
          prev.sequence = normalized.sequence;
          prev.updatedAt = normalized.updatedAt;
          prev.state = normalized.record.state;
          prev.seenKeys.add(sig);
        } else {
          watermarks.set(trimmedId, {
            sequence: normalized.sequence,
            updatedAt: normalized.updatedAt,
            state: normalized.record.state,
            seenKeys: new Set([sig]),
          });
        }

        return {
          ok: true,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          sequence: normalized.sequence,
          updatedAt: normalized.updatedAt,
          record: {
            ...normalized.record,
            logs: normalized.record.logs.map((l) => redactServerSurfSenseToken(l, token)),
            isSyntheticFixture: false,
          },
        };
      } catch (err) {
        const safeErr = redactServerSurfSenseToken(
          err instanceof Error ? err.message : String(err),
          token
        );
        return {
          ok: false,
          code: 'NOT_CONNECTED',
          message: `Failed to retrieve SurfSense job run "${trimmedId}": ${safeErr}`,
        };
      }
    },

    async validateIntake(
      rawInput: SurfSenseIntakeValidationInput
    ): Promise<SurfSenseIntakeValidationResult> {
      const makeDiag = (
        code: SurfSenseConnectionDiagnostic['code'],
        message: string
      ): SurfSenseConnectionDiagnostic => ({
        timestamp: new Date().toISOString(),
        endpoint: '/api/surfsense/intake/validate',
        workspace: targetWorkspace,
        code,
        message,
        browserNavigatorOnline:
          typeof navigator !== 'undefined' ? navigator.onLine : false,
      });

      if (targetWorkspace !== ALLOWED_LOCAL_WORKSPACE) {
        return {
          ok: false,
          outcome: 'UNAVAILABLE',
          valid: false,
          errors: {},
          validatedAt: null,
          sideEffectsExecuted: false,
          workspace: targetWorkspace,
          diagnostic: makeDiag(
            'AUTH_NOT_VALIDATED',
            `Refused intake validation for unauthorized workspace "${targetWorkspace}". Only "${ALLOWED_LOCAL_WORKSPACE}" is permitted.`
          ),
        };
      }

      const sanitized = validateAndSanitizeIntakeProxyRequest(rawInput);
      if (!sanitized.ok) {
        return {
          ok: false,
          outcome:
            sanitized.code === 'UNAUTHORIZED_WORKSPACE' ? 'UNAVAILABLE' : 'REJECTED',
          valid: false,
          errors: { _payload: sanitized.message },
          validatedAt: new Date().toISOString(),
          sideEffectsExecuted: false,
          workspace: targetWorkspace,
          diagnostic: makeDiag(
            sanitized.code === 'UNAUTHORIZED_WORKSPACE'
              ? 'AUTH_NOT_VALIDATED'
              : 'SANDBOX_ISOLATED',
            sanitized.message
          ),
        };
      }

      return evaluateLocalIntakeValidation(sanitized.input);
    },
  };
}

/**
 * Browser-safe proxy transport querying same-origin `/api/surfsense/*` routes.
 * Zero credentials in browser code.
 */
export function createBrowserProxySurfSenseTransport(
  options: { fetchImpl?: typeof fetch; proxyBasePath?: string } = {}
): SurfSenseReadOnlyRuntimeTransport {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const basePath = (options.proxyBasePath ?? '/api/surfsense').replace(/\/+$/, '');

  return {
    async probeHealth(): Promise<SurfSenseReadOnlyHealthProbeResult> {
      if (typeof fetchFn !== 'function') {
        return {
          reachable: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          authenticated: false,
          permissionsValidated: false,
          diagnosticMessage: 'Browser fetch API is unavailable.',
        };
      }
      try {
        const res = await fetchFn(`${basePath}/health`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          return {
            reachable: false,
            workspace: ALLOWED_LOCAL_WORKSPACE,
            authenticated: false,
            permissionsValidated: false,
            diagnosticMessage: `Local SurfSense proxy returned HTTP ${res.status}.`,
          };
        }
        return (await res.json()) as SurfSenseReadOnlyHealthProbeResult;
      } catch {
        return {
          reachable: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          authenticated: false,
          permissionsValidated: false,
          diagnosticMessage:
            'Local SurfSense proxy (/api/surfsense/health) is unreachable. Live SurfSense is UNAVAILABLE.',
        };
      }
    },

    async listWorkspaces() {
      if (typeof fetchFn !== 'function') {
        return { ok: false as const, code: 'NOT_CONNECTED' as const, message: 'Browser fetch API is unavailable.' };
      }
      try {
        const res = await fetchFn(`${basePath}/workspaces`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        return (await res.json()) as
          | { ok: true; workspaces: SurfSenseWorkspaceSummary[] }
          | { ok: false; code: SurfSenseConnectionDiagnostic['code']; message: string };
      } catch {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: 'Local SurfSense proxy (/api/surfsense/workspaces) is unreachable.',
        };
      }
    },

    async listDocuments(workspaceId?: string) {
      if (typeof fetchFn !== 'function') {
        return { ok: false as const, code: 'NOT_CONNECTED' as const, message: 'Browser fetch API is unavailable.' };
      }
      try {
        const query = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
        const res = await fetchFn(`${basePath}/documents${query}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        return (await res.json()) as
          | { ok: true; workspace: string; documents: SurfSenseDocumentRecord[] }
          | { ok: false; code: SurfSenseConnectionDiagnostic['code']; message: string };
      } catch {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: 'Local SurfSense proxy (/api/surfsense/documents) is unreachable.',
        };
      }
    },

    async getEgressPolicy() {
      if (typeof fetchFn !== 'function') {
        return { ok: false as const, code: 'NOT_CONNECTED' as const, message: 'Browser fetch API is unavailable.' };
      }
      try {
        const res = await fetchFn(`${basePath}/egress`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        return (await res.json()) as
          | { ok: true; rules: SurfSenseEgressRule[] }
          | { ok: false; code: SurfSenseConnectionDiagnostic['code']; message: string };
      } catch {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: 'Local SurfSense proxy (/api/surfsense/egress) is unreachable.',
        };
      }
    },

    async listJobs(projectId?: string) {
      if (typeof fetchFn !== 'function') {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message: 'Browser fetch API is unavailable.',
        };
      }
      try {
        const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
        const res = await fetchFn(`${basePath}/jobs${query}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        return (await res.json()) as
          | { ok: true; workspace: string; records: SurfSenseJobRecord[] }
          | { ok: false; code: SurfSenseConnectionDiagnostic['code']; message: string };
      } catch {
        return {
          ok: false as const,
          code: 'NOT_CONNECTED' as const,
          message:
            'Local SurfSense proxy (/api/surfsense/jobs) is unreachable. Live job history is UNAVAILABLE.',
        };
      }
    },

    async fetchJobById(
      jobId: string
    ): Promise<SurfSenseReadOnlyJobFetchSuccess | SurfSenseReadOnlyJobFetchFailure> {
      if (typeof fetchFn !== 'function') {
        return {
          ok: false,
          code: 'NOT_CONNECTED',
          message: 'Browser fetch API is unavailable.',
        };
      }
      try {
        const res = await fetchFn(
          `${basePath}/jobs/${encodeURIComponent(jobId.trim())}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
          }
        );
        return (await res.json()) as
          | SurfSenseReadOnlyJobFetchSuccess
          | SurfSenseReadOnlyJobFetchFailure;
      } catch {
        return {
          ok: false,
          code: 'NOT_CONNECTED',
          message: `Local SurfSense proxy (/api/surfsense/jobs/${jobId}) is unreachable. Live job status is UNAVAILABLE.`,
        };
      }
    },

    async validateIntake(
      input: SurfSenseIntakeValidationInput
    ): Promise<SurfSenseIntakeValidationResult> {
      if (typeof fetchFn !== 'function') {
        return {
          ok: false,
          outcome: 'UNAVAILABLE',
          valid: false,
          errors: {},
          validatedAt: null,
          sideEffectsExecuted: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          diagnostic: {
            timestamp: new Date().toISOString(),
            endpoint: `${basePath}/intake/validate`,
            workspace: ALLOWED_LOCAL_WORKSPACE,
            code: 'NOT_CONNECTED',
            message: 'Browser fetch API is unavailable.',
            browserNavigatorOnline: false,
          },
        };
      }
      try {
        const res = await fetchFn(`${basePath}/intake/validate`, {
          method: 'POST',
          redirect: 'error',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(input),
        });
        const payload = (await res.json()) as SurfSenseIntakeValidationResult;
        if (
          payload &&
          typeof payload === 'object' &&
          payload.sideEffectsExecuted === false &&
          typeof payload.outcome === 'string'
        ) {
          return payload;
        }
        return {
          ok: false,
          outcome: 'UNAVAILABLE',
          valid: false,
          errors: {},
          validatedAt: null,
          sideEffectsExecuted: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          diagnostic: {
            timestamp: new Date().toISOString(),
            endpoint: `${basePath}/intake/validate`,
            workspace: ALLOWED_LOCAL_WORKSPACE,
            code: 'NOT_CONNECTED',
            message: `Local SurfSense intake proxy returned unexpected status HTTP ${res.status}.`,
            browserNavigatorOnline:
              typeof navigator !== 'undefined' ? navigator.onLine : false,
          },
        };
      } catch {
        return {
          ok: false,
          outcome: 'UNAVAILABLE',
          valid: false,
          errors: {},
          validatedAt: null,
          sideEffectsExecuted: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          diagnostic: {
            timestamp: new Date().toISOString(),
            endpoint: `${basePath}/intake/validate`,
            workspace: ALLOWED_LOCAL_WORKSPACE,
            code: 'NOT_CONNECTED',
            message:
              'Local SurfSense proxy (/api/surfsense/intake/validate) is unreachable. Live intake validation is UNAVAILABLE.',
            browserNavigatorOnline:
              typeof navigator !== 'undefined' ? navigator.onLine : false,
          },
        };
      }
    },
  };
}

export interface SurfSenseProxyHttpDispatchResult {
  statusCode: number;
  body: Record<string, unknown>;
}

/**
 * Narrowly scoped server-side HTTP route dispatcher for `/api/surfsense/*`.
 *
 * - `POST` is permitted ONLY for `/api/surfsense/intake/validate` (non-executing intake validation).
 * - `GET` is permitted ONLY for `/api/surfsense/health`, `/api/surfsense/workspaces`,
 *   `/api/surfsense/documents`, `/api/surfsense/jobs`, `/api/surfsense/jobs/:jobId`, and `/api/surfsense/egress`.
 * - All other HTTP methods or paths fail closed with HTTP 405 or 404.
 */
export async function dispatchSurfSenseProxyRoute(params: {
  method: string;
  url: string;
  rawBody?: string;
  transport: SurfSenseReadOnlyRuntimeTransport;
  maxBodyBytes?: number;
}): Promise<SurfSenseProxyHttpDispatchResult> {
  const method = (params.method ?? 'GET').toUpperCase();
  const parsed = new URL(params.url || '/', 'http://127.0.0.1:3000');
  const pathname = parsed.pathname.replace(/\/+$/, '');

  if (pathname === '/api/surfsense/intake/validate') {
    if (method !== 'POST') {
      return {
        statusCode: 405,
        body: {
          ok: false,
          outcome: 'UNAVAILABLE',
          valid: false,
          errors: {},
          validatedAt: null,
          sideEffectsExecuted: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          code: 'SANDBOX_ISOLATED',
          message: 'Only POST is permitted on /api/surfsense/intake/validate.',
        },
      };
    }

    const sanitized = validateAndSanitizeIntakeProxyRequest(
      params.rawBody ?? '',
      params.maxBodyBytes ?? MAX_INTAKE_VALIDATE_BODY_BYTES
    );

    if (!sanitized.ok) {
      return {
        statusCode: sanitized.httpStatus,
        body: {
          ok: false,
          outcome: sanitized.code === 'UNAUTHORIZED_WORKSPACE' ? 'UNAVAILABLE' : 'REJECTED',
          valid: false,
          errors: { _payload: sanitized.message },
          validatedAt: new Date().toISOString(),
          sideEffectsExecuted: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          diagnostic: {
            timestamp: new Date().toISOString(),
            endpoint: '/api/surfsense/intake/validate',
            workspace: ALLOWED_LOCAL_WORKSPACE,
            code: sanitized.code === 'UNAUTHORIZED_WORKSPACE' ? 'AUTH_NOT_VALIDATED' : 'SANDBOX_ISOLATED',
            message: sanitized.message,
            browserNavigatorOnline: false,
          },
        },
      };
    }

    if (typeof params.transport.validateIntake !== 'function') {
      return {
        statusCode: 503,
        body: {
          ok: false,
          outcome: 'UNAVAILABLE',
          valid: false,
          errors: {},
          validatedAt: null,
          sideEffectsExecuted: false,
          workspace: ALLOWED_LOCAL_WORKSPACE,
          diagnostic: {
            timestamp: new Date().toISOString(),
            endpoint: '/api/surfsense/intake/validate',
            workspace: ALLOWED_LOCAL_WORKSPACE,
            code: 'NOT_CONNECTED',
            message: 'Server-side intake validation transport is unavailable.',
            browserNavigatorOnline: false,
          },
        },
      };
    }

    const result = await params.transport.validateIntake(sanitized.input);
    const statusCode = result.ok
      ? 200
      : result.diagnostic?.code === 'AUTH_NOT_VALIDATED'
        ? 403
        : 503;

    return {
      statusCode,
      body: result as unknown as Record<string, unknown>,
    };
  }

  if (method !== 'GET') {
    return {
      statusCode: 405,
      body: {
        ok: false,
        code: 'SANDBOX_ISOLATED',
        message:
          'Only read-only GET requests are permitted on /api/surfsense/* (except POST /api/surfsense/intake/validate). Document ingest, RAG synthesis, compiler execution, and release remain disabled.',
      },
    };
  }

  if (pathname === '/api/surfsense/health') {
    const health = await params.transport.probeHealth();
    return {
      statusCode: 200,
      body: health as unknown as Record<string, unknown>,
    };
  }

  if (pathname === '/api/surfsense/workspaces') {
    const res =
      typeof params.transport.listWorkspaces === 'function'
        ? await params.transport.listWorkspaces()
        : { ok: false, code: 'NOT_CONNECTED', message: 'Workspace listing transport unavailable.' };
    return {
      statusCode: 200,
      body: res as unknown as Record<string, unknown>,
    };
  }

  if (pathname === '/api/surfsense/documents') {
    const workspaceId = parsed.searchParams.get('workspaceId') ?? ALLOWED_LOCAL_WORKSPACE;
    const res =
      typeof params.transport.listDocuments === 'function'
        ? await params.transport.listDocuments(workspaceId)
        : { ok: false, code: 'NOT_CONNECTED', message: 'Document listing transport unavailable.' };
    return {
      statusCode: 200,
      body: res as unknown as Record<string, unknown>,
    };
  }

  if (pathname === '/api/surfsense/egress') {
    const res =
      typeof params.transport.getEgressPolicy === 'function'
        ? await params.transport.getEgressPolicy()
        : { ok: false, code: 'NOT_CONNECTED', message: 'Egress policy transport unavailable.' };
    return {
      statusCode: 200,
      body: res as unknown as Record<string, unknown>,
    };
  }

  if (pathname === '/api/surfsense/jobs') {
    const projectId = parsed.searchParams.get('projectId') ?? undefined;
    const listResult =
      typeof params.transport.listJobs === 'function'
        ? await params.transport.listJobs(projectId)
        : { ok: false, code: 'NOT_CONNECTED', message: 'Job listing transport unavailable.' };
    return {
      statusCode: 200,
      body: listResult as unknown as Record<string, unknown>,
    };
  }

  const jobMatch = pathname.match(/^\/api\/surfsense\/jobs\/([^/]+)$/);
  if (jobMatch) {
    const jobId = decodeURIComponent(jobMatch[1]);
    const jobResult = await params.transport.fetchJobById(jobId);
    return {
      statusCode: 200,
      body: jobResult as unknown as Record<string, unknown>,
    };
  }

  return {
    statusCode: 404,
    body: {
      ok: false,
      code: 'NOT_CONNECTED',
      message: `Unknown read-only SurfSense adapter endpoint: ${pathname}`,
    },
  };
}
