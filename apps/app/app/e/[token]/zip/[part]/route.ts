import { NextResponse } from "next/server";
import { env } from "@/env";
import { zipParts } from "@/lib/delivery-download";
import {
  isZipConfigured,
  loadDeliveredFiles,
  recordDownload,
} from "@/lib/delivery-files";
import { deliveryByToken } from "@/lib/delivery-link";

const PART = /^[1-9]\d{0,3}$/;

interface ZipContext {
  readonly params: Promise<{ part: string; token: string }>;
}

/**
 * «Descargar todas»: notes the download and sends the browser to the ZIP
 * service, which asks /api/entregas/zip what the ZIP holds. A closed or
 * unknown delivery goes to its page, which says what happened.
 */
export const GET = async (request: Request, { params }: ZipContext) => {
  const { part, token } = await params;
  const page = new URL(`/e/${encodeURIComponent(token)}`, request.url);
  const delivery = await deliveryByToken(token);

  if (!(delivery?.state === "open" && PART.test(part) && isZipConfigured())) {
    return NextResponse.redirect(page);
  }

  const files = await loadDeliveredFiles(delivery.studio_id, delivery.id);

  if (Number(part) > zipParts(files).length) {
    return NextResponse.redirect(page);
  }

  await recordDownload(delivery);

  return NextResponse.redirect(new URL(`/${token}/${part}`, env.ENTREGAS_URL), {
    headers: { "cache-control": "no-store" },
  });
};
