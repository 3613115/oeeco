// Isolated local Supabase stack. Never resolve a project ref, .env.local or a remote database.
import { execFileSync } from "node:child_process";
import { randomBytes, createHmac } from "node:crypto";
import fs from "node:fs";
const directory = ".tools/glowtail",
  file = directory + "/local.json";
fs.mkdirSync(directory, { recursive: true });
if (!fs.existsSync(file)) {
  const jwt = randomBytes(48).toString("hex"),
    password = randomBytes(22).toString("hex");
  const key = (role) => {
    const encode = (value) =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    const data =
      encode({ alg: "HS256", typ: "JWT" }) +
      "." +
      encode({
        role,
        iss: "supabase",
        exp: Math.floor(Date.now() / 1000) + 31536000,
      });
    return (
      data + "." + createHmac("sha256", jwt).update(data).digest("base64url")
    );
  };
  fs.writeFileSync(
    file,
    JSON.stringify({
      jwt,
      password,
      anon: key("anon"),
      service: key("service_role"),
      id: randomBytes(5).toString("hex"),
    }),
    { flag: "wx", mode: 0o600 },
  );
}
const { jwt, password, id } = JSON.parse(fs.readFileSync(file));
if (!/^[a-f0-9]{10}$/.test(id)) throw Error("Invalid local instance");
const network = "glow-local-" + id,
  db = network + "-db";
const docker = (args, input) =>
  execFileSync("docker", args, {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
if (
  !docker(["network", "ls", "--format", "{{.Name}}"])
    .split(/\r?\n/)
    .includes(network)
)
  docker(["network", "create", network]);
function start(suffix, image, env, port, internal) {
  const name = network + "-" + suffix;
  if (
    docker(["ps", "-a", "--format", "{{.Names}}"]).split(/\r?\n/).includes(name)
  ) {
    if (
      docker([
        "inspect",
        "--format",
        '{{index .Config.Labels "oeeco.glowtail"}}',
        name,
      ]) !== id
    )
      throw Error("Wrong local container");
    docker(["start", name]);
    return;
  }
  try {
    docker([
      "run",
      "-d",
      "--name",
      name,
      "--label",
      "oeeco.glowtail=" + id,
      "--network",
      network,
      ...(port ? ["-p", "127.0.0.1:" + port + ":" + internal] : []),
      ...Object.entries(env).flatMap(([k, v]) => ["-e", k + "=" + v]),
      image,
    ]);
  } catch (err) {
    throw Error(String(err.stderr || "Local container failed"));
  }
}
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
start("db", "supabase/postgres:17.6.1.127", {
  POSTGRES_PASSWORD: password,
  JWT_SECRET: jwt,
  JWT_EXP: "3600",
});
const sql = (input) =>
  docker(
    [
      "exec",
      "-i",
      db,
      "psql",
      "-h",
      "127.0.0.1",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-XAtq",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    input,
  );
for (let i = 0; i < 80; i++) {
  try {
    if (
      sql(
        "select count(*) from pg_roles where rolname='supabase_auth_admin';",
      ) === "1"
    )
      break;
  } catch {}
  if (i === 79) throw Error("Postgres not ready: " + db);
  await delay(1000);
}
console.log("Isolated PostgreSQL ready", db);
if (!/^[a-f0-9]{44}$/.test(password)) throw Error("Invalid test credentials");
docker(
  [
    "exec",
    "-i",
    db,
    "psql",
    "-U",
    "supabase_admin",
    "-d",
    "postgres",
    "-XAtq",
    "-v",
    "ON_ERROR_STOP=1",
  ],
  "alter role supabase_auth_admin password '" +
    password +
    "'; alter role authenticator password '" +
    password +
    "';",
);
const here = "http://127.0.0.1:54811";
start(
  "auth",
  "supabase/gotrue:v2.199.0",
  {
    GOTRUE_API_HOST: "0.0.0.0",
    GOTRUE_API_PORT: 9999,
    API_EXTERNAL_URL: here + "/auth/v1",
    GOTRUE_SITE_URL: "http://127.0.0.1:3177",
    GOTRUE_DB_DRIVER: "postgres",
    GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@${db}:5432/postgres?sslmode=disable`,
    GOTRUE_JWT_SECRET: jwt,
    GOTRUE_JWT_AUD: "authenticated",
    GOTRUE_JWT_EXP: 86400,
    GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated",
    GOTRUE_JWT_ADMIN_ROLES: "service_role",
    GOTRUE_EXTERNAL_EMAIL_ENABLED: true,
    GOTRUE_MAILER_AUTOCONFIRM: true,
    GOTRUE_RATE_LIMIT_TOKEN_REFRESH: 500,
  },
  54812,
  9999,
);
for (let i = 0; i < 40; i++) {
  if (
    await fetch("http://127.0.0.1:54812/health")
      .then((r) => r.ok)
      .catch(() => false)
  )
    break;
  if (i === 39) throw Error("Local GoTrue unavailable");
  await delay(750);
}
function apply(table, path) {
  if (sql("select to_regclass('public." + table + "') is null") !== "t") return;
  console.log("Local apply", path);
  sql(fs.readFileSync("supabase/" + path, "utf8"));
}
apply("profiles", "schema.sql");
apply("game_starts", "game-starts.sql");
if (
  sql("select to_regclass('public.native_game_visibility') is null") === "t"
) {
  // Match the repository's existing public preview catalog in this isolated database only.
  const catalog = JSON.parse(fs.readFileSync("lib/game-preview-catalog.json"));
  const q = (v) => "'" + String(v).replaceAll("'", "''") + "'";
  for (const row of catalog) {
    sql(`insert into auth.users(id,raw_user_meta_data) values (${q(row.creatorId)},'{"display_name":"Creator"}') on conflict do nothing;
    insert into public.works(id,creator_id,title,summary,category,cover_url,demo_url,status,last_reviewed_at)
      values(${q(row.id)},${q(row.creatorId)},${q(row.title)},${q(row.summary.slice(0, 160))},'game',${q(row.cover)},${q(row.demoUrl)},'published',${q(row.publishedAt)}) on conflict do nothing;
    ${row.tags.map((t) => `insert into public.work_tags(work_id,tag) values(${q(row.id)},${q(t)}) on conflict do nothing;`).join("\n")}`);
  }
  apply(
    "native_game_visibility",
    "migrations/20261210030000_dual_identity.sql",
  );
}
if (fs.existsSync("supabase/migrations/20261215090000_glowtail.sql"))
  apply("glowtail_runs", "migrations/20261215090000_glowtail.sql");
sql("notify pgrst, 'reload schema'");
start(
  "rest",
  "postgrest/postgrest:v16.7",
  {
    PGRST_DB_URI: `postgres://authenticator:${password}@${db}:5432/postgres`,
    PGRST_DB_SCHEMAS: "public",
    PGRST_DB_ANON_ROLE: "anon",
    PGRST_JWT_SECRET: jwt,
  },
  54813,
  3000,
);
console.log("Local Auth and REST ready");
