import { NextRequest, NextResponse } from "next/server";
import { getClinicStore } from "@/lib/store";

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id || id.length > 80) {
    return NextResponse.json({ error: "Invalid handoff id" }, { status: 400 });
  }

  const store = getClinicStore();
  const updated = await store.acknowledgeHandoff(id, { requireWebSession: true });
  if (!updated) {
    return NextResponse.json({ error: "Handoff alert not found" }, { status: 404 });
  }

  return NextResponse.json({ handoff: updated });
}
