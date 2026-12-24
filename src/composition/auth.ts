import { createAuth } from "@/modules/identity/public";
import { recordPasskeyRegistered } from "@/application/identity";

export const auth = createAuth({
  onPasskeyRegistered: recordPasskeyRegistered,
});
