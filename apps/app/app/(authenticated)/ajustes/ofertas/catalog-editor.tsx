"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import {
  EyeIcon,
  EyeOffIcon,
  LayoutGridIcon,
  ListIcon,
  PencilIcon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import Image from "next/image";
import { type FormEvent, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type CatalogKind,
  deactivateCatalogEntry,
  removeCatalogEntry,
  removeSessionTypePhoto,
  restoreCatalogEntry,
  saveExtra,
  savePackage,
  saveSessionType,
  uploadSessionTypePhoto,
} from "@/app/actions/catalog";
import { BrandImageField } from "@/components/brand-image-field";
import {
  type Catalog,
  type CatalogExtra,
  type CatalogPackage,
  type CatalogSessionType,
  MAX_PACKAGE_DESCRIPTION,
  MAX_PACKAGE_PRODUCTS,
  MAX_SESSION_TYPE_DESCRIPTION,
  MAX_SESSION_TYPE_NAME,
  packageSummary,
} from "@/lib/catalog";
import { formatMoney } from "@/lib/gallery";
import {
  PRODUCT_KINDS,
  type ProductKind,
  productName,
  soldSize,
} from "@/lib/gallery-products";

type Result = { ok: true } | { error: string };

const EVERY_TYPE = "all";

const tab =
  "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors";

const sectionTitle = "font-bold font-mono text-sm uppercase tracking-[0.12em]";

const run = async (action: () => Promise<Result>, done: string) => {
  const result = await action();

  if ("error" in result) {
    toast.error(result.error);
    return false;
  }

  toast.success(done);
  return true;
};

/** "" → NaN so the server says «Escribe un precio». */
const amount = (text: string) =>
  text.trim() === "" ? Number.NaN : Number(text.replace(",", "."));

const KIND_NAMES: Record<CatalogKind, string> = {
  type: "el tipo de sesión",
  package: "el paquete",
  extra: "el extra",
};

// --- Remove, deactivate and activate -----------------------------------------------

const RemoveButton = ({
  entryId,
  kind,
  label,
}: {
  readonly entryId: number;
  readonly kind: CatalogKind;
  readonly label: string;
}) => {
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      const result = await removeCatalogEntry(kind, entryId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(
        result.archived
          ? `«${label}» desactivado: está en uso, así que no se borra. Ya no se ofrece y las tarjetas que lo tienen lo conservan`
          : `«${label}» quitado`
      );
    });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          aria-label={`Quitar «${label}»`}
          className="size-7"
          disabled={pending}
          size="icon"
          variant="ghost"
        >
          <XIcon className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Quitar «{label}»?</AlertDialogTitle>
          <AlertDialogDescription>
            Se borra. Si alguna tarjeta usa {KIND_NAMES[kind]}
            {kind === "type" ? " (o tiene paquetes o extras)" : ""}, no se
            borra: se desactiva. Para ocultarlo solo por un tiempo (una sesión
            de temporada), usa «Desactivar».
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={remove}>Quitar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

/**
 * Hides an entry without deleting it (a seasonal session, a package that
 * comes back) or offers it again. Deactivated: not in the booking form nor
 * in the cards' lists; kept with its packages, photo and questions.
 */
const ActiveToggle = ({
  active,
  entryId,
  kind,
  label,
}: {
  readonly active: boolean;
  readonly entryId: number;
  readonly kind: CatalogKind;
  readonly label: string;
}) => {
  const [pending, startTransition] = useTransition();

  if (active) {
    return (
      <Button
        aria-label={`Desactivar «${label}»`}
        className="size-7"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await run(
              () => deactivateCatalogEntry(kind, entryId),
              `«${label}» desactivado: ya no se ofrece`
            );
          })
        }
        size="icon"
        title="Desactivar (ocultar sin borrar)"
        variant="ghost"
      >
        <EyeOffIcon className="size-4" />
      </Button>
    );
  }

  return (
    <Button
      aria-label={`Activar «${label}»`}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await run(
            () => restoreCatalogEntry(kind, entryId),
            `«${label}» se ofrece de nuevo`
          );
        })
      }
      size="sm"
      variant="outline"
    >
      <EyeIcon className="size-4" />
      Activar
    </Button>
  );
};

const OffBadge = () => (
  <span className="ml-2 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]">
    Desactivado
  </span>
);

// --- Package form ---------------------------------------------------------------

