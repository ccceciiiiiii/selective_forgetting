import { DisplayClient } from "@/components/display-client";
import { AlgorithmType } from "@/lib/types";

type SearchParams = Promise<{
  type?: string;
}>;

const validTypes: AlgorithmType[] = ["happiness", "event", "aesthetic", "engagement"];

export default async function DisplayPage({
  searchParams
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const type = validTypes.includes(params.type as AlgorithmType)
    ? (params.type as AlgorithmType)
    : "happiness";

  return <DisplayClient type={type} />;
}
