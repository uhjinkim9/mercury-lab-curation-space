import { AppDataSource } from '../db/data-source';
await AppDataSource.initialize();try{const applied=await AppDataSource.runMigrations({transaction:'all'});console.log(`Applied ${applied.length} migration(s).`)}finally{await AppDataSource.destroy()}
