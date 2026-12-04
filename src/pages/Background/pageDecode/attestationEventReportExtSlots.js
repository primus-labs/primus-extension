import { checkIsRequiredUrl } from '../utils/utils.js';

const MAX_URL_LEN = 512;
const MAX_REPLAY_ERROR_LEN = 200;

/** @type {Map<number, Record<string, unknown>>} */
let slotAttemptsByIndex = new Map();

export function resetPageDecodeSlotAttempts() {
  slotAttemptsByIndex = new Map();
}

/**
 * @param {Record<string, unknown>} attempt
 */
export function recordSlotAttempt(attempt) {
  const slotIndex = attempt?.slotIndex;
  if (typeof slotIndex !== 'number' || slotIndex < 0) {
    return;
  }
  const templateRequestUrl = attempt.templateRequestUrl;
  if (typeof templateRequestUrl !== 'string' || !templateRequestUrl.trim()) {
    return;
  }
  slotAttemptsByIndex.set(slotIndex, {
    slotIndex,
    templateRequestUrl: templateRequestUrl.trim(),
    outcome: attempt.outcome,
    ...(typeof attempt.capturedUrl === 'string' && attempt.capturedUrl
      ? { capturedUrl: sanitizeUrlForTelemetry(attempt.capturedUrl) }
      : {}),
    ...(typeof attempt.httpStatus === 'number'
      ? { httpStatus: attempt.httpStatus }
      : {}),
    ...(typeof attempt.replayError === 'string' && attempt.replayError
      ? {
          replayError: attempt.replayError.slice(0, MAX_REPLAY_ERROR_LEN),
        }
      : {}),
    ...(typeof attempt.failedJsonPath === 'string' && attempt.failedJsonPath
      ? { failedJsonPath: attempt.failedJsonPath }
      : {}),
    ...(attempt.validationHint
      ? { validationHint: attempt.validationHint }
      : {}),
  });
}

/**
 * @param {string} href
 * @returns {string}
 */
export function sanitizeUrlForTelemetry(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return '';
  }
  try {
    const parsed = new URL(href);
    const base = `${parsed.origin}${parsed.pathname}`;
    if (base.length <= MAX_URL_LEN) {
      return base;
    }
    return base.slice(0, MAX_URL_LEN);
  } catch {
    const trimmed = href.split('?')[0];
    return trimmed.length <= MAX_URL_LEN ? trimmed : trimmed.slice(0, MAX_URL_LEN);
  }
}

/**
 * @param {unknown[]} requests
 * @param {number} requestRowIndex
 * @returns {number}
 */
export function resolveCaptureSlotIndex(requests, requestRowIndex) {
  if (!Array.isArray(requests) || requestRowIndex < 0) {
    return -1;
  }
  let captureSlotIdx = 0;
  for (let i = 0; i < requests.length; i += 1) {
    if (requests[i]?.needCapture === false) {
      continue;
    }
    if (i === requestRowIndex) {
      return captureSlotIdx;
    }
    captureSlotIdx += 1;
  }
  return -1;
}

/**
 * @param {import('./state.js').PageDecodeState['state']} state
 * @returns {{ reason: string, slots: Record<string, unknown>[] }}
 */
export function buildStepProgress(state) {
  const template = state?.activeTemplate?.datasourceTemplate;
  const requests = Array.isArray(template?.requests) ? template.requests : [];
  const requestsMap = state?.requestsMap || {};
  /** @type {Record<string, unknown>[]} */
  const slots = [];

  let captureSlotIdx = 0;
  for (let reqIdx = 0; reqIdx < requests.length; reqIdx += 1) {
    const row = requests[reqIdx];
    if (row?.needCapture === false) {
      continue;
    }
    const templateRequestUrl =
      typeof row?.url === 'string' ? row.url.trim() : '';
    if (!templateRequestUrl) {
      continue;
    }

    const slotIndex = captureSlotIdx;
    captureSlotIdx += 1;

    const targetEntry = Object.values(requestsMap).find(
      (entry) =>
        entry?.templateRequestUrl === templateRequestUrl && entry?.isTarget === 1
    );
    if (targetEntry) {
      slots.push({
        slotIndex,
        templateRequestUrl,
        outcome: 'ready',
        ...(typeof targetEntry.url === 'string'
          ? { capturedUrl: sanitizeUrlForTelemetry(targetEntry.url) }
          : {}),
      });
      continue;
    }

    const lastAttempt = slotAttemptsByIndex.get(slotIndex);
    if (lastAttempt) {
      slots.push({ ...lastAttempt, slotIndex, templateRequestUrl });
      continue;
    }

    const hasMatchingCapture = Object.values(requestsMap).some((entry) => {
      if (typeof entry?.url !== 'string') {
        return false;
      }
      return checkIsRequiredUrl({
        requestUrl: entry.url,
        requiredUrl: templateRequestUrl,
        urlType: row.urlType,
        queryParams: row.queryParams,
      });
    });

    slots.push({
      slotIndex,
      templateRequestUrl,
      outcome: 'not_captured',
      ...(hasMatchingCapture
        ? {
            capturedUrl: sanitizeUrlForTelemetry(
              Object.values(requestsMap).find((entry) =>
                checkIsRequiredUrl({
                  requestUrl: entry.url,
                  requiredUrl: templateRequestUrl,
                  urlType: row.urlType,
                  queryParams: row.queryParams,
                })
              )?.url || ''
            ),
          }
        : {}),
    });
  }

  return {
    reason: 'interception_timeout',
    slots,
  };
}