import "server-only";
import { mkdir, readFile, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { PassThrough, Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeWebReadableStream } from "node:stream/web";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { del, get, head, list, put } from "@vercel/blob";
import { BLOCKED_UPLOAD_EXTS } from "@/lib/files/file-kind";
import { INCOMING_HEADER, type FileArg } from "@/lib/files/send";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "./uploads";
const MAX_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 104857600);

/** Yuklaş hajmi çegarasi (bayt) — server va (prop orqali) mijoz uçun yagona haqiqat manbai. */
export const MAX_UPLOAD_BYTES = MAX_BYTES;

/** Fayl kengaytmasi bajariladigan/aktiv-kontent qora röyxatida bölsa, true qaytaradi. */
export function isForbiddenExt(fileName: string): boolean {
  return FORBIDDEN_EXT.has(extname(fileName).toLowerCase());
}

// Bosqiç hujjatlari HAR QANDAY formatni qabul qiladi. Minimal xavfsizlik çorasi =
// bajariladigan/aktiv-kontent qora röyxati (fayllar `Content-Disposition: inline` bilan
// beriladi, şuning uçun skript işga tuşira oladigan markup — .html/.svg va h.k. — ilova
// originida saqlangan XSS'ning oldini oliş uçun bloklanadi).
const FORBIDDEN_EXT = new Set(BLOCKED_UPLOAD_EXTS.map((e) => `.${e}`));

export type StoredFile = {
  url: string;
  fileName: string;
  originalName: string;
  size: number;
  mimeType: string;
};

/**
 * Fayllar ombori. BLOB_READ_WRITE_TOKEN berilgan bölsa (Vercel), fayllar Vercel Blob omboriga yopiq
 * (private) rejimda yoziladi: ularni faqat server öqiydi va /api/files orqali ruxsat tekşiruvidan
 * keyin beradi. Token bölmasa, UPLOAD_DIR diskiga yoziladi. Ikkala holatda ham kalit bir xil:
 * `<subdir>/<fileName>`, manzil esa `/api/files/<subdir>/<fileName>`.
 */
const blobEnabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;

/** Oqimni omborga yozadi. Xatolikda yarim yozilgan fayl qolmaydi. */
async function writeObject(key: string, source: Readable, contentType: string): Promise<void> {
  if (blobEnabled()) {
    await put(key, source, { access: "private", addRandomSuffix: false, contentType });
    return;
  }
  const path = join(UPLOAD_DIR, key);
  await mkdir(dirname(path), { recursive: true });
  try {
    await pipeline(source, createWriteStream(path));
  } catch (err) {
    await unlink(path).catch(() => {});
    throw err;
  }
}

async function removeObject(key: string): Promise<void> {
  if (blobEnabled()) await del(key);
  else await unlink(join(UPLOAD_DIR, key));
}

/**
 * Kelayotgan oqimni xotiraga yiğmasdan omborga uzatadi va hajm çegarasini yöl-yölakay tekşiradi
 * (yolğon Content-Length bilan katta faylni ötkazib bölmaydi). Yozilgan baytlar sonini qaytaradi.
 */
async function writeCapped(key: string, input: Readable, contentType: string): Promise<number> {
  let bytes = 0;
  const cap = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      bytes += chunk.length;
      if (bytes > MAX_BYTES) cb(new Error("file_too_large"));
      else cb(null, chunk);
    },
  });
  const source = new PassThrough();
  const results = await Promise.allSettled([pipeline(input, cap, source), writeObject(key, source, contentType)]);
  const failed = results.find((r): r is PromiseRejectedResult => r.status === "rejected");
  if (failed) {
    await removeObject(key).catch(() => {});
    throw failed.reason;
  }
  return bytes;
}

export async function storeFile(file: File, subdir: string): Promise<StoredFile> {
  if (file.size > MAX_BYTES) throw new Error("file_too_large");
  return storeStream(file.stream(), { fileName: file.name, subdir, mimeType: file.type });
}

/** Faylni toğridan-toğri sörov tanasi (body) oqimidan saqlaydi: katta fayl ham kam xotira oladi. */
export async function storeStream(
  body: NodeWebReadableStream<Uint8Array> | ReadableStream<Uint8Array> | null,
  opts: { fileName: string; subdir: string; mimeType?: string | null; declaredSize?: number | null }
): Promise<StoredFile> {
  if (!body) throw new Error("file_empty");
  const ext = extname(opts.fileName).toLowerCase();
  if (FORBIDDEN_EXT.has(ext)) throw new Error("ext_forbidden");
  // Mijozning özi hajm çegarasidan oşganini aytsa, tezda rad etamiz.
  if (opts.declaredSize != null && opts.declaredSize > MAX_BYTES) throw new Error("file_too_large");

  const fileName = `${randomUUID()}${ext}`;
  const key = `${opts.subdir}/${fileName}`;
  const mimeType = opts.mimeType || "application/octet-stream";
  const size = await writeCapped(key, Readable.fromWeb(body as NodeWebReadableStream<Uint8Array>), mimeType);
  if (size === 0) {
    await removeObject(key).catch(() => {});
    throw new Error("file_empty");
  }
  return { url: `/api/files/${key}`, fileName, originalName: opts.fileName, size, mimeType };
}

const INCOMING_KEY = /^incoming\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Brauzer oldindan yuklagan katta faylning kaliti (`lib/files/send.ts`). Boşqa hech qanday kalit ötmaydi. */
export const isIncomingKey = (key: unknown): key is string => typeof key === "string" && INCOMING_KEY.test(key);

