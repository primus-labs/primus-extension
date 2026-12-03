import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TEMPLATE_ID,
  matches,
  VEED_LIST_ASSET_LIBRARY_PAGE_SIZE,
  patchVeedListAssetLibraryBody,
  shouldPatchVeedListAssetLibraryRequest,
  patchVeedFormatRequestsForAlgorithm,
} from './specialTemplateVeedVideoCount.js';

const LIST_ASSETS_URL =
  'https://www.veed.io/api/v2/graphql?operationName=ListAssetLibraryAssets';

describe('VEED video count template', () => {
  it('matches template id', () => {
    assert.equal(matches({ attTemplateID: TEMPLATE_ID }), true);
    assert.equal(matches({ attTemplateID: 'other' }), false);
  });

  it('patches variables.size on ListAssetLibraryAssets body', () => {
    const body = {
      operationName: 'ListAssetLibraryAssets',
      variables: {
        assetLibraryId: '6a564465-bafc-4695-aad3-27768af40634',
        page: 0,
        size: 8,
        filter: { assetTypes: ['VIDEO'] },
      },
    };
    const patched = patchVeedListAssetLibraryBody(body);
    assert.equal(patched.variables.size, VEED_LIST_ASSET_LIBRARY_PAGE_SIZE);
    assert.equal(patched.variables.page, 0);
    assert.equal(body.variables.size, 8);
  });

  it('shouldPatch recognizes url or operationName', () => {
    assert.equal(shouldPatchVeedListAssetLibraryRequest(LIST_ASSETS_URL, {}), true);
    assert.equal(
      shouldPatchVeedListAssetLibraryRequest('https://www.veed.io/api/v1/user/me', {
        operationName: 'ListAssetLibraryAssets',
        variables: { size: 8 },
      }),
      true
    );
    assert.equal(
      shouldPatchVeedListAssetLibraryRequest('https://www.veed.io/api/v1/user/me', {
        operationName: 'Other',
      }),
      false
    );
  });

  it('patchVeedFormatRequestsForAlgorithm updates formatRequests only for template', () => {
    const formatRequests = [
      {
        url: LIST_ASSETS_URL,
        body: {
          operationName: 'ListAssetLibraryAssets',
          variables: { size: 8 },
        },
      },
    ];
    patchVeedFormatRequestsForAlgorithm(formatRequests, {
      attTemplateID: TEMPLATE_ID,
    });
    assert.equal(
      formatRequests[0].body.variables.size,
      VEED_LIST_ASSET_LIBRARY_PAGE_SIZE
    );
    const unchanged = [
      {
        url: LIST_ASSETS_URL,
        body: { operationName: 'ListAssetLibraryAssets', variables: { size: 8 } },
      },
    ];
    patchVeedFormatRequestsForAlgorithm(unchanged, { attTemplateID: 'other' });
    assert.equal(unchanged[0].body.variables.size, 8);
  });
});