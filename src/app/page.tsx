import { getBootstrapData } from "@/db/store";
import { CurryConglomerateApp } from "@/components/CurryConglomerateApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await getBootstrapData();
  return <CurryConglomerateApp initialData={initialData} />;
}
