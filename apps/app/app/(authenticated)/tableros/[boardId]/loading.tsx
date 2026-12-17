import { cn } from "@repo/design-system/lib/utils";
import {
  Bone,
  ChipsBone,
  LabelBone,
  ScreenSkeleton,
  slots,
} from "@/components/page-skeleton";

const COLUMNS = [
  { id: "a", cards: 3 },
  { id: "b", cards: 2 },
  { id: "c", cards: 4 },
  { id: "d", cards: 1 },
  { id: "e", cards: 2 },
];

/** A kanban card: optional cover, title, client and the meta line. */
const CardBone = ({ cover }: { readonly cover: boolean }) => (
  <div className="corner-notch flex flex-col gap-2 border bg-popover p-3 [--notch:8px]">
    {cover && <Bone className="aspect-[16/9] w-full" />}
    <Bone className="h-3.5 w-4/5" />
    <Bone className="h-2.5 w-1/2" />
    <Bone className="h-2 w-2/3" />
  </div>
);

const ColumnBone = ({
  cards,
  className,
  cover,
}: {
  readonly cards: number;
  /** Whether its first card has a photo (only one, as on most boards). */
  readonly cover: boolean;
  readonly className?: string;
}) => (
  <div
    className={cn(
      "flex w-full shrink-0 flex-col gap-3 border bg-secondary/90 p-3 md:w-72",
      className
    )}
  >
    <div className="flex items-center gap-2">
      <Bone className="h-3 w-5" />
      <Bone className="h-3 w-28" />
      <Bone className="ml-auto h-3 w-5" />
    </div>
    {slots(cards).map((key, index) => (
      <CardBone cover={cover && index === 0} key={key} />
    ))}
  </div>
);

/** While a board loads: its columns with cards (one column on phones). */
const Loading = () => (
  <ScreenSkeleton
    className="h-[calc(100svh-4rem)] min-h-0 gap-0 overflow-hidden px-0 pt-0 pb-0 md:h-[calc(100svh-5rem)] md:px-0"
    name="tablero"
    trail={["Panel", "Tableros"]}
  >
    <div className="flex items-center gap-3 px-4 pb-4 md:px-10">
      <LabelBone className="flex-1 md:max-w-xs" />
      <Bone className="h-6 w-24" />
    </div>
    <ChipsBone className="px-4 pb-3 md:hidden" count={3} />
    <div className="flex min-h-0 flex-1 items-start gap-4 overflow-hidden px-4 pb-6 md:px-10">
      {COLUMNS.map(({ id, cards }, index) => (
        <ColumnBone
          cards={cards}
          className={index > 0 ? "hidden md:flex" : undefined}
          cover={index === 0}
          key={id}
        />
      ))}
    </div>
  </ScreenSkeleton>
);

export default Loading;
