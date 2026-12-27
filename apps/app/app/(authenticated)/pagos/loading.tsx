import {
  Bone,
  ChipsBone,
  PanelBone,
  RowsBone,
  ScreenSkeleton,
} from "@/components/page-skeleton";

/** While Pagos loads: the tabs, the balance and the payments list. */
const Loading = () => (
  <ScreenSkeleton name="pagos" page="Pagos">
    <ChipsBone count={4} />
    <div className="grid gap-4 md:grid-cols-2">
      <PanelBone />
      <PanelBone />
    </div>
    <Bone className="h-6 w-40" />
    <RowsBone count={5} />
  </ScreenSkeleton>
);

export default Loading;
