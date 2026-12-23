import postgres from "npm:postgres@3.4.5";
import { handle } from "./handler.js";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 20 });

const db = {
  async save(userId: string, rows: Record<string, unknown>[]) {
    await sql.begin(async (tx) => {
      for (let i = 0; i < rows.length; i += 1000) {
        await tx`
          insert into public.triade_records (user_id, id, kind, day, start_at, end_at, value)
          select ${userId}::uuid, r.id, r.kind, r.day, r.start_at, r.end_at, r.value
          from jsonb_to_recordset(${tx.json(rows.slice(i, i + 1000) as never)})
            as r(id text, kind text, day date, start_at timestamptz, end_at timestamptz, value jsonb)
          on conflict (user_id, id) do update
            set kind = excluded.kind, day = excluded.day, start_at = excluded.start_at,
                end_at = excluded.end_at, value = excluded.value`;
      }
    });
  },
  async remove(userId: string, ids: string[]) {
    await sql`delete from public.triade_records where user_id = ${userId}::uuid and id = any(${ids})`;
  },
};

Deno.serve((req) =>
  handle(req, {
    key: Deno.env.get("TRIADE_INGEST_KEY"),
    userId: Deno.env.get("TRIADE_USER_ID"),
    zone: Deno.env.get("TRIADE_TIMEZONE") || "America/Sao_Paulo",
    db,
  })
);
