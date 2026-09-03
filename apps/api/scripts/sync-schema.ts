import { AppDataSource } from '../src/database/data-source';

if (process.env.DB_SYNCHRONIZE !== 'true') {
  throw new Error('DB_SYNCHRONIZE=true is required to run schema synchronization.');
}

try {
  await AppDataSource.initialize();
  console.info('PostgreSQL schema synchronization completed.');
} finally {
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
}

