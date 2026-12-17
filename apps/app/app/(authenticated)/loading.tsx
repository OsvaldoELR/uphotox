import {
  Bone,
  LabelBone,
  PipelineBone,
  RowsBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/*
 * While a screen loads (components/page-skeleton.tsx). This one is the
 * Panel's and the fallback of every screen without a skeleton of its own.
 */
const Loading = () => (
  <ScreenSkeleton className="gap-12" name="panel" page="Panel">
    <section className="flex flex-col gap-3">
      <LabelBone className="max-w-sm" />
      <Bone className="h-10 w-64 md:h-12 md:w-80" />
      <TextBone lines={1} />
    </section>
    <section className="flex flex-col gap-5">
      <LabelBone />
      <RowsBone count={3} />
    </section>
    <section className="flex flex-col gap-5">
      <LabelBone />
      <PipelineBone />
    </section>
  </ScreenSkeleton>
);

export default Loading;
