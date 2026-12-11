import { createApp } from './app.js';
import { getEnv } from './config/env.js';
import { prisma } from './db/prisma.js';

const env = getEnv();
const server = createApp().listen(env.PORT, () => {
  console.log(`Eventline API listening on http://localhost:${env.PORT}`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down`);
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
