import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { UPLOADS_DIR, mimeTypeForFilename } from "@/lib/uploads";

export function fileNotFound() { return Response.json({ error: "Not found" }, { status: 404 }); }
export async function privateFile(fileUrl: string | null, download = false): Promise<Response> {
  if (!fileUrl || path.isAbsolute(fileUrl) || fileUrl.split(/[\\/]/).includes("..")) return fileNotFound();
  try {
    const [root, file] = await Promise.all([realpath(UPLOADS_DIR), realpath(path.resolve(UPLOADS_DIR, fileUrl))]);
    if (!file.startsWith(root + path.sep)) return fileNotFound();
    const bytes = await readFile(file);
    return new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": mimeTypeForFilename(file),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch { return fileNotFound(); }
}
