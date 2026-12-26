import "server-only";
import { isAppError } from "@/shared/errors";

export interface ImagePayload {
  bytes: Uint8Array;
  contentType: string;
}

export function imageResponse(image: ImagePayload): Response {
  const body = new Uint8Array(image.bytes);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": image.contentType,
      "Content-Length": String(image.bytes.byteLength),
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleImageApi(handler: () => Promise<ImagePayload>): Promise<Response> {
  try {
    return imageResponse(await handler());
  } catch (error) {
    if (isAppError(error)) return new Response(null, { status: 404 });
    console.error(JSON.stringify({ level: "error", service: "web", message: "Image route failed" }));
    return new Response(null, { status: 500 });
  }
}
