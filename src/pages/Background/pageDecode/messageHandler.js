/* global chrome, console, clearTimeout, setTimeout */
/**
 * Page decode message router: dispatches init, initCompleted, start, close, cancel, end, interceptionFail, timeout.
 */
import { PADOSERVERURL } from '@/config/envConstants';
import { padoExtensionVersion } from '@/config/constants';
import { getPageDecodeState, PAGE_DECODE_PHASES } from './state';
import {
  setupWebRequestListener,
  removeWebRequestListener,
  checkWebRequestIsReady,
  beginPageDecodeAttestation,
} from './requestInterceptor';
import { shouldInjectPageDecodeOnTabUpdate } from './pageDecodeInject.js';
import { openDataSourceTabAssignIdThenNavigate } from './openDataSourceTab.js';
import { injectPageDecodeIntoTab } from './injectPageDecodeScript.js';
import {
  sendMsgToDataSourcePage,
  handlerForSdk,
  handleTargetDataMissing,
  handleDataSourcePageDialogTimeout,
} from './sdkBridge';
import { safeStorageGet } from '@/utils/safeStorage';
import { safeJsonParse } from '@/utils/utils';
import {
  applyAmazonSiteJumpToIfNeeded,
  isAmazonAccountManageTemplate,
} from './specialTemplates/amazon';
import { applyAdditionParamsJumpUrlToJumpTo } from './additionParamsJumpUrl';
import { initJumpConfigState } from './jumpConfigRedirect';
import {
  startDiscordAccountClick,
  stopDiscordAccountClick,
  isFirstConfiguredRequestCaptured,
} from './specialTemplates/discordInvite/index.js';
import {
  matches as matchesHyperliquidPnlTemplate,
  reloadDataSourceTabAfterOpen,
  shouldSkipInitialReloadForJumpTo,
  navigateDataSourceTabToPortfolio,
  isHyperliquidJoinAwaitReferralClick,
  onHyperliquidJoinReferralClicked,
  maybeCorrectHyperliquidJoinReferralUrl,
  notifyHyperliquidJoinEarlyReferralBind,
  isHyperliquidJoinPageUrl,
  isHyperliquidTradePageUrl,
} from './specialTemplates/specialTemplatePnlHyperliquid.js';
import {
  matches as matchesAsterPnlTemplate,
  maybeCorrectAsterReferralUrl as maybeCorrectAsterPnlReferralUrl,
} from './specialTemplates/asterDex/index.js';
import {
  matches as matchesAster30dPnlTemplate,
  maybeCorrectAsterReferralUrl as maybeCorrectAster30dReferralUrl,
  isAsterInvitedAwaitGetStarted,
  isAsterInvitedFlowCompleted,
  notifyAsterInvitedGetStartedWait,
  onAsterGetStartedClicked,
  enforceAsterPortfolioProDestination,
  navigateDataSourceTabToPortfolioPro,
} from './specialTemplates/aster30dPnlInvited/index.js';
import {
  matches as matchesPolymarketPnlTemplate,
  onPolymarketLoginFormSeen,
  isPolymarketFormProbeActive,
  getPolymarketFormProbeMs,
  getPolymarketGateUiPayload,
} from './specialTemplates/specialTemplatePnlPolymarket.js';
import { notifyPageDecodeReadyUi } from './pageDecodeReadyUiNotify.js';
import {
  matches as matchesGoogleEmailTemplate,
  logGoogleEmail,
  summarizeGoogleEmailCapture,
} from './specialTemplates/specialTemplateGoogleEmail.js';
import {
  finalizeWebRequestReady,
  notifyPolymarketGateUiSync,
} from './requestInterceptor.js';
import { resolveNoteV2MapFromConfigParsed } from '@/utils/attestationProcessNoteV2';
import { getSdkAttestationSession } from '../padoZKAttestationJSSDK/sessionStorage.js';
import { closeSdkDataSourceTabWithoutCancel } from './closeDataSourceTab.js';

const RESULT_CLOSE_DELAY_MS = {
  success: 3000,
  warn: 5000,
};

