/** Host-overlay hide rules apply only to these attestation templates. */

import { TEMPLATE_ID as TEMPLATE_ID_ASTER_PNL } from '../../../pages/Background/pageDecode/specialTemplates/asterDex/index.js';
import { TEMPLATE_ID as TEMPLATE_ID_ASTER_30D_PNL } from '../../../pages/Background/pageDecode/specialTemplates/aster30dPnlInvited/index.js';

export { TEMPLATE_ID_ASTER_PNL };
export { TEMPLATE_ID_ASTER_30D_PNL };

export const TEMPLATE_ID_HAILUO_CREATION =
  'b67a9894-f3b3-4fd2-ba32-0097e83d4514';

export const TEMPLATE_ID_DREAMINA = 'ed1c4ded-665e-41d3-a192-076f16e8d4e5';

const HOST_OVERLAY_TEMPLATE_IDS = new Set([
  TEMPLATE_ID_HAILUO_CREATION,
  TEMPLATE_ID_DREAMINA,
  TEMPLATE_ID_ASTER_PNL,
  TEMPLATE_ID_ASTER_30D_PNL,
]);

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} templateParams
 * @returns {boolean}
 */
export function matchesHostOverlayHideTemplate(templateParams) {
  const raw =
    templateParams?.attTemplateID ??
    templateParams?.templateId ??
    templateParams?.id;
  if (raw == null || raw === '') {
    return false;
  }
  return HOST_OVERLAY_TEMPLATE_IDS.has(String(raw).trim().toLowerCase());
}

/**
 * @param {{ attTemplateID?: string; templateId?: string; id?: string } | null | undefined} templateParams
 * @returns {string | null}
 */
export function normalizeHostOverlayTemplateId(templateParams) {
  const raw =
    templateParams?.attTemplateID ??
    templateParams?.templateId ??
    templateParams?.id;
  if (raw == null || raw === '') {
    return null;
  }
  const id = String(raw).trim().toLowerCase();
  return HOST_OVERLAY_TEMPLATE_IDS.has(id) ? id : null;
}
