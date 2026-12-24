import { assertSameOrigin, handleApi, parseJsonBody, requireActor } from "@/app/api/_lib/http";
import { issueEnrollment } from "@/application/identity";
import { userEnrollmentSchema } from "../../../../schemas";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ userId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(
    async () => {
      assertSameOrigin(request);
      const actor = await requireActor(request);
      const { userId } = await context.params;
      const body = await parseJsonBody(request, userEnrollmentSchema);
      return issueEnrollment(actor, userId, body.purpose);
    },
    { status: 201 },
  );
}
