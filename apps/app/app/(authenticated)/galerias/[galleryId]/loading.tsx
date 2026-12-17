import {
  Bone,
  LabelBone,
  ScreenSkeleton,
  slots,
} from "@/components/page-skeleton";

/** While a gallery loads: title, figures and the photo grid. */
const Loading = () => (
  <ScreenSkeleton
    className="gap-10"
    name="galeria"
    trail={["Panel", "Galerías"]}
  >
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Bone className="h-8 w-72 max-w-full" />
        <Bone className="h-6 w-24" />
      </div>
      <div className="grid grid-cols-2 gap-px border bg-border sm:grid-cols-4">
        {slots(4).map((key) => (
          <div className="flex flex-col gap-2 bg-card p-4" key={key}>
            <Bone className="h-2.5 w-16" />
            <Bone className="h-6 w-10" />
          </div>
        ))}
      </div>
    </section>
    <section className="grid gap-3">
      <LabelBone className="max-w-xs" />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {slots(12).map((key) => (
          <Bone className="aspect-square w-full" key={key} />
        ))}
      </div>
    </section>
  </ScreenSkeleton>
);

export default Loading;
