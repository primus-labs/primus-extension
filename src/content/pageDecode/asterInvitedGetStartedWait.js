import {
  matches,
  isAsterDexUrl,
  findGetStartedSubmitButton,
} from '@/pages/Background/pageDecode/specialTemplates/aster30dPnlInvited/index.js';

const POLL_MS = 400;
const MAX_ATTEMPTS = 150;

let pollTimeoutId = null;
let autoClicked = false;
let waitCompleted = false;
let lastAttestationKey = '';

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string; requestid?: string } | null | undefined} activeRequest
 * @returns {string}
 */
function attestationSessionKey(activeRequest) {
  const templateId =
    activeRequest?.attTemplateID ??
    activeRequest?.templateId ??
    activeRequest?.id ??
    '';
  const requestId = activeRequest?.requestid ?? '';
  return `${templateId}:${requestId}`;
}

function clearPollTimeout() {
  if (pollTimeoutId != null) {
    clearTimeout(pollTimeoutId);
    pollTimeoutId = null;
  }
}

export function stopAsterInvitedGetStartedWait() {
  clearPollTimeout();
}

export function resetAsterInvitedGetStartedWaitState() {
  waitCompleted = false;
  autoClicked = false;
  lastAttestationKey = '';
  stopAsterInvitedGetStartedWait();
}

function reportGetStartedClicked() {
  if (waitCompleted) return;
  waitCompleted = true;
  stopAsterInvitedGetStartedWait();
  try {
    console.log('[aster30dPnl]', 'contentGetStartedReported', {
      href: window.location.href,
    });
  } catch {
    /* ignore */
  }
  chrome.runtime.sendMessage({
    type: 'pageDecode',
    name: 'asterGetStartedClicked',
  });
}

/**
 * @param {HTMLButtonElement} button
 * @returns {boolean}
 */
function isButtonClickable(button) {
  if (!(button instanceof HTMLElement)) {
    return false;
  }
  if (button.disabled || button.getAttribute('aria-disabled') === 'true') {
    return false;
  }
  const rect = button.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return false;
  }
  return true;
}

/**
 * @param {HTMLButtonElement} button
 */
function clickGetStartedButton(button) {
  if (autoClicked) {
    return;
  }
  autoClicked = true;
  try {
    console.log('[aster30dPnl]', 'contentGetStartedAutoClick', {
      href: window.location.href,
    });
  } catch {
    /* ignore */
  }
  try {
    if (typeof button.focus === 'function') {
      button.focus();
    }
    button.click();
  } catch {
    autoClicked = false;
    return;
  }
  reportGetStartedClicked();
}

/**
 * Poll for Aster Get Started submit button and click it once.
 * @param {object | null | undefined} activeRequest
 */
export function startAsterInvitedGetStartedWait(activeRequest) {
  if (!matches(activeRequest)) {
    stopAsterInvitedGetStartedWait();
    return;
  }
  if (!isAsterDexUrl(window.location.href)) {
    stopAsterInvitedGetStartedWait();
    return;
  }
  if (activeRequest?.asterInvitedFlowCompleted) {
    stopAsterInvitedGetStartedWait();
    return;
  }

  const sessionKey = attestationSessionKey(activeRequest);
  if (sessionKey !== lastAttestationKey) {
    resetAsterInvitedGetStartedWaitState();
    lastAttestationKey = sessionKey;
  }

  if (waitCompleted || pollTimeoutId != null || autoClicked) {
    return;
  }

  let attempts = 0;

  const tick = () => {
    pollTimeoutId = null;
    if (waitCompleted || autoClicked || !matches(activeRequest)) {
      stopAsterInvitedGetStartedWait();
      return;
    }
    if (!isAsterDexUrl(window.location.href)) {
      stopAsterInvitedGetStartedWait();
      return;
    }

    const button = findGetStartedSubmitButton(document);
    if (button && isButtonClickable(button)) {
      clickGetStartedButton(button);
      return;
    }

    attempts += 1;
    if (attempts >= MAX_ATTEMPTS) {
      return;
    }
    pollTimeoutId = setTimeout(tick, POLL_MS);
  };

  tick();
}
