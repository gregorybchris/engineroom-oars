// Vercel function: lets the contact page upload photos straight to Vercel Blob.
// The browser asks here for a short-lived upload token; the photo itself never passes through this function.
// Needs BLOB_READ_WRITE_TOKEN, which Vercel adds when a Blob store is connected to the project.
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";

/** Kept in step with MAX_IMAGE_MB in src/site/contact.ts. */
const MAX_MB = 30;
/** Photos are deleted this long after upload. */
const KEEP_DAYS = 365;

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^contact\/[\w.-]+$/.test(pathname)) throw new Error("Photos can only go in contact/.");
        return {
          allowedContentTypes: ["image/*"],
          maximumSizeInBytes: MAX_MB * 1024 * 1024,
          addRandomSuffix: true,
          ttlDays: KEEP_DAYS,
          validUntil: Date.now() + 15 * 60 * 1000,
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 });
  }
}
