import { assertSameOrigin, handleApi, requireActor } from "@/app/api/_lib/http";
import { uploadImage } from "@/application/media";
import { AppError } from "@/shared/errors";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handleApi(async () => {
    assertSameOrigin(request);
    const actor = await requireActor(request);
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("validation", "Choose an image");
    }
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("validation", "Choose an image");
    return uploadImage(actor, file);
  });
}
