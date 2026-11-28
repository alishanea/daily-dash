import { route } from "@/lib/api";
import { tx, HttpError } from "@/lib/db";
import { handleWebhook } from "@/lib/integrations/service";

// POST /api/webhooks/erp/{merchantIntegrationId}
// Headers: x-dd-timestamp (unix seconds), x-dd-signature (hex HMAC-SHA256 of `${timestamp}.${rawBody}`)
export const POST = route<{ integrationId: string }>(async (req, { integrationId }) => {
  const raw = await req.text();
  if (raw.length > 256_000) throw new HttpError(413, "Payload too large");
  return tx((db) => {
    const integ = db.integrations.find((i) => i.id === integrationId);
    if (!integ) throw new HttpError(404, "Unknown integration");
    return handleWebhook(db, integ, { signature: req.headers.get("x-dd-signature"), timestamp: req.headers.get("x-dd-timestamp") }, raw);
  });
});
