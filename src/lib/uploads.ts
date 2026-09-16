import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

// Local disk storage per spec section 4 ("File storage: Local disk บน VM
// (/uploads)") — not S3/MinIO, scope doesn't need it. Lives outside
// public/ so files are only reachable through our own permission-checked
// route handler (src/app/api/board-files/[itemId]/route.ts), never served
// directly by Next's static file handling.
export const UPLOADS_DIR = path.join(process.cwd(), "uploads");

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB, leaves room under the 15mb server-action body limit

// Only document types are allowed anywhere in the app (spec request):
// PDF, Excel (old/new), Word (old/new). Extension-based — these files are
// exchanged between staff, not untrusted public uploads, and the client
// always knows its own filename.
export const ALLOWED_UPLOAD_EXTENSIONS = [".pdf", ".xls", ".xlsx", ".doc", ".docx"];

// Profile avatars use their own allowlist (images).
export const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

export function isAllowedImageFilename(name: string): boolean {
  const ext = name.toLowerCase().slice(name.lastIndexOf("."));
  return ALLOWED_IMAGE_EXTENSIONS.includes(ext);
}

export function isAllowedUploadFilename(name: string): boolean {
  const ext = name.toLowerCase().slice(name.lastIndexOf("."));
  return ALLOWED_UPLOAD_EXTENSIONS.includes(ext);
}

// Real MIME type per extension — the file-serving routes used to send
// every document as application/octet-stream, which forces a download
// even for PDFs a browser could otherwise preview inline.
const DOCUMENT_MIME_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function mimeTypeForFilename(name: string): string {
  const ext = name.toLowerCase().slice(name.lastIndexOf("."));
  return DOCUMENT_MIME_TYPES[ext] ?? "application/octet-stream";
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9.\-_]/g, "_").slice(-100);
}

// Image-only saver for avatars (the caller pre-checks the filename).
export async function saveImageFile(folder: string, file: File): Promise<string> {
  const dir = path.join(UPLOADS_DIR, folder);
  await mkdir(dir, { recursive: true });
  const storedName = `${randomUUID()}-${sanitizeFilename(file.name)}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, storedName), bytes);
  return `${folder}/${storedName}`;
}

// `folder` is the storage subdirectory (department id, "central", "comments").
export async function saveUploadedFile(folder: string, file: File): Promise<string> {
  if (!isAllowedUploadFilename(file.name)) {
    throw new Error("FILE_TYPE_NOT_ALLOWED");
  }
  const dir = path.join(UPLOADS_DIR, folder);
  await mkdir(dir, { recursive: true });
  const storedName = `${randomUUID()}-${sanitizeFilename(file.name)}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, storedName), bytes);
  return `${folder}/${storedName}`;
}

export async function deleteUploadedFile(relativePath: string): Promise<void> {
  try {
    await unlink(path.join(UPLOADS_DIR, relativePath));
  } catch {
    // Already gone — fine, this is best-effort cleanup.
  }
}

const UUID_PREFIX_LENGTH = 36 + 1; // randomUUID() length + the separating "-"

export function originalFilenameFromStoredPath(relativePath: string): string {
  const storedName = relativePath.split("/").pop() ?? relativePath;
  // Slice off the fixed-length UUID prefix rather than searching for the
  // first "-": a UUID itself contains dashes, so indexOf("-") would cut
  // partway through it and leave UUID fragments in the "original" name.
  return storedName.length > UUID_PREFIX_LENGTH ? storedName.slice(UUID_PREFIX_LENGTH) : storedName;
}
