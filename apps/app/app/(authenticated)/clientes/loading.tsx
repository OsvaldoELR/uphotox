import {
  Bone,
  ChipsBone,
  RowsBone,
  ScreenSkeleton,
} from "@/components/page-skeleton";

/** While Clientes loads: search, filters and the list. */
const Loading = () => (
  <ScreenSkeleton name="clientes" page="Clientes">
    <div className="flex flex-col gap-3">
      <Bone className="h-9 w-full max-w-sm" />
      <ChipsBone count={5} />
    </div>
    <RowsBone avatar count={8} />
  </ScreenSkeleton>
);

export default Loading;
