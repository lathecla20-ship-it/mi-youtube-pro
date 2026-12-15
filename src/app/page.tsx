import MiYouTubeApp from "@/components/MiYouTubeApp";
import { syncAllChannels } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const initialData = await syncAllChannels();
  return <MiYouTubeApp initialData={initialData} />;
}
