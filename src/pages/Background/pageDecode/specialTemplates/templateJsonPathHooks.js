import * as asterPnl from './asterDex/index.js';
import * as aster30dPnl from './aster30dPnlInvited/index.js';
import * as cursorDashboard from './specialTemplateCursorDashboard.js';
import {
  getJsonPathEvaluationOptionsForTemplate as getPnlJsonPathOptions,
  tryPatchFormatResponseForEmptyArrayJsonPathTruncate,
} from './pageDecodePnlHooks.js';
import { patchCursorDashboardFormatResponse } from './cursorDashboard/patchCursorDashboardFormatResponse.js';
import { patchFormatResponseJsonPathsForTemplateFieldTruncate } from '../jsonPathEvaluation/patchTemplateFieldTruncate.js';

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @returns {boolean}
 */
function shouldPatchFormatResponseJsonPathsForTemplateFieldTruncate(
  activeTemplate
) {
  return (
    cursorDashboard.matches(activeTemplate) ||
    asterPnl.matches(activeTemplate) ||
    aster30dPnl.matches(activeTemplate)
  );
}

/** @typedef {{ truncateAtEmptyArray?: boolean; truncateUnreachable?: boolean }} JsonPathEvaluationOptions */

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @returns {JsonPathEvaluationOptions | undefined}
 */
export function getJsonPathEvaluationOptionsForTemplate(activeTemplate) {
  /** @type {JsonPathEvaluationOptions} */
  const options = {};
  const pnlOptions = getPnlJsonPathOptions(activeTemplate);
  if (pnlOptions?.truncateAtEmptyArray) {
    options.truncateAtEmptyArray = true;
  }
  if (cursorDashboard.matches(activeTemplate)) {
    options.truncateUnreachable = true;
  }
  if (Object.keys(options).length === 0) {
    return undefined;
  }
  return options;
}

/**
 * @param {unknown[]} formatResponse
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} activeTemplate
 * @param {Record<string, unknown>} requestsMap
 */
export function tryPatchFormatResponseJsonPathsForTemplate(
  formatResponse,
  activeTemplate,
  requestsMap
) {
  tryPatchFormatResponseForEmptyArrayJsonPathTruncate(
    formatResponse,
    activeTemplate,
    requestsMap
  );
  const templateRequests = activeTemplate?.datasourceTemplate?.requests;
  if (cursorDashboard.matches(activeTemplate)) {
    patchCursorDashboardFormatResponse(
      formatResponse,
      requestsMap,
      templateRequests
    );
  }
  if (shouldPatchFormatResponseJsonPathsForTemplateFieldTruncate(activeTemplate)) {
    patchFormatResponseJsonPathsForTemplateFieldTruncate(
      formatResponse,
      requestsMap,
      templateRequests
    );
  }
}

export { TEMPLATE_ID as TEMPLATE_ID_CURSOR_DASHBOARD } from './specialTemplateCursorDashboard.js';
export { TEMPLATE_ID as TEMPLATE_ID_ASTER_PNL } from './asterDex/index.js';
