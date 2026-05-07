const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create default plans
  const plans = [
    {
      name: 'Monthly',
      duration: 1,
      price: 200.0,
      description: 'Monthly trash collection plan – ₹200/month',
      isActive: true,
    },
    {
      name: 'Quarterly',
      duration: 3,
      price: 550.0,
      description: 'Quarterly trash collection plan – ₹550 for 3 months (save ₹50)',
      isActive: true,
    },
    {
      name: 'Annual',
      duration: 12,
      price: 2000.0,
      description: 'Annual trash collection plan – ₹2000 for 12 months (save ₹400)',
      isActive: true,
    },
  ];

  for (const plan of plans) {
    const existing = await prisma.plan.findFirst({ where: { name: plan.name } });
    if (!existing) {
      await prisma.plan.create({ data: plan });
      console.log(`Created plan: ${plan.name}`);
    } else {
      console.log(`Plan already exists: ${plan.name}`);
    }
  }

  // Create default admin
  const adminEmail = 'admin@cleankam.com';
  const existingAdmin = await prisma.admin.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin@123', 12);
    await prisma.admin.create({
      data: {
        name: 'Super Admin',
        email: adminEmail,
        passwordHash,
        role: 'superadmin',
        isActive: true,
      },
    });
    console.log('Created default admin: admin@cleankam.com / Admin@123');
  } else {
    console.log('Admin already exists: admin@cleankam.com');
  }

  // Ward schedules
  // Ward 1: Monday (1), Wednesday (3), Friday (5) – 08:00-10:00
  // Ward 2: Tuesday (2), Thursday (4), Saturday (6) – 08:00-10:00
  // Ward 3: Monday (1), Wednesday (3), Friday (5) – 10:00-12:00
  // Ward 4: Tuesday (2), Thursday (4), Saturday (6) – 10:00-12:00
  const schedules = [
    // Ward 1
    { ward: 1, dayOfWeek: 1, timeSlot: '08:00-10:00' },
    { ward: 1, dayOfWeek: 3, timeSlot: '08:00-10:00' },
    { ward: 1, dayOfWeek: 5, timeSlot: '08:00-10:00' },
    // Ward 2
    { ward: 2, dayOfWeek: 2, timeSlot: '08:00-10:00' },
    { ward: 2, dayOfWeek: 4, timeSlot: '08:00-10:00' },
    { ward: 2, dayOfWeek: 6, timeSlot: '08:00-10:00' },
    // Ward 3
    { ward: 3, dayOfWeek: 1, timeSlot: '10:00-12:00' },
    { ward: 3, dayOfWeek: 3, timeSlot: '10:00-12:00' },
    { ward: 3, dayOfWeek: 5, timeSlot: '10:00-12:00' },
    // Ward 4
    { ward: 4, dayOfWeek: 2, timeSlot: '10:00-12:00' },
    { ward: 4, dayOfWeek: 4, timeSlot: '10:00-12:00' },
    { ward: 4, dayOfWeek: 6, timeSlot: '10:00-12:00' },
  ];

  for (const sched of schedules) {
    const existing = await prisma.schedule.findFirst({
      where: { ward: sched.ward, dayOfWeek: sched.dayOfWeek },
    });
    if (!existing) {
      await prisma.schedule.create({ data: { ...sched, isActive: true } });
      console.log(`Created schedule: Ward ${sched.ward} – day ${sched.dayOfWeek} – ${sched.timeSlot}`);
    } else {
      console.log(`Schedule already exists: Ward ${sched.ward} – day ${sched.dayOfWeek}`);
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
