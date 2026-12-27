import {
  Bone,
  LabelBone,
  RowsBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/** While «Carteles» loads (components/page-skeleton.tsx). */
const Loading = () => (
  <ScreenSkeleton className="gap-10" name="carteles" page="Carteles" trail={[]}>
    <section className="flex flex-col gap-3">
      <LabelBone />
      <Bone className="h-10 w-56" />
      <TextBone lines={2} />
    </section>
    <RowsBone count={3} />
  </ScreenSkeleton>
);

export default Loading;
