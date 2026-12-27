import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  NOTICE_AUDIENCES,
  NOTICE_KINDS,
  type NoticeAudience,
  type NoticeKind,
  noticeResults,
} from "@/lib/notices";
import { NOTICE_COLUMNS } from "@/lib/notices-data";
import { requirePlatformAdmin } from "@/lib/platform";
import { countOf } from "@/lib/platform-format";
import { Header } from "../../(authenticated)/components/header";
import { NoticeToggle } from "./components/notice-toggle";

export const metadata: Metadata = {
  title: "Carteles · Superadmin · Uphotox",
  description: "Las tarjetas de Uphotox en el Panel de los estudios.",
};

const th =
  "whitespace-nowrap px-4 py-2.5 text-left font-mono font-normal text-[10px] text-muted-foreground uppercase tracking-[0.2em]";
const td = "px-4 py-3 align-top text-xs";

/**
 * «Carteles»: the cards Uphotox shows on the studios' Panel to ask what
 * they miss (poll, idea box) or point to a screen. Newest first; the Panel
 * shows one at a time, the newest that is due for each person.
 */
const NoticesPage = async () => {
  const { admin } = await requirePlatformAdmin();
  const [{ data: notices }, { data: answers }] = await Promise.all([
    admin
      .from("platform_notices")
      .select(NOTICE_COLUMNS)
      .order("id", { ascending: false }),
    admin.from("platform_notice_answers").select("notice_id, choices, text"),
  ]);

  return (
    <>
      <Header page="Carteles" />
      <div className="flex flex-1 flex-col gap-10 px-4 pt-4 pb-12 md:px-10">
        <section className="flex flex-col gap-4">
          <HudLabel align="start">Superadmin</HudLabel>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid gap-1">
              <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em] md:text-4xl">
                Carteles
              </h1>
              <p className="max-w-prose text-muted-foreground text-sm">
                Una tarjeta de Uphotox en el Panel de los estudios para
                preguntarles qué echan de menos, qué quieren que construyamos o
                llevarles a una pantalla. Sale una a la vez (la más nueva que le
                toque a cada persona). Las respuestas con texto te llegan por
                correo.
              </p>
            </div>
            <Button asChild>
              <Link href="/admin/carteles/nuevo">
                <PlusIcon className="size-4" /> Nuevo cartel
              </Link>
            </Button>
          </div>
        </section>

        <div className="overflow-x-auto border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b">
              <tr>
                <th className={th}>Cartel</th>
                <th className={th}>Tipo</th>
                <th className={th}>A quién</th>
                <th className={th}>Respuestas</th>
                <th className={th}>Encendido</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(notices ?? []).map((notice) => {
                const results = noticeResults(
                  notice,
                  (answers ?? []).filter((row) => row.notice_id === notice.id)
                );
                const top = results.options[0];

                return (
                  <tr
                    className="hover:bg-accent/60"
                    data-notice-row={notice.id}
                    key={notice.id}
                  >
                    <td className={td}>
                      <Link
                        className="font-medium text-sm hover:text-signal-ink hover:underline"
                        href={`/admin/carteles/${notice.id}`}
                      >
                        {notice.title}
                      </Link>
                      {top && top.count > 0 && (
                        <p className="text-muted-foreground">
                          Lo más pedido: {top.option} ({top.count})
                        </p>
                      )}
                    </td>
                    <td className={cn(td, "whitespace-nowrap")}>
                      {NOTICE_KINDS[notice.kind as NoticeKind]?.label ??
                        notice.kind}
                    </td>
                    <td className={cn(td, "text-muted-foreground")}>
                      {NOTICE_AUDIENCES[notice.audience as NoticeAudience]}
                      {notice.owners_only ? " · solo dueñas" : ""}
                      {notice.studio_ids
                        ? ` · ${countOf(notice.studio_ids.length, "estudio")}`
                        : ""}
                    </td>
                    <td
                      className={cn(
                        td,
                        "whitespace-nowrap font-mono tabular-nums"
                      )}
                    >
                      {results.answers}
                      {results.texts > 0
                        ? ` · ${countOf(results.texts, "texto")}`
                        : ""}
                    </td>
                    <td className={td}>
                      <NoticeToggle enabled={notice.enabled} id={notice.id} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};

export default NoticesPage;
