import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import tryCatch from "@/lib/utils/tryCatch";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [client, error] = await tryCatch(prisma.client.findUnique({where: { id }}));
  if (error) return NextResponse.json({ error: "Failed to fetch Client" }, { status: 500 });
  if (!client) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(client);
}
