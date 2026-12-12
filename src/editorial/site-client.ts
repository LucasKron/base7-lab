import { request } from "./client";
import type { AdminSite, SiteFields } from "./types";

export const getSite = () => request<AdminSite>("site");
export const saveSite = (version: number, draft: SiteFields) =>
  request<AdminSite>("site", "PUT", { version, draft });
export const publishSite = (version: number) =>
  request<AdminSite>("site", "POST", { version });
