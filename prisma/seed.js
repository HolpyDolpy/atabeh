const { PrismaClient, Role } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  if (!/^\S+@\S+\.\S+$/.test(adminEmail)) {
    throw new Error('ADMIN_EMAIL must be set to a real admin address before seeding.');
  }
  if (adminPassword.length < 16 || adminPassword.includes('CHANGE_ME')) {
    throw new Error('ADMIN_PASSWORD must be set to a unique password of at least 16 characters before seeding.');
  }
  const existing = await prisma.user.findUnique({ where: { email: adminEmail }, select: { id: true } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: Role.ADMIN, emailVerifiedAt: new Date() }
    });
  } else {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.user.create({
      data: { email: adminEmail, name: 'Store Admin', passwordHash, role: Role.ADMIN, emailVerifiedAt: new Date() }
    });
  }

  console.log('Admin account ensured. No demo categories, products, sizes, colors or patterns are seeded in V11.');
}

main().finally(() => prisma.$disconnect());
