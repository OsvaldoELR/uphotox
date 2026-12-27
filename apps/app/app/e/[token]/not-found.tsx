import { GalleryUnavailable } from "@/app/g/[token]/components/gallery-unavailable";

const DeliveryNotFound = () => (
  <GalleryUnavailable
    message="Revisa que el enlace esté completo o pide uno nuevo al estudio."
    title="Este enlace no existe"
  />
);

export default DeliveryNotFound;
