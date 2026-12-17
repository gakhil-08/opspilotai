import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDocumentSize,
  getShortDocumentBadge,
  INLINE_DATA_THRESHOLD_BYTES,
  MAX_DOCUMENT_FILE_BYTES,
  resolveSupportedDocumentMime,
  SUPPORTED_DOCUMENT_MIME_MAP,
} from './documentUpload.ts';

test('resolveSupportedDocumentMime maps .pdf, .docx, .xlsx, and .pptx to standard MIME types', () => {
  assert.equal(resolveSupportedDocumentMime('Q4_Plan.pdf'), SUPPORTED_DOCUMENT_MIME_MAP['.pdf']);
  assert.equal(
    resolveSupportedDocumentMime('Handover_Notes.DOCX'),
    SUPPORTED_DOCUMENT_MIME_MAP['.docx']
  );
  assert.equal(
    resolveSupportedDocumentMime('Budget_2026.xlsx'),
    SUPPORTED_DOCUMENT_MIME_MAP['.xlsx']
  );
  assert.equal(
    resolveSupportedDocumentMime('Launch_Deck.pptx'),
    SUPPORTED_DOCUMENT_MIME_MAP['.pptx']
  );
  assert.equal(resolveSupportedDocumentMime('script.exe'), null);
  assert.equal(
    resolveSupportedDocumentMime('upload_without_ext', 'application/pdf'),
    'application/pdf'
  );
});

test('getShortDocumentBadge and formatDocumentSize produce readable UI labels', () => {
  assert.equal(getShortDocumentBadge('report.pdf', 'application/pdf'), 'PDF');
  assert.equal(
    getShortDocumentBadge(
      'policy.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ),
    'WORD'
  );
  assert.equal(
    getShortDocumentBadge(
      'sheet.xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ),
    'EXCEL'
  );
  assert.equal(
    getShortDocumentBadge(
      'slides.pptx',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ),
    'PPTX'
  );
  assert.equal(formatDocumentSize(2048), '2 KB');
  assert.equal(formatDocumentSize(3 * 1024 * 1024), '3.0 MB');
  assert.ok(INLINE_DATA_THRESHOLD_BYTES < MAX_DOCUMENT_FILE_BYTES);
});
