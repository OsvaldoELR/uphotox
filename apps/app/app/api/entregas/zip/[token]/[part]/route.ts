import {
  attachmentDisposition,
  deliveryPhotoKeys,
} from "@repo/storage/delivery";
import { env } from "@/env";
import { hasBearer } from "@/lib/bearer";
import { zipFileNames, zipName, zipParts } from "@/lib/delivery-download";
import { loadDeliveredFiles } from "@/lib/delivery-files";
import { deliveryByToken } from "@/lib/delivery-link";

interface ManifestContext {
  readonly params: Promise<{ part: string; token: string }>;
}

const notFound = () => Response.json({ error: "No existe" }, { status: 404 });

/**
 * What one ZIP of a delivery holds, for the ZIP service on Cloudflare
 * (services/entregas): R2 keys, names, sizes and CRCs. Public route (see
 * proxy.ts): the shared ENTREGAS_TOKEN is the credential, and the
 * delivery's own token says which one. 404 while it cannot be downloaded.
 */
export const GET = async (request: Request, { params }: ManifestContext) => {
  if (!hasBearer(request, env.ENTREGAS_TOKEN)) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  const { part, token } = await params;
  const delivery = await deliveryByToken(token);

  if (delivery?.state !== "open") {
    return notFound();
  }

  const parts = zipParts(
    await loadDeliveredFiles(delivery.studio_id, delivery.id)
  );
  const index = Number(part);
  const files = parts[index - 1];

  if (!files) {
    return notFound();
  }

  const names = zipFileNames(files.map((file) => file.file_name));

  return Response.json(
    {
      disposition: attachmentDisposition(
        zipName(delivery.card.title, index, parts.length)
      ),
      // Stable, so a cut download can be resumed.
      modified: delivery.sent_at ?? delivery.expires_at,
      files: files.map((file, position) => ({
        key: deliveryPhotoKeys({
          studioId: delivery.studio_id,
          deliveryId: delivery.id,
          id: file.id,
        }).original,
        name: names[position],
        size: file.bytes,
        crc32: file.crc32,
      })),
    },
    { headers: { "cache-control": "no-store" } }
  );
};
