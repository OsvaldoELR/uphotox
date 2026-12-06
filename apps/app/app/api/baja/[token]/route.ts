import { createAdminClient } from "@repo/database/admin";
import { z } from "zod";

/**
 * One-click unsubscribe (RFC 8058): mail apps POST here from the
 * List-Unsubscribe header of every campaign. Public (proxy.ts); the token
 * is the credential.
 */
export const POST = async (
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) => {
  const parsed = z.uuid().safeParse((await params).token);

  if (!parsed.success) {
    return new Response("Enlace no válido", { status: 404 });
  }

  const { data } = await createAdminClient()
    .from("clients")
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq("email_token", parsed.data)
    .is("unsubscribed_at", null)
    .select("id");

  return new Response(data?.length ? "Baja hecha" : "Sin cambios", {
    status: 200,
  });
};
