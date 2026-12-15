import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import type { BookingPerson } from "./booking";

type Admin = ReturnType<typeof createAdminClient>;

const same = (a: string, b: string) =>
  a.trim().toLocaleLowerCase("es") === b.trim().toLocaleLowerCase("es");

/**
 * Puts a booking's important dates (questions marked «Guardar en la ficha»)
 * in the client record (client_people), with the service role scoped to the
 * studio of the card the booking made. A child already there with the same
 * name, or a baby on the way already there, gets the date only if it had
 * none. The booking is anonymous (anyone with the form and a client's email
 * lands on that client), so it adds but never changes or removes what the
 * studio already has; the answers stay on the card for the team to see.
 */
export const saveBookingPeople = async (
  admin: Admin,
  input: {
    readonly cardId: number;
    readonly people: readonly BookingPerson[];
    readonly studioId: number;
  }
) => {
  if (input.people.length === 0) {
    return;
  }

  const { data: card } = await admin
    .from("cards")
    .select("client_id")
    .eq("id", input.cardId)
    .eq("studio_id", input.studioId)
    .maybeSingle();

  if (!card?.client_id) {
    return;
  }

  const clientId = card.client_id;
  const { data: existing } = await admin
    .from("client_people")
    .select("id, name, relation, birth_date")
    .eq("client_id", clientId)
    .eq("studio_id", input.studioId);
  const people = existing ?? [];

  for (const person of input.people) {
    const match =
      person.relation === "expected"
        ? people.find((row) => row.relation === "expected")
        : people.find(
            (row) => row.relation === "child" && same(row.name, person.name)
          );

    const { error } = match
      ? await (match.birth_date
          ? Promise.resolve({ error: null })
          : admin
              .from("client_people")
              .update({ birth_date: person.birthDate })
              .eq("id", match.id)
              .eq("studio_id", input.studioId))
      : await admin.from("client_people").insert({
          studio_id: input.studioId,
          client_id: clientId,
          name: person.name,
          relation: person.relation,
          birth_date: person.birthDate,
        });

    if (error) {
      log.error("Booking: could not save an important date", {
        cardId: input.cardId,
        error: error.message,
      });
    }
  }
};
