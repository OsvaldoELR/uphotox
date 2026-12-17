import {
  Bone,
  ChipsBone,
  LabelBone,
  ScreenSkeleton,
  slots,
} from "@/components/page-skeleton";

/**
 * While the Agenda loads from another screen. Moving between days, weeks
 * and months (only ?vista=&dia= change) keeps the calendar and shows only
 * the bar at the top: Next does not show loading.tsx for that.
 */
const Loading = () => (
  <ScreenSkeleton className="gap-5" name="agenda" page="Agenda">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <LabelBone className="w-56" />
        <Bone className="h-3 w-72 max-w-full" />
      </div>
      <ChipsBone count={4} />
    </div>
    <div className="grid grid-cols-7 gap-px border bg-border">
      {slots(35).map((key, index) => (
        <div className="flex h-20 flex-col gap-2 bg-card p-2 md:h-24" key={key}>
          <Bone className="h-2.5 w-5" />
          {index % 4 === 1 && <Bone className="h-3 w-full" />}
        </div>
      ))}
    </div>
  </ScreenSkeleton>
);

export default Loading;
