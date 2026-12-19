import { defineConfig } from 'prisma/config';

// Read directly instead of env(): env() throws when the variable is unset, and
// `prisma generate` (run on install, in CI and in the Docker build) needs no database.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
