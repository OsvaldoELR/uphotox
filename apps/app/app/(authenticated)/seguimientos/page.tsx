import { redirect } from "next/navigation";

/** Old address of the tasks (until v0.25): now Marketing → Tareas. */
const OldTasksPage = async ({
  searchParams,
}: {
  readonly searchParams: Promise<{ ver?: string }>;
}) => {
  const { ver } = await searchParams;
  redirect(
    ver ? `/campanas/tareas?ver=${encodeURIComponent(ver)}` : "/campanas/tareas"
  );
};

export default OldTasksPage;
