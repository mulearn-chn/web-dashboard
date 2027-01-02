export const GALLERY_LIMIT = 24;
export const galleryFolder = (id: string) => "mulearn-chn/gallery/" + id;

// Allow only original Cloudinary image URLs from this event. Transformations
// for thumbnails are added at render time, never supplied by the editor.
export function validGallery(value: unknown, id: string, cloud?: string): value is string[] {
  if (!Array.isArray(value) || value.length > GALLERY_LIMIT || new Set(value).size !== value.length) return false;
  return value.every(url => {
    if (!cloud || typeof url !== "string" || url.length > 1024) return false;
    const prefix = "https://res.cloudinary.com/" + cloud + "/image/upload/";
    if (!url.startsWith(prefix)) return false;
    const path = url.slice(prefix.length).replace(/^v\d+\//, "");
    const folder = galleryFolder(id) + "/";
    return path.startsWith(folder) && /^[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|avif)$/i.test(path.slice(folder.length));
  });
}
