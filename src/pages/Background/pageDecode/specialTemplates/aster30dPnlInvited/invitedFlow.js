/* global chrome */
import { sendMsgToTab } from '../../../utils/utils.js';
import {
  AGENT_BIND_PATH_RE,
  INVITED_CHECK_PATH_RE,
  PORTFOLIO_PRO_URL,
  SUB_ACCOUNT_ALL_PATH_RE,
  GET_REGISTER_INFO_PATH_RE,
  TRADE_SETUP_PATH_RE,
} from './constants.js';
import { matchesTemplateId } from '../templateIdUtils.js';
import { TEMPLATE_ID } from './constants.js';
import { logAster30dPnl, summarizeAsterInvitedFlow } from './debugLog.js';

function matches(activeTemplate) {
  return matchesTemplateId(activeTemplate, TEMPLATE_ID);
}

/** @typedef {'awaitGetStarted' | 'awaitInvitedCheck' | 'awaitRegisterInfo' | 'awaitAgentBind' | 'completed'} AsterInvitedPhase */

/**
 * @param {unknown} payload
 * @returns {boolean | undefined}
 */
export function parseInvitedCheckData(payload) {
  if (payload == null) {
    return undefined;
  }
  let parsed = payload;
  if (typeof payload === 'string') {
    try {
      parsed = JSON.parse(payload);
    } catch {
      return undefined;
    }
  }
  if (!parsed || typeof parsed !== 'object') {
    return undefined;
  }
  const data = parsed.data;
  if (data === true) {
    return true;
  }
  if (data === false) {
    return false;
  }
  return undefined;
}

