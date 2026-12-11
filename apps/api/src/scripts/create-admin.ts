import '../config/load-env.js';

import { prisma } from '../db/prisma.js';
import { hashPassword } from '../auth/password.js';
import { emailSchema, passwordSchema } from '../auth/schemas.js';

async function main() {
  const email = emailSchema.parse(process.env.ADMIN_EMAIL ?? '');
  const password = passwordSchema.parse(process.env.ADMIN_PASSWORD ?? '');
  const passwordHash = await hashPassword(password);

  const admin = await prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, role: 'ADMIN' },
    update: { passwordHash, role: 'ADMIN' },
    select: { email: true, role: true },
  });

  console.log(`Admin ready: ${admin.email} (${admin.role})`);
}

main()
  .catch((error: unknown) => {
    console.error(
      'Could not provision the admin:',
      error instanceof Error ? error.message : String(error),
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
