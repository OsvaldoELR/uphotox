import { Bone, RowsBone, ScreenSkeleton } from "@/components/page-skeleton";

/** While Entregas loads: the storage and the list. */
const Loading = () => (
  <ScreenSkeleton name="entregas" page="Entregas">
    <Bone className="h-10 w-full max-w-md" />
    <RowsBone count={7} />
  </ScreenSkeleton>
);

export default Loading;