function buildUiResultSnapshot(state, requestParams = {}) {
  const result = requestParams?.result === 'success' ? 'success' : 'warn';
  return {
    result,
    failReason: requestParams?.failReason,
    closeAt: Date.now() + RESULT_CLOSE_DELAY_MS[result],
    requestid:
      state.formatAlgorithmParams?.requestid ||
      state.activeTemplate?.requestid ||
      null,
    tabId: state.dataSourcePageTabId,
  };
}

function getReplayableUiResultSnapshot(state) {
  const snapshot = state.uiResultSnapshot;
  if (!snapshot) return null;
  if (
    snapshot.tabId != null &&
    state.dataSourcePageTabId != null &&
    snapshot.tabId !== state.dataSourcePageTabId
  ) {
    return null;
  }
  const requestid =
    state.formatAlgorithmParams?.requestid ||
    state.activeTemplate?.requestid ||
    null;
  if (snapshot.requestid && requestid && snapshot.requestid !== requestid) {
    return null;
  }
  return snapshot;
}

function handleEnd(request) {
  const pageDecodeState = getPageDecodeState();
  const { state } = pageDecodeState;
  if (state.dataSourcePageTabId) {
    const uiResultSnapshot = buildUiResultSnapshot(state, request.params);
    state.uiResultSnapshot = uiResultSnapshot;
    sendMsgToDataSourcePage({
      ...request,
      params: {
        ...request.params,
        closeAt: uiResultSnapshot.closeAt,
      },
    });
    removeWebRequestListener();
  }
}

async function handleClose(params, processAlgorithmReq) {
  const pageDecodeState = getPageDecodeState();
  const { state } = pageDecodeState;
  const requestId = params?.requestId || state.activeTemplate?.requestid;
  console.log('pageDecode-close');
  const deleteTabId = params?.tabId ?? state.dataSourcePageTabId;
  const isCurrentSessionTabClose =
    deleteTabId != null && deleteTabId === state.dataSourcePageTabId;
  console.log('pageDecode-close-tabId', params?.tabId, state.dataSourcePageTabId);
  if (deleteTabId) {
    if (isCurrentSessionTabClose) {
      state.skipCancelOnNextDataSourceTabRemoved = true;
    }
    try {
      await chrome.tabs.remove(deleteTabId);
    } catch (e) {
      if (isCurrentSessionTabClose) {
        state.skipCancelOnNextDataSourceTabRemoved = false;
      }
      console.log('chrome.tabs.remove error:', e);
    }
  }

  // Ignore stale countdown-driven close from a previous attestation session.
  if (!isCurrentSessionTabClose) {
    return;
  }

  console.log('pageDecode-close-currExtentionId', state.currExtentionId);
  try {
    if (state.currExtentionId) {
      await chrome.tabs.update(state.currExtentionId, { active: true });
    }
  } catch (error) {
    console.log('chrome.tabs.update error:', error);
  }
  removeWebRequestListener();
  stopDiscordAccountClick(state.dataSourcePageTabId);
  pageDecodeState.reset();
  await handlerForSdk(processAlgorithmReq, 'cancel', requestId);
}

