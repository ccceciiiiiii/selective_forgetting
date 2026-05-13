import { getActiveSession } from "@/lib/session-store";
import { NextResponse } from "next/server";

export async function GET() {
  const session = getActiveSession();

  if (!session) {
    return NextResponse.json({
      session_id: null,
      status: "idle"
    });
  }

  return NextResponse.json({
    session_id: session.id,
    status: session.status,
    expires_at: session.expiresAt,
    required_delete_count: session.requiredDeleteCount,
    deleted_count: session.ritualSelectedIds?.length ?? 0
  });
}
