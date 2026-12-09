import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATE_ID } from './constants.js';
import {
  parseInvitedCheckData,
  parseRegisterIsRecentlyRegistered,
  isInvitedCheckPost,
  isAgentBindPost,
  isSubAccountAllPost,
  isGetRegisterInfoGet,
  isAsterTradeSetupUrl,
  isAsterPortfolioProUrl,
  onAsterGetStartedClicked,
  onAsterInvitedCheckObserved,
  onAsterGetRegisterInfoObserved,
  onAsterAgentBindObserved,
  resetAsterInvitedFlow,
  isAsterInvitedFlowCompleted,
  shouldDeferAsterInvitedWebRequestReady,
  tryCompleteAsterInvitedPortfolio,
  enforceAsterPortfolioProDestination,
} from './invitedFlow.js';

if (!globalThis.chrome) {
  globalThis.chrome = {
    tabs: {
      async update() {},
      async get() {
        return { url: '' };
      },
    },
  };
}

const ACTIVE = { attTemplateID: TEMPLATE_ID };
const INVITED_URL =
  'https://www.asterdex.com/bapi/futures/v1/private/future/ae/invited/check';
const BIND_URL =
  'https://www.asterdex.com/bapi/futures/v1/private/future/ae/agentCode/bind';
const SUB_ACCOUNT_URL =
  'https://www.asterdex.com/bapi/futures/v1/public/future/subAccount/all';
const REGISTER_INFO_URL =
  'https://www.asterdex.com/bapi/futures/v3/private/future/account-info/get-register-info';

const navigateNoop = async () => {};

describe('Aster invited API matchers', () => {
  it('matches invited/check POST', () => {
    assert.equal(isInvitedCheckPost('POST', INVITED_URL), true);
  });

  it('matches subAccount/all POST', () => {
    assert.equal(isSubAccountAllPost('POST', SUB_ACCOUNT_URL), true);
  });

  it('matches get-register-info GET', () => {
    assert.equal(isGetRegisterInfoGet('GET', REGISTER_INFO_URL), true);
    assert.equal(isGetRegisterInfoGet('POST', REGISTER_INFO_URL), false);
  });
});

describe('parseRegisterIsRecentlyRegistered', () => {
  it('reads data.isRecentlyRegistered', () => {
    assert.equal(
      parseRegisterIsRecentlyRegistered({ data: { isRecentlyRegistered: true } }),
      true
    );
    assert.equal(
      parseRegisterIsRecentlyRegistered({ data: { isRecentlyRegistered: false } }),
      false
    );
  });
});

describe('tryCompleteAsterInvitedPortfolio gate', () => {
  it('completes when invited true without subAccount', async () => {
    const state = { activeTemplate: ACTIVE };
    await onAsterGetStartedClicked(state, navigateNoop);
    state.asterInvitedFlow.invitedCheckData = true;
    let navigated = false;
    await tryCompleteAsterInvitedPortfolio(state, async () => {
      navigated = true;
    });
    assert.equal(navigated, true);
    assert.equal(isAsterInvitedFlowCompleted(state), true);
  });
});

describe('enforceAsterPortfolioProDestination', () => {
  it('redirects when completed but tab is on futures trade', async () => {
    const state = { activeTemplate: ACTIVE, dataSourcePageTabId: 1 };
    await onAsterGetStartedClicked(state, navigateNoop);
    state.asterInvitedFlow.phase = 'completed';
    const tabUrls = [];
    chrome.tabs.update = async (_tabId, details) => {
      tabUrls.push(details.url);
    };
    await enforceAsterPortfolioProDestination(
      state,
      1,
      'https://www.asterdex.com/en/trade/pro/futures/BTCUSDT'
    );
    assert.ok(tabUrls.some((url) => String(url).includes('/en/portfolio/pro')));
  });
});

