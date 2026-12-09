import { db, PRIVATE_BUCKET } from "./db";
export const MEDIA_BUCKET = "ks-media";
const sniff = (b: Buffer): { mime: string; ext: string } | null => {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
};
/** Public property or article image. The file's real type is checked from its first bytes, not the name the browser claims. Max 1.5 MB. */
export async function uploadImage(file: FormDataEntryValue | null, folder: string): Promise<{ path?: string; error?: string }> {
  if (!file || typeof file === "string" || !(file as File).size) return {}; const f = file as File;
  if (f.size > 1.5 * 1024 * 1024) return { error: "The image is larger than 1.5 MB." };
  const buf = Buffer.from(await f.arrayBuffer()); const t = sniff(buf); if (!t) return { error: "Upload a JPG, PNG or WebP image." };
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${t.ext}`;
  const { error } = await db().storage.from(MEDIA_BUCKET).upload(path, buf, { contentType: t.mime, upsert: false });
  if (error) { console.error("[media]", error.message); return { error: "Upload failed. Please try again." }; }
  return { path };
}
export const mediaUrl = (path?: string | null) => (path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${path}` : "");
/** Supplier verification documents: private bucket, PDF or image, max 3 MB. */
export async function uploadPrivate(file: FormDataEntryValue | null, folder: string): Promise<{ path?: string; error?: string }> {
  if (!file || typeof file === "string" || !(file as File).size) return {}; const f = file as File;
  if (f.size > 3 * 1024 * 1024) return { error: "The file is larger than 3 MB." };
  const buf = Buffer.from(await f.arrayBuffer()); const img = sniff(buf); const pdf = buf.slice(0, 5).toString() === "%PDF-";
  if (!img && !pdf) return { error: "Upload a PDF, JPG, PNG or WebP file." };
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${pdf ? "pdf" : img!.ext}`;
  const { error } = await db().storage.from(PRIVATE_BUCKET).upload(path, buf, { contentType: pdf ? "application/pdf" : img!.mime, upsert: false });
  if (error) { console.error("[upload]", error.message); return { error: "Upload failed. Please try again." }; }
  return { path };
}
export async function signedUrl(path: string | null | undefined): Promise<string | null> { if (!path) return null; const { data } = await db().storage.from(PRIVATE_BUCKET).createSignedUrl(path, 600); return data?.signedUrl || null; }
