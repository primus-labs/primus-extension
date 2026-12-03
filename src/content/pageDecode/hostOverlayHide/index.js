export {
  TEMPLATE_ID_ASTER_PNL,
  TEMPLATE_ID_HAILUO_CREATION,
  TEMPLATE_ID_DREAMINA,
  matchesHostOverlayHideTemplate,
} from './templateIds.js';
export {
  classNameMatchesSubstring,
  classListHaystackIncludesAll,
  DREAMINA_HOST_OVERLAY_CLASS_MARKERS,
  ASTER_INVITE_CODE_DIALOG_ARIA_LABEL,
  isAsterInviteCodeDialog,
  isAsterDsConnectDialog,
  isElementVisiblyPresent,
  hasVisibleHailuoFixedSection,
  hasVisibleDreaminaModalDiv,
  hasVisibleAsterConnectFlowModal,
  isHostOverlayVisiblyPresent,
} from './domDetect.js';
export { startHostOverlayHidePoll, stopHostOverlayHidePoll } from './poll.js';
