import {
  Bone,
  LabelBone,
  RowsBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/** While «Acompañamiento» loads (components/page-skeleton.tsx). */
const Loading = () => (
  <ScreenSkeleton
    className="gap-12"
    name="acompanamiento"
    page="Acompañamiento"
    trail={[]}
  >
    <section className="flex flex-col gap-3">
      <LabelBone />
      <Bone className="h-10 w-72" />
      <TextBone lines={2} />
    </section>
    <section className="flex flex-col gap-4">
      <LabelBone />
      <RowsBone count={4} />
    </section>
  </ScreenSkeleton>
);

export default Loading;