interface ProductRow {
  readonly key: number;
  readonly kind: ProductKind;
  readonly size: string;
}

const ProductRows = ({
  onChange,
  rows,
}: {
  readonly onChange: (rows: ProductRow[]) => void;
  readonly rows: readonly ProductRow[];
}) => {
  const update = (key: number, change: Partial<ProductRow>) =>
    onChange(
      rows.map((row) => (row.key === key ? { ...row, ...change } : row))
    );

  return (
    <div className="grid gap-2">
      <Label>Libro y canvas</Label>
      {rows.map((row) => (
        <div className="flex flex-wrap items-center gap-2" key={row.key}>
          <div className="flex gap-1">
            {(Object.keys(PRODUCT_KINDS) as ProductKind[]).map((option) => (
              <button
                aria-pressed={row.kind === option}
                className={cn(
                  tab,
                  row.kind === option
                    ? "border-signal-ink bg-signal/15 text-signal-ink"
                    : "bg-card text-muted-foreground hover:bg-accent"
                )}
                key={option}
                onClick={() => update(row.key, { kind: option })}
                type="button"
              >
                {PRODUCT_KINDS[option]}
              </button>
            ))}
          </div>
          <Input
            aria-label="Medida"
            className="w-24"
            onChange={(event) => update(row.key, { size: event.target.value })}
            placeholder={row.kind === "book" ? "8x11" : "16x20"}
            value={row.size}
          />
          <Button
            aria-label="Quitar"
            className="size-7"
            onClick={() =>
              onChange(rows.filter((other) => other.key !== row.key))
            }
            size="icon"
            type="button"
            variant="ghost"
          >
            <XIcon className="size-4" />
          </Button>
        </div>
      ))}
      {rows.length < MAX_PACKAGE_PRODUCTS && (
        <Button
          className="justify-self-start"
          onClick={() =>
            onChange([...rows, { key: Date.now(), kind: "book", size: "" }])
          }
          size="sm"
          type="button"
          variant="outline"
        >
          <PlusIcon className="size-4" />
          Añadir libro o canvas
        </Button>
      )}
      <p className="text-muted-foreground text-xs">
        Medida como se vende, p. ej. 8x11. El cliente elige su portada (y la
        foto del canvas) entre sus favoritas.
      </p>
    </div>
  );
};

const PackageForm = ({
  onDone,
  pkg,
  sessionTypeId,
}: {
  readonly onDone: () => void;
  readonly pkg: CatalogPackage | null;
  readonly sessionTypeId: number;
}) => {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(pkg?.name ?? "");
  const [price, setPrice] = useState(pkg ? String(pkg.price) : "");
  const [photos, setPhotos] = useState(
    pkg?.photoCount == null ? "" : String(pkg.photoCount)
  );
  const [description, setDescription] = useState(pkg?.description ?? "");
  const [products, setProducts] = useState<ProductRow[]>(
    (pkg?.products ?? []).map((product, index) => ({
      key: index,
      kind: product.kind,
      size: soldSize(product).replace("×", "x"),
    }))
  );

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const saved = await run(
        () =>
          savePackage({
            id: pkg?.id,
            sessionTypeId,
            name,
            price: amount(price),
            photoCount: photos.trim() === "" ? null : amount(photos),
            description,
            products: products
              .filter((row) => row.size.trim() !== "")
              .map((row) => ({ kind: row.kind, size: row.size })),
          }),
        pkg ? "Paquete guardado" : "Paquete añadido"
      );

      if (saved) {
        onDone();
      }
    });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-2">
        <Label htmlFor="package-name">Nombre</Label>
        <Input
          id="package-name"
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          placeholder="12 fotos + libro 6x6"
          required
          value={name}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="package-price">Precio</Label>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">$</span>
            <Input
              id="package-price"
              inputMode="decimal"
              onChange={(event) => setPrice(event.target.value)}
              placeholder="485"
              value={price}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="package-photos">Fotos incluidas</Label>
          <Input
            id="package-photos"
            inputMode="numeric"
            onChange={(event) => setPhotos(event.target.value)}
            placeholder="Sin límite"
            value={photos}
          />
        </div>
      </div>
      <p className="-mt-3 text-muted-foreground text-xs">
        Las fotos que el cliente elige en la galería sin pagar extras. Vacío =
        sin límite.
      </p>
      <ProductRows onChange={setProducts} rows={products} />
      <div className="grid gap-2">
        <Label htmlFor="package-description">Qué incluye la sesión</Label>
        <Textarea
          className="min-h-20"
          id="package-description"
          maxLength={MAX_PACKAGE_DESCRIPTION}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Una hora y media de sesión, 1 set, estudio o exterior. Puede traer 2 vestuarios."
          value={description}
        />
        <p className="text-muted-foreground text-xs">
          Opcional. Lo leerá el cliente cuando reserve con tu formulario.
        </p>
      </div>
      <Button className="justify-self-start" disabled={pending} type="submit">
        {pending ? "Guardando…" : "Guardar paquete"}
      </Button>
    </form>
  );
};

