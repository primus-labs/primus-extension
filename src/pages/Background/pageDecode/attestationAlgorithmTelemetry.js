import {
  SDK_ATTESTATION_PRESET_KEY,
  SDK_START_ATTESTATION_LOCK_REQUEST_ID_KEY,
} from '@/config/constants';
import { safeStorageGet, safeStorageSet } from '@/utils/safeStorage';
import { safeJsonParse } from '@/utils/utils';
import { getPageDecodeState } from './state';

export const STORAGE_KEY_GET_ATTESTATION_RES = 'getAttestationRes';
export const STORAGE_KEY_GET_ATTESTATION_RES_COUNT = 'getAttestationResCount';
export const STORAGE_KEY_GET_ATTESTATION_RESULT_RES_COUNT =
  'getAttestationResultResCount';

/**
 * @returns {Promise<{
 *   getAttestationRes: string;
 *   getAttestationResCount: number;
 *   getAttestationResultRes: string;
 *   getAttestationResultResCount: number;
 * }>}
 */
export async function readAlgorithmTelemetryFromStorage() {
  const storage = await safeStorageGet([
    STORAGE_KEY_GET_ATTESTATION_RES,
    STORAGE_KEY_GET_ATTESTATION_RES_COUNT,
    'getAttestationResultRes',
    STORAGE_KEY_GET_ATTESTATION_RESULT_RES_COUNT,
  ]);
  return {
    getAttestationRes:
      typeof storage?.[STORAGE_KEY_GET_ATTESTATION_RES] === 'string'
        ? storage[STORAGE_KEY_GET_ATTESTATION_RES]
        : '',
    getAttestationResCount: toNonNegativeInt(
      storage?.[STORAGE_KEY_GET_ATTESTATION_RES_COUNT]
    ),
    getAttestationResultRes:
      typeof storage?.getAttestationResultRes === 'string'
        ? storage.getAttestationResultRes
        : '',
    getAttestationResultResCount: toNonNegativeInt(
      storage?.[STORAGE_KEY_GET_ATTESTATION_RESULT_RES_COUNT]
    ),
  };
}

/**
 * @param {unknown} value
 * @returns {number}
 */
function toNonNegativeInt(value) {
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (!Number.isFinite(n) || n < 0) {
    return 0;
  }
  return Math.floor(n);
}

/**
 * @param {string} resString
 */
export async function recordGetAttestationResCallback(resString) {
  if (typeof resString !== 'string') {
    return;
  }
  const storage = await safeStorageGet([STORAGE_KEY_GET_ATTESTATION_RES_COUNT]);
  const nextCount =
    toNonNegativeInt(storage?.[STORAGE_KEY_GET_ATTESTATION_RES_COUNT]) + 1;
  await safeStorageSet({
    [STORAGE_KEY_GET_ATTESTATION_RES]: resString,
    [STORAGE_KEY_GET_ATTESTATION_RES_COUNT]: nextCount,
  });
}

/**
 * @param {string} resString
 */
/**
 * @param {unknown} raw
 * @returns {string}
 */
function readRequestIdFromActiveRequest(raw) {
  if (raw == null || raw === '') {
    return '';
  }
  const parsed =
    typeof raw === 'object' && !Array.isArray(raw)
      ? raw
      : safeJsonParse(raw, null);
  return typeof parsed?.requestid === 'string' ? parsed.requestid.trim() : '';
}

/**
 * @param {{
 *   requestId?: string;
 *   state?: import('./state').PageDecodeState['state'];
 * }} [options]
 * @returns {Promise<string>}
 */
export async function resolveEventReportRequestId(options = {}) {
  if (typeof options.requestId === 'string' && options.requestId.trim()) {
    return options.requestId.trim();
  }
  const pageState = options.state ?? getPageDecodeState().state;
  const fromTemplate = pageState?.activeTemplate?.requestid;
  if (typeof fromTemplate === 'string' && fromTemplate.trim()) {
    return fromTemplate.trim();
  }

  const storage = await safeStorageGet([
    SDK_START_ATTESTATION_LOCK_REQUEST_ID_KEY,
    'activeRequestAttestation',
    SDK_ATTESTATION_PRESET_KEY,
    'padoZKAttestationJSSDKAttestationPresetParams',
  ]);
  const lockRequestId = storage?.[SDK_START_ATTESTATION_LOCK_REQUEST_ID_KEY];
  if (typeof lockRequestId === 'string' && lockRequestId.trim()) {
    return lockRequestId.trim();
  }
  const fromActive = readRequestIdFromActiveRequest(
    storage?.activeRequestAttestation
  );
  if (fromActive) {
    return fromActive;
  }
  const preset =
    storage?.[SDK_ATTESTATION_PRESET_KEY] ??
    storage?.padoZKAttestationJSSDKAttestationPresetParams;
  if (preset && typeof preset === 'object' && !Array.isArray(preset)) {
    return typeof preset.requestid === 'string' ? preset.requestid.trim() : '';
  }
  const presetParsed = safeJsonParse(preset, null);
  return typeof presetParsed?.requestid === 'string'
    ? presetParsed.requestid.trim()
    : '';
}

export async function recordGetAttestationResultResCallback(resString) {
  if (typeof resString !== 'string') {
    return;
  }
  const storage = await safeStorageGet([
    STORAGE_KEY_GET_ATTESTATION_RESULT_RES_COUNT,
  ]);
  const nextCount =
    toNonNegativeInt(storage?.[STORAGE_KEY_GET_ATTESTATION_RESULT_RES_COUNT]) +
    1;
  await safeStorageSet({
    getAttestationResultRes: resString,
    [STORAGE_KEY_GET_ATTESTATION_RESULT_RES_COUNT]: nextCount,
  });
}