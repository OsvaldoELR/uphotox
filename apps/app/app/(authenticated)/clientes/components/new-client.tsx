"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { UserPlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { addClient } from "@/app/actions/crm";

/** A client without a session yet; opens their page once created. */
export const NewClientButton = () => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");

    startTransition(async () => {
      const result = await addClient({
        fullName: field("fullName"),
        phone: field("phone"),
        email: field("email"),
        notes: field("notes"),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Cliente creado");
      setOpen(false);
      router.push(`/clientes/${result.id}`);
    });
  };

  return (
    <>
      <Button data-tour="client-new" onClick={() => setOpen(true)}>
        <UserPlusIcon />
        Nuevo cliente
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nuevo cliente</DialogTitle>
            <DialogDescription>
              Alguien que escribió pidiendo precios o información. Cuando
              reserve, añádelo a un tablero desde su sesión.
            </DialogDescription>
          </DialogHeader>
          {open && (
            <form className="grid gap-4" onSubmit={submit}>
              <div className="grid gap-2">
                <Label htmlFor="new-client-name">Nombre</Label>
                <Input
                  autoFocus
                  id="new-client-name"
                  maxLength={120}
                  name="fullName"
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="new-client-phone">Teléfono</Label>
                  <Input
                    id="new-client-phone"
                    maxLength={40}
                    name="phone"
                    placeholder="+1 786 555 0100"
                    type="tel"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="new-client-email">Correo</Label>
                  <Input
                    id="new-client-email"
                    maxLength={320}
                    name="email"
                    type="email"
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-client-notes">Notas</Label>
                <Textarea
                  className="min-h-16"
                  id="new-client-notes"
                  maxLength={2000}
                  name="notes"
                  placeholder="Por dónde llegó, qué sesión le interesa…"
                />
              </div>
              <Button
                className="justify-self-end"
                disabled={pending}
                type="submit"
              >
                {pending ? "Creando..." : "Crear cliente"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
