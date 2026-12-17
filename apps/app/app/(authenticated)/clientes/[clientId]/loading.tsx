import { Panel } from "@repo/design-system/components/hud/panel";
import {
  Bone,
  LabelBone,
  PanelBone,
  ScreenSkeleton,
  TextBone,
} from "@/components/page-skeleton";

/** While a client's record loads: header, timeline and the side column. */
const Loading = () => (
  <ScreenSkeleton name="cliente" trail={["Panel", "Clientes"]}>
    <Panel className="grid gap-4 p-5">
      <Bone className="h-8 w-72 max-w-full" />
      <Bone className="h-2.5 w-48" />
      <div className="flex flex-wrap gap-2">
        <Bone className="h-8 w-28" />
        <Bone className="h-8 w-24" />
        <Bone className="h-8 w-24" />
      </div>
    </Panel>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid gap-8">
        <section className="grid gap-3">
          <LabelBone />
          <Bone className="h-20 w-full" />
          <TextBone lines={3} />
          <TextBone lines={2} />
        </section>
      </div>
      <div className="grid gap-8">
        <PanelBone lines={2} />
      </div>
    </div>
  </ScreenSkeleton>
);

export default Loading;