export function isAsterTradeSetupUrl(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return false;
  }
  try {
    const parsed = new URL(href);
    if (!/(^|\.)asterdex\.com$/i.test(parsed.hostname)) {
      return false;
    }
    return TRADE_SETUP_PATH_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * @param {string} href
 * @returns {boolean}
 */
export function isAsterPortfolioProUrl(href) {
  if (typeof href !== 'string' || !href.trim()) {
    return false;
  }
  try {
    const parsed = new URL(href);
    const expected = new URL(PORTFOLIO_PRO_URL);
    if (parsed.origin !== expected.origin) {
      return false;
    }
    const path = parsed.pathname.replace(/\/$/, '') || '/';
    const expectedPath = expected.pathname.replace(/\/$/, '') || '/';
    return path === expectedPath || path.startsWith(`${expectedPath}/`);
  } catch {
    return false;
  }
}

/**
 * @param {string} method
 * @param {string} url
 * @returns {boolean}
 */
export function isInvitedCheckPost(method, url) {
  return (
    String(method || '').toUpperCase() === 'POST' &&
    INVITED_CHECK_PATH_RE.test(String(url || ''))
  );
}

/**
 * @param {string} method
 * @param {string} url
 * @returns {boolean}
 */
export function isAgentBindPost(method, url) {
  return (
    String(method || '').toUpperCase() === 'POST' &&
    AGENT_BIND_PATH_RE.test(String(url || ''))
  );
}

/**
 * @param {string} method
 * @param {string} url
 * @returns {boolean}
 */
export function isSubAccountAllPost(method, url) {
  return (
    String(method || '').toUpperCase() === 'POST' &&
    SUB_ACCOUNT_ALL_PATH_RE.test(String(url || ''))
  );
}

/**
 * @param {string} method
 * @param {string} url
 * @returns {boolean}
 */
export function isGetRegisterInfoGet(method, url) {
  return (
    String(method || '').toUpperCase() === 'GET' &&
    GET_REGISTER_INFO_PATH_RE.test(String(url || ''))
  );
}

/**
 * @param {unknown} payload
 * @returns {boolean | undefined}
 */
export function parseRegisterIsRecentlyRegistered(payload) {
  if (payload == null) {
    return undefined;
  }
  let parsed = payload;
  if (typeof payload === 'string') {
    try {
      parsed = JSON.parse(payload);
    } catch {
      return undefined;
    }
  }
  if (!parsed || typeof parsed !== 'object') {
    return undefined;
  }
  const data = parsed.data;
  if (!data || typeof data !== 'object') {
    return undefined;
  }
  const flag = data.isRecentlyRegistered;
  if (flag === true) {
    return true;
  }
  if (flag === false) {
    return false;
  }
  return undefined;
}

/**
 * @param {object} state
 * @returns {{ phase: AsterInvitedPhase }}
 */
function ensureFlow(state) {
  if (!state.asterInvitedFlow) {
    state.asterInvitedFlow = { phase: 'awaitGetStarted' };
  }
  return state.asterInvitedFlow;
}

/**
 * @param {object} state
 */
export function resetAsterInvitedFlow(state) {
  delete state.asterInvitedFlow;
}

/**
 * @param {object} state
 * @returns {boolean}
 */
export function isAsterInvitedFlowCompleted(state) {
  if (!matches(state?.activeTemplate)) {
    return true;
  }
  return ensureFlow(state).phase === 'completed';
}

/**
 * @param {object} state
 * @returns {boolean}
 */
export function shouldDeferAsterInvitedWebRequestReady(state) {
  if (!matches(state?.activeTemplate)) {
    return false;
  }
  return !isAsterInvitedFlowCompleted(state);
}

/**
 * @param {object} state
 * @returns {boolean}
 */
export function isAsterInvitedAwaitGetStarted(state) {
  if (!matches(state?.activeTemplate)) {
    return false;
  }
  return ensureFlow(state).phase === 'awaitGetStarted';
}

/**
 * @param {object} state
 * @returns {boolean}
 */
export function shouldTrackAsterInviteApis(state) {
  if (!matches(state?.activeTemplate) || isAsterInvitedFlowCompleted(state)) {
    return false;
  }
  const flow = ensureFlow(state);
  return flow.getStartedClicked === true;
}

/**
 * @param {number | null | undefined} tabId
 * @returns {Promise<void>}
 */
export async function navigateDataSourceTabToPortfolioPro(tabId) {
  if (tabId == null) {
    logAster30dPnl('navigatePortfolioProSkipped', { reason: 'missingTabId' });
    return;
  }
  try {
    logAster30dPnl('navigatePortfolioPro', { tabId, url: PORTFOLIO_PRO_URL });
    await chrome.tabs.update(tabId, { url: PORTFOLIO_PRO_URL });
  } catch (e) {
    logAster30dPnl('navigatePortfolioProFailed', {
      tabId,
      message: e?.message ?? String(e),
    });
  }
}

/**
 * @param {object} state
 */
function markFlowCompleted(state) {
  ensureFlow(state).phase = 'completed';
}

/**
 * @param {object} state
 * @param {() => Promise<void>} navigateFn
 */
async function completeInvitedFlowNavigate(state, navigateFn) {
  if (isAsterInvitedFlowCompleted(state)) {
    logAster30dPnl('completeFlowSkipped', {
      reason: 'alreadyCompleted',
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  logAster30dPnl('completeFlowStart', {
    flow: summarizeAsterInvitedFlow(state),
    tabId: state?.dataSourcePageTabId,
  });
  markFlowCompleted(state);
  await navigateFn();
  await notifyAsterInvitedFlowUiSync(state);
  await scheduleAsterPortfolioProEnforcement(state, state.dataSourcePageTabId);
  logAster30dPnl('completeFlowDone', {
    flow: summarizeAsterInvitedFlow(state),
  });
}

/**
 * After invite gates pass, keep the data-source tab on portfolio/pro even if the SPA
 * client-navigates back to trade/futures (e.g. post-login default route).
 *
 * @param {object} state
 * @param {number | null | undefined} tabId
 * @param {string} [urlHint]
 */
export async function enforceAsterPortfolioProDestination(
  state,
  tabId,
  urlHint
) {
  if (!matches(state?.activeTemplate) || tabId == null) {
    return;
  }
  if (!isAsterInvitedFlowCompleted(state)) {
    logAster30dPnl('enforcePortfolioSkipped', {
      reason: 'flowNotCompleted',
      urlHint,
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  if (typeof urlHint === 'string' && isAsterPortfolioProUrl(urlHint)) {
    return;
  }
  logAster30dPnl('enforcePortfolioRedirect', {
    tabId,
    fromUrl: urlHint,
    target: PORTFOLIO_PRO_URL,
  });
  await navigateDataSourceTabToPortfolioPro(tabId);
}

/**
 * @param {object} state
 * @param {number | null | undefined} tabId
 */
export async function scheduleAsterPortfolioProEnforcement(state, tabId) {
  if (tabId == null || !matches(state?.activeTemplate)) {
    return;
  }
  const delaysMs = [0, 400, 1000, 2500, 5000];
  for (const delayMs of delaysMs) {
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    if (!isAsterInvitedFlowCompleted(state)) {
      return;
    }
    try {
      const tab = await chrome.tabs.get(tabId);
      const tabUrl = tab?.url ?? '';
      if (isAsterPortfolioProUrl(tabUrl)) {
        logAster30dPnl('enforceScheduleOk', { tabId, tabUrl, delayMs });
        return;
      }
      logAster30dPnl('enforceScheduleRetry', { tabId, tabUrl, delayMs });
      await enforceAsterPortfolioProDestination(state, tabId, tabUrl);
    } catch {
      /* ignore */
    }
  }
}

/**
 * @param {object} state
 * @param {() => Promise<void>} navigateFn
 */
export async function tryCompleteAsterInvitedPortfolio(state, navigateFn) {
  if (!shouldTrackAsterInviteApis(state)) {
    logAster30dPnl('tryCompleteBlocked', {
      reason: 'notTrackingApis',
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  const flow = ensureFlow(state);
  if (flow.invitedCheckData === true) {
    await completeInvitedFlowNavigate(state, navigateFn);
    return;
  }
  if (flow.invitedCheckData === false) {
    if (flow.registerInfoResolved !== true) {
      logAster30dPnl('tryCompleteWaiting', {
        reason: 'registerInfoPending',
        flow: summarizeAsterInvitedFlow(state),
      });
      return;
    }
    if (flow.isRecentlyRegistered === false) {
      await completeInvitedFlowNavigate(state, navigateFn);
      return;
    }
    if (
      flow.isRecentlyRegistered === true &&
      flow.agentBindCompleted === true
    ) {
      await completeInvitedFlowNavigate(state, navigateFn);
      return;
    }
  }
  logAster30dPnl('tryCompleteWaiting', {
    reason: 'invitedRegisterOrBindPending',
    flow: summarizeAsterInvitedFlow(state),
  });
}

/**
 * @param {object} state
 * @param {() => Promise<void>} [navigateFn]
 */
export async function onAsterGetStartedClicked(state, navigateFn) {
  if (!matches(state?.activeTemplate)) {
    return;
  }
  const flow = ensureFlow(state);
  if (flow.phase === 'completed') {
    return;
  }
  flow.getStartedClicked = true;
  flow.phase = 'awaitInvitedCheck';
  logAster30dPnl('getStartedClicked', {
    flow: summarizeAsterInvitedFlow(state),
    tabId: state?.dataSourcePageTabId,
  });
  if (typeof navigateFn === 'function') {
    await tryCompleteAsterInvitedPortfolio(state, navigateFn);
  }
}

/**
 * @param {object} state
 * @param {{ url: string; method: string; captured?: { headers?: object; body?: unknown } }} ctx
 * @param {() => Promise<void>} navigateFn
 * @param {{ fetchRequestData?: (params: object) => Promise<{ data?: unknown }> }} [options]
 */
export async function onAsterInvitedCheckObserved(
  state,
  ctx,
  navigateFn,
  options = {}
) {
  if (!shouldTrackAsterInviteApis(state)) {
    logAster30dPnl('invitedCheckIgnored', {
      reason: 'notTrackingApis',
      url: ctx.url,
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  const flow = ensureFlow(state);
  if (flow.invitedCheckInFlight) {
    logAster30dPnl('invitedCheckSkipped', { reason: 'inFlight', url: ctx.url });
    return;
  }
  if (!isInvitedCheckPost(ctx.method, ctx.url)) {
    return;
  }
  const captured = ctx.captured ?? {};
  if (!captured.headers) {
    logAster30dPnl('invitedCheckSkipped', {
      reason: 'missingHeaders',
      url: ctx.url,
    });
    return;
  }
  const fetchRequestData = options.fetchRequestData;
  if (typeof fetchRequestData !== 'function') {
    logAster30dPnl('invitedCheckSkipped', {
      reason: 'missingReplayFn',
      url: ctx.url,
    });
    return;
  }

  flow.invitedCheckInFlight = true;
  logAster30dPnl('invitedCheckReplayStart', {
    url: ctx.url,
    hasBody: captured.body != null,
  });
  try {
    const fetched = await fetchRequestData({
      url: ctx.url,
      method: 'POST',
      header: captured.headers,
      body: captured.body,
    });
    const invited = parseInvitedCheckData(fetched?.data);
    logAster30dPnl('invitedCheckReplayDone', {
      url: ctx.url,
      parsedData: invited,
      rawDataPreview:
        fetched?.data != null
          ? JSON.stringify(fetched.data).slice(0, 200)
          : null,
    });
    if (invited === true) {
      flow.invitedCheckData = true;
      await tryCompleteAsterInvitedPortfolio(state, navigateFn);
      return;
    }
    if (invited === false) {
      flow.invitedCheckData = false;
      flow.phase = 'awaitRegisterInfo';
      logAster30dPnl('invitedCheckAwaitRegisterInfo', {
        flow: summarizeAsterInvitedFlow(state),
      });
      await adoptPendingRegisterInfo(state, navigateFn, options);
      return;
    }
    logAster30dPnl('invitedCheckUnparsed', {
      url: ctx.url,
      rawDataPreview:
        fetched?.data != null
          ? JSON.stringify(fetched.data).slice(0, 300)
          : null,
    });
  } finally {
    flow.invitedCheckInFlight = false;
  }
}

/**
 * @param {object} state
 * @param {{ url: string; method: string; captured?: { headers?: object; body?: unknown } }} ctx
 */
function stashPendingRegisterInfo(state, ctx) {
  const flow = ensureFlow(state);
  flow.registerInfoPendingCtx = {
    url: ctx.url,
    method: ctx.method,
    captured: ctx.captured ?? {},
  };
  logAster30dPnl('registerInfoPending', {
    url: ctx.url,
    hasHeaders: !!ctx.captured?.headers,
    flow: summarizeAsterInvitedFlow(state),
  });
}

/**
 * @param {object} state
 * @returns {{ url: string; method: string; captured?: { headers?: object } } | null}
 */
function takePendingRegisterInfoCtx(state) {
  const flow = ensureFlow(state);
  const pending = flow.registerInfoPendingCtx;
  delete flow.registerInfoPendingCtx;
  if (pending?.captured?.headers) {
    return pending;
  }
  const requestsMap = state?.requestsMap;
  if (!requestsMap || typeof requestsMap !== 'object') {
    return null;
  }
  let found = null;
  for (const entry of Object.values(requestsMap)) {
    if (!entry || !isGetRegisterInfoGet(entry.method, entry.url)) {
      continue;
    }
    if (!entry.headers) {
      continue;
    }
    found = {
      url: entry.url,
      method: entry.method,
      captured: { headers: entry.headers, body: entry.body },
    };
  }
  return found;
}

/**
 * @param {object} state
 * @param {() => Promise<void>} navigateFn
 * @param {{ fetchRequestData?: (params: object) => Promise<{ data?: unknown }> }} [options]
 */
async function adoptPendingRegisterInfo(state, navigateFn, options = {}) {
  const flow = ensureFlow(state);
  if (flow.registerInfoResolved || flow.invitedCheckData !== false) {
    return;
  }
  const pendingCtx = takePendingRegisterInfoCtx(state);
  if (!pendingCtx) {
    logAster30dPnl('registerInfoAdoptSkipped', {
      reason: 'noPendingCapture',
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  logAster30dPnl('registerInfoAdopted', {
    url: pendingCtx.url,
    flow: summarizeAsterInvitedFlow(state),
  });
  await onAsterGetRegisterInfoObserved(state, pendingCtx, navigateFn, options);
}

/**
 * @param {object} state
 * @param {{ url: string; method: string; captured?: { headers?: object; body?: unknown } }} ctx
 * @param {() => Promise<void>} navigateFn
 * @param {{ fetchRequestData?: (params: object) => Promise<{ data?: unknown }> }} [options]
 */
export async function onAsterGetRegisterInfoObserved(
  state,
  ctx,
  navigateFn,
  options = {}
) {
  if (!matches(state?.activeTemplate)) {
    return;
  }
  if (!isGetRegisterInfoGet(ctx.method, ctx.url)) {
    return;
  }
  const flow = ensureFlow(state);
  if (flow.registerInfoResolved || flow.registerInfoInFlight) {
    logAster30dPnl('registerInfoSkipped', {
      reason: flow.registerInfoResolved ? 'alreadyResolved' : 'inFlight',
      url: ctx.url,
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  const readyToReplay =
    shouldTrackAsterInviteApis(state) && flow.invitedCheckData === false;
  if (!readyToReplay) {
    stashPendingRegisterInfo(state, ctx);
    return;
  }
  const captured = ctx.captured ?? {};
  if (!captured.headers) {
    logAster30dPnl('registerInfoSkipped', {
      reason: 'missingHeaders',
      url: ctx.url,
    });
    return;
  }
  const fetchRequestData = options.fetchRequestData;
  if (typeof fetchRequestData !== 'function') {
    return;
  }

  flow.registerInfoInFlight = true;
  logAster30dPnl('registerInfoReplayStart', { url: ctx.url });
  try {
    const fetched = await fetchRequestData({
      url: ctx.url,
      method: 'GET',
      header: captured.headers,
    });
    const isRecentlyRegistered = parseRegisterIsRecentlyRegistered(
      fetched?.data
    );
    logAster30dPnl('registerInfoReplayDone', {
      url: ctx.url,
      isRecentlyRegistered,
      rawDataPreview:
        fetched?.data != null
          ? JSON.stringify(fetched.data).slice(0, 200)
          : null,
    });
    if (isRecentlyRegistered === undefined) {
      logAster30dPnl('registerInfoUnparsed', { url: ctx.url });
      return;
    }
    flow.registerInfoResolved = true;
    flow.isRecentlyRegistered = isRecentlyRegistered;
    if (isRecentlyRegistered === true) {
      flow.phase = 'awaitAgentBind';
      logAster30dPnl('registerInfoAwaitBind', {
        flow: summarizeAsterInvitedFlow(state),
      });
      await adoptPendingAgentBind(state, navigateFn, options);
      return;
    }
    await tryCompleteAsterInvitedPortfolio(state, navigateFn);
  } finally {
    flow.registerInfoInFlight = false;
  }
}

/**
 * @param {object} state
 * @param {{ url: string; method: string; captured?: { headers?: object; body?: unknown } }} ctx
 * @param {() => Promise<void>} navigateFn
 * @param {{ fetchRequestData?: (params: object) => Promise<{ data?: unknown }> }} [options]
 */
/**
 * @param {object} state
 * @param {{ url: string; method: string; captured?: { headers?: object; body?: unknown } }} ctx
 */
function stashPendingAgentBind(state, ctx) {
  const flow = ensureFlow(state);
  flow.agentBindPendingCtx = {
    url: ctx.url,
    method: ctx.method,
    captured: ctx.captured ?? {},
  };
  logAster30dPnl('agentBindPending', {
    url: ctx.url,
    hasHeaders: !!ctx.captured?.headers,
    flow: summarizeAsterInvitedFlow(state),
  });
}

/**
 * @param {object} state
 * @returns {{ url: string; method: string; captured?: { headers?: object; body?: unknown } } | null}
 */
function takePendingAgentBindCtx(state) {
  const flow = ensureFlow(state);
  const pending = flow.agentBindPendingCtx;
  delete flow.agentBindPendingCtx;
  if (pending?.captured?.headers) {
    return pending;
  }
  const requestsMap = state?.requestsMap;
  if (!requestsMap || typeof requestsMap !== 'object') {
    return null;
  }
  let found = null;
  for (const entry of Object.values(requestsMap)) {
    if (!entry || !isAgentBindPost(entry.method, entry.url)) {
      continue;
    }
    if (!entry.headers) {
      continue;
    }
    found = {
      url: entry.url,
      method: entry.method,
      captured: { headers: entry.headers, body: entry.body },
    };
  }
  return found;
}

/**
 * @param {object} state
 * @param {() => Promise<void>} navigateFn
 * @param {{ fetchRequestData?: (params: object) => Promise<{ data?: unknown }> }} [options]
 */
async function adoptPendingAgentBind(state, navigateFn, options = {}) {
  const flow = ensureFlow(state);
  if (
    flow.agentBindCompleted ||
    flow.phase !== 'awaitAgentBind' ||
    flow.isRecentlyRegistered !== true
  ) {
    return;
  }
  const pendingCtx = takePendingAgentBindCtx(state);
  if (!pendingCtx) {
    logAster30dPnl('agentBindAdoptSkipped', {
      reason: 'noPendingCapture',
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  logAster30dPnl('agentBindAdopted', {
    url: pendingCtx.url,
    flow: summarizeAsterInvitedFlow(state),
  });
  await onAsterAgentBindObserved(state, pendingCtx, navigateFn, options);
}

/**
 * @param {object} state
 * @param {{ url: string; method: string; captured?: { headers?: object; body?: unknown } }} ctx
 * @param {() => Promise<void>} navigateFn
 * @param {{ fetchRequestData?: (params: object) => Promise<{ data?: unknown }> }} [options]
 */
export async function onAsterAgentBindObserved(
  state,
  ctx,
  navigateFn,
  options = {}
) {
  if (!matches(state?.activeTemplate)) {
    return;
  }
  if (!isAgentBindPost(ctx.method, ctx.url)) {
    return;
  }
  const flow = ensureFlow(state);
  if (flow.agentBindCompleted) {
    return;
  }
  if (flow.agentBindInFlight) {
    logAster30dPnl('agentBindSkipped', {
      reason: 'inFlight',
      url: ctx.url,
      flow: summarizeAsterInvitedFlow(state),
    });
    return;
  }
  const readyToReplay =
    shouldTrackAsterInviteApis(state) &&
    flow.phase === 'awaitAgentBind' &&
    flow.isRecentlyRegistered === true;
  if (!readyToReplay) {
    stashPendingAgentBind(state, ctx);
    return;
  }
  const captured = ctx.captured ?? {};
  if (!captured.headers) {
    logAster30dPnl('agentBindSkipped', {
      reason: 'missingHeaders',
      url: ctx.url,
    });
    return;
  }
  const fetchRequestData = options.fetchRequestData;
  if (typeof fetchRequestData !== 'function') {
    logAster30dPnl('agentBindSkipped', {
      reason: 'missingReplayFn',
      url: ctx.url,
    });
    return;
  }

  flow.agentBindInFlight = true;
  logAster30dPnl('agentBindReplayStart', { url: ctx.url });
  try {
    await fetchRequestData({
      url: ctx.url,
      method: 'POST',
      header: captured.headers,
      body: captured.body,
    });
    flow.agentBindCompleted = true;
    logAster30dPnl('agentBindReplayDone', {
      flow: summarizeAsterInvitedFlow(state),
    });
    await tryCompleteAsterInvitedPortfolio(state, navigateFn);
  } finally {
    flow.agentBindInFlight = false;
  }
}

/**
 * @param {object} state
 * @param {Record<string, unknown>} payload
 */
async function sendAsterInvitedWaitMsg(state, payload) {
  const tabId = state?.dataSourcePageTabId;
  if (tabId == null) {
    return;
  }
  await sendMsgToTab(tabId, {
    type: 'pageDecode',
    name: 'asterInvitedGetStartedWait',
    ...payload,
  });
}

/**
 * @param {object} state
 */
export async function notifyAsterInvitedFlowUiSync(state) {
  if (!matches(state?.activeTemplate)) {
    return;
  }
  await sendAsterInvitedWaitMsg(state, {
    asterInvitedAwaitGetStarted: isAsterInvitedAwaitGetStarted(state),
    asterInvitedFlowCompleted: isAsterInvitedFlowCompleted(state),
  });
}

/**
 * @param {object} state
 */
export async function notifyAsterInvitedGetStartedWait(state) {
  if (!matches(state?.activeTemplate)) {
    return;
  }
  if (isAsterInvitedFlowCompleted(state)) {
    return;
  }
  await notifyAsterInvitedFlowUiSync(state);
}