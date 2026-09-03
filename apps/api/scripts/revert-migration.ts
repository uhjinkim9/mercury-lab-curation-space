import { AppDataSource } from '../src/database/data-source';
await AppDataSource.initialize();try{await AppDataSource.undoLastMigration({transaction:'all'});console.log('Reverted last migration.')}finally{await AppDataSource.destroy()}

