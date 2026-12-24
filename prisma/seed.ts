import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

export const DEFAULT_OPENING_HOURS = {
  "0": { label: "Domingo", closed: true, open: "09:00", close: "18:00" },
  "1": { label: "Segunda-feira", closed: true, open: "09:00", close: "20:00" },
  "2": { label: "Terça-feira", closed: false, open: "09:00", close: "20:00" },
  "3": { label: "Quarta-feira", closed: false, open: "09:00", close: "20:00" },
  "4": { label: "Quinta-feira", closed: false, open: "09:00", close: "20:00" },
  "5": { label: "Sexta-feira", closed: false, open: "09:00", close: "20:00" },
  "6": { label: "Sábado", closed: false, open: "08:00", close: "18:00" },
};

function addDays(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

async function main() {
  // 1. Super Admin padrão da plataforma
  const superEmail = (
    process.env.SUPER_ADMIN_EMAIL || "admin@corteagendado.com.br"
  ).toLowerCase();
  const superPass = process.env.SUPER_ADMIN_PASSWORD || "super123";
  const superHash = await bcrypt.hash(superPass, 10);

  await prisma.adminUser.upsert({
    where: { email: superEmail },
    update: {},
    create: {
      email: superEmail,
      name: "Super Admin",
      passwordHash: superHash,
      role: "SUPER_ADMIN",
      barbershopId: null,
    },
  });

  // Limpeza de segurança P0: remove mensagens antigas de grupos e mascara tokens já salvos no histórico
  const legacyLogs = await prisma.whatsAppMessage.findMany({
    select: { id: true, phone: true, body: true },
  });
  const groupIdsToDelete: string[] = [];
  for (const log of legacyLogs) {
    const digits = log.phone.replace(/\D/g, "");
    if (
      digits.length < 10 ||
      digits.length > 14 ||
      log.phone.includes("@g.us") ||
      log.phone.includes("broadcast")
    ) {
      groupIdsToDelete.push(log.id);
      continue;
    }
    const masked = log.body
      .replace(/([?&]t=)([^&\s]+)/gi, "$1[TOKEN_OCULTO]")
      .replace(/(\/agendamento\/)([A-Za-z0-9_-]{8,})/gi, "$1[TOKEN_OCULTO]");
    if (masked !== log.body) {
      await prisma.whatsAppMessage.update({
        where: { id: log.id },
        data: { body: masked },
      });
    }
  }
  if (groupIdsToDelete.length > 0) {
    await prisma.whatsAppMessage.deleteMany({
      where: { id: { in: groupIdsToDelete } },
    });
    console.log(
      `[P0] Removidas ${groupIdsToDelete.length} mensagens antigas de grupos do histórico.`
    );
  }

  if (process.env.SEED_DEMO !== "true") {
    console.log("Seed de produção concluído! Super Admin garantido:", superEmail);
    return;
  }

  // 2. Barbearia de demonstração (somente quando SEED_DEMO=true)
  const barbershop = await prisma.barbershop.upsert({
    where: { slug: "navalha-e-brasa" },
    update: {},
    create: {
      name: "Barbearia Navalha & Brasa",
      slug: "navalha-e-brasa",
      slogan: "Tradição no fio, precisão no corte.",
      address: "Rua das Acácias, nº 412, Loja 02, Jardim Imperial",
      whatsappNumber: "5511999999999",
      whatsappProvider: "simulator",
      welcomeMessage:
        "Olá! Bem-vindo à *Barbearia Navalha & Brasa* — _Tradição no fio, precisão no corte._ 💈🔥\n\nPara agendar seu horário com o barbeiro da sua preferência, acesse o link exclusivo abaixo:\n\n{{LINK}}\n\nQualquer dúvida, estamos à disposição!",
      slotDurationMin: 30,
      cancelNoticeHours: 2,
      openingHoursJson: JSON.stringify(DEFAULT_OPENING_HOURS),
    },
  });

  // Dono da barbearia de demonstração
  const ownerHash = await bcrypt.hash("admin123", 10);
  await prisma.adminUser.upsert({
    where: { email: "admin@navalhaebrasa.com.br" },
    update: {},
    create: {
      email: "admin@navalhaebrasa.com.br",
      name: "Administrador Navalha & Brasa",
      passwordHash: ownerHash,
      role: "OWNER",
      barbershopId: barbershop.id,
    },
  });

  const existingBarbers = await prisma.barber.count({
    where: { barbershopId: barbershop.id },
  });
  if (existingBarbers === 0) {
    await prisma.barber.createMany({
      data: [
        {
          barbershopId: barbershop.id,
          name: "Cauã Nogueira",
          specialty: "Degradê Navalhado & Fade",
          bio: "Especialista em degradê navalhado (Low, Mid e High Fade), disfarces na zero e acabamento com navalha de alta precisão.",
          workStart: "09:00",
          workEnd: "19:00",
          breakStart: "12:00",
          breakEnd: "13:00",
          sortOrder: 1,
        },
        {
          barbershopId: barbershop.id,
          name: "Diego Vasconcelos",
          specialty: "Cortes Clássicos & Barboterapia",
          bio: "Mestre em cortes clássicos na tesoura, cortes sociais alinhados e barboterapia tradicional com toalha quente e óleos essenciais.",
          workStart: "10:00",
          workEnd: "20:00",
          breakStart: "13:00",
          breakEnd: "14:00",
          sortOrder: 2,
        },
        {
          barbershopId: barbershop.id,
          name: "Bruno Sampaio",
          specialty: "Cacheados, Crespos & Visagismo",
          bio: "Especialista em cabelos cacheados e crespos (cortes em camadas, definição e volume), visagismo e pigmentação de barba e cabelo.",
          workStart: "09:00",
          workEnd: "16:00",
          breakStart: "12:00",
          breakEnd: "13:00",
          sortOrder: 3,
        },
        {
          barbershopId: barbershop.id,
          name: 'Henrique "Rick" Tavares',
          specialty: "Cortes Modernos & Texturizados",
          bio: "Focado em cortes modernos e texturizados (mullet e burst fade), design de sobrancelha e manutenção rápida de contornos.",
          workStart: "13:00",
          workEnd: "20:00",
          breakStart: "16:00",
          breakEnd: "16:30",
          sortOrder: 4,
        },
      ],
    });
  }

  const existingServices = await prisma.service.count({
    where: { barbershopId: barbershop.id },
  });
  if (existingServices === 0) {
    await prisma.service.createMany({
      data: [
        {
          barbershopId: barbershop.id,
          name: "Corte Social / Executivo",
          description: "Corte tradicional na máquina e tesoura com acabamento na navalha.",
          priceCents: 4500,
          durationMin: 30,
          sortOrder: 1,
        },
        {
          barbershopId: barbershop.id,
          name: "Corte Degradê (Fade)",
          description: "Transição suave com finalização modeladora.",
          priceCents: 5500,
          durationMin: 30,
          sortOrder: 2,
        },
        {
          barbershopId: barbershop.id,
          name: "Barboterapia (Toalha Quente)",
          description: "Alinhamento com navalha, vapor de ozônio, toalha quente e óleo hidratante.",
          priceCents: 4000,
          durationMin: 30,
          sortOrder: 3,
        },
        {
          barbershopId: barbershop.id,
          name: "Combo Navalha & Brasa (Corte + Barba)",
          description: "Atendimento ágil e completo com desconto promocional.",
          priceCents: 8500,
          durationMin: 30,
          sortOrder: 4,
        },
        {
          barbershopId: barbershop.id,
          name: "Corte Infantil (até 12 anos)",
          description: "Atendimento dedicado e adaptado para crianças.",
          priceCents: 4000,
          durationMin: 30,
          sortOrder: 5,
        },
        {
          barbershopId: barbershop.id,
          name: 'Acabamento ("Pézinho") + Sobrancelha',
          description: "Manutenção detalhada dos contornos e limpeza na pinça ou navalha.",
          priceCents: 2500,
          durationMin: 30,
          sortOrder: 6,
        },
        {
          barbershopId: barbershop.id,
          name: "Pigmentação / Camuflagem de Brancos",
          description: "Aplicação de tonalizante natural para barba ou cabelo.",
          priceCents: 5000,
          durationMin: 30,
          sortOrder: 7,
        },
      ],
    });
  }

  const trialEndStr = addDays(14);
  await prisma.subscription.upsert({
    where: { barbershopId: barbershop.id },
    update: {},
    create: {
      barbershopId: barbershop.id,
      planName: "Plano Mensal Completo",
      amountCents: 4999,
      graceDays: 5,
      trialEndsAt: trialEndStr,
      nextDueDate: trialEndStr,
      lastPaidAt: null,
    },
  });

  console.log("Seed SaaS concluído!");
  console.log(`Super Admin: ${superEmail} / ${superPass}`);
  console.log("Barbearia Demo: /b/navalha-e-brasa (admin@navalhaebrasa.com.br / admin123)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
