import {
  matches,
  isAsterDexUrl,
  findGetStartedSubmitButton,
  getAsterTemplateBaseUrlPageKey,
  isAsterGetStartedWatchPage,
  shouldAutoClickGetStarted,
  toAsterWatchPageKey,
} from '@/pages/Background/pageDecode/specialTemplates/aster30dPnlInvited/index.js';
import { hasVisibleAsterConnectFlowModal } from './hostOverlayHide/domDetect.js';

const POLL_MS = 400;
const CLICK_COOLDOWN_MS = 800;
const MAX_WATCH_MS = 180000;

let pollTimeoutId = null;
let mutationObserver = null;
let watchStartedAt = 0;
let lastClickAt = 0;
let ignoreMutationsUntil = 0;
let pageUpdatedSinceClick = false;
let reportedGetStarted = false;
let landingPageKey = '';
let lastSeenHref = '';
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

function isOnWatchPage(activeRequest) {
  return isAsterGetStartedWatchPage(
    window.location.href,
    activeRequest,
    landingPageKey
  );
}

function isOnTemplateBaseUrl(activeRequest) {
  const baseKey = getAsterTemplateBaseUrlPageKey(activeRequest);
  return !!baseKey && toAsterWatchPageKey(window.location.href) === baseKey;
}

function clearPollTimeout() {
  if (pollTimeoutId != null) {
    clearTimeout(pollTimeoutId);
    pollTimeoutId = null;
  }
}

function disconnectMutationObserver() {
  if (mutationObserver) {
    mutationObserver.disconnect();
    mutationObserver = null;
  }
}

export function stopAsterInvitedGetStartedWait() {
  clearPollTimeout();
  disconnectMutationObserver();
}

export function resetAsterInvitedGetStartedWaitState() {
  reportedGetStarted = false;
  pageUpdatedSinceClick = false;
  lastClickAt = 0;
  ignoreMutationsUntil = 0;
  watchStartedAt = 0;
  landingPageKey = '';
  lastSeenHref = '';
  lastAttestationKey = '';
  stopAsterInvitedGetStartedWait();
}

function reportGetStartedClicked() {
  if (reportedGetStarted) {
    return;
  }
  reportedGetStarted = true;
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
 * @param {'initial' | 'pageUpdate' | 'backToBaseUrl'} reason
 */
function clickGetStartedButton(button, reason) {
  const now = Date.now();
  if (now - lastClickAt < CLICK_COOLDOWN_MS) {
    return false;
  }
  try {
    console.log('[aster30dPnl]', 'contentGetStartedAutoClick', {
      reason,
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
    return false;
  }
  lastClickAt = now;
  ignoreMutationsUntil = now + CLICK_COOLDOWN_MS;
  pageUpdatedSinceClick = false;
  reportGetStartedClicked();
  return true;
}

function notePageUpdated() {
  if (Date.now() < ignoreMutationsUntil) {
    return;
  }
  pageUpdatedSinceClick = true;
}

function ensureMutationObserver() {
  if (mutationObserver || typeof MutationObserver !== 'function') {
    return;
  }
  const root = document.documentElement || document.body;
  if (!root) {
    return;
  }
  mutationObserver = new MutationObserver(() => {
    notePageUpdated();
  });
  mutationObserver.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

/**
 * Click Get Started on first paint, on every later page update without a host
 * dialog, and again after referral correction lands on template baseUrl.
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

  if (!landingPageKey) {
    landingPageKey = toAsterWatchPageKey(window.location.href);
  }
  if (!isOnWatchPage(activeRequest)) {
    stopAsterInvitedGetStartedWait();
    return;
  }
  if (pollTimeoutId != null) {
    return;
  }

  if (!watchStartedAt) {
    watchStartedAt = Date.now();
  }
  if (!lastSeenHref) {
    lastSeenHref = window.location.href;
  }
  ensureMutationObserver();

  const tick = () => {
    pollTimeoutId = null;
    if (!matches(activeRequest) || activeRequest?.asterInvitedFlowCompleted) {
      stopAsterInvitedGetStartedWait();
      return;
    }
    if (!isAsterDexUrl(window.location.href) || !isOnWatchPage(activeRequest)) {
      stopAsterInvitedGetStartedWait();
      return;
    }
    if (Date.now() - watchStartedAt >= MAX_WATCH_MS) {
      stopAsterInvitedGetStartedWait();
      return;
    }

    const href = window.location.href;
    const hrefChanged = href !== lastSeenHref;
    if (hrefChanged) {
      lastSeenHref = href;
      pageUpdatedSinceClick = true;
    }
    const returnedToBaseUrl =
      hrefChanged && isOnTemplateBaseUrl(activeRequest);

    const button = findGetStartedSubmitButton(document);
    const isFirstClick = lastClickAt === 0;
    const hasVisibleHostDialog = hasVisibleAsterConnectFlowModal(document);
    if (
      shouldAutoClickGetStarted({
        isFirstClick,
        pageUpdatedSinceClick,
        returnedToBaseUrl,
        stillOnLandingPage: true,
        hasVisibleHostDialog,
        hasClickableButton: !!(button && isButtonClickable(button)),
      })
    ) {
      const reason = isFirstClick
        ? 'initial'
        : returnedToBaseUrl
          ? 'backToBaseUrl'
          : 'pageUpdate';
      clickGetStartedButton(button, reason);
    }

    pollTimeoutId = setTimeout(tick, POLL_MS);
  };

  tick();
}