/** Oldindan yuklangan faylni oçib `read` ga beradi, keyin vaqtinça nusxasini öçiradi. */
async function takeIncoming<T>(key: string, read: (stream: ReadableStream<Uint8Array>) => Promise<T>): Promise<T> {
  if (!blobEnabled() || !isIncomingKey(key)) throw new Error("file_empty");
  const file = await get(key, { access: "private" });
  if (!file || file.statusCode !== 200) throw new Error("file_empty");
  try {
    return await read(file.stream);
  } finally {
    await del(key).catch(() => {});
  }
}

/** Yuklaş sörovidagi faylni saqlaydi: sörov tanasidan yoki oldindan yuklangan nusxadan. */
export async function storeRequest(req: Request, opts: { fileName: string; subdir: string }): Promise<StoredFile> {
  const mimeType = req.headers.get("content-type");
  const incoming = req.headers.get(INCOMING_HEADER);
  if (incoming) return takeIncoming(incoming, (stream) => storeStream(stream, { ...opts, mimeType }));
  const declared = Number(req.headers.get("content-length"));
  return storeStream(req.body, { ...opts, mimeType, declaredSize: declared > 0 ? declared : null });
}

/** Server amaliga kelgan faylni qaytaradi: özini yoki oldindan yuklangan nusxasini. */
export async function readFileArg(arg: FileArg): Promise<File> {
  if (arg instanceof File) return arg;
  const bytes = await takeIncoming(arg.incoming, (stream) => new Response(stream).arrayBuffer());
  return new File([bytes], String(arg.name), { type: String(arg.type) });
}

/** Tugallanmagan yuklaşlardan qolgan, bir kundan eski vaqtinça fayllarni öçiradi. */
export async function cleanIncoming(): Promise<number> {
  if (!blobEnabled()) return 0;
  const before = Date.now() - 24 * 60 * 60 * 1000;
  let removed = 0;
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "incoming/", cursor });
    const old = page.blobs.filter((b) => b.uploadedAt.getTime() < before).map((b) => b.pathname);
    if (old.length > 0) await del(old);
    removed += old.length;
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return removed;
}

/**
 * Obyektning butun papkasini öçiradi (`task-attachments/<id>` kabi). Yöl yuklamalar ildizidan
 * çiqib ketsa (`..`, absolyut yöl), hech narsa öçirilmaydi.
 */
export async function deleteUploadDir(subdir: string): Promise<void> {
  const root = resolve(UPLOAD_DIR);
  const target = resolve(root, subdir);
  if (target === root || !target.startsWith(root + sep)) return;
  if (!blobEnabled()) {
    await rm(target, { recursive: true, force: true });
    return;
  }
  const prefix = `${relative(root, target).split(sep).join("/")}/`;
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, cursor });
    if (page.blobs.length > 0) await del(page.blobs.map((b) => b.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
}

export async function deleteFileByUrl(url: string): Promise<void> {
  try {
    await removeObject(url.replace(/^\/api\/files\//, ""));
  } catch {
    // Allaqaçon yöq: eʼtibor bermaymiz.
  }
}

export type DownloadableFile = {
  /** Ombordagi kalit, miniatura keşi uçun ham kerak. */
  key: string;
  size: number;
  /** Faylni xotiraga yiğmasdan oqim qilib oçadi. */
  open(): Promise<ReadableStream<Uint8Array>>;
};

/**
 * Yuklab oliş uçun saqlangan faylni hajmi bilan topadi, lekin hali öqimaydi: route uni oqim qilib
 * uzatadi. `basename` söralgan nomdan har qanday path traversal'ni olib taşlaydi.
 */
export async function fileForDownload(subdir: string, fileName: string): Promise<DownloadableFile | null> {
  const key = `${subdir}/${basename(fileName)}`;
  try {
    if (blobEnabled()) {
      const { size } = await head(key);
      return {
        key,
        size,
        async open() {
          const file = await get(key, { access: "private" });
          if (!file || file.statusCode !== 200) throw new Error("not_found");
          return file.stream;
        },
      };
    }
    const path = join(UPLOAD_DIR, key);
    const st = await stat(path);
    if (!st.isFile()) return null;
    return { key, size: st.size, open: async () => Readable.toWeb(createReadStream(path)) as unknown as ReadableStream<Uint8Array> };
  } catch {
    return null;
  }
}

/** Kiçraytirilgan rasmlar keşi (`.thumbs/<nom>`): asosiy fayllar bilan bir omborda. */
export async function readThumb(name: string): Promise<Buffer | null> {
  const key = `.thumbs/${name}`;
  try {
    if (!blobEnabled()) return await readFile(join(UPLOAD_DIR, key));
    const file = await get(key, { access: "private" });
    if (!file || file.statusCode !== 200) return null;
    return Buffer.from(await new Response(file.stream).arrayBuffer());
  } catch {
    return null;
  }
}

export async function writeThumb(name: string, data: Buffer): Promise<void> {
  try {
    if (blobEnabled()) {
      await put(`.thumbs/${name}`, data, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "image/webp" });
      return;
    }
    // Avval vaqtinça nom, keyin almaştiriş: yarim yozilgan fayl heç qaçon öqilmaydi.
    const dir = join(UPLOAD_DIR, ".thumbs");
    await mkdir(dir, { recursive: true });
    const tmp = join(dir, `.${name}.${randomUUID()}.tmp`);
    await writeFile(tmp, data);
    await rename(tmp, join(dir, name));
  } catch {
    // Keş yozilmasa ham rasm köringan böladi.
  }
}
