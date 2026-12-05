"use client";

import { Input } from "@repo/design-system/components/ui/input";
import { PlusIcon, XIcon } from "lucide-react";
import { type KeyboardEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { setClientTags } from "@/app/actions/crm";
import { cleanTag, MAX_TAGS, sameTag } from "@/lib/crm";

interface TagsEditorProperties {
  readonly clientId: number;
  readonly editable: boolean;
  /** The studio's tags, most used first (offered while typing). */
  readonly suggestions: readonly string[];
  readonly tags: readonly string[];
}

/** Chips saved as soon as they change (no «Guardar»). */
export const TagsEditor = ({
  clientId,
  editable,
  suggestions,
  tags,
}: TagsEditorProperties) => {
  const listId = useId();
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();

  const save = (next: string[], done: string) => {
    startTransition(async () => {
      const result = await setClientTags(clientId, next);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(done);
    });
  };

  const add = () => {
    const raw = cleanTag(value);

    if (!raw) {
      return;
    }

    // Reuse the studio's spelling («vip» → «VIP»).
    const tag = suggestions.find((existing) => sameTag(existing, raw)) ?? raw;
    setValue("");

    if (tags.some((existing) => sameTag(existing, tag))) {
      return;
    }

    if (tags.length >= MAX_TAGS) {
      toast.error(`Máximo ${MAX_TAGS} etiquetas por cliente.`);
      return;
    }

    save([...tags, tag], `Etiqueta «${tag}» añadida`);
  };

  const remove = (tag: string) =>
    save(
      tags.filter((existing) => existing !== tag),
      `Etiqueta «${tag}» quitada`
    );

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.map((tag) => (
        <span
          className="inline-flex items-center gap-1 border border-flare/40 bg-flare/10 py-1 pr-1 pl-2.5 font-mono text-[10px] uppercase tracking-[0.12em]"
          key={tag}
        >
          {tag}
          {editable && (
            <button
              aria-label={`Quitar la etiqueta ${tag}`}
              className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-50"
              disabled={pending}
              onClick={() => remove(tag)}
              type="button"
            >
              <XIcon className="size-3" />
            </button>
          )}
        </span>
      ))}
      {tags.length === 0 && !editable && (
        <span className="text-muted-foreground text-xs">Sin etiquetas</span>
      )}
      {editable && (
        <div className="flex items-center gap-1">
          <Input
            aria-label="Nueva etiqueta"
            className="h-8 w-40 text-xs"
            disabled={pending}
            list={listId}
            maxLength={40}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Añadir etiqueta…"
            value={value}
          />
          <button
            aria-label="Añadir etiqueta"
            className="p-1.5 text-signal-ink disabled:opacity-40"
            disabled={pending || !value.trim()}
            onClick={add}
            type="button"
          >
            <PlusIcon className="size-4" />
          </button>
          <datalist id={listId}>
            {suggestions
              .filter((tag) => !tags.some((existing) => sameTag(existing, tag)))
              .map((tag) => (
                <option key={tag} value={tag} />
              ))}
          </datalist>
        </div>
      )}
    </div>
  );
};
