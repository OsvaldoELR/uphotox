import { createAdminClient } from "@repo/database/admin";
import { NextResponse } from "next/server";
import { isPlacement, trackedUrl } from "@/lib/announcements";

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ID = /^\d{1,12}$/;

/**
 * A click on a platform announcement (public, see proxy.ts): counts it and
 * redirects to the link stored for that announcement, with UTM tags. The
 * destination never comes from the request, so this is no open redirect.
 */
export const GET = async (request: Request, { params }: RouteContext) => {
  const { id } = await params;

  if (!ID.test(id)) {
    return new NextResponse("No encontrado", { status: 404 });
  }

  const { data: link } = await createAdminClient().rpc(
    "platform_announcement_click",
    { target: Number(id) }
  );

  if (typeof link !== "string") {
    return new NextResponse("Este anuncio ya no está disponible.", {
      status: 404,
    });
  }

  const placement = new URL(request.url).searchParams.get("p") ?? "";

  return NextResponse.redirect(
    trackedUrl(link, {
      id: Number(id),
      placement: isPlacement(placement) ? placement : "uphotox",
    }),
    { status: 302, headers: { "Cache-Control": "no-store" } }
  );
};
