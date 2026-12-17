import {
  LabelBone,
  PipelineBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/** While Tableros loads: one funnel per board. */
const Loading = () => (
  <ScreenSkeleton name="tableros" page="Tableros">
    <div className="flex flex-col gap-2">
      <LabelBone className="max-w-xs" />
      <TextBone />
    </div>
    <div className="grid gap-5">
      <PipelineBone />
      <PipelineBone />
      <PipelineBone />
    </div>
  </ScreenSkeleton>
);

export default Loading;
