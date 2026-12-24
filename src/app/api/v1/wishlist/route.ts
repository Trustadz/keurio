import { handleApi, requireActor } from "@/app/api/_lib/http";
import { listWishlist } from "@/application/wishlist";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleApi(async () => {
    const actor = await requireActor(request);
    return listWishlist(actor);
  });
}
