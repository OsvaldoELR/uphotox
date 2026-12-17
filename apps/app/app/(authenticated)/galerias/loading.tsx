import {
  Bone,
  ChipsBone,
  RowsBone,
  ScreenSkeleton,
} from "@/components/page-skeleton";

/** While Galerías loads: search, filters and the list. */
const Loading = () => (
  <ScreenSkeleton name="galerias" page="Galerías">
    <div className="flex flex-col gap-3">
      <Bone className="h-9 w-full max-w-sm" />
      <ChipsBone count={6} />
    </div>
    <RowsBone count={7} />
  </ScreenSkeleton>
);

export default Loading;
