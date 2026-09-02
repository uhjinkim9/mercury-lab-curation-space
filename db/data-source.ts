import 'reflect-metadata'; import { DataSource } from 'typeorm'; import { entities } from './entities';
const url=process.env.DATABASE_URL;if(!url)throw new Error('DATABASE_URL is required');
export const AppDataSource=new DataSource({type:'postgres',url,ssl:process.env.DB_SSL==='true'?{rejectUnauthorized:false}:false,synchronize:process.env.DB_SYNCHRONIZE==='true',logging:process.env.DB_LOGGING==='true',entities,migrations:['db/migrations/*.{ts,js}'],migrationsTableName:'typeorm_migrations'});
export async function getDataSource(){if(!AppDataSource.isInitialized)await AppDataSource.initialize();return AppDataSource;}
