import {
  ChipsBone,
  LabelBone,
  RowsBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/** While Marketing loads (any tab): the tabs and a list. */
const Loading = () => (
  <ScreenSkeleton className="gap-8 pt-6" name="marketing" page="Marketing">
    <ChipsBone count={3} />
    <div className="flex flex-col gap-2">
      <LabelBone className="max-w-xs" />
      <TextBone />
    </div>
    <RowsBone count={5} />
  </ScreenSkeleton>
);

export default Loading;
