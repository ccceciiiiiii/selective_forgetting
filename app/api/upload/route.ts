import { createSession } from "@/lib/session-store";
import { UploadPayloadImage } from "@/lib/types";
import { NextResponse } from "next/server";

type UploadRequestBody = {
  images?: UploadPayloadImage[];
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UploadRequestBody;
    const images = body.images ?? [];
    const session = createSession(images);

    return NextResponse.json({
      session_id: session.id,
      status: session.status,
      required_delete_count: session.requiredDeleteCount
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create session."
      },
      { status: 400 }
    );
  }
}
