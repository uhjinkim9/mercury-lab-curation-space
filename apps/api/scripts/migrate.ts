import { AppDataSource } from '../src/database/data-source';
await AppDataSource.initialize();try{const applied=await AppDataSource.runMigrations({transaction:'all'});console.log(`Applied ${applied.length} migration(s).`)}finally{await AppDataSource.destroy()}