describe('invited flow phase machine', () => {
  it('defers web request ready until completed', async () => {
    const state = { activeTemplate: ACTIVE };
    assert.equal(shouldDeferAsterInvitedWebRequestReady(state), true);
    await onAsterGetStartedClicked(state, navigateNoop);
    assert.equal(state.asterInvitedFlow.phase, 'awaitInvitedCheck');
  });

  it('navigates when invited true without subAccount', async () => {
    const state = { activeTemplate: ACTIVE, dataSourcePageTabId: 1 };
    await onAsterGetStartedClicked(state, navigateNoop);
    let navigated = false;
    await onAsterInvitedCheckObserved(
      state,
      {
        url: INVITED_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' } },
      },
      async () => {
        navigated = true;
      },
      {
        async fetchRequestData() {
          return { data: { data: true } };
        },
      }
    );
    assert.equal(navigated, true);
    assert.equal(isAsterInvitedFlowCompleted(state), true);
  });

  it('invited false + isRecentlyRegistered false completes without bind', async () => {
    const state = { activeTemplate: ACTIVE, dataSourcePageTabId: 1 };
    resetAsterInvitedFlow(state);
    await onAsterGetStartedClicked(state, navigateNoop);
    await onAsterInvitedCheckObserved(
      state,
      {
        url: INVITED_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' } },
      },
      navigateNoop,
      {
        async fetchRequestData() {
          return { data: { data: false } };
        },
      }
    );
    assert.equal(state.asterInvitedFlow.phase, 'awaitRegisterInfo');
    let navigated = false;
    await onAsterGetRegisterInfoObserved(
      state,
      {
        url: REGISTER_INFO_URL,
        method: 'GET',
        captured: { headers: { cookie: 'x' } },
      },
      async () => {
        navigated = true;
      },
      {
        async fetchRequestData() {
          return { data: { data: { isRecentlyRegistered: false } } };
        },
      }
    );
    assert.equal(navigated, true);
    assert.equal(isAsterInvitedFlowCompleted(state), true);
  });

  it('invited false + isRecentlyRegistered true requires bind', async () => {
    const state = { activeTemplate: ACTIVE, dataSourcePageTabId: 1 };
    resetAsterInvitedFlow(state);
    await onAsterGetStartedClicked(state, navigateNoop);
    await onAsterInvitedCheckObserved(
      state,
      {
        url: INVITED_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' } },
      },
      navigateNoop,
      {
        async fetchRequestData() {
          return { data: { data: false } };
        },
      }
    );
    await onAsterGetRegisterInfoObserved(
      state,
      {
        url: REGISTER_INFO_URL,
        method: 'GET',
        captured: { headers: { cookie: 'x' } },
      },
      navigateNoop,
      {
        async fetchRequestData() {
          return { data: { data: { isRecentlyRegistered: true } } };
        },
      }
    );
    assert.equal(state.asterInvitedFlow.phase, 'awaitAgentBind');
    let navigated = false;
    await onAsterAgentBindObserved(
      state,
      {
        url: BIND_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' } },
      },
      async () => {
        navigated = true;
      },
      {
        async fetchRequestData() {
          return { data: { success: true } };
        },
      }
    );
    assert.equal(navigated, true);
    assert.equal(isAsterInvitedFlowCompleted(state), true);
  });

  it('adopts get-register-info captured before invited replay finishes', async () => {
    const state = { activeTemplate: ACTIVE, dataSourcePageTabId: 1 };
    resetAsterInvitedFlow(state);
    await onAsterGetStartedClicked(state, navigateNoop);

    let resolveInvited;
    const invitedFetch = new Promise((resolve) => {
      resolveInvited = resolve;
    });
    let navigated = false;
    const fetchOpts = {
      async fetchRequestData({ url }) {
        if (String(url).includes('invited/check')) {
          return invitedFetch;
        }
        return { data: { data: { isRecentlyRegistered: false } } };
      },
    };
    const navigateFn = async () => {
      navigated = true;
    };
    const invitedP = onAsterInvitedCheckObserved(
      state,
      {
        url: INVITED_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' } },
      },
      navigateFn,
      fetchOpts
    );

    await onAsterGetRegisterInfoObserved(
      state,
      {
        url: REGISTER_INFO_URL,
        method: 'GET',
        captured: { headers: { cookie: 'x' } },
      },
      navigateFn,
      fetchOpts
    );
    assert.equal(state.asterInvitedFlow.registerInfoPendingCtx != null, true);
    assert.equal(isAsterInvitedFlowCompleted(state), false);

    resolveInvited({ data: { data: false } });
    await invitedP;
    assert.equal(navigated, true);
    assert.equal(isAsterInvitedFlowCompleted(state), true);
    assert.equal(state.asterInvitedFlow.isRecentlyRegistered, false);
  });

  it('adopts bind captured before awaitAgentBind and navigates', async () => {
    const state = { activeTemplate: ACTIVE, dataSourcePageTabId: 1 };
    resetAsterInvitedFlow(state);
    await onAsterGetStartedClicked(state, navigateNoop);
    let navigated = false;
    const fetchOpts = {
      async fetchRequestData({ url }) {
        if (String(url).includes('invited/check')) {
          return { data: { data: false } };
        }
        if (String(url).includes('get-register-info')) {
          return { data: { data: { isRecentlyRegistered: true } } };
        }
        return { data: { success: true } };
      },
    };
    const navigateFn = async () => {
      navigated = true;
    };
    await onAsterInvitedCheckObserved(
      state,
      {
        url: INVITED_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' } },
      },
      navigateFn,
      fetchOpts
    );
    await onAsterAgentBindObserved(
      state,
      {
        url: BIND_URL,
        method: 'POST',
        captured: { headers: { cookie: 'x' }, body: { agentCode: 'x' } },
      },
      navigateFn,
      fetchOpts
    );
    assert.equal(state.asterInvitedFlow.agentBindPendingCtx != null, true);
    assert.equal(isAsterInvitedFlowCompleted(state), false);

    await onAsterGetRegisterInfoObserved(
      state,
      {
        url: REGISTER_INFO_URL,
        method: 'GET',
        captured: { headers: { cookie: 'x' } },
      },
      navigateFn,
      fetchOpts
    );
    assert.equal(navigated, true);
    assert.equal(isAsterInvitedFlowCompleted(state), true);
    assert.equal(state.asterInvitedFlow.agentBindCompleted, true);
  });
});