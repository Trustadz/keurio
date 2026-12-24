import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { removeWishlist, setWishlist } from "@/application/wishlist";
import { wishlistSchema } from "../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ projectId: string }> };

export async function PUT(request: Request, context: Context) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    const { projectId } = await context.params;
    const body = await parseJsonBody(request, wishlistSchema);
    return setWishlist(actor, projectId, body);
  });
}

export async function DELETE(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { projectId } = await context.params;
      await removeWishlist(actor, projectId);
      return null;
    },
    { status: 204 },
  );
}
