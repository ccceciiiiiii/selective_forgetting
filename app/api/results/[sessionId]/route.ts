import { getSession } from "@/lib/session-store";
import { NextResponse } from "next/server";

type Params = {
  params: Promise<{
    sessionId: string;
  }>;
};

export async function GET(_: Request, { params }: Params) {
  const { sessionId } = await params;
  const session = getSession(sessionId);

  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  return NextResponse.json({
    session_id: session.id,
    status: session.status,
    results: session.results
  });
}
