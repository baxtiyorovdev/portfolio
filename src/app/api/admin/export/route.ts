import { isAdmin } from "@/lib/admin-session";
import { findRange, getPageViews } from "@/lib/analytics";

const COLUMNS = ["time", "path", "referrer", "country", "region", "city", "device", "browser", "os", "visitor"];

/** Quotes a value, and keeps spreadsheets from running it as a formula. */
function cell(value: string | null): string {
  const text = value ?? "";
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

/** Page views of the selected range as CSV. Times are in Tashkent. */
export async function GET(request: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const range = findRange(new URL(request.url).searchParams.get("range"));
  const views = await getPageViews(range);
  if (!views) return Response.json({ error: "The database is not connected." }, { status: 503 });

  const lines = [COLUMNS.join(","), ...views.map((view) => COLUMNS.map((column) => cell(view[column])).join(","))];
  // The byte order mark tells Excel that the file is UTF-8.
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="visits-${range.key}-days.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
