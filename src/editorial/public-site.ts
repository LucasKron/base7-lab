import { readPublic } from "./server";
import type { SiteFields } from "./types";

export const getPublishedSite = () => readPublic<SiteFields | null>("site");
