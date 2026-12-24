import { handleApi, parseJsonBody, requireActor, assertSameOrigin } from "@/app/api/_lib/http";
import { captureProduct } from "@/application/projects";
import { productCaptureSchema } from "../schemas";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const body = await parseJsonBody(request, productCaptureSchema);
      return captureProduct(actor, body);
    },
    { status: 201 },
  );
}