export async function pageDecodeMsgListener(
  request,
  sender,
  sendResponse,
  hasGetTwitterScreenName,
  processAlgorithmReq
) {
  let responded = false;
  const respond = (payload) => {
    if (responded) return;
    responded = true;
    try {
      if (typeof sendResponse === 'function') {
        sendResponse(payload);
      }
    } catch (_e) {
      // Channel already closed or invalid
    }
  };

  const { name, params } = request;
  const pageDecodeState = getPageDecodeState();
  const { state } = pageDecodeState;

  console.log('pageDecodeMsgListener');

  try {
  if (name === 'init') {
    stopDiscordAccountClick(state.dataSourcePageTabId);
    pageDecodeState.reset();
    state.activeTemplate = params || {};
    state.phase = PAGE_DECODE_PHASES.CAPTURING;
    state.skipCancelOnNextDataSourceTabRemoved = false;
  }

  if (state.activeTemplate?.dataSource) {
    if (name === 'init') {
      const { configMap } = await safeStorageGet(['configMap']);
      const configMapParsed = configMap ? safeJsonParse(configMap) : null;
      state.ATTESTATION_PROCESS_NOTE_V2 =
        resolveNoteV2MapFromConfigParsed(configMapParsed);
      if (configMapParsed) {
        const PRE_ATTEST_PROMOTStr = configMapParsed?.PRE_ATTEST_PROMOT_V2;
        if (PRE_ATTEST_PROMOTStr) {
          const parsed = safeJsonParse(PRE_ATTEST_PROMOTStr);
          if (parsed) state.PRE_ATTEST_PROMOT_V2 = parsed;
        }
      }

      state.operationType = request.operation;
      const currentWindowTabs = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      state.currExtentionId = currentWindowTabs[0]?.id;

      await applyAmazonSiteJumpToIfNeeded(
        state.activeTemplate,
        state.currExtentionId
      );

      if (!isAmazonAccountManageTemplate(state.activeTemplate)) {
        applyAdditionParamsJumpUrlToJumpTo(state.activeTemplate);
      }

      initJumpConfigState(state.activeTemplate.jumpConfig ?? null);

      removeWebRequestListener();
      state.dataSourcePageTabId = null;
      setupWebRequestListener();

      await openDataSourceTabAssignIdThenNavigate(
        state.activeTemplate.jumpTo,
        (tabId) => {
          state.dataSourcePageTabId = tabId;
        },
        chrome.tabs
      );
      if (matchesHyperliquidPnlTemplate(state.activeTemplate)) {
        await maybeCorrectHyperliquidJoinReferralUrl(
          state,
          state.dataSourcePageTabId
        );
      }
      if (matchesAsterPnlTemplate(state.activeTemplate)) {
        await maybeCorrectAsterPnlReferralUrl(
          state,
          state.dataSourcePageTabId
        );
      }
      if (matchesAster30dPnlTemplate(state.activeTemplate)) {
        await maybeCorrectAster30dReferralUrl(
          state,
          state.dataSourcePageTabId
        );
      }
      if (
        matchesHyperliquidPnlTemplate(state.activeTemplate) &&
        !shouldSkipInitialReloadForJumpTo(state.activeTemplate.jumpTo)
      ) {
        await reloadDataSourceTabAfterOpen(state.dataSourcePageTabId);
      }
      startDiscordAccountClick(
        state.dataSourcePageTabId,
        state.activeTemplate
      );
      console.log('pageDecode dataSourcePageTabId:', state.dataSourcePageTabId);
      if (matchesGoogleEmailTemplate(state.activeTemplate)) {
        logGoogleEmail('init:dataSourceTabOpened', {
          dataSourcePageTabId: state.dataSourcePageTabId,
          jumpTo: state.activeTemplate?.jumpTo,
          phase: state.phase,
        });
      }

      const injectFn = (options = {}) =>
        injectPageDecodeIntoTab(state.dataSourcePageTabId, options);

      state.tabUpdatedListener = (tabId, changeInfo) => {
        if (tabId !== state.dataSourcePageTabId) {
          return;
        }
        if (
          changeInfo.url &&
          matchesHyperliquidPnlTemplate(state.activeTemplate)
        ) {
          if (
            isHyperliquidTradePageUrl(changeInfo.url) &&
            isHyperliquidJoinAwaitReferralClick(state)
          ) {
            void onHyperliquidJoinReferralClicked(state, () =>
              navigateDataSourceTabToPortfolio(state.dataSourcePageTabId)
            ).catch((e) => {
              console.warn(
                'hyperliquidPnl: trade fallback navigation failed',
                e
              );
            });
          }
          maybeCorrectHyperliquidJoinReferralUrl(
            state,
            tabId,
            changeInfo.url
          ).catch((e) => {
            console.warn('hyperliquidPnl: join URL correction on update', e);
          });
        }
        if (
          changeInfo.url &&
          matchesAsterPnlTemplate(state.activeTemplate)
        ) {
          maybeCorrectAsterPnlReferralUrl(state, tabId, changeInfo.url).catch(
            (e) => {
              console.warn('asterPnl: referral URL correction on update', e);
            }
          );
        }
        if (
          changeInfo.url &&
          matchesAster30dPnlTemplate(state.activeTemplate)
        ) {
          void enforceAsterPortfolioProDestination(
            state,
            tabId,
            changeInfo.url
          ).catch((e) => {
            console.warn('aster30dPnl: portfolio/pro enforcement failed', e);
          });
          maybeCorrectAster30dReferralUrl(state, tabId, changeInfo.url).catch(
            (e) => {
              console.warn('aster30dPnl: referral URL correction on update', e);
            }
          );
        }
        if (!shouldInjectPageDecodeOnTabUpdate(changeInfo)) {
          return;
        }
        if (state.injectDebounceTimer) {
          clearTimeout(state.injectDebounceTimer);
        }
        state.injectDebounceTimer = setTimeout(async () => {
          await injectFn();
          if (
            matchesHyperliquidPnlTemplate(state.activeTemplate) &&
            isHyperliquidJoinPageUrl(state.activeTemplate.jumpTo ?? '')
          ) {
            await notifyHyperliquidJoinEarlyReferralBind(state);
          }
          if (matchesAster30dPnlTemplate(state.activeTemplate)) {
            await notifyAsterInvitedGetStartedWait(state);
          }
          if (state.phase !== PAGE_DECODE_PHASES.ATTESTING) {
            await checkWebRequestIsReady();
          }
        }, 300);
      };
      chrome.tabs.onUpdated.addListener(state.tabUpdatedListener);

      const initializedRequestId = state.activeTemplate?.requestid;
      state.tabRemovedListener = async (tabId) => {
        if (tabId === state.dataSourcePageTabId) {
          stopDiscordAccountClick(tabId);
          const skipCancel = state.skipCancelOnNextDataSourceTabRemoved;
          state.skipCancelOnNextDataSourceTabRemoved = false;
          state.dataSourcePageTabId = null;
          removeWebRequestListener();
          if (!skipCancel) {
            chrome.runtime.sendMessage({ type: 'pageDecode', name: 'stop' });
            await handlerForSdk(
              processAlgorithmReq,
              'cancel',
              initializedRequestId
            );
          }
          pageDecodeState.reset();
        }
      };
      chrome.tabs.onRemoved.addListener(state.tabRemovedListener);

      await injectFn({ force: true });
      if (
        matchesHyperliquidPnlTemplate(state.activeTemplate) &&
        isHyperliquidJoinPageUrl(state.activeTemplate.jumpTo ?? '')
      ) {
        await notifyHyperliquidJoinEarlyReferralBind(state);
      }
      if (matchesAster30dPnlTemplate(state.activeTemplate)) {
        await notifyAsterInvitedGetStartedWait(state);
      }
    }

    if (name === 'initCompleted') {
      console.log('content_scripts-bg-decode receive:initCompleted');
      if (sender?.tab?.id !== state.dataSourcePageTabId) {
        respond({ name: 'stale' });
        return;
      }
      state.contentReady = true;
      const uiResultSnapshot = getReplayableUiResultSnapshot(state);
      if (uiResultSnapshot && Date.now() >= uiResultSnapshot.closeAt) {
        await closeSdkDataSourceTabWithoutCancel();
        respond({ name: 'expired' });
        return;
      }
      await checkWebRequestIsReady();
      if (matchesGoogleEmailTemplate(state.activeTemplate)) {
        const ds = state.activeTemplate?.datasourceTemplate;
        logGoogleEmail('initCompleted:append', {
          dataSourcePageTabId: state.dataSourcePageTabId,
          isReady: state.isReadyRequest,
          phase: state.phase,
          readyNotified: state.readyNotified,
          pageDecodeReadyUiNotified: state.pageDecodeReadyUiNotified,
          captureSummary: summarizeGoogleEmailCapture(
            ds?.requests || [],
            state.requestsMap
          ),
        });
      }
      respond({
        name: 'append',
        params: {
          ...state.activeTemplate,
          PADOSERVERURL,
          padoExtensionVersion,
          PRE_ATTEST_PROMOT_V2: state.PRE_ATTEST_PROMOT_V2,
          ATTESTATION_PROCESS_NOTE_V2: state.ATTESTATION_PROCESS_NOTE_V2,
          tabId: state.dataSourcePageTabId,
          pageDecodePhase: state.phase,
          resultSnapshot: uiResultSnapshot,
        },
        dataSourcePageTabId: state.dataSourcePageTabId,
        isReady: state.isReadyRequest,
        phase: state.phase,
        operation: state.operationType,
        resultSnapshot: uiResultSnapshot,
        firstTemplateRequestCaptured: isFirstConfiguredRequestCaptured(state),
        ...getPolymarketGateUiPayload(state),
        polymarketFormProbeActive: isPolymarketFormProbeActive(state),
        polymarketFormProbeStartedAt: matchesPolymarketPnlTemplate(
          state.activeTemplate
        )
          ? state.polymarketProfileGate?.formProbeStartedAt ?? null
          : null,
        polymarketFormProbeDurationMs: matchesPolymarketPnlTemplate(
          state.activeTemplate
        )
          ? state.polymarketProfileGate?.formProbeDurationMs ??
            getPolymarketFormProbeMs(state.activeTemplate)
          : null,
        hyperliquidJoinAwaitReferralClick: matchesHyperliquidPnlTemplate(
          state.activeTemplate
        )
          ? isHyperliquidJoinAwaitReferralClick(state)
          : false,
        hyperliquidJoinEarlyReferralBind:
          matchesHyperliquidPnlTemplate(state.activeTemplate) &&
          isHyperliquidJoinPageUrl(state.activeTemplate.jumpTo ?? ''),
        asterInvitedAwaitGetStarted: matchesAster30dPnlTemplate(
          state.activeTemplate
        )
          ? isAsterInvitedAwaitGetStarted(state)
          : false,
        asterInvitedFlowCompleted: matchesAster30dPnlTemplate(
          state.activeTemplate
        )
          ? isAsterInvitedFlowCompleted(state)
          : false,
      });
      if (state.isReadyRequest && !state.pageDecodeReadyUiNotified) {
        void notifyPageDecodeReadyUi(state);
      }
    }

    if (name === 'polymarketLoginFormSeen') {
      await onPolymarketLoginFormSeen(state, finalizeWebRequestReady);
      await notifyPolymarketGateUiSync(state);
      respond({ ok: true, ...getPolymarketGateUiPayload(state) });
      return;
    }

    if (name === 'hyperliquidJoinReferralClicked') {
      await onHyperliquidJoinReferralClicked(state, () =>
        navigateDataSourceTabToPortfolio(state.dataSourcePageTabId)
      );
      respond({ ok: true });
      return;
    }

    if (name === 'asterGetStartedClicked') {
      await onAsterGetStartedClicked(state, () =>
        navigateDataSourceTabToPortfolioPro(state.dataSourcePageTabId)
      );
      respond({ ok: true, flowPhase: state.asterInvitedFlow?.phase });
      return;
    }

    if (name === 'start') {
      await beginPageDecodeAttestation(state);
    }

    if (name === 'close' || name === 'cancel') {
      await handleClose(params, processAlgorithmReq);
    }
    if (name === 'end') {
      handleEnd(request);
    }
    if (name === 'interceptionFail') {
      const session = await getSdkAttestationSession();
      const requestId = params?.requestId || state.activeTemplate?.requestid;
      await handleTargetDataMissing(
        session?.sdkVersion
          ? { requestId }
          : {
              requestId,
              skipRemoveActiveRequestAttestation: true,
            }
      );
    }
    if (name === 'dataSourcePageDialogTimeout') {
      await handleDataSourcePageDialogTimeout(
        processAlgorithmReq,
        params?.requestId || state.activeTemplate?.requestid
      );
    }
  } else {
    if (name === 'close' || name === 'cancel') {
      await handleClose(params, processAlgorithmReq);
    }
    if (name === 'interceptionFail') {
      const session = await getSdkAttestationSession();
      const requestId = params?.requestId || state.activeTemplate?.requestid;
      await handleTargetDataMissing(
        session?.sdkVersion
          ? { requestId }
          : {
              requestId,
              skipRemoveActiveRequestAttestation: true,
            }
      );
    }
    if (name === 'dataSourcePageDialogTimeout') {
      await handleDataSourcePageDialogTimeout(
        processAlgorithmReq,
        params?.requestId || state.activeTemplate?.requestid
      );
    }
    if (name === 'end') {
      handleEnd(request);
    }
  }

  } finally {
    if (!responded) respond({ ok: true });
  }
}
