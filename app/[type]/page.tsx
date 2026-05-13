import { DisplayClient } from "@/components/display-client";
import { AlgorithmType } from "@/lib/types";
import { notFound } from "next/navigation";

type Params = Promise<{
  type: string;
}>;

const validTypes: AlgorithmType[] = ["happiness", "event", "aesthetic", "engagement"];

export default async function AlgorithmDisplayShortcutPage({ params }: { params: Params }) {
  const { type } = await params;

  if (!validTypes.includes(type as AlgorithmType)) {
    notFound();
  }

  return <DisplayClient type={type as AlgorithmType} />;
}
