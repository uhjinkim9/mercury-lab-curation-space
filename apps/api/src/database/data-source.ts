import "reflect-metadata";
import { DataSource } from "typeorm";
import { entities } from "./entities";

function createDataSource() {
  const url =
    process.env.DATABASE_URL ??
    "postgresql://invalid:invalid@127.0.0.1:1/invalid";
  return new DataSource({
    type: "postgres",
    url,
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
    synchronize: process.env.DB_SYNCHRONIZE === "true",
    logging: process.env.DB_LOGGING === "true",
    entities,
    migrations: ["src/database/migrations/*.ts", "dist/database/migrations/*.js"],
    migrationsTableName: "typeorm_migrations",
  });
}

export const AppDataSource = createDataSource();

export async function getDataSource() {
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required at runtime.");
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  return AppDataSource;
}


