import { Client } from "pg";
import { randomUUID } from "node:crypto";

export const DB_URL = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export async function connect() {
  const c = new Client({ connectionString: DB_URL });
  await c.connect();
  return c;
}

export type TestUser = { id: string; email: string };

export async function createUser(admin: Client, label: string): Promise<TestUser> {
  const id = randomUUID();
  const email = `${label}-${id.slice(0, 8)}@test.local`;
  await admin.query(
    `insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
     values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, $3, now(), now())`,
    [id, email, JSON.stringify({ full_name: label })],
  );
  return { id, email };
}

/** Run fn as an authenticated user inside one transaction; deferred triggers fire on COMMIT. */
export async function asUser<T>(c: Client, user: TestUser, fn: (q: Client["query"]) => Promise<T>): Promise<T> {
  await c.query("begin");
  try {
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: user.id, email: user.email, role: "authenticated" }),
    ]);
    const result = await fn(c.query.bind(c) as Client["query"]);
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  }
}
