import {
  Bone,
  LabelBone,
  PanelBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/** While the screen loads (components/page-skeleton.tsx). */
const Loading = () => (
  <ScreenSkeleton name="llamada" page="Llamada con Osvaldo">
    <section className="flex max-w-2xl flex-col gap-3">
      <LabelBone />
      <Bone className="h-9 w-72" />
      <TextBone lines={2} />
    </section>
    <PanelBone />
  </ScreenSkeleton>
);

export default Loading;
