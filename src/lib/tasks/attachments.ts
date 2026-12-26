// Topşiriq hujjatlari qoidalari: kim qöşa oladi, kim öçira oladi va fayl qayerda saqlanadi.
// Kim köra olişini server hal qiladi (canViewTask). Sof mantiq (DB yöq): API, server amallari va
// UI bir xil qoidaga tayanadi va unit-testlar bilan tekşiriladi.

/** Bitta topşiriqqa biriktiriladigan hujjatlar soni çegarasi. */
export const MAX_TASK_ATTACHMENTS = 20;

/**
 * `manager`: topşiriqni boşqara oladigan xodim (canManageStudioTask: bergan xodim, rahbariyat,
 * loyiha muharriri) yoki tizim egasi. Studiya hujjat qöşmaydi, u öz faylini «Javobim» orqali yuboradi.
 */
export type AttachmentViewer = { id: string; position: string; manager: boolean };

export function canAddTaskAttachments(viewer: AttachmentViewer): boolean {
  return viewer.position !== "kontragent" && viewer.manager;
}

/** Öçiriş: hujjatni yuklagan xodim yoki topşiriqni boşqaruvçi. */
export function canDeleteTaskAttachment(viewer: AttachmentViewer, uploadedByUserId: string | null | undefined): boolean {
  if (viewer.position === "kontragent") return false;
  return viewer.manager || (!!uploadedByUserId && uploadedByUserId === viewer.id);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: string | null | undefined): v is string {
  return !!v && UUID.test(v);
}

/** Diskdagi papka (yuklamalar ildiziga nisbatan): eski yozuvlar bilan bir xil joy. */
export function taskAttachmentDir(taskId: string): string {
  return `task-attachments/${taskId}`;
}

/** `fileUrl` (/api/files/task-attachments/<taskId>/<fayl>) → papka va fayl nomi. */
export function parseTaskAttachmentUrl(fileUrl: string | null | undefined): { taskId: string; fileName: string } | null {
  const m = /^\/api\/files\/task-attachments\/([^/]+)\/([^/]+)$/.exec(fileUrl ?? "");
  if (!m || !isUuid(m[1]) || m[2] === "." || m[2] === "..") return null;
  return { taskId: m[1], fileName: m[2] };
}
