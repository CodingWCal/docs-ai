import { randomBytes } from "node:crypto";
import { config } from "./config";

export type EventName =
  | "assistant_created"
  | "assistant_queried"
  | "widget_loaded"
  | "session_heartbeat";

export interface DocsEvent {
  app_id: string;
  user_id: string; // masked UUID — never a raw email
  session_id: string;
  event_name: EventName;
  properties?: Record<string, string | number | boolean>;
  timestamp: number;
}

export interface EmitArgs {
  event_name: EventName;
  user_id: string;
  session_id?: string;
  properties?: Record<string, string | number | boolean>;
}

/** Phase 4 wiring: stub that boots without the reference API; replacement posts to LUDWITT_EVENTS_URL. */
export async function emitEvent(args: EmitArgs): Promise<void> {
  const payload: DocsEvent = {
    app_id: "docsai", // replaced by the real registered app_id in Phase 4
    event_name: args.event_name,
    user_id: args.user_id,
    session_id: args.session_id ?? randomBytes(8).toString("hex"),
    properties: args.properties,
    timestamp: Date.now(),
  };
  if (!config.ludwittUrl || typeof console === "undefined") return;
  console.log(`[events:stub] ${payload.event_name} user=${payload.user_id}`);
}