const PackageDialog = ({
  onOpenChange,
  open,
  pkg,
  type,
}: {
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
  readonly pkg: CatalogPackage | null;
  readonly type: CatalogSessionType;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{pkg ? "Editar paquete" : "Nuevo paquete"}</DialogTitle>
        <DialogDescription>{type.name}</DialogDescription>
      </DialogHeader>
      {/* Remounted per package so the fields start from its values. */}
      {open && (
        <PackageForm
          key={pkg?.id ?? "new"}
          onDone={() => onOpenChange(false)}
          pkg={pkg}
          sessionTypeId={type.id}
        />
      )}
    </DialogContent>
  </Dialog>
);

// --- Session type panel -----------------------------------------------------------

const PackageRow = ({
  onEdit,
  pkg,
}: {
  readonly onEdit: () => void;
  readonly pkg: CatalogPackage;
}) => (
  <li
    className={cn(
      "flex items-start justify-between gap-3 border bg-card py-2 pr-1 pl-3",
      pkg.archived && "opacity-60"
    )}
  >
    <div className="grid min-w-0 gap-0.5">
      <span className="font-medium text-sm">
        {pkg.name}
        {pkg.archived && <OffBadge />}
      </span>
      <span className="font-mono text-[11px] text-signal-ink">
        {packageSummary(pkg)}
      </span>
      {pkg.description && (
        <span className="line-clamp-2 text-muted-foreground text-xs">
          {pkg.description}
        </span>
      )}
    </div>
    <div className="flex shrink-0 items-center">
      <Button
        aria-label={`Editar «${pkg.name}»`}
        className="size-7"
        onClick={onEdit}
        size="icon"
        variant="ghost"
      >
        <PencilIcon className="size-4" />
      </Button>
      <ActiveToggle
        active={!pkg.archived}
        entryId={pkg.id}
        kind="package"
        label={pkg.name}
      />
      <RemoveButton entryId={pkg.id} kind="package" label={pkg.name} />
    </div>
  </li>
);

const TypeForm = ({
  onDone,
  type,
}: {
  readonly onDone: () => void;
  readonly type: CatalogSessionType;
}) => {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(type.name);
  const [description, setDescription] = useState(type.description ?? "");

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      if (
        await run(
          () => saveSessionType({ id: type.id, name, description }),
          "Tipo de sesión guardado"
        )
      ) {
        onDone();
      }
    });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-2">
        <Label htmlFor="type-name">Nombre</Label>
        <Input
          id="type-name"
          maxLength={MAX_SESSION_TYPE_NAME}
          onChange={(event) => setName(event.target.value)}
          required
          value={name}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="type-description">Texto para el cliente</Label>
        <Textarea
          className="min-h-28"
          id="type-description"
          maxLength={MAX_SESSION_TYPE_DESCRIPTION}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Captura un recuerdo navideño con toda la familia en nuestro set de Navidad. Cupos limitados."
          value={description}
        />
        <p className="text-muted-foreground text-xs">
          Opcional. Lo lee el cliente en tu formulario al elegir esta sesión:
          qué la hace especial, una promoción… Lo de cada paquete va en el
          paquete.
        </p>
      </div>
      <Button className="justify-self-start" disabled={pending} type="submit">
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
};

