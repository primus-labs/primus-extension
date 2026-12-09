export const TEMPLATE_ID = '8fdce361-34ee-4e95-94dc-6fd939c7a84c';
export const displayName = 'Aster 30d PnL with invitedCode';

export const PORTFOLIO_PRO_URL = 'https://www.asterdex.com/en/portfolio/pro';

/** POST …/private/future/ae/invited/check… */
export const INVITED_CHECK_PATH_RE =
  /\/bapi\/futures\/v1\/private\/future\/ae\/invited\/check/i;

/** POST …/private/future/ae/agentCode/bind… */
export const AGENT_BIND_PATH_RE =
  /\/bapi\/futures\/v1\/private\/future\/ae\/agentCode\/bind/i;

/** POST …/public/future/subAccount/all */
export const SUB_ACCOUNT_ALL_PATH_RE =
  /\/bapi\/futures\/v1\/public\/future\/subAccount\/all/i;

/** GET …/account-info/get-register-info */
export const GET_REGISTER_INFO_PATH_RE =
  /\/bapi\/futures\/v3\/private\/future\/account-info\/get-register-info/i;

/** Trade landing before portfolio (hide Data Verification modal). */
export const TRADE_SETUP_PATH_RE = /\/en\/trade\/pro\//i;