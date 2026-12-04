import { resolveJsonPathForValidation } from '../padoZKAttestationJSSDK/buildAggregateSubcondition.js';
import {
  conditionSetNeedsRequestBody,
  conditionSetNeedsResponse,
  validateResponseCondition,
} from './utils';
import { getPageDecodeState } from './state';
import {
  readAlgorithmTelemetryFromStorage,
  resolveEventReportRequestId,
} from './attestationAlgorithmTelemetry.js';
import {
  buildStepProgress,
  resetPageDecodeSlotAttempts,
  recordSlotAttempt,
  sanitizeUrlForTelemetry,
  resolveCaptureSlotIndex,
} from './attestationEventReportExtSlots.js';

export {
  resetPageDecodeSlotAttempts,
  recordSlotAttempt,
  sanitizeUrlForTelemetry,
  buildStepProgress,
  resolveCaptureSlotIndex,
};

/**
 * @param {{
 *   code?: string;
 *   requestId?: string;
 *   state?: import('./state').PageDecodeState['state'];
 * }} options
 * @returns {Promise<Record<string, unknown>>}
 */
export async function buildEventReportExt(options = {}) {
  const telemetry = await readAlgorithmTelemetryFromStorage();
  const requestid = await resolveEventReportRequestId(options);
  /** @type {Record<string, unknown>} */
  const ext = {
    requestid,
    getAttestationRes: telemetry.getAttestationRes,
    getAttestationResCount: telemetry.getAttestationResCount,
    getAttestationResultRes: telemetry.getAttestationResultRes,
    getAttestationResultResCount: telemetry.getAttestationResultResCount,
  };

  const code = options.code != null ? String(options.code) : '';
  if (code === '00013') {
    const pageState =
      options.state ?? getPageDecodeState().state;
    ext.stepProgress = buildStepProgress(pageState);
  }

  return ext;
}

/**
 * @param {Record<string, unknown>} errorData
 * @param {{
 *   code?: string;
 *   requestId?: string;
 *   state?: import('./state').PageDecodeState['state'];
 * }} [options]
 * @returns {Promise<Record<string, unknown>>}
 */
export async function attachEventReportExtToErrorData(errorData, options = {}) {
  if (!errorData || typeof errorData !== 'object') {
    return errorData;
  }
  const code =
    options.code ??
    (typeof errorData.code === 'string' ? errorData.code : undefined);
  const eventReportExt = await buildEventReportExt({
    code,
    requestId: options.requestId,
    state: options.state,
  });
  return {
    ...errorData,
    eventReportExt,
  };
}

/**
 * @param {unknown[]} jsonPathArr
 * @param {unknown} matchRequestUrlResult
 * @param {unknown} mergedBody
 * @param {unknown} jsonPathEvaluationOptions
 * @returns {{ failedJsonPath?: string, validationHint?: 'json' | 'html' | 'request_body' }}
 */
export function findFirstFailedValidationDetail(
  jsonPathArr,
  matchRequestUrlResult,
  mergedBody,
  jsonPathEvaluationOptions
) {
  if (!Array.isArray(jsonPathArr) || jsonPathArr.length === 0) {
    return {};
  }
  const needsBody = conditionSetNeedsRequestBody(jsonPathArr);
  const needsResponse = conditionSetNeedsResponse(jsonPathArr);
  let validationHint = 'json';
  if (needsBody && !needsResponse) {
    validationHint = 'request_body';
  } else if (
    typeof matchRequestUrlResult === 'string' &&
    matchRequestUrlResult.trim().startsWith('<')
  ) {
    validationHint = 'html';
  }

  for (const jpItem of jsonPathArr) {
    const pathExpr = resolveJsonPathForValidation(jpItem);
    if (typeof pathExpr !== 'string' || !pathExpr) {
      continue;
    }
    const singleCheck = validateResponseCondition(
      [jpItem],
      matchRequestUrlResult,
      mergedBody,
      jsonPathEvaluationOptions
    );
    if (!singleCheck.isMatch && !singleCheck.negativeIndexResolutionFailed) {
      return { failedJsonPath: pathExpr, validationHint };
    }
  }

  const fallback = resolveJsonPathForValidation(jsonPathArr[0]);
  return typeof fallback === 'string'
    ? { failedJsonPath: fallback, validationHint }
    : { validationHint };
}