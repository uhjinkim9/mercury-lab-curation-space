import { AppDataSource } from '../db/data-source';
await AppDataSource.initialize();try{await AppDataSource.undoLastMigration({transaction:'all'});console.log('Reverted last migration.')}finally{await AppDataSource.destroy()}
