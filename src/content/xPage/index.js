const pageMsgType = 'xPage';

const OLD_CONFIRM = "[data-testid='confirmationSheetConfirm']";
const OLD_CANCEL = "[data-testid='confirmationSheetCancel']";
const NEW_FOOTER = '[data-slot="xds-modal-footer"]';
const NEW_BUTTON = 'button[data-slot="xds-button"]';

function getCurrentXEventContext() {
  const url = new URL(window.location.href);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const intent = url.searchParams.get('_intent');
  const pathParts = pathname.split('/').filter(Boolean);

  const isFollow =
    pathname === '/intent/follow' || intent === 'follow';
  if (isFollow) {
    const screenName =
      url.searchParams.get('screen_name') ||
      (pathParts[0] && pathParts[0] !== 'intent' ? pathParts[0] : null);
    return {
      eventName: 'follow',
      searchParamKey: 'screen_name',
      specificParamValue: screenName,
    };
  }

  const statusMatch = pathname.match(/\/status\/(\d+)/);
  const isRepost =
    pathname === '/intent/retweet' ||
    intent === 'retweet' ||
    intent === 'repost';
  if (isRepost) {
    const tweetId =
      url.searchParams.get('tweet_id') || (statusMatch ? statusMatch[1] : null);
    return {
      eventName: 'repost',
      searchParamKey: 'tweet_id',
      specificParamValue: tweetId,
    };
  }

  return null;
}

function sendXPageResult(result) {
  const context = getCurrentXEventContext();
  if (!context || !context.specificParamValue) {
    return;
  }
  const { eventName, searchParamKey, specificParamValue } = context;
  chrome.runtime.sendMessage({
    type: pageMsgType,
    name: eventName,
    params: {
      [searchParamKey]: specificParamValue,
      result,
    },
  });
}

function resolveClickAction(event) {
  const node =
    event.target instanceof Element
      ? event.target
      : event.target && event.target.parentElement;
  if (!node) {
    return null;
  }

  if (node.closest(OLD_CONFIRM)) {
    return 'confirm';
  }
  if (node.closest(OLD_CANCEL)) {
    return 'cancel';
  }

  const footer = node.closest(NEW_FOOTER);
  if (!footer) {
    return null;
  }
  const button = node.closest(NEW_BUTTON);
  if (!button || !footer.contains(button)) {
    return null;
  }

  const buttons = Array.from(footer.querySelectorAll(NEW_BUTTON));
  const index = buttons.indexOf(button);
  const className = button.getAttribute('class') || '';

  if (className.includes('bg-btn-primary') || index === 0) {
    return 'confirm';
  }
  if (className.includes('bg-btn-secondary') || index === 1) {
    return 'cancel';
  }
  return null;
}

document.addEventListener(
  'click',
  (event) => {
    if (!getCurrentXEventContext()) {
      return;
    }
    const action = resolveClickAction(event);
    if (action === 'confirm') {
      sendXPageResult(true);
    } else if (action === 'cancel') {
      sendXPageResult(false);
    }
  },
  true
);