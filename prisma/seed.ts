import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEFAULT_OPENING_HOURS = {
  "0": { label: "Domingo", closed: true, open: "09:00", close: "18:00" },
  "1": { label: "Segunda-feira", closed: true, open: "09:00", close: "20:00" },
  "2": { label: "Terça-feira", closed: false, open: "09:00", close: "20:00" },
  "3": { label: "Quarta-feira", closed: false, open: "09:00", close: "20:00" },
  "4": { label: "Quinta-feira", closed: false, open: "09:00", close: "20:00" },
  "5": { label: "Sexta-feira", closed: false, open: "09:00", close: "20:00" },
  "6": { label: "Sábado", closed: false, open: "08:00", close: "18:00" },
};

async function main() {
  await prisma.barbershopConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      name: "Barbearia Navalha & Brasa",
      slogan: "Tradição no fio, precisão no corte.",
      address: "Rua das Acácias, nº 412, Loja 02, Jardim Imperial",
      whatsappNumber: "5511999999999",
      welcomeMessage:
        "Olá! Bem-vindo à *Barbearia Navalha & Brasa* — _Tradição no fio, precisão no corte._ 💈🔥\n\nPara agendar seu horário com o barbeiro da sua preferência, acesse o link exclusivo abaixo:\n\n{{LINK}}\n\nQualquer dúvida, estamos à disposição!",
      slotDurationMin: 30,
      cancelNoticeHours: 2,
      openingHoursJson: JSON.stringify(DEFAULT_OPENING_HOURS),
    },
  });

  const existingBarbers = await prisma.barber.count();
  if (existingBarbers === 0) {
    await prisma.barber.createMany({
      data: [
        {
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

  const existingServices = await prisma.service.count();
  if (existingServices === 0) {
    await prisma.service.createMany({
      data: [
        {
          name: "Corte Social / Executivo",
          description: "Corte tradicional na máquina e tesoura com acabamento na navalha.",
          priceCents: 4500,
          durationMin: 30,
          sortOrder: 1,
        },
        {
          name: "Corte Degradê (Fade)",
          description: "Transição suave com finalização modeladora.",
          priceCents: 5500,
          durationMin: 30,
          sortOrder: 2,
        },
        {
          name: "Barboterapia (Toalha Quente)",
          description: "Alinhamento com navalha, vapor de ozônio, toalha quente e óleo hidratante.",
          priceCents: 4000,
          durationMin: 30,
          sortOrder: 3,
        },
        {
          name: "Combo Navalha & Brasa (Corte + Barba)",
          description: "Atendimento ágil e completo com desconto promocional.",
          priceCents: 8500,
          durationMin: 30,
          sortOrder: 4,
        },
        {
          name: "Corte Infantil (até 12 anos)",
          description: "Atendimento dedicado e adaptado para crianças.",
          priceCents: 4000,
          durationMin: 30,
          sortOrder: 5,
        },
        {
          name: 'Acabamento ("Pézinho") + Sobrancelha',
          description: "Manutenção detalhada dos contornos e limpeza na pinça ou navalha.",
          priceCents: 2500,
          durationMin: 30,
          sortOrder: 6,
        },
        {
          name: "Pigmentação / Camuflagem de Brancos",
          description: "Aplicação de tonalizante natural para barba ou cabelo.",
          priceCents: 5000,
          durationMin: 30,
          sortOrder: 7,
        },
      ],
    });
  }

  const existingAdmin = await prisma.adminUser.findUnique({
    where: { email: "admin@navalhaebrasa.com.br" },
  });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash("admin123", 10);
    await prisma.adminUser.create({
      data: {
        email: "admin@navalhaebrasa.com.br",
        name: "Administrador Navalha & Brasa",
        passwordHash,
      },
    });
  }

  const due = new Date();
  due.setDate(due.getDate() + 30);
  const dueStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}`;

  await prisma.subscription.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      planName: "Plano Mensal Completo",
      amountCents: 4999,
      graceDays: 5,
      nextDueDate: dueStr,
      lastPaidAt: new Date(),
    },
  });

  console.log("Seed da Barbearia Navalha & Brasa concluído com sucesso!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
