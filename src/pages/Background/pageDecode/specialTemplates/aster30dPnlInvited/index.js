import { matchesTemplateId } from '../templateIdUtils.js';
import {
  maybeCorrectAsterReferralUrl as maybeCorrectAsterReferralUrlCore,
  resetAsterReferralUrlCorrection,
} from '../asterDex/referralCorrection.js';

export {
  buildAsterReferralCorrectionTargetUrl,
  extractInviteCodeFromUrl,
  getAsterDefaultJumpUrl,
  getAsterOriginInviteCode,
  isAsterDexUrl,
  needsAsterReferralUrlCorrection,
  resolveAsterReferralCorrectionTarget,
} from '../asterDex/referralCorrection.js';

export {
  TEMPLATE_ID,
  displayName,
  PORTFOLIO_PRO_URL,
} from './constants.js';

export {
  findGetStartedSubmitButton,
  getAsterTemplateBaseUrlPageKey,
  isAsterGetStartedWatchPage,
  labelIncludesGetStarted,
  shouldAutoClickGetStarted,
  toAsterWatchPageKey,
} from './getStartedButton.js';

export {
  isAsterInvitedAwaitGetStarted,
  isAsterInvitedFlowCompleted,
  isAsterPortfolioProUrl,
  isAsterTradeSetupUrl,
  isAgentBindPost,
  isInvitedCheckPost,
  isSubAccountAllPost,
  isGetRegisterInfoGet,
  parseRegisterIsRecentlyRegistered,
  navigateDataSourceTabToPortfolioPro,
  notifyAsterInvitedFlowUiSync,
  notifyAsterInvitedGetStartedWait,
  onAsterAgentBindObserved,
  onAsterGetStartedClicked,
  onAsterInvitedCheckObserved,
  onAsterGetRegisterInfoObserved,
  parseInvitedCheckData,
  resetAsterInvitedFlow,
  shouldDeferAsterInvitedWebRequestReady,
  shouldTrackAsterInviteApis,
  tryCompleteAsterInvitedPortfolio,
  enforceAsterPortfolioProDestination,
  scheduleAsterPortfolioProEnforcement,
} from './invitedFlow.js';

import { TEMPLATE_ID } from './constants.js';

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @returns {boolean}
 */
export function matches(activeTemplate) {
  return matchesTemplateId(activeTemplate, TEMPLATE_ID);
}

export { resetAsterReferralUrlCorrection };

/**
 * @param {object} state
 * @param {number | null | undefined} tabId
 * @param {string} [urlHint]
 */
export async function maybeCorrectAsterReferralUrl(state, tabId, urlHint) {
  return maybeCorrectAsterReferralUrlCore(state, tabId, urlHint, matches);
}