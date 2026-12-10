import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Get,
  Header,
  Headers,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { AuthService } from "./auth/auth.service";

function assertApp(app: string) {
  if (app !== "poo-diary" && app !== "household-budget")
    throw new NotFoundException();
}

function encryptionKey() {
  const key = Buffer.from(
    process.env.TRAFFIC_KEY_ENCRYPTION_SECRET ?? "",
    "base64",
  );
  if (key.length !== 32)
    throw new ServiceUnavailableException(
      "Monitoring key encryption is not configured",
    );
  return key;
}

@Controller("admin/monitoring")
export class MonitoringController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  @Post(":app/key")
  @Header("Cache-Control", "no-store")
  async issueKey(
    @Req() request: Request,
    @Param("app") app: string,
    @Headers("x-mercury-admin-action") action?: string,
  ) {
    if (!(await this.auth.getAdmin(request))) throw new UnauthorizedException();
    if (action !== "issue-monitoring-key") throw new BadRequestException();
    if (app !== "identity") assertApp(app);
    const key = randomBytes(192).toString("base64url");
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
    cipher.setAAD(Buffer.from(app));
    const ciphertext = Buffer.concat([
      iv,
      cipher.update(key, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    await this.db.query(
      `INSERT INTO monitoring_app_keys (app, ciphertext) VALUES ($1, $2)
       ON CONFLICT (app) DO UPDATE SET ciphertext = EXCLUDED.ciphertext`,
      [app, ciphertext.toString("base64")],
    );
    return { key };
  }

  private async appKey(app: string) {
    const [row] = await this.db.query<{ ciphertext: string }[]>(
      "SELECT ciphertext FROM monitoring_app_keys WHERE app = $1",
      [app],
    );
    if (!row) return process.env.NODE_ENV === "production" ? "" : "dev";
    const ciphertext = Buffer.from(row.ciphertext, "base64");
    try {
      const decipher = createDecipheriv(
        "aes-256-gcm",
        encryptionKey(),
        ciphertext.subarray(0, 12),
      );
      decipher.setAAD(Buffer.from(app));
      decipher.setAuthTag(ciphertext.subarray(-16));
      return Buffer.concat([
        decipher.update(ciphertext.subarray(12, -16)),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      throw new ServiceUnavailableException(
        "Monitoring key could not be decrypted",
      );
    }
  }

  private async accountEmails(ids: string[]) {
    if (!ids.length) return { emails: [], emailLookupUnavailable: false };
    try {
      const origin = process.env.MERCURY_IDENTITY_API_URL;
      if (!origin) throw new Error();
      const key = await this.appKey("identity");
      if (!key) throw new Error();
      const url = new URL("/v1/users/lookup", origin);
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Mercury-Identity-Lookup-Key": key,
        },
        body: JSON.stringify({ subjects: ids }),
        redirect: "error",
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) throw new Error();
      const rows: unknown = await response.json();
      if (!Array.isArray(rows)) throw new Error();
      const allowed = new Set(ids);
      return {
        emails: rows.flatMap((row) =>
          typeof row?.id === "string" &&
          allowed.has(row.id) &&
          typeof row.email === "string"
            ? [{ id: row.id, email: row.email }]
            : [],
        ),
        emailLookupUnavailable: false,
      };
    } catch {
      return { emails: [], emailLookupUnavailable: true };
    }
  }

  @Get(":app/:metric")
  async metrics(
    @Req() request: Request,
    @Param("app") app: string,
    @Param("metric") metric: string,
    @Query("after") after?: string,
    @Query("date") date?: string,
  ) {
    if (!(await this.auth.getAdmin(request))) throw new UnauthorizedException();
    assertApp(app);
    if (!["activity", "accounts", "access", "inactive"].includes(metric))
      throw new NotFoundException();

    const development = process.env.NODE_ENV !== "production";
    const accounts = metric === "accounts";
    const access = metric === "access";
    const inactive = metric === "inactive";
    if (inactive && app !== "household-budget") throw new NotFoundException();
    if (
      date !== undefined &&
      (!accounts ||
        typeof date !== "string" ||
        !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date) ||
        new Date(`${date}T00:00:00.000Z`).toJSON()?.slice(0, 10) !== date)
    ) {
      throw new BadRequestException("Invalid activity date");
    }
    const key = await this.appKey(app);
    const origin =
      app === "poo-diary"
        ? (accounts || access
            ? process.env.POO_DIARY_ACCOUNTS_API_URL
            : process.env.POO_DIARY_MONITORING_API_URL) ||
          (development ? "http://localhost:3101" : "")
        : process.env.HOUSEHOLD_BUDGET_MONITORING_API_URL ||
          (development ? "http://localhost:4000" : "");
    if (!key || !origin) return { status: "unconfigured" };

    try {
      const url = new URL(origin);
      if (url.protocol !== "https:" && url.protocol !== "http:")
        throw new Error();
      url.pathname =
        url.pathname.replace(/\/$/, "") +
        (inactive
          ? "/monitoring/v1/inactive-accounts"
          : access
          ? "/monitoring/v1/access-logs"
          : accounts
            ? "/monitoring/v1/accounts"
            : "/monitoring/v1/usage");
      url.search = "";
      if ((accounts || access || inactive) && typeof after === "string")
        url.searchParams.set("after", after);
      if (date) url.searchParams.set("date", date);
      if (metric === "activity") url.searchParams.set("days", "30");
      const response = await fetch(url, {
        headers: {
          "X-Mercury-Curation-Key": key,
        },
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error();
      const metrics = await response.json();
      if (access) {
        if (
          !metrics ||
          typeof metrics !== "object" ||
          !("logs" in metrics) ||
          !Array.isArray(metrics.logs) ||
          metrics.logs.length > 50
        ) {
          throw new Error("Invalid access log response");
        }
        const ids = [
          ...new Set<string>(
            metrics.logs.flatMap((log) =>
              typeof log?.mercuryUserId === "string" ? [log.mercuryUserId] : [],
            ),
          ),
        ];
        return {
          status: "ready",
          metrics: { ...metrics, ...(await this.accountEmails(ids)) },
        };
      }
      if (!accounts) return { status: "ready", metrics };
      if (
        typeof metrics !== "object" ||
        metrics === null ||
        !("ids" in metrics) ||
        !Array.isArray(metrics.ids) ||
        metrics.ids.length > 50 ||
        !metrics.ids.every((id: unknown) => typeof id === "string")
      )
        throw new Error();
      if (
        app === "household-budget" &&
        date &&
        (!("date" in metrics) || metrics.date !== date)
      ) {
        throw new Error("Household Budget did not confirm the requested date");
      }
      return {
        status: "ready",
        metrics: { ...metrics, ...(await this.accountEmails(metrics.ids)) },
      };
    } catch {
      throw new BadGatewayException("App monitoring data unavailable");
    }
  }
}
