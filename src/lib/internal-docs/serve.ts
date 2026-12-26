import "server-only";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";

/** Faylni xotiraga yuklamasdan diskdan oqim sifatida uzatish uchun tana. */
export function fileStream(path: string): ReadableStream<Uint8Array> {
  return Readable.toWeb(createReadStream(path)) as unknown as ReadableStream<Uint8Array>;
}
