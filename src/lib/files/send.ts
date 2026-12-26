// Vercel funksiyaga 4,5 MB dan katta sörovni ötkazmaydi. Bunday faylni brauzer avval yopiq omborning
// `incoming/` qismiga özi yuklaydi, serverga esa faqat kalitini beradi. Oddiy serverda va kiçik
// fayllarda hammasi bitta sörov bilan ketadi.
const DIRECT = process.env.NEXT_PUBLIC_DIRECT_UPLOADS === "1";
const BODY_LIMIT = 4 * 1024 * 1024;

export const INCOMING_HEADER = "x-incoming-file";

/** Server amaliga beriladigan fayl: özi yoki omborga oldindan yuklangan nusxasi. */
export type FileArg = File | { incoming: string; name: string; type: string };

const typeOf = (file: File) => file.type || "application/octet-stream";

/** Katta faylni omborga yuklab, kalitini qaytaradi. Kerak bölmasa, null. */
export async function sendAhead(file: File, onProgress?: (fraction: number) => void): Promise<string | null> {
  if (!DIRECT || file.size <= BODY_LIMIT) return null;
  const { upload } = await import("@vercel/blob/client");
  const key = `incoming/${crypto.randomUUID()}`;
  await upload(key, file, {
    access: "private",
    handleUploadUrl: "/api/files/incoming",
    contentType: typeOf(file),
    multipart: true,
    onUploadProgress: (e) => onProgress?.(e.percentage / 100),
  });
  return key;
}

/** Faylni yuklaş manziliga POST qiladi. */
export async function sendFile(url: string, file: File): Promise<Response> {
  const incoming = await sendAhead(file);
  const headers: Record<string, string> = { "content-type": typeOf(file) };
  if (!incoming) return fetch(url, { method: "POST", headers, body: file });
  return fetch(url, { method: "POST", headers: { ...headers, [INCOMING_HEADER]: incoming } });
}

/** Faylni server amaliga beriş uçun tayyorlaydi. */
export async function fileArg(file: File): Promise<FileArg> {
  const incoming = await sendAhead(file);
  return incoming ? { incoming, name: file.name, type: file.type } : file;
}
