export type PrincipalKind = "human" | "agent" | "system";

export interface ActorRef {
  id: string;
  kind: PrincipalKind;
  displayName: string;
}
