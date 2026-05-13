import { RitualClient } from "@/components/ritual-client";

type SearchParams = Promise<{
  session?: string;
}>;

export default async function RitualPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  return <RitualClient initialSessionId={params.session ?? null} />;
}
