import {
  getAsterDefaultJumpUrl,
  parseAsterDataPageTemplate,
} from '../asterDex/referralCorrection.js';

/**
 * @param {string | null | undefined} text
 * @returns {boolean}
 */
export function labelIncludesGetStarted(text) {
  return /\bget\s+started\b/i.test(String(text ?? ''));
}

/**
 * @param {Element | null | undefined} button
 * @returns {boolean}
 */
function buttonHasGetStartedSpan(button) {
  if (!button || typeof button.querySelectorAll !== 'function') {
    return false;
  }
  const spans = button.querySelectorAll('span');
  for (const span of spans) {
    if (labelIncludesGetStarted(span.textContent)) {
      return true;
    }
  }
  return false;
}

/**
 * Submit button that contains a span labeled "Get Started".
 *
 * @param {ParentNode | Document} root
 * @returns {HTMLButtonElement | null}
 */
export function findGetStartedSubmitButton(root) {
  if (!root || typeof root.querySelectorAll !== 'function') {
    return null;
  }
  const buttons = root.querySelectorAll('button[type="submit"]');
  for (const button of buttons) {
    if (buttonHasGetStartedSpan(button)) {
      return button;
    }
  }
  return null;
}

/**
 * Origin + pathname, ignoring query/hash so ref= correction stays on the same page.
 *
 * @param {string | null | undefined} href
 * @returns {string}
 */
export function toAsterWatchPageKey(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return '';
  }
  try {
    const parsed = new URL(href);
    const path = parsed.pathname.replace(/\/$/, '') || '/';
    return `${parsed.origin}${path}`;
  } catch {
    return String(href);
  }
}

/**
 * @param {{ dataPageTemplate?: object | string; jumpConfig?: object } | null | undefined} template
 * @returns {string}
 */
export function getAsterTemplateBaseUrlPageKey(template) {
  const dataPage = parseAsterDataPageTemplate(template);
  const baseUrl = typeof dataPage?.baseUrl === 'string' ? dataPage.baseUrl : '';
  if (baseUrl.trim()) {
    return toAsterWatchPageKey(baseUrl);
  }
  return toAsterWatchPageKey(getAsterDefaultJumpUrl(template));
}

/**
 * @param {string} href
 * @param {{ dataPageTemplate?: object | string; jumpConfig?: object } | null | undefined} template
 * @param {string} [landingPageKey]
 * @returns {boolean}
 */
export function isAsterGetStartedWatchPage(href, template, landingPageKey) {
  const current = toAsterWatchPageKey(href);
  if (!current) {
    return false;
  }
  if (landingPageKey && current === landingPageKey) {
    return true;
  }
  const baseKey = getAsterTemplateBaseUrlPageKey(template);
  return !!baseKey && current === baseKey;
}

/**
 * First click; every later page update; or returning to template baseUrl — if no host dialog.
 *
 * @param {{
 *   isFirstClick?: boolean;
 *   pageUpdatedSinceClick?: boolean;
 *   returnedToBaseUrl?: boolean;
 *   stillOnLandingPage?: boolean;
 *   hasVisibleHostDialog?: boolean;
 *   hasClickableButton?: boolean;
 * }} input
 * @returns {boolean}
 */
export function shouldAutoClickGetStarted(input) {
  if (!input?.stillOnLandingPage || !input?.hasClickableButton) {
    return false;
  }
  if (input.isFirstClick) {
    return true;
  }
  if (input.hasVisibleHostDialog === true) {
    return false;
  }
  return (
    input.pageUpdatedSinceClick === true || input.returnedToBaseUrl === true
  );
}
