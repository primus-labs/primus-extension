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
