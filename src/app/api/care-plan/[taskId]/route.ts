import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFamilyProfileAccess } from "@/lib/family-access";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !["PENDING", "COMPLETED"].includes(String((body as Record<string, unknown>).status))) {
    return NextResponse.json({ error: "Choose a valid task status." }, { status: 400 });
  }

  const { taskId } = await params;
  const task = await prisma.careTask.findUnique({
    where: { id: taskId },
    select: { userId: true, familyProfileId: true },
  });
  if (
    !task ||
    (task.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, task.familyProfileId, "timeline.manage")
      : task.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  const result = await prisma.careTask.updateMany({
    where: { id: taskId },
    data: { status: (body as { status: "PENDING" | "COMPLETED" }).status },
  });
  if (!result.count) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { taskId } = await params;
  const task = await prisma.careTask.findUnique({
    where: { id: taskId },
    select: { userId: true, familyProfileId: true },
  });
  if (
    !task ||
    (task.familyProfileId
      ? !await getFamilyProfileAccess(session.user.id, task.familyProfileId, "timeline.manage")
      : task.userId !== session.user.id)
  ) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  const result = await prisma.careTask.deleteMany({
    where: { id: taskId },
  });
  if (!result.count) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
