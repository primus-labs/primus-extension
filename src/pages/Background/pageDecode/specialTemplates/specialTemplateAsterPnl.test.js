import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { JSON_PATH_EVALUATION_KEY } from '../../padoZKAttestationJSSDK/buildAggregateSubcondition.js';
import {
  matches,
  TEMPLATE_ID,
  getAsterOriginInviteCode,
  resolveAsterReferralCorrectionTarget,
  needsAsterReferralUrlCorrection,
  extractInviteCodeFromUrl,
  buildAsterReferralCorrectionTargetUrl,
} from './specialTemplateAsterPnl.js';
import { tryPatchFormatResponseJsonPathsForTemplate } from './templateJsonPathHooks.js';

const CHART_URL =
  'https://www.asterdex.com/bapi/futures/v1/private/campaign/portfolio/overview/v2/line/chart';
const ORIGIN_BASE =
  'https://www.asterdex.com/en/referral/ROA2Rb';
const DEFAULT_JUMP = 'https://www.asterdex.com/en/futures/BTCUSDT';
const JUMP_CONFIG = { defaultJumpUrl: DEFAULT_JUMP };

describe('Aster PnL template', () => {
  it('matches template id', () => {
    assert.equal(matches({ attTemplateID: TEMPLATE_ID }), true);
    assert.equal(matches({ attTemplateID: 'other' }), false);
  });

  it('patches algorithm response field from replay when truncateUnreachable is set', () => {
    const formatResponse = [
      {
        conditions: {
          subconditions: [
            {
              type: 'FIELD_REVEAL',
              op: 'REVEAL_STRING',
              field: '$.data[0].pnl',
              [JSON_PATH_EVALUATION_KEY]: { truncateUnreachable: true },
            },
          ],
        },
      },
    ];
    const requestsMap = {
      req1: {
        templateRequestUrl: CHART_URL,
        isTarget: 1,
        responseData: { data: [] },
      },
    };
    const activeTemplate = {
      attTemplateID: TEMPLATE_ID,
      datasourceTemplate: {
        requests: [{ url: CHART_URL }],
      },
    };
    tryPatchFormatResponseJsonPathsForTemplate(
      formatResponse,
      activeTemplate,
      requestsMap
    );
    assert.equal(formatResponse[0].conditions.subconditions[0].field, '$.data');
  });

  it('extracts originInviteCode from baseUrl path', () => {
    assert.equal(
      getAsterOriginInviteCode({
        dataPageTemplate: { baseUrl: ORIGIN_BASE },
      }),
      'ROA2Rb'
    );
    assert.equal(
      extractInviteCodeFromUrl('https://www.asterdex.com/en?ref=ROA2Rb'),
      'ROA2Rb'
    );
  });

  it('builds defaultJumpUrl with ref query', () => {
    assert.equal(
      buildAsterReferralCorrectionTargetUrl(DEFAULT_JUMP, 'ROA2Rb'),
      'https://www.asterdex.com/en/futures/BTCUSDT?ref=ROA2Rb'
    );
  });

  it('redirects wrong path referral to defaultJumpUrl + ref', () => {
    const wrong =
      'https://www.asterdex.com/en/referral/OTHERCODE/portfolio';
    const template = { jumpConfig: JUMP_CONFIG };
    const fixed = resolveAsterReferralCorrectionTarget(wrong, template, 'ROA2Rb');
    assert.equal(fixed, 'https://www.asterdex.com/en/futures/BTCUSDT?ref=ROA2Rb');
    assert.equal(needsAsterReferralUrlCorrection(wrong, template, 'ROA2Rb'), true);
    assert.equal(
      needsAsterReferralUrlCorrection(
        'https://www.asterdex.com/en/referral/ROA2Rb',
        template,
        'ROA2Rb'
      ),
      false
    );
  });

  it('redirects wrong ?ref= to defaultJumpUrl + ref', () => {
    const wrong = 'https://www.asterdex.com/en/trade?ref=WRONG&refSource=wallet';
    const template = { jumpConfig: JUMP_CONFIG };
    const fixed = resolveAsterReferralCorrectionTarget(wrong, template, 'ROA2Rb');
    assert.equal(fixed, 'https://www.asterdex.com/en/futures/BTCUSDT?ref=ROA2Rb');
  });

  it('does not redirect when jumpConfig.defaultJumpUrl missing', () => {
    const wrong = 'https://www.asterdex.com/en/referral/OTHER';
    assert.equal(
      resolveAsterReferralCorrectionTarget(wrong, {}, 'ROA2Rb'),
      wrong
    );
  });

  it('prefers dataPageTemplate.baseUrl over jumpTo for origin code', () => {
    assert.equal(
      getAsterOriginInviteCode({
        jumpTo: 'https://www.asterdex.com/en?ref=FROM_JUMP',
        dataPageTemplate: { baseUrl: ORIGIN_BASE },
      }),
      'ROA2Rb'
    );
  });
});