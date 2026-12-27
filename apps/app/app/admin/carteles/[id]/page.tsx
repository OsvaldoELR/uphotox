import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  isNoticeAudience,
  isNoticeKind,
  type NoticeRow,
  noticeResults,
} from "@/lib/notices";
import { NOTICE_COLUMNS } from "@/lib/notices-data";
import { requirePlatformAdmin } from "@/lib/platform";
import { countOf, formatDay } from "@/lib/platform-format";
import { Header } from "../../../(authenticated)/components/header";
import { NoticeEditor } from "../components/notice-editor";

export const metadata: Metadata = {
  title: "Cartel · Superadmin · Uphotox",
  description: "Respuestas y edición de un cartel del Panel.",
};

const DAY_MS = 86_400_000;

/** A stored timestamp as the editor's UTC day ("" when there is none). */
const day = (iso: string | null, minusOneDay = false) =>
  iso
    ? new Date(Date.parse(iso) - (minusOneDay ? DAY_MS : 0))
        .toISOString()
        .slice(0, 10)
    : "";

const Results = ({
  answers,
  notice,
}: {
  readonly answers: readonly {
    readonly choices: string[];
    readonly created_at: string;
    readonly id: number;
    readonly studio: { readonly name: string } | null;
    readonly text: string | null;
    readonly user: {
      readonly email: string | null;
      readonly full_name: string | null;
    } | null;
  }[];
  readonly notice: NoticeRow;
}) => {
  const results = noticeResults(notice, answers);
  const most = Math.max(1, ...results.options.map((item) => item.count));

  return (
    <section className="grid max-w-3xl gap-4" data-notice-results>
      <HudLabel align="start">{`Respuestas · ${results.answers}`}</HudLabel>
      {notice.kind === "poll" && (
        <div className="grid gap-2">
          {results.options.map((item) => (
            <div className="grid gap-1" key={item.option}>
              <p className="flex justify-between gap-4 text-sm">
                <span>{item.option}</span>
                <span className="font-mono tabular-nums">{item.count}</span>
              </p>
              <div className="h-2 bg-muted">
                <div
                  className="h-2 bg-signal"
                  style={{ width: `${(item.count / most) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      {answers.filter((answer) => answer.text).length > 0 && (
        <div className="grid gap-2">
          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
            {notice.kind === "poll" ? "«Otra»" : "Lo que escribieron"}
          </p>
          {answers
            .filter((answer) => answer.text)
            .map((answer) => (
              <Panel className="grid gap-1 p-4 text-sm" key={answer.id}>
                <p className="whitespace-pre-line">{answer.text}</p>
                <p className="text-muted-foreground text-xs">
                  {answer.studio?.name} ·{" "}
                  {answer.user?.full_name ?? answer.user?.email ?? "—"} ·{" "}
                  {formatDay(answer.created_at)}
                </p>
              </Panel>
            ))}
        </div>
      )}
      {results.answers === 0 && (
        <p className="border border-dashed px-4 py-6 text-muted-foreground text-sm">
          Todavía no ha contestado nadie.
        </p>
      )}
    </section>
  );
};

interface NoticePageProperties {
  readonly params: Promise<{ id: string }>;
}

const NoticePage = async ({ params }: NoticePageProperties) => {
  const { admin } = await requirePlatformAdmin();
  const id = Number((await params).id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    notFound();
  }

  const [{ data: notice }, { data: answers }, { data: studios }] =
    await Promise.all([
      admin
        .from("platform_notices")
        .select(NOTICE_COLUMNS)
        .eq("id", id)
        .maybeSingle(),
      admin
        .from("platform_notice_answers")
        .select(
          "id, choices, text, created_at, studio:studios(name), user:profiles(full_name, email)"
        )
        .eq("notice_id", id)
        .order("updated_at", { ascending: false }),
      admin.from("studios").select("id, name").order("name"),
    ]);

  if (!notice) {
    notFound();
  }

  return (
    <>
      <Header
        page={notice.title}
        trail={[{ label: "Carteles", href: "/admin/carteles" }]}
      />
      <div className="flex flex-1 flex-col gap-10 px-4 pt-4 pb-12 md:px-10">
        <Results answers={answers ?? []} notice={notice} />
        <section className="grid gap-4">
          <HudLabel align="start">Editar</HudLabel>
          <p className="text-muted-foreground text-xs">
            {countOf((answers ?? []).length, "respuesta")} hasta ahora.
          </p>
          <NoticeEditor
            initial={{
              id: notice.id,
              kind: isNoticeKind(notice.kind) ? notice.kind : "idea",
              title: notice.title,
              body: notice.body ?? "",
              options: notice.options.join("\n"),
              multiple: notice.multiple,
              allowOther: notice.allow_other,
              buttonLabel: notice.button_label ?? "",
              buttonPath: notice.button_path ?? "",
              audience: isNoticeAudience(notice.audience)
                ? notice.audience
                : "all",
              ownersOnly: notice.owners_only,
              studioIds: notice.studio_ids ? [...notice.studio_ids] : null,
              startsOn: day(notice.starts_at),
              endsOn: day(notice.ends_at, true),
              repeatDays: notice.repeat_days,
              enabled: notice.enabled,
            }}
            studios={studios ?? []}
          />
        </section>
      </div>
    </>
  );
};

export default NoticePage;
