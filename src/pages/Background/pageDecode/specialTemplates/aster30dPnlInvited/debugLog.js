/* global console */

const PREFIX = '[aster30dPnl]';

/**
 * @param {string} event
 * @param {Record<string, unknown>} [details]
 */
export function logAster30dPnl(event, details = {}) {
  try {
    console.log(PREFIX, event, details);
  } catch {
    /* ignore */
  }
}

/**
 * @param {object | null | undefined} state
 * @returns {Record<string, unknown>}
 */
export function summarizeAsterInvitedFlow(state) {
  const flow = state?.asterInvitedFlow;
  if (!flow) {
    return { phase: 'none' };
  }
  return {
    phase: flow.phase,
    getStartedClicked: flow.getStartedClicked === true,
    invitedCheckData: flow.invitedCheckData,
    registerInfoResolved: flow.registerInfoResolved === true,
    registerInfoPending: !!flow.registerInfoPendingCtx,
    isRecentlyRegistered: flow.isRecentlyRegistered,
    agentBindCompleted: flow.agentBindCompleted === true,
    agentBindPending: !!flow.agentBindPendingCtx,
    invitedCheckInFlight: !!flow.invitedCheckInFlight,
    registerInfoInFlight: !!flow.registerInfoInFlight,
    agentBindInFlight: !!flow.agentBindInFlight,
  };
}