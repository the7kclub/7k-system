import knex, {type Knex} from "knex";

// Postgres from the DB_* env maestro provisions: the staging database in the
// preview, the production one on the deployed site.
const REQUIRED = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASS"];

export function dbConfig(): Knex.Config {
  const missing = REQUIRED.filter((k) => !process.env[k]);
  if (missing.length)
    throw new Error(`database env missing: ${missing.join(", ")}`);
  return {
    client     : "pg",
    connection : {
      host     : process.env.DB_HOST,
      port     : Number(process.env.DB_PORT),
      database : process.env.DB_NAME,
      user     : process.env.DB_USER,
      password : process.env.DB_PASS,
    },
    pool       : {min: 0, max: 10},
    migrations : {
      directory      : "db/migrations",
      loadExtensions : [".ts"],
    },
  };
}

let instance: Knex | null = null;

/** The one connection pool of this process. */
export function db(): Knex {
  instance ??= knex(dbConfig());
  return instance;
}
