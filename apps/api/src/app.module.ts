import {Module} from "@nestjs/common";
import {TypeOrmModule} from "@nestjs/typeorm";
import {entities} from "./database/entities";
import {AuthController} from "./auth/auth.controller";
import {AuthService} from "./auth/auth.service";
import {BlogController} from "./blog/blog.controller";
import {MediaController} from "./media/media.controller";
import {HealthController} from "./health.controller";
import {MonitoringController} from "./monitoring.controller";
import {PresenceController} from "./presence.controller";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");

@Module({
    imports: [
        TypeOrmModule.forRoot({
            type: "postgres",
            url: databaseUrl,
            ssl:
                process.env.DB_SSL === "true"
                    ? {rejectUnauthorized: false}
                    : false,
            // synchronize: process.env.DB_SYNCHRONIZE === "true",
            synchronize: true,
            logging: process.env.DB_LOGGING === "true",
            entities,
            migrations: [
                "src/database/migrations/*.ts",
                "dist/database/migrations/*.js",
            ],
            migrationsTableName: "typeorm_migrations",
        }),
    ],
    controllers: [
        AuthController,
        BlogController,
        MediaController,
        HealthController,
        MonitoringController,
        PresenceController,
    ],
    providers: [AuthService],
})
export class AppModule {}
