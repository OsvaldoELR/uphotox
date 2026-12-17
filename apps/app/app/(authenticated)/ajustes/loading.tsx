import { PanelBone, ScreenSkeleton } from "@/components/page-skeleton";

/** While Ajustes or one of its sections loads: panels with fields. */
const Loading = () => (
  <ScreenSkeleton name="ajustes" page="Ajustes">
    <div className="grid gap-5 lg:grid-cols-2">
      <PanelBone lines={3} />
      <PanelBone lines={2} />
    </div>
  </ScreenSkeleton>
);

export default Loading;
