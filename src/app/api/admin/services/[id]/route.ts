import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/tokens";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json();

  const data: Record<string, unknown> = {};
  if (body.name !== undefined) data.name = String(body.name).trim();
  if (body.description !== undefined) data.description = String(body.description).trim();
  if (body.priceCents !== undefined)
    data.priceCents = Math.max(0, Math.round(Number(body.priceCents) || 0));
  if (body.costCents !== undefined)
    data.costCents = Math.max(0, Math.round(Number(body.costCents) || 0));
  if (body.durationMin !== undefined)
    data.durationMin = Math.max(30, Number(body.durationMin) || 30);
  if (body.active !== undefined) data.active = Boolean(body.active);

  const service = await prisma.service.update({
    where: { id },
    data,
  });

  return NextResponse.json({ service });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await context.params;
  const usageCount = await prisma.appointmentService.count({
    where: { serviceId: id },
  });

  if (usageCount > 0) {
    const service = await prisma.service.update({
      where: { id },
      data: { active: false },
    });
    return NextResponse.json({
      service,
      softDeleted: true,
      message: "Serviço desativado pois possui agendamentos vinculados.",
    });
  }

  await prisma.service.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