const TypeDialog = ({
  onOpenChange,
  open,
  type,
}: {
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
  readonly type: CatalogSessionType;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Editar tipo de sesión</DialogTitle>
        <DialogDescription>
          Nombre, foto y texto que ve el cliente en tu formulario de reserva.
        </DialogDescription>
      </DialogHeader>
      {open && (
        <div className="grid gap-8">
          <TypeForm
            key={type.id}
            onDone={() => onOpenChange(false)}
            type={type}
          />
          <BrandImageField
            hint="Sale en tu formulario junto al nombre. Horizontal queda mejor; se comprime antes de subirla."
            kind="session"
            label="Foto"
            onRemove={() => removeSessionTypePhoto(type.id)}
            onUpload={(data) => uploadSessionTypePhoto(type.id, data)}
            url={type.photoUrl}
          />
        </div>
      )}
    </DialogContent>
  </Dialog>
);

const TypeHeader = ({ type }: { readonly type: CatalogSessionType }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-w-0 items-start gap-3">
      {type.photoUrl ? (
        <Image
          alt=""
          className="aspect-[3/2] w-16 shrink-0 border object-cover"
          crossOrigin="anonymous"
          data-type-photo
          height={64}
          src={type.photoUrl}
          unoptimized
          width={96}
        />
      ) : null}
      <div className="grid min-w-0 gap-1">
        <div className="flex min-w-0 items-center gap-1">
          <h3 className={cn(sectionTitle, "truncate")}>{type.name}</h3>
          {type.archived && <OffBadge />}
          <Button
            aria-label={`Editar «${type.name}»`}
            className="size-7"
            onClick={() => setOpen(true)}
            size="icon"
            variant="ghost"
          >
            <PencilIcon className="size-3.5" />
          </Button>
        </div>
        {type.description ? (
          <p className="line-clamp-2 whitespace-pre-line text-muted-foreground text-xs">
            {type.description}
          </p>
        ) : null}
      </div>
      <TypeDialog onOpenChange={setOpen} open={open} type={type} />
    </div>
  );
};

const SessionTypePanel = ({
  packages,
  type,
}: {
  readonly packages: readonly CatalogPackage[];
  readonly type: CatalogSessionType;
}) => {
  const [dialog, setDialog] = useState<{ pkg: CatalogPackage | null } | null>(
    null
  );
  const active = packages.filter((pkg) => !pkg.archived);
  const archived = packages.filter((pkg) => pkg.archived);

  return (
    <Panel
      className={cn(
        "grid content-start gap-4 p-5",
        type.archived && "border-dashed opacity-80"
      )}
      data-session-panel={type.id}
    >
      <div className="flex items-start justify-between gap-2">
        <TypeHeader type={type} />
        <div className="flex shrink-0 items-center gap-1">
          <ActiveToggle
            active={!type.archived}
            entryId={type.id}
            kind="type"
            label={type.name}
          />
          <RemoveButton entryId={type.id} kind="type" label={type.name} />
        </div>
      </div>
      {type.archived ? (
        <p className="text-muted-foreground text-xs">
          No sale en el formulario ni se puede elegir en las tarjetas. Sus
          paquetes, su foto y sus preguntas se guardan: puedes prepararlo y
          activarlo cuando vuelva la temporada.
        </p>
      ) : null}
      {active.length === 0 ? (
        <p className="text-muted-foreground text-sm">Sin paquetes todavía.</p>
      ) : (
        <ul className="grid gap-1.5">
          {active.map((pkg) => (
            <PackageRow
              key={pkg.id}
              onEdit={() => setDialog({ pkg })}
              pkg={pkg}
            />
          ))}
        </ul>
      )}
      <Button
        className="justify-self-start"
        onClick={() => setDialog({ pkg: null })}
        size="sm"
        variant="outline"
      >
        <PlusIcon className="size-4" />
        Añadir paquete
      </Button>
      {archived.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]">
            Desactivados ({archived.length})
          </summary>
          <ul className="mt-2 grid gap-1.5">
            {archived.map((pkg) => (
              <PackageRow
                key={pkg.id}
                onEdit={() => setDialog({ pkg })}
                pkg={pkg}
              />
            ))}
          </ul>
        </details>
      )}
      <PackageDialog
        onOpenChange={(open) => !open && setDialog(null)}
        open={dialog !== null}
        pkg={dialog?.pkg ?? null}
        type={type}
      />
    </Panel>
  );
};

const NewSessionType = () => {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      if (
        await run(() => saveSessionType({ name }), `«${name.trim()}» añadido`)
      ) {
        setName("");
      }
    });
  };

  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={add}>
      <Input
        aria-label="Nuevo tipo de sesión"
        className="w-64"
        maxLength={60}
        onChange={(event) => setName(event.target.value)}
        placeholder="Smash Cake, Embarazada, Boda…"
        value={name}
      />
      <Button disabled={pending || name.trim() === ""} size="sm" type="submit">
        <PlusIcon className="size-4" />
        Añadir tipo de sesión
      </Button>
    </form>
  );
};

