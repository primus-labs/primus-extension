import { matchesTemplateId } from '../templateIdUtils.js';
import {
  buildAsterReferralCorrectionTargetUrl,
  collectAsterTemplateConfiguredUrls,
  extractInviteCodeFromUrl,
  getAsterDefaultJumpUrl,
  getAsterOriginInviteCode,
  isAsterDexUrl,
  maybeCorrectAsterReferralUrl as maybeCorrectAsterReferralUrlCore,
  needsAsterReferralUrlCorrection,
  resetAsterReferralUrlCorrection,
  resolveAsterReferralCorrectionTarget,
} from './referralCorrection.js';

export const TEMPLATE_ID = '5e8cae78-f9db-4c29-a30c-5dca92cedf53';
export const displayName = 'Aster PnL';

export {
  buildAsterReferralCorrectionTargetUrl,
  collectAsterTemplateConfiguredUrls,
  extractInviteCodeFromUrl,
  getAsterDefaultJumpUrl,
  getAsterOriginInviteCode,
  isAsterDexUrl,
  needsAsterReferralUrlCorrection,
  resetAsterReferralUrlCorrection,
  resolveAsterReferralCorrectionTarget,
};

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @returns {boolean}
 */
export function matches(activeTemplate) {
  return matchesTemplateId(activeTemplate, TEMPLATE_ID);
}

/**
 * @param {object} state
 * @param {number | null | undefined} tabId
 * @param {string} [urlHint]
 */
export async function maybeCorrectAsterReferralUrl(state, tabId, urlHint) {
  return maybeCorrectAsterReferralUrlCore(state, tabId, urlHint, matches);
}
