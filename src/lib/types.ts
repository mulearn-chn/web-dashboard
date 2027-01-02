export type PortalRole = "admin" | "documentation" | "event_admin";

export type PortalMember = {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  role: PortalRole;
  created_at: string;
  allowed_event_ids?: string[];
};

export type EventAdmin = {
  id: string;
  event_id: string;
  email: string;
  full_name: string;
  organization: string;
  invited_by: string | null;
  created_at: string;
};

export type EventStatus = "draft" | "published" | "archived";

export type PortalEvent = {
  id: string;
  title: string;
  slug: string;
  tag: string;
  academic_year: string;
  event_month: string;
  event_date_label: string;
  event_sort_date: string;
  description: string;
  poster_url: string;
  gallery_urls?: string[];
  is_featured: boolean;
  status: EventStatus;
  created_at: string;
  updated_at: string;
};

export type FormFieldType =
  | "record_link"
  | "text"
  | "textarea"
  | "file"
  | "checkbox"
  | "multiselect"
  | "select"
  | "radio"
  | "user"
  | "date"
  | "tel"
  | "email"
  | "url"
  | "number"
  | "currency"
  | "percent"
  | "duration"
  | "rating"
  | "barcode";

export type FormField = {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: string[];
  multiple?: boolean;
  accept?: string;
  page?: number;
};

export type UploadedFile = {
  url: string;
  name: string;
  size: number;
  type: string;
};

export type FormAnswer = string | string[] | UploadedFile | UploadedFile[];

export function isUploadedFile(value: unknown): value is UploadedFile {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const file = value as Partial<UploadedFile>;
  return (
    typeof file.url === "string" &&
    typeof file.name === "string" &&
    typeof file.size === "number"
  );
}

export function formatAnswer(value: FormAnswer | undefined): string {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) {
    return value.map((item) => formatAnswer(item as FormAnswer)).join(" | ");
  }
  if (isUploadedFile(value)) return value.url;
  return String(value);
}

export type RsvpForm = {
  id: string;
  event_id: string | null;
  title: string;
  description: string;
  subdomain_slug: string;
  banner_url: string | null;
  organized_by?: string;
  organizer_logo_url?: string | null;
  accent_color?: string | null;
  fields: FormField[];
  max_responses: number | null;
  is_open: boolean;
  export_token: string;
  created_at: string;
  updated_at: string;
  response_count?: number;
};

export type RsvpResponse = {
  id: string;
  form_id: string;
  respondent_name: string;
  respondent_email: string;
  answers: Record<string, FormAnswer>;
  submitted_at: string;
};

export const RESERVED_SUBDOMAINS = new Set(
  (process.env.NEXT_PUBLIC_PORTAL_RESERVED_SUBDOMAINS ?? "www,portal,admin,api,mail")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

export const SUBDOMAIN_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/;

export function normalizeSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}
