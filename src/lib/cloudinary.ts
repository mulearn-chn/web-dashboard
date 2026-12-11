import crypto from "node:crypto";

export type CloudinaryUploadResult = {
  url: string;
  publicId: string;
  width: number;
  height: number;
};

export type CloudinaryFileResult = CloudinaryUploadResult & {
  resourceType: string;
  bytes: number;
};

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const BLOCKED_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "ps1",
  "vbs",
  "js",
  "mjs",
  "jar",
  "apk",
  "sh",
  "php",
  "html",
  "htm",
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function cloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Image and file uploads are not configured yet. Add the Cloudinary credentials to the portal environment."
    );
  }

  return { cloudName, apiKey, apiSecret };
}

function signedPayload(apiKey: string, apiSecret: string, folder: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const toSign = `folder=${safeFolder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  return { timestamp, safeFolder, signature, apiKey };
}

export function validateImageFile(file: File) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Unsupported image type. Upload JPG, PNG, WebP, or AVIF.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image exceeds 10 MB limit.");
  }
}

export function validateAttachment(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (BLOCKED_EXTENSIONS.has(extension)) {
    throw new Error("That file type can’t be uploaded. Use an image, PDF, document, or archive.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Files must be 10 MB or smaller.");
  }
  if (file.size === 0) {
    throw new Error("That file looks empty. Try another one.");
  }
}

/**
 * Uploads an image and returns its public HTTPS URL. Used for event posters and
 * form banners; the storage details stay hidden from the portal UI.
 */
export async function uploadImageToCloudinary(
  file: File,
  folder = "mulearn-chn/uploads"
): Promise<CloudinaryUploadResult> {
  const { cloudName, apiKey, apiSecret } = cloudinaryConfig();
  validateImageFile(file);

  const { timestamp, safeFolder, signature } = signedPayload(
    apiKey,
    apiSecret,
    folder
  );

  const payload = new FormData();
  payload.append("file", file);
  payload.append("api_key", apiKey);
  payload.append("timestamp", String(timestamp));
  payload.append("folder", safeFolder);
  payload.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: payload }
  );

  const json = (await res.json()) as {
    secure_url?: string;
    public_id?: string;
    width?: number;
    height?: number;
    error?: { message?: string };
  };

  if (!res.ok || !json.secure_url || !json.public_id) {
    throw new Error(json.error?.message || "Image upload failed.");
  }

  return {
    url: json.secure_url,
    publicId: json.public_id,
    width: json.width ?? 0,
    height: json.height ?? 0,
  };
}

/**
 * Uploads any accepted document (image, PDF, DOCX, ZIP, …) and returns a public
 * HTTPS URL. The resource type is detected automatically.
 */
export async function uploadFileToCloudinary(
  file: File,
  folder = "mulearn-chn/attachments"
): Promise<CloudinaryFileResult> {
  const { cloudName, apiKey, apiSecret } = cloudinaryConfig();
  validateAttachment(file);

  const { timestamp, safeFolder, signature } = signedPayload(
    apiKey,
    apiSecret,
    folder
  );

  const payload = new FormData();
  payload.append("file", file);
  payload.append("api_key", apiKey);
  payload.append("timestamp", String(timestamp));
  payload.append("folder", safeFolder);
  payload.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`,
    { method: "POST", body: payload }
  );

  const json = (await res.json()) as {
    secure_url?: string;
    public_id?: string;
    width?: number;
    height?: number;
    bytes?: number;
    resource_type?: string;
    error?: { message?: string };
  };

  if (!res.ok || !json.secure_url || !json.public_id) {
    throw new Error(json.error?.message || "File upload failed.");
  }

  return {
    url: json.secure_url,
    publicId: json.public_id,
    width: json.width ?? 0,
    height: json.height ?? 0,
    bytes: json.bytes ?? file.size,
    resourceType: json.resource_type ?? "raw",
  };
}