// --- Extras ---------------------------------------------------------------------

const ExtraForm = ({
  extra,
  onDone,
  types,
}: {
  readonly extra: CatalogExtra | null;
  readonly onDone: () => void;
  readonly types: readonly CatalogSessionType[];
}) => {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(extra?.name ?? "");
  const [price, setPrice] = useState(extra ? String(extra.price) : "");
  const [typeId, setTypeId] = useState(
    extra?.sessionTypeId == null ? EVERY_TYPE : String(extra.sessionTypeId)
  );

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const saved = await run(
        () =>
          saveExtra({
            id: extra?.id,
            name,
            price: amount(price),
            sessionTypeId: typeId === EVERY_TYPE ? null : Number(typeId),
          }),
        extra ? "Extra guardado" : "Extra añadido"
      );

      if (saved) {
        onDone();
      }
    });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-2">
        <Label htmlFor="extra-name">Nombre</Label>
        <Input
          id="extra-name"
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          placeholder="Maquillaje"
          required
          value={name}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="extra-price">Precio</Label>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-sm">$</span>
            <Input
              id="extra-price"
              inputMode="decimal"
              onChange={(event) => setPrice(event.target.value)}
              placeholder="180"
              value={price}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="extra-type">Para</Label>
          <Select onValueChange={setTypeId} value={typeId}>
            <SelectTrigger className="w-full" id="extra-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={EVERY_TYPE}>Todas las sesiones</SelectItem>
              {types.map((type) => (
                <SelectItem key={type.id} value={String(type.id)}>
                  Solo {type.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button className="justify-self-start" disabled={pending} type="submit">
        {pending ? "Guardando…" : "Guardar extra"}
      </Button>
    </form>
  );
};

const ExtraRow = ({
  extra,
  onEdit,
  typeName,
}: {
  readonly extra: CatalogExtra;
  readonly onEdit: () => void;
  readonly typeName: string | null;
}) => (
  <li
    className={cn(
      "flex items-center justify-between gap-3 border bg-card py-1.5 pr-1 pl-3",
      extra.archived && "opacity-60"
    )}
  >
    <div className="grid min-w-0 gap-0.5">
      <span className="font-medium text-sm">
        {extra.name}
        {extra.archived && <OffBadge />}
      </span>
      <span className="font-mono text-[11px] text-muted-foreground">
        <span className="text-signal-ink">{formatMoney(extra.price)}</span>
        {" · "}
        {typeName ? `solo ${typeName}` : "todas las sesiones"}
      </span>
    </div>
    <div className="flex shrink-0 items-center">
      <Button
        aria-label={`Editar «${extra.name}»`}
        className="size-7"
        onClick={onEdit}
        size="icon"
        variant="ghost"
      >
        <PencilIcon className="size-4" />
      </Button>
      <ActiveToggle
        active={!extra.archived}
        entryId={extra.id}
        kind="extra"
        label={extra.name}
      />
      <RemoveButton entryId={extra.id} kind="extra" label={extra.name} />
    </div>
  </li>
);

const ExtraDialog = ({
  onClose,
  state,
  types,
}: {
  readonly onClose: () => void;
  /** Null = closed; extra null = a new one. */
  readonly state: { readonly extra: CatalogExtra | null } | null;
  readonly types: readonly CatalogSessionType[];
}) => (
  <Dialog onOpenChange={(open) => !open && onClose()} open={state !== null}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>
          {state?.extra ? "Editar extra" : "Nuevo extra"}
        </DialogTitle>
        <DialogDescription>
          Se elige en la tarjeta, junto al paquete.
        </DialogDescription>
      </DialogHeader>
      {state && (
        <ExtraForm
          extra={state.extra}
          key={state.extra?.id ?? "new"}
          onDone={onClose}
          types={types.filter(
            (type) => !type.archived || type.id === state.extra?.sessionTypeId
          )}
        />
      )}
    </DialogContent>
  </Dialog>
);

const ExtrasPanel = ({
  extras,
  types,
}: {
  readonly extras: readonly CatalogExtra[];
  readonly types: readonly CatalogSessionType[];
}) => {
  const [dialog, setDialog] = useState<{ extra: CatalogExtra | null } | null>(
    null
  );
  const typeName = (id: number | null) =>
    id === null ? null : (types.find((type) => type.id === id)?.name ?? "—");
  const active = extras.filter((extra) => !extra.archived);
  const archived = extras.filter((extra) => extra.archived);

  return (
    <Panel
      className="grid max-w-3xl content-start gap-4 p-5"
      data-tour="offers-extras"
    >
      <div className="grid gap-1">
        <h3 className={sectionTitle}>Extras</h3>
        <p className="text-muted-foreground text-sm">
          Lo que se suma al paquete con su precio: maquillaje, decoración, otra
          sesión…
        </p>
      </div>
      {active.length > 0 && (
        <ul className="grid gap-1.5">
          {active.map((extra) => (
            <ExtraRow
              extra={extra}
              key={extra.id}
              onEdit={() => setDialog({ extra })}
              typeName={typeName(extra.sessionTypeId)}
            />
          ))}
        </ul>
      )}
      <Button
        className="justify-self-start"
        onClick={() => setDialog({ extra: null })}
        size="sm"
        variant="outline"
      >
        <PlusIcon className="size-4" />
        Añadir extra
      </Button>
      {archived.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]">
            Desactivados ({archived.length})
          </summary>
          <ul className="mt-2 grid gap-1.5">
            {archived.map((extra) => (
              <ExtraRow
                extra={extra}
                key={extra.id}
                onEdit={() => setDialog({ extra })}
                typeName={typeName(extra.sessionTypeId)}
              />
            ))}
          </ul>
        </details>
      )}
      <ExtraDialog
        onClose={() => setDialog(null)}
        state={dialog}
        types={types}
      />
    </Panel>
  );
};

