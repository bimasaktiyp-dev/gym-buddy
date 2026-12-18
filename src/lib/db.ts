import "server-only";
import { createHash } from "crypto";
import { mkdir } from "fs/promises";
import path from "path";
import { neon } from "@neondatabase/serverless";
import { hashPassword } from "./password";

/**
 * Database Postgres.
 * - Vercel: Neon Postgres (env DATABASE_URL, terisi otomatis dari Vercel → Storage → Neon).
 * - Lokal tanpa DATABASE_URL: PGlite (Postgres di dalam Node), file di .data/pglite.
 * SQL-nya sama persis di dua tempat.
 */

type Row = Record<string, unknown>;
type Runner = (text: string, params?: unknown[]) => Promise<Row[]>;

const PG_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;

let runnerPromise: Promise<Runner> | null = null;

async function makeRunner(): Promise<Runner> {
  if (PG_URL) {
    const sql = neon(PG_URL);
    return async (text, params = []) => (await sql.query(text, params)) as Row[];
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL belum diisi. Pasang Neon Postgres di Vercel → Storage.");
  const { PGlite } = await import("@electric-sql/pglite");
  const g = globalThis as unknown as { __pglite?: InstanceType<typeof PGlite> };
  if (!g.__pglite) {
    // PGLITE_DIR: folder DB lokal lain (mis. untuk demo/tes tanpa menyentuh data asli)
    const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data");
    await mkdir(dir, { recursive: true });
    g.__pglite = new PGlite(path.join(dir, "pglite"));
  }
  const db = g.__pglite;
  return async (text, params = []) => (await db.query<Row>(text, params)).rows;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    username text PRIMARY KEY,
    display_name text NOT NULL,
    password_hash text NOT NULL,
    must_change_password boolean NOT NULL DEFAULT true,
    failed_count int NOT NULL DEFAULT 0,
    locked_until timestamptz,
    sex text,
    birth_year int,
    height_cm double precision,
    kcal_target int NOT NULL DEFAULT 2050,
    protein_target int NOT NULL DEFAULT 150,
    milestone_pct double precision NOT NULL DEFAULT 10,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  // Satu baris per orang per hari: berat pagi, kalori, protein, penanda latihan.
  `CREATE TABLE IF NOT EXISTS daily_log (
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    weight_kg double precision,
    kcal int,
    protein_g int,
    gym boolean NOT NULL DEFAULT false,
    rest_day boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (username, day)
  )`,
  `CREATE TABLE IF NOT EXISTS body_comp (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    weight_kg double precision NOT NULL,
    bmi double precision,
    fat_pct double precision,
    fat_kg double precision,
    smm_pct double precision,
    smm_kg double precision,
    muscle_pct double precision,
    muscle_kg double precision,
    water_pct double precision,
    water_kg double precision,
    vfat double precision,
    bmr_kcal double precision,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS body_comp_user_day ON body_comp (username, day)`,
  `CREATE TABLE IF NOT EXISTS cardio (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    start_time text,
    kind text NOT NULL,
    duration_min double precision NOT NULL,
    active_kcal int,
    avg_hr int,
    training_load int,
    aerobic_te double precision,
    recovery_h double precision,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS cardio_user_day ON cardio (username, day)`,
  // Aktivitas harian dari jam/HP (boleh diisi walau tidak olahraga).
  `ALTER TABLE daily_log ADD COLUMN IF NOT EXISTS burned_kcal int`,
  `ALTER TABLE daily_log ADD COLUMN IF NOT EXISTS steps int`,
  `ALTER TABLE daily_log ADD COLUMN IF NOT EXISTS sleep_h double precision`,
  `ALTER TABLE daily_log ADD COLUMN IF NOT EXISTS resting_hr int`,
  `ALTER TABLE daily_log ADD COLUMN IF NOT EXISTS note text`,
  // Minum air: satu baris per kali minum (supaya bisa dibatalkan & lihat jam terakhir minum).
  `CREATE TABLE IF NOT EXISTS water_log (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    at timestamptz NOT NULL DEFAULT now(),
    ml int NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS water_user_day ON water_log (username, day)`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS water_target_ml int`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS glass_ml int NOT NULL DEFAULT 250`,
  // Target kalori aktif harian (angka "Move" di Huawei)
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS move_target_kcal int NOT NULL DEFAULT 300`,
  // Peran: "master" boleh menambah anggota. Akun bima selalu master.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'member'`,
  `UPDATE users SET role = 'master' WHERE username = 'bima' AND role <> 'master'`,
  // Gym buddy: undangan antar akun (pending → accepted / declined)
  `CREATE TABLE IF NOT EXISTS buddy_link (
    id serial PRIMARY KEY,
    from_user text NOT NULL REFERENCES users(username),
    to_user text NOT NULL REFERENCES users(username),
    status text NOT NULL DEFAULT 'pending',
    created_at timestamptz NOT NULL DEFAULT now(),
    responded_at timestamptz
  )`,
  `CREATE INDEX IF NOT EXISTS buddy_to ON buddy_link (to_user, status)`,
  `CREATE INDEX IF NOT EXISTS buddy_from ON buddy_link (from_user, status)`,
  // Pemakaian AI per foto (untuk hitung biaya nyata)
  // Batas foto AI per hari per anggota (NULL = tanpa batas). Master selalu tanpa batas.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_daily_limit int DEFAULT 5`,
  // Label status dari aplikasi OKOK per angka (mis. {"fat_pct":"Obese"}), JSON teks.
  `ALTER TABLE body_comp ADD COLUMN IF NOT EXISTS labels text`,
  `CREATE TABLE IF NOT EXISTS ai_usage (
    id serial PRIMARY KEY,
    username text NOT NULL,
    at timestamptz NOT NULL DEFAULT now(),
    model text NOT NULL,
    kind text,
    input_tokens int NOT NULL,
    output_tokens int NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS ai_usage_user_at ON ai_usage (username, at)`,
  // Lingkar perut (cm), diukur mingguan
  `CREATE TABLE IF NOT EXISTS waist_log (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    cm double precision NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS waist_user_day ON waist_log (username, day)`,
  // Gym: program dari pelatih (template) dan sesi latihan. exercises = JSON teks.
  `CREATE TABLE IF NOT EXISTS gym_template (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    name text NOT NULL,
    exercises text NOT NULL DEFAULT '[]',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS gym_session (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    title text NOT NULL,
    duration_min int,
    rpe int,
    active_kcal int,
    template_id int,
    note text,
    exercises text NOT NULL DEFAULT '[]',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS gym_session_user_day ON gym_session (username, day)`,
  // Catatan makanan: satu baris per makanan. Total kalori per hari disalin ke daily_log.kcal.
  `CREATE TABLE IF NOT EXISTS food_log (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    day text NOT NULL,
    meal text NOT NULL,
    food_id int,
    name text NOT NULL,
    qty double precision NOT NULL,
    unit text NOT NULL,
    grams double precision,
    kcal double precision NOT NULL,
    protein double precision,
    fat double precision,
    carb double precision,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS food_user_day ON food_log (username, day)`,
  // Premium: aktif selama premium_until >= hari ini (YYYY-MM-DD, '9999-12-31' = tanpa batas). Master selalu premium.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_until text`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_set boolean NOT NULL DEFAULT false`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS master_wa text`,
  // false = target protein mengikuti rumus (1,5 g × berat ideal); true = diisi sendiri di Profil
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS protein_custom boolean NOT NULL DEFAULT false`,
  // Sekali saja saat fitur premium masuk: Winda premium tanpa batas (premium_set mencegah ditimpa lagi).
  `UPDATE users SET premium_until = '9999-12-31', premium_set = true WHERE username = 'winda' AND premium_set = false`,
  `CREATE TABLE IF NOT EXISTS premium_request (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    status text NOT NULL DEFAULT 'pending',
    created_at timestamptz NOT NULL DEFAULT now(),
    handled_at timestamptz
  )`,
  // Makanan favorit (dengan jumlah biasanya), untuk tambah sekali ketuk
  `CREATE TABLE IF NOT EXISTS food_fav (
    id serial PRIMARY KEY,
    username text NOT NULL REFERENCES users(username),
    food_id int,
    name text NOT NULL,
    qty double precision NOT NULL,
    unit text NOT NULL,
    kcal double precision,
    protein double precision,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
];

const AKUN_AWAL = [
  { username: "bima", display_name: "Bima" },
  { username: "winda", display_name: "Winda" },
];

// Versi skema = hash isi SCHEMA, jadi otomatis berubah kalau SCHEMA diubah (tidak perlu dinaikkan manual).
const SCHEMA_VERSION = createHash("sha1").update(SCHEMA.join("\n")).digest("hex").slice(0, 12);

/**
 * Dulu: ~30 perintah CREATE/ALTER dijalankan satu per satu setiap server Vercel "bangun" (cold start),
 * masing-masing bolak-balik ke database → halaman pertama lambat. Sekarang cukup 1 query cek versi.
 */
async function init(run: Runner) {
  try {
    const r = await run(`SELECT v FROM app_meta WHERE k = 'schema'`);
    if (r[0]?.v === SCHEMA_VERSION) return;
  } catch {
    // tabel app_meta belum ada → database baru / versi lama, lanjut migrasi
  }
  for (const s of SCHEMA) await run(s);
  // Akun dibuat sekali, dengan password awal dari env. Pendaftaran publik tidak ada.
  const ada = await run(`SELECT count(*)::int AS n FROM users`);
  if (Number(ada[0]?.n ?? 0) === 0) {
    const awal = process.env.INITIAL_PASSWORD;
    if (!awal) throw new Error("INITIAL_PASSWORD belum diisi (password awal untuk akun bima & winda).");
    for (const a of AKUN_AWAL) {
      await run(
        `INSERT INTO users (username, display_name, password_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [a.username, a.display_name, hashPassword(awal)],
      );
    }
  }
  await run(`CREATE TABLE IF NOT EXISTS app_meta (k text PRIMARY KEY, v text NOT NULL)`);
  await run(`INSERT INTO app_meta (k, v) VALUES ('schema', $1) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v`, [SCHEMA_VERSION]);
}

async function getRunner() {
  runnerPromise ??= (async () => {
    const run = await makeRunner();
    await init(run);
    return run;
  })().catch((e) => {
    runnerPromise = null;
    throw e;
  });
  return runnerPromise;
}

/** Jalankan SQL dengan parameter $1, $2, ... */
export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const run = await getRunner();
  return (await run(text, params)) as T[];
}
