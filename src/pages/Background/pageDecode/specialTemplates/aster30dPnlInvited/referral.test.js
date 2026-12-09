import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  matches,
  TEMPLATE_ID,
  getAsterDefaultJumpUrl,
  resolveAsterReferralCorrectionTarget,
  buildAsterReferralCorrectionTargetUrl,
} from './index.js';

const TRADE_BASE =
  'https://www.asterdex.com/en/trade/pro/futures/BTCUSDT?ref=101ab1';

describe('Aster 30d PnL template', () => {
  it('matches template id', () => {
    assert.equal(matches({ attTemplateID: TEMPLATE_ID }), true);
    assert.equal(matches({ attTemplateID: 'other' }), false);
  });

  it('uses dataPageTemplate.baseUrl as default jump when jumpConfig missing', () => {
    const template = {
      dataPageTemplate: { baseUrl: TRADE_BASE },
    };
    assert.equal(getAsterDefaultJumpUrl(template), TRADE_BASE);
    const wrong = 'https://www.asterdex.com/en/referral/OTHER';
    const fixed = resolveAsterReferralCorrectionTarget(wrong, template, '101ab1');
    assert.equal(
      fixed,
      buildAsterReferralCorrectionTargetUrl(TRADE_BASE, '101ab1')
    );
  });
});