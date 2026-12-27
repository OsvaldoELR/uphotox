import { createAdminClient } from "@repo/database/admin";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/env";
import { ALL_MODULES } from "@/lib/permissions";
import { tipLink } from "@/lib/tips";

/**
 * The button of an onboarding tip (lib/tips-data.tsx): marks the send as
 * clicked and goes to the tip's screen in the app. The screen comes from the
 * tip (one of the app's own, lib/tips.ts TIP_LINKS), never from the request.
 * Public (proxy.ts): the token in the link is the only key.
 */
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) => {
  const home = `${env.NEXT_PUBLIC_APP_URL}/`;
  const parsed = z.uuid().safeParse((await params).token);

  if (!parsed.success) {
    return NextResponse.redirect(home);
  }

  const admin = createAdminClient();
  const { data: send } = await admin
    .from("platform_tip_sends")
    .select("id, clicked_at, tip:platform_tips(id, button_path)")
    .eq("token", parsed.data)
    .maybeSingle();

  if (!send) {
    return NextResponse.redirect(home);
  }

  if (!send.clicked_at) {
    await admin
      .from("platform_tip_sends")
      .update({ clicked_at: new Date().toISOString() })
      .eq("id", send.id);
  }

  // Modules are checked by the screen itself; here only that it is ours.
  const link = tipLink(send.tip?.button_path ?? null, ALL_MODULES);
  const path =
    link?.href === "/opinion"
      ? `/opinion?de=consejo-${send.tip?.id}`
      : link?.href;

  return NextResponse.redirect(`${env.NEXT_PUBLIC_APP_URL}${path ?? "/"}`, {
    headers: { "Cache-Control": "no-store" },
  });
};
