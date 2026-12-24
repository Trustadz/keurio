import type { ActorRef } from "@/shared/actor";

export const SYSTEM_PRINCIPAL_ID = "system";

export const SYSTEM_ACTOR: ActorRef = {
  id: SYSTEM_PRINCIPAL_ID,
  kind: "system",
  displayName: "Keurio system",
};
