import { BadGatewayException, Controller, Get, Inject, Req, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "./auth/auth.service";

@Controller("admin/monitoring")
export class MonitoringController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Get("poo-diary/activity")
  async activity(@Req() request: Request) {
    if (!(await this.auth.getAdmin(request))) throw new UnauthorizedException();

    const development = process.env.NODE_ENV !== "production";
    const key = process.env.MERCURY_CURATION_MONITORING_API_KEY?.trim() || (development ? "dev" : "");
    const origin = process.env.POO_DIARY_MONITORING_API_URL || (development ? "http://localhost:3101" : "");
    if (!key || !origin) return { status: "unconfigured" };

    try {
      const url = new URL(origin);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
      url.pathname = url.pathname.replace(/\/$/, "") + "/monitoring/v1/usage";
      url.search = "?days=30";
      const response = await fetch(url, {
        headers: { "X-Mercury-Curation-Key": key },
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error();
      return { status: "ready", metrics: await response.json() };
    } catch {
      throw new BadGatewayException("Poo Diary metrics unavailable");
    }
  }
}
