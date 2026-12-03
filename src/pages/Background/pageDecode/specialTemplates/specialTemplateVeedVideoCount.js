import { matchesTemplateId } from './templateIdUtils.js';

export const TEMPLATE_ID = 'c11b7997-dcfe-40a1-9770-ddb0c27355f1';
export const displayName = 'VEED video count';

/** GraphQL page size for ListAssetLibraryAssets replay / algorithm requests. */
export const VEED_LIST_ASSET_LIBRARY_PAGE_SIZE = 1000;

export const VEED_LIST_ASSET_LIBRARY_OPERATION = 'ListAssetLibraryAssets';

const VEED_LIST_ASSET_URL_MARKER = 'operationName=ListAssetLibraryAssets';

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @returns {boolean}
 */
export function matches(activeTemplate) {
  return matchesTemplateId(activeTemplate, TEMPLATE_ID);
}

/**
 * @param {string | null | undefined} url
 * @returns {boolean}
 */
export function isVeedListAssetLibraryUrl(url) {
  return typeof url === 'string' && url.includes(VEED_LIST_ASSET_URL_MARKER);
}

/**
 * @param {unknown} body
 * @returns {Record<string, unknown> | null}
 */
function parseJsonBody(body) {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    return /** @type {Record<string, unknown>} */ (body);
  }
  if (typeof body !== 'string' || !body.trim()) {
    return null;
  }
  try {
    const parsed = JSON.parse(body);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * @param {unknown} body
 * @returns {boolean}
 */
export function isVeedListAssetLibraryGraphqlBody(body) {
  const parsed = parseJsonBody(body);
  return parsed?.operationName === VEED_LIST_ASSET_LIBRARY_OPERATION;
}

/**
 * @param {string | null | undefined} url
 * @param {unknown} body
 * @returns {boolean}
 */
export function shouldPatchVeedListAssetLibraryRequest(url, body) {
  return isVeedListAssetLibraryUrl(url) || isVeedListAssetLibraryGraphqlBody(body);
}

/**
 * Set `variables.size` for ListAssetLibraryAssets (replay + algorithm params).
 *
 * @param {unknown} body
 * @returns {unknown}
 */
export function patchVeedListAssetLibraryBody(body) {
  const parsed = parseJsonBody(body);
  if (!parsed) {
    return body;
  }
  if (parsed.operationName !== VEED_LIST_ASSET_LIBRARY_OPERATION) {
    return body;
  }
  const cloned = JSON.parse(JSON.stringify(parsed));
  if (!cloned.variables || typeof cloned.variables !== 'object') {
    cloned.variables = {};
  }
  cloned.variables.size = VEED_LIST_ASSET_LIBRARY_PAGE_SIZE;
  return cloned;
}

/**
 * @param {unknown[]} formatRequests
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 */
export function patchVeedFormatRequestsForAlgorithm(
  formatRequests,
  activeTemplate
) {
  if (!matches(activeTemplate) || !Array.isArray(formatRequests)) {
    return;
  }
  for (const request of formatRequests) {
    if (!request || typeof request !== 'object') {
      continue;
    }
    const url = request.url;
    const body = request.body;
    if (!shouldPatchVeedListAssetLibraryRequest(url, body)) {
      continue;
    }
    request.body = patchVeedListAssetLibraryBody(body);
  }
}