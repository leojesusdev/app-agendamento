import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkNeedsAdminSetup } from "@/lib/admin-setup";
import { ADMIN_COOKIE_NAME, signAdminSession } from "@/lib/tokens";

export async function POST(req: NextRequest) {
  try {
    const { needsSetup, defaultAdminId } = await checkNeedsAdminSetup();
    if (!needsSetup) {
      return NextResponse.json(
        { error: "O administrador já foi configurado. Faça login normalmente." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = String(body.name || "").trim() || "Administrador";
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "A senha deve ter pelo menos 6 caracteres." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = defaultAdminId
      ? await prisma.adminUser.update({
          where: { id: defaultAdminId },
          data: { name, email, passwordHash },
        })
      : await prisma.adminUser.create({
          data: { name, email, passwordHash },
        });

    const token = signAdminSession({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    const res = NextResponse.json(
      {
        user: { id: user.id, email: user.email, name: user.name },
      },
      { status: 201 }
    );

    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("Admin setup error:", error);
    return NextResponse.json(
      { error: "Erro ao configurar administrador." },
      { status: 500 }
    );
  }
}
