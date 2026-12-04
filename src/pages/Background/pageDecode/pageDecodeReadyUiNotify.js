/**
 * Push isReady to the data-source tab when content may miss webRequestIsReady (reload / late inject).
 */
/* global console, setTimeout, clearTimeout, Promise */
import { sendMsgToDataSourcePage } from './sdkBridge.js';
import { PAGE_DECODE_PHASES } from './state.js';
import {
  matches as matchesGoogleEmailTemplate,
  logGoogleEmail,
} from './specialTemplates/specialTemplateGoogleEmail.js';

const UI_SYNC_NOTIFY_ATTEMPTS = 8;
const UI_SYNC_NOTIFY_DELAY_MS = 250;

/** Backoff between long-running UI sync retries (~30s total). */
const READY_UI_SYNC_BACKOFF_MS = [500, 1000, 2000, 4000, 4000, 4000, 4000, 4000, 4000, 4000];

/**
 * @param {{ isReadyRequest?: boolean; phase?: string; dataSourcePageTabId?: number | null }} state
 */
function shouldNotifyReadyUi(state) {
  if (!state) {
    return false;
  }
  if (state.isReadyRequest) {
    return true;
  }
  return (
    state.phase === PAGE_DECODE_PHASES.READY ||
    state.phase === PAGE_DECODE_PHASES.ATTESTING
  );
}

/**
 * @param {{ pageDecodeReadyUiNotified?: boolean; phase?: string; dataSourcePageTabId?: number | null; isReadyRequest?: boolean }} state
 */
function shouldContinueReadyUiSyncRetry(state) {
  if (!state?.dataSourcePageTabId) {
    return false;
  }
  if (state.pageDecodeReadyUiNotified) {
    return false;
  }
  if (state.phase === PAGE_DECODE_PHASES.IDLE) {
    return false;
  }
  return shouldNotifyReadyUi(state);
}

/**
 * @param {{ pageDecodeReadyUiRetryTimer?: ReturnType<typeof setTimeout> | null; pageDecodeReadyUiRetryLoopActive?: boolean }} state
 */
export function clearPageDecodeReadyUiRetry(state) {
  if (!state) {
    return;
  }
  if (state.pageDecodeReadyUiRetryTimer != null) {
    clearTimeout(state.pageDecodeReadyUiRetryTimer);
    state.pageDecodeReadyUiRetryTimer = null;
  }
  state.pageDecodeReadyUiRetryLoopActive = false;
}

/**
 * Non-blocking backoff resend of pageDecodeReadyUiSync while attestation is active and content has not acked.
 * @param {import('./state.js').PageDecodeState['state']} state
 */
export function schedulePageDecodeReadyUiRetry(state) {
  if (!state) {
    return;
  }
  if (state.pageDecodeReadyUiNotified) {
    return;
  }
  if (state.pageDecodeReadyUiRetryLoopActive) {
    return;
  }
  if (!shouldContinueReadyUiSyncRetry(state)) {
    return;
  }

  state.pageDecodeReadyUiRetryLoopActive = true;
  let backoffIndex = 0;

  const runStep = async () => {
    state.pageDecodeReadyUiRetryTimer = null;
    if (!shouldContinueReadyUiSyncRetry(state)) {
      clearPageDecodeReadyUiRetry(state);
      return;
    }

    const ok = await notifyPageDecodeReadyUi(state, { force: true });
    if (ok || !shouldContinueReadyUiSyncRetry(state)) {
      clearPageDecodeReadyUiRetry(state);
      return;
    }

    if (backoffIndex >= READY_UI_SYNC_BACKOFF_MS.length) {
      clearPageDecodeReadyUiRetry(state);
      return;
    }

    const delay = READY_UI_SYNC_BACKOFF_MS[backoffIndex];
    backoffIndex += 1;
    state.pageDecodeReadyUiRetryTimer = setTimeout(() => {
      void runStep();
    }, delay);
  };

  const firstDelay = READY_UI_SYNC_BACKOFF_MS[0];
  backoffIndex = 1;
  state.pageDecodeReadyUiRetryTimer = setTimeout(() => {
    void runStep();
  }, firstDelay);
}

/**
 * @param {{ isReadyRequest?: boolean; phase?: string; pageDecodeReadyUiNotified?: boolean }} state
 * @param {{ force?: boolean }} [options]
 * @returns {Promise<boolean>}
 */
export async function notifyPageDecodeReadyUi(state, options = {}) {
  if (!shouldNotifyReadyUi(state)) {
    return false;
  }
  if (state.pageDecodeReadyUiNotified && !options.force) {
    return true;
  }

  const msg = {
    type: 'pageDecode',
    name: 'pageDecodeReadyUiSync',
    isReady: true,
    phase: state.phase,
  };
  const googleDebug = matchesGoogleEmailTemplate(state?.activeTemplate);
  for (let attempt = 0; attempt < UI_SYNC_NOTIFY_ATTEMPTS; attempt++) {
    const ok = await sendMsgToDataSourcePage(msg);
    if (ok) {
      state.pageDecodeReadyUiNotified = true;
      clearPageDecodeReadyUiRetry(state);
      if (googleDebug) {
        logGoogleEmail('notifyPageDecodeReadyUi:ok', { attempt });
      }
      return true;
    }
    if (googleDebug) {
      logGoogleEmail('notifyPageDecodeReadyUi:retry', {
        attempt,
        dataSourcePageTabId: state.dataSourcePageTabId,
      });
    }
    if (attempt < UI_SYNC_NOTIFY_ATTEMPTS - 1) {
      await new Promise((r) => setTimeout(r, UI_SYNC_NOTIFY_DELAY_MS));
    }
  }
  console.warn('[pageDecode] pageDecodeReadyUiSync notify failed');
  if (googleDebug) {
    logGoogleEmail('notifyPageDecodeReadyUi:failed', {
      attempts: UI_SYNC_NOTIFY_ATTEMPTS,
      dataSourcePageTabId: state.dataSourcePageTabId,
    });
  }
  return false;
}