// --- List view -------------------------------------------------------------------

const cell = "px-3 py-2 align-top";
const headCell =
  "px-3 py-2 text-left font-mono font-normal text-[10px] text-muted-foreground uppercase tracking-[0.16em]";

const Status = ({ archived }: { readonly archived: boolean }) => (
  <span
    className={cn(
      "font-mono text-[10px] uppercase tracking-[0.14em]",
      archived ? "text-muted-foreground" : "text-signal-ink"
    )}
  >
    {archived ? "Desactivado" : "Activo"}
  </span>
);

const EditButton = ({
  label,
  onClick,
}: {
  readonly label: string;
  readonly onClick: () => void;
}) => (
  <Button
    aria-label={`Editar «${label}»`}
    className="size-7"
    onClick={onClick}
    size="icon"
    variant="ghost"
  >
    <PencilIcon className="size-4" />
  </Button>
);

/**
 * Everything at a glance: one table with each session type and its
 * packages (price, photos, books / canvases, active or not), and one with
 * the extras. Same actions as the cards.
 */
const ListView = ({ catalog }: { readonly catalog: Catalog }) => {
  const [packageDialog, setPackageDialog] = useState<{
    readonly pkg: CatalogPackage | null;
    readonly type: CatalogSessionType;
  } | null>(null);
  const [typeDialog, setTypeDialog] = useState<CatalogSessionType | null>(null);
  const [extraDialog, setExtraDialog] = useState<{
    readonly extra: CatalogExtra | null;
  } | null>(null);
  // Active types first, as in the form.
  const types = [
    ...catalog.sessionTypes.filter((type) => !type.archived),
    ...catalog.sessionTypes.filter((type) => type.archived),
  ];
  const typeName = (id: number | null) =>
    id === null ? null : (types.find((type) => type.id === id)?.name ?? "—");

  return (
    <div className="grid gap-8" data-catalog-list>
      <div className="overflow-x-auto border bg-card">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="border-b">
            <tr>
              <th className={headCell}>Sesión y paquete</th>
              <th className={cn(headCell, "text-right")}>Precio</th>
              <th className={headCell}>Fotos</th>
              <th className={headCell}>Libro y canvas</th>
              <th className={headCell}>Estado</th>
              <th className={headCell}>
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          {types.map((type) => {
            const packages = catalog.packages.filter(
              (pkg) => pkg.sessionTypeId === type.id
            );

            return (
              <tbody
                className="border-b last:border-b-0"
                data-list-type={type.id}
                key={type.id}
              >
                <tr
                  className={cn("bg-muted/40", type.archived && "opacity-70")}
                >
                  <td className={cell} colSpan={4}>
                    <div className="flex items-center gap-3">
                      {type.photoUrl ? (
                        <Image
                          alt=""
                          className="aspect-[3/2] w-12 shrink-0 border object-cover"
                          crossOrigin="anonymous"
                          height={32}
                          src={type.photoUrl}
                          unoptimized
                          width={48}
                        />
                      ) : null}
                      <span className="font-bold font-mono text-xs uppercase tracking-[0.12em]">
                        {type.name}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {packages.length === 1
                          ? "1 paquete"
                          : `${packages.length} paquetes`}
                      </span>
                    </div>
                  </td>
                  <td className={cell}>
                    <Status archived={type.archived} />
                  </td>
                  <td className={cell}>
                    <div className="flex justify-end">
                      <EditButton
                        label={type.name}
                        onClick={() => setTypeDialog(type)}
                      />
                      <ActiveToggle
                        active={!type.archived}
                        entryId={type.id}
                        kind="type"
                        label={type.name}
                      />
                      <RemoveButton
                        entryId={type.id}
                        kind="type"
                        label={type.name}
                      />
                    </div>
                  </td>
                </tr>
                {packages.map((pkg) => (
                  <tr
                    className={cn(
                      "border-t border-dashed",
                      pkg.archived && "opacity-60"
                    )}
                    data-list-package={pkg.id}
                    key={pkg.id}
                  >
                    <td className={cn(cell, "pl-8")}>
                      <div className="font-medium">{pkg.name}</div>
                      {pkg.description ? (
                        <div className="line-clamp-1 max-w-md text-muted-foreground text-xs">
                          {pkg.description}
                        </div>
                      ) : null}
                    </td>
                    <td
                      className={cn(cell, "text-right font-mono tabular-nums")}
                    >
                      {formatMoney(pkg.price)}
                    </td>
                    <td className={cn(cell, "font-mono tabular-nums")}>
                      {pkg.photoCount ?? "Sin límite"}
                    </td>
                    <td className={cn(cell, "text-xs")}>
                      {pkg.products.map(productName).join(" · ") || "—"}
                    </td>
                    <td className={cell}>
                      <Status archived={pkg.archived} />
                    </td>
                    <td className={cell}>
                      <div className="flex justify-end">
                        <EditButton
                          label={pkg.name}
                          onClick={() => setPackageDialog({ pkg, type })}
                        />
                        <ActiveToggle
                          active={!pkg.archived}
                          entryId={pkg.id}
                          kind="package"
                          label={pkg.name}
                        />
                        <RemoveButton
                          entryId={pkg.id}
                          kind="package"
                          label={pkg.name}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-dashed">
                  <td className={cn(cell, "pl-6")} colSpan={6}>
                    <Button
                      aria-label={`Añadir paquete a «${type.name}»`}
                      onClick={() => setPackageDialog({ pkg: null, type })}
                      size="sm"
                      variant="ghost"
                    >
                      <PlusIcon className="size-4" />
                      Añadir paquete
                    </Button>
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      </div>

      <div className="grid gap-3" data-tour="offers-extras">
        <h3 className={sectionTitle}>Extras</h3>
        {catalog.extras.length > 0 ? (
          <div className="overflow-x-auto border bg-card">
            <table className="w-full min-w-[36rem] text-sm">
              <thead className="border-b">
                <tr>
                  <th className={headCell}>Extra</th>
                  <th className={cn(headCell, "text-right")}>Precio</th>
                  <th className={headCell}>Para</th>
                  <th className={headCell}>Estado</th>
                  <th className={headCell}>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {catalog.extras.map((extra) => (
                  <tr
                    className={cn(
                      "border-t border-dashed first:border-t-0",
                      extra.archived && "opacity-60"
                    )}
                    data-list-extra={extra.id}
                    key={extra.id}
                  >
                    <td className={cn(cell, "font-medium")}>{extra.name}</td>
                    <td
                      className={cn(cell, "text-right font-mono tabular-nums")}
                    >
                      +{formatMoney(extra.price)}
                    </td>
                    <td className={cn(cell, "text-xs")}>
                      {typeName(extra.sessionTypeId) ?? "Todas las sesiones"}
                    </td>
                    <td className={cell}>
                      <Status archived={extra.archived} />
                    </td>
                    <td className={cell}>
                      <div className="flex justify-end">
                        <EditButton
                          label={extra.name}
                          onClick={() => setExtraDialog({ extra })}
                        />
                        <ActiveToggle
                          active={!extra.archived}
                          entryId={extra.id}
                          kind="extra"
                          label={extra.name}
                        />
                        <RemoveButton
                          entryId={extra.id}
                          kind="extra"
                          label={extra.name}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Sin extras todavía.</p>
        )}
        <Button
          className="justify-self-start"
          onClick={() => setExtraDialog({ extra: null })}
          size="sm"
          variant="outline"
        >
          <PlusIcon className="size-4" />
          Añadir extra
        </Button>
      </div>

      {packageDialog ? (
        <PackageDialog
          onOpenChange={(open) => !open && setPackageDialog(null)}
          open
          pkg={packageDialog.pkg}
          type={packageDialog.type}
        />
      ) : null}
      {typeDialog ? (
        <TypeDialog
          onOpenChange={(open) => !open && setTypeDialog(null)}
          open
          type={
            catalog.sessionTypes.find((type) => type.id === typeDialog.id) ??
            typeDialog
          }
        />
      ) : null}
      <ExtraDialog
        onClose={() => setExtraDialog(null)}
        state={extraDialog}
        types={catalog.sessionTypes}
      />
    </div>
  );
};

// --- Page -------------------------------------------------------------------------

type View = "cards" | "list";

const VIEW_KEY = "uphotox:ofertas-vista";

const ViewSwitch = ({
  onChange,
  view,
}: {
  readonly onChange: (view: View) => void;
  readonly view: View;
}) => (
  <fieldset className="flex gap-1">
    <legend className="sr-only">Vista</legend>
    {(
      [
        ["cards", "Tarjetas", LayoutGridIcon],
        ["list", "Lista", ListIcon],
      ] as const
    ).map(([value, text, Icon]) => (
      <button
        aria-pressed={view === value}
        className={cn(
          tab,
          "flex items-center gap-1.5",
          view === value
            ? "border-signal-ink bg-signal/15 text-signal-ink"
            : "bg-card text-muted-foreground hover:bg-accent"
        )}
        data-view={value}
        key={value}
        onClick={() => onChange(value)}
        type="button"
      >
        <Icon className="size-3.5" />
        {text}
      </button>
    ))}
  </fieldset>
);

export const CatalogEditor = ({ catalog }: { readonly catalog: Catalog }) => {
  const [view, setView] = useState<View>("cards");

  // The studio's choice, kept in this browser (read after hydration).
  useEffect(() => {
    const saved = window.localStorage.getItem(VIEW_KEY);

    if (saved === "cards" || saved === "list") {
      setView(saved);
    }
  }, []);

  const choose = (next: View) => {
    setView(next);
    window.localStorage.setItem(VIEW_KEY, next);
  };
  const activeTypes = catalog.sessionTypes.filter((type) => !type.archived);
  const archivedTypes = catalog.sessionTypes.filter((type) => type.archived);

  if (view === "list" && catalog.sessionTypes.length > 0) {
    return (
      <section className="grid gap-4" data-tour="offers-types">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={sectionTitle}>Tipos de sesión y paquetes</h2>
          <ViewSwitch onChange={choose} view={view} />
        </div>
        <ListView catalog={catalog} />
        <NewSessionType />
      </section>
    );
  }

  return (
    <div className="grid gap-10">
      <section className="grid gap-4" data-tour="offers-types">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={sectionTitle}>Tipos de sesión y paquetes</h2>
          {catalog.sessionTypes.length > 0 ? (
            <ViewSwitch onChange={choose} view={view} />
          ) : null}
        </div>
        {activeTypes.length === 0 ? (
          <Panel className="max-w-xl border-dashed p-6">
            <p className="text-muted-foreground text-sm">
              Empieza por tus tipos de sesión (por ejemplo «Niños y familia» o
              «Smash Cake») y añade a cada uno sus paquetes.
            </p>
          </Panel>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {activeTypes.map((type) => (
              <SessionTypePanel
                key={type.id}
                packages={catalog.packages.filter(
                  (pkg) => pkg.sessionTypeId === type.id
                )}
                type={type}
              />
            ))}
          </div>
        )}
        <NewSessionType />
        {archivedTypes.length > 0 && (
          <div className="grid gap-3" data-off-types>
            <h3 className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]">
              Desactivados ({archivedTypes.length}) · no salen en el formulario
            </h3>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {archivedTypes.map((type) => (
                <SessionTypePanel
                  key={type.id}
                  packages={catalog.packages.filter(
                    (pkg) => pkg.sessionTypeId === type.id
                  )}
                  type={type}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="grid gap-4">
        <ExtrasPanel extras={catalog.extras} types={catalog.sessionTypes} />
      </section>
    </div>
  );
};
