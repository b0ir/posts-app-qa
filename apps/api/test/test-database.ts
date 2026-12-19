const DEFAULT_HOST = '127.0.0.1:5432';

export function testDatabaseUrl(): string {
  const user = process.env.POSTGRES_USER ?? 'posts';
  const password = process.env.POSTGRES_PASSWORD ?? 'posts';
  const url = new URL(
    process.env.TEST_DATABASE_URL ?? `postgresql://${user}:${password}@${DEFAULT_HOST}/posts_test`,
  );
  // The suite drops and recreates this database on every run, and the name is interpolated
  // into DROP/CREATE DATABASE: only plain identifiers ending in _test are accepted.
  if (!/^\/[a-z][a-z0-9_]*_test$/.test(url.pathname)) {
    throw new Error(
      `Refusing to use "${url.pathname.slice(1)}" for integration tests: the name must match [a-z][a-z0-9_]*_test`,
    );
  }
  return url.toString();
}
