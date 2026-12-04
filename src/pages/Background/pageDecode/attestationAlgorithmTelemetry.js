import { safeStorageGet, safeStorageSet } from '@/utils/safeStorage';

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