export type ErrorCode =
  | "INVALID" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND"
  | "CONFLICT" | "UNAVAILABLE" | "RATE_LIMITED";

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fields?: Record<string, string> } };

export type Admin = { email: string; expiresAt: string };
export type ProjectImage = { id: string; width: number; height: number; alt: string; src: string };
export type ProjectFields = { title: string; description: string; url: string | null };
export type Project = ProjectFields & { id: string; images: ProjectImage[]; publishedAt: string };
export type PublicationStatus = "draft" | "published";

// status indica se há uma versão pública. Os campos abaixo são sempre os do editor.
export type AdminProject = ProjectFields & {
  id: string;
  images: ProjectImage[];
  version: number;
  status: PublicationStatus;
  publishedAt: string | null;
  hasChanges: boolean;
};
export type ProjectInput = ProjectFields & {
  images: ({ id: string; alt: string } | { file: File; alt: string })[];
};
export type Contact = { type: "email" | "whatsapp" | "url"; label: string; address: string };
export type SiteFields = {
  heroTitle: string;
  heroLead: string;
  aboutTitle: string;
  aboutLead: string;
  metaDescription: string;
  contact: Contact | null;
};
export type AdminSite = {
  version: number;
  draft: SiteFields | null;
  published: SiteFields | null;
  hasChanges: boolean;
};
