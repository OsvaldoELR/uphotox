import { BookingUnavailable } from "./components/booking-unavailable";

const BookingNotFound = () => (
  <BookingUnavailable
    message="Revisa que la dirección esté completa o pide el enlace al estudio."
    title="Este formulario no existe"
  />
);

export default BookingNotFound;
