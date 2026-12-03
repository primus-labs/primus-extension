/* global chrome */
import { matchesTemplateId } from './templateIdUtils.js';

export const TEMPLATE_ID = '8fdce361-34ee-4e95-94dc-6fd939c7a84c';
export const displayName = 'Aster PnL';

const ASTER_REFERRAL_PATH_RE = /\/referral\/([^/?#]+)/i;

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @returns {boolean}
 */
export function matches(activeTemplate) {
  return matchesTemplateId(activeTemplate, TEMPLATE_ID);
}

/**
 * @param {string} href
 * @returns {boolean}
 */
export function isAsterDexUrl(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return false;
  }
  try {
    return /(^|\.)asterdex\.com$/i.test(new URL(href).hostname);
  } catch {
    return false;
  }
}

/**
 * Invite code from `/referral/{code}` or `?ref={code}`.
 *
 * @param {string} href
 * @returns {string | null}
 */
export function extractInviteCodeFromUrl(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return null;
  }
  try {
    const parsed = new URL(href);
    const refQuery = parsed.searchParams.get('ref');
    if (typeof refQuery === 'string' && refQuery.trim()) {
      return refQuery.trim();
    }
    const pathMatch = parsed.pathname.match(ASTER_REFERRAL_PATH_RE);
    if (pathMatch?.[1]) {
      return pathMatch[1].trim();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * @param {{ dataPageTemplate?: object | string } | null | undefined} activeTemplate
 * @returns {Record<string, unknown> | null}
 */
function parseDataPageTemplate(activeTemplate) {
  const raw = activeTemplate?.dataPageTemplate;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * @param {{ jumpTo?: string; dataPageTemplate?: object | string; datasourceTemplate?: { requests?: Array<{ url?: string }> } } | null | undefined} activeTemplate
 * @returns {string[]}
 */
export function collectAsterTemplateConfiguredUrls(activeTemplate) {
  /** @type {string[]} */
  const urls = [];
  const push = (value) => {
    if (typeof value === 'string' && value.trim()) {
      urls.push(value.trim());
    }
  };
  const dataPage = parseDataPageTemplate(activeTemplate);
  push(typeof dataPage?.baseUrl === 'string' ? dataPage.baseUrl : '');
  push(activeTemplate?.jumpTo);
  const requests = activeTemplate?.datasourceTemplate?.requests;
  if (Array.isArray(requests)) {
    for (const row of requests) {
      push(row?.url);
    }
  }
  return urls;
}

/**
 * Template-configured referral code (`originInviteCode`).
 *
 * @param {{ jumpTo?: string; dataPageTemplate?: object | string; datasourceTemplate?: { requests?: Array<{ url?: string }> } } | null | undefined} activeTemplate
 * @returns {string}
 */
export function getAsterOriginInviteCode(activeTemplate) {
  for (const href of collectAsterTemplateConfiguredUrls(activeTemplate)) {
    const code = extractInviteCodeFromUrl(href);
    if (code) {
      return code;
    }
  }
  return '';
}

/**
 * @param {{ jumpConfig?: object; dataPageTemplate?: object | string } | null | undefined} activeTemplate
 * @returns {Record<string, unknown> | null}
 */
function getJumpConfigObject(activeTemplate) {
  const top = activeTemplate?.jumpConfig;
  if (top && typeof top === 'object' && !Array.isArray(top)) {
    return top;
  }
  const dataPage = parseDataPageTemplate(activeTemplate);
  const nested = dataPage?.jumpConfig;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return nested;
  }
  if (typeof nested === 'string' && nested.trim()) {
    try {
      const parsed = JSON.parse(nested);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * @param {{ jumpConfig?: object; dataPageTemplate?: object | string } | null | undefined} activeTemplate
 * @returns {string}
 */
export function getAsterDefaultJumpUrl(activeTemplate) {
  const jumpConfig = getJumpConfigObject(activeTemplate);
  const raw = jumpConfig?.defaultJumpUrl;
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * `jumpConfig.defaultJumpUrl` with `?ref={originInviteCode}` (merges if base already has query).
 *
 * @param {string} defaultJumpUrl
 * @param {string} originInviteCode
 * @returns {string}
 */
export function buildAsterReferralCorrectionTargetUrl(
  defaultJumpUrl,
  originInviteCode
) {
  if (typeof defaultJumpUrl !== 'string' || !defaultJumpUrl.trim()) {
    return '';
  }
  if (typeof originInviteCode !== 'string' || !originInviteCode.trim()) {
    return '';
  }
  try {
    const parsed = new URL(defaultJumpUrl.trim());
    parsed.searchParams.set('ref', originInviteCode.trim());
    return parsed.toString();
  } catch {
    const base = defaultJumpUrl.trim();
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}ref=${encodeURIComponent(originInviteCode.trim())}`;
  }
}

/**
 * Wrong `/referral/{code}` or `?ref=` on page → jump to defaultJumpUrl + ref=origin.
 *
 * @param {string} href
 * @param {{ jumpConfig?: object; dataPageTemplate?: object | string } | null | undefined} activeTemplate
 * @param {string} originInviteCode
 * @returns {string}
 */
export function resolveAsterReferralCorrectionTarget(
  href,
  activeTemplate,
  originInviteCode
) {
  if (
    typeof href !== 'string' ||
    !href.trim() ||
    typeof originInviteCode !== 'string' ||
    !originInviteCode.trim()
  ) {
    return href;
  }
  if (!isAsterDexUrl(href)) {
    return href;
  }

  const codeOnPage = extractInviteCodeFromUrl(href);
  if (!codeOnPage || codeOnPage === originInviteCode) {
    return href;
  }

  const defaultJumpUrl = getAsterDefaultJumpUrl(activeTemplate);
  if (!defaultJumpUrl) {
    return href;
  }

  const target = buildAsterReferralCorrectionTargetUrl(
    defaultJumpUrl,
    originInviteCode
  );
  return target || href;
}

/**
 * @param {string} href
 * @param {{ jumpConfig?: object; dataPageTemplate?: object | string } | null | undefined} activeTemplate
 * @param {string} originInviteCode
 * @returns {boolean}
 */
export function needsAsterReferralUrlCorrection(
  href,
  activeTemplate,
  originInviteCode
) {
  const target = resolveAsterReferralCorrectionTarget(
    href,
    activeTemplate,
    originInviteCode
  );
  return target !== href;
}

/**
 * @param {object} state
 */
export function resetAsterReferralUrlCorrection(state) {
  delete state.asterReferralLastCorrectedUrl;
}

/**
 * Redirect data-source tab when wallet / site navigates to another referral code.
 *
 * @param {object} state
 * @param {number | null | undefined} tabId
 * @param {string} [urlHint]
 */
export async function maybeCorrectAsterReferralUrl(state, tabId, urlHint) {
  if (!matches(state.activeTemplate) || tabId == null) {
    return;
  }
  if (state.phase === 'idle') {
    return;
  }

  let currentUrl = typeof urlHint === 'string' ? urlHint : '';
  if (!currentUrl) {
    try {
      const tab = await chrome.tabs.get(tabId);
      currentUrl = tab?.url ?? '';
    } catch {
      return;
    }
  }

  if (!currentUrl || !/^https?:/i.test(currentUrl)) {
    return;
  }

  const originInviteCode = getAsterOriginInviteCode(state.activeTemplate);
  if (!originInviteCode) {
    return;
  }

  const targetUrl = resolveAsterReferralCorrectionTarget(
    currentUrl,
    state.activeTemplate,
    originInviteCode
  );
  if (targetUrl === currentUrl) {
    return;
  }
  if (state.asterReferralLastCorrectedUrl === targetUrl) {
    return;
  }

  state.asterReferralLastCorrectedUrl = targetUrl;
  try {
    await chrome.tabs.update(tabId, { url: targetUrl });
  } catch (e) {
    console.warn('asterPnl: referral URL correction failed', e);
  }
}