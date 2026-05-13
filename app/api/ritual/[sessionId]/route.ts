import { getSession, resetRitualSession, selectRitualImage } from "@/lib/session-store";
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
    grid_image_ids: session.ritualGrid,
    selected_image_ids: session.ritualSelectedIds ?? [],
    degradation_started_at: session.ritualDegradationStartedAt ?? null,
    forgetting_ids: session.forgettingIds ?? {},
    deleted_ids: session.deletedIds,
    required_delete_count: session.requiredDeleteCount
  });
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { sessionId } = await params;
    const body = (await request.json()) as {
      action?: "select" | "reset";
      selected_image_id?: string;
    };

    if (body.action === "reset") {
      resetRitualSession(sessionId);
      return NextResponse.json({
        session_id: null,
        status: "idle"
      });
    }

    if (!body.selected_image_id) {
      return NextResponse.json({ error: "selected_image_id is required." }, { status: 400 });
    }

    const session = selectRitualImage(sessionId, body.selected_image_id);

    return NextResponse.json({
      session_id: session.id,
      status: session.status,
      grid_image_ids: session.ritualGrid,
      selected_image_ids: session.ritualSelectedIds ?? [],
      degradation_started_at: session.ritualDegradationStartedAt ?? null,
      forgetting_ids: session.forgettingIds ?? {},
      deleted_ids: session.deletedIds,
      required_delete_count: session.requiredDeleteCount
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to update ritual state."
      },
      { status: 400 }
    );
  }
}
