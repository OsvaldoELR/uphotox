"use client";

import { DownloadIcon } from "lucide-react";
import { useCallback, useSyncExternalStore } from "react";
import { formatBytes } from "@/lib/delivery";
import { type SaveMethod, saveMethod } from "@/lib/delivery-download";
import type { ClientDelivery, DeliveredPhoto } from "../data";
import { SavePhotos } from "./save-photos";

let detected: SaveMethod | null | undefined;

const detectMethod = () => {
  if (detected === undefined) {
    const sample = [new File(["x"], "foto.jpg", { type: "image/jpeg" })];
    detected = saveMethod({
      canShareFiles: navigator.canShare?.({ files: sample }) ?? false,
      touchPoints: navigator.maxTouchPoints,
      userAgent: navigator.userAgent,
    });
  }

  return detected;
};

const neverChanges = () => () => undefined;

/** Everything at once: a ZIP on a computer, the gallery on a phone. */
export const DownloadAll = ({
  photos,
  token,
  zips,
}: Pick<ClientDelivery, "photos" | "token" | "zips">) => {
  const method = useSyncExternalStore(neverChanges, detectMethod, () => null);
  const urlOf = useCallback(
    (photo: DeliveredPhoto) => `/e/${token}/foto/${photo.id}`,
    [token]
  );

  return (
    <>
      {method ? (
        <SavePhotos method={method} photos={photos} urlOf={urlOf} />
      ) : null}
      {zips.map((zip, index) => (
        // A plain link: the answer is a file, the page stays.
        <a
          className="entrega-button"
          data-solid={method ? undefined : true}
          data-zip={index + 1}
          href={`/e/${token}/zip/${index + 1}`}
          key={zip.firstPhotoId}
        >
          <DownloadIcon />
          {zips.length === 1
            ? "Descargar todas"
            : `Descargar parte ${index + 1} de ${zips.length}`}{" "}
          ({formatBytes(zip.bytes)})
        </a>
      ))}
    </>
  );
};
