export const SUPPORTED_DOCUMENT_MIME_MAP = {
  '.pdf': 'application/pdf',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
} as const;

export type SupportedDocumentExtension = keyof typeof SUPPORTED_DOCUMENT_MIME_MAP;

export const SUPPORTED_DOCUMENT_ACCEPT =
  '.pdf,.docx,.xlsx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation';

export const MAX_DOCUMENT_FILE_BYTES = 40 * 1024 * 1024; // 40 MB
export const INLINE_DATA_THRESHOLD_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_MIME_SET = new Set<string>(
  Object.values(SUPPORTED_DOCUMENT_MIME_MAP)
);

export function resolveSupportedDocumentMime(
  fileName: string,
  browserMimeType?: string
): string | null {
  const cleanName = fileName.trim().toLowerCase();
  const extMatch = (Object.keys(
    SUPPORTED_DOCUMENT_MIME_MAP
  ) as SupportedDocumentExtension[]).find((ext) => cleanName.endsWith(ext));

  if (extMatch) {
    return SUPPORTED_DOCUMENT_MIME_MAP[extMatch];
  }

  const normalizedMime = (browserMimeType ?? '').trim().toLowerCase();
  if (normalizedMime && ALLOWED_MIME_SET.has(normalizedMime)) {
    return normalizedMime;
  }

  return null;
}

export function getShortDocumentBadge(fileName: string, mimeType: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') return 'PDF';
  if (
    lower.endsWith('.docx') ||
    mimeType ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'WORD';
  }
  if (
    lower.endsWith('.xlsx') ||
    mimeType ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return 'EXCEL';
  }
  if (
    lower.endsWith('.pptx') ||
    mimeType ===
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    return 'PPTX';
  }
  return 'DOC';
}

export function formatDocumentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}
