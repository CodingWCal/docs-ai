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

/**
 * Post an analytics event to LUDWITT. Fire-and-forget: analytics must never
 * slow down or break the request it rides on, so failures are swallowed.
 */
export async function emitEvent(args: EmitArgs): Promise<void> {
  const payload: DocsEvent = {
    app_id: "docsai",
    event_name: args.event_name,
    user_id: args.user_id,
    session_id: args.session_id ?? randomBytes(8).toString("hex"),
    properties: args.properties,
    timestamp: Date.now(),
  };
  if (!config.ludwittUrl) return;
  try {
    await fetch(`${config.ludwittUrl}/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.ludwittKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // never surface analytics failures
  }
}