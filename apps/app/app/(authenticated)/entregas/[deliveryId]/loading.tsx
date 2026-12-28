import {
  Bone,
  LabelBone,
  ScreenSkeleton,
  slots,
} from "@/components/page-skeleton";

/** While a delivery loads: title, figures and the photo grid. */
const Loading = () => (
  <ScreenSkeleton
    className="gap-10"
    name="entrega"
    trail={["Panel", "Entregas"]}
  >
    <section className="flex flex-col gap-4">
      <Bone className="h-8 w-72 max-w-full" />
      <Bone className="h-10 w-full max-w-md" />
    </section>
    <Bone className="h-28 w-full" />
    <section className="grid gap-3">
      <LabelBone className="max-w-xs" />
      <Bone className="h-36 w-full" />
    </section>
    <section className="grid gap-3">
      <LabelBone className="max-w-xs" />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {slots(12).map((key) => (
          <Bone className="aspect-square w-full" key={key} />
        ))}
      </div>
    </section>
    <section className="grid gap-3">
      <LabelBone className="max-w-xs" />
      <div className="grid max-w-5xl gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,26%)]">
        <Bone className="aspect-[1280/900] w-full" />
        <Bone className="hidden aspect-[390/800] w-full sm:block" />
      </div>
    </section>
  </ScreenSkeleton>
);

export default Loading;
