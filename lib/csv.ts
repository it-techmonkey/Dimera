/** Quotes a value, and stops spreadsheets from running customer text as a formula. */
export function csvCell(value: string | null | undefined) {
  const text = value ?? "";
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** A downloadable file. The leading BOM makes Excel read accents and Arabic correctly. */
export function csvResponse(rows: (string | null)[][], filename: string) {
  const body = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  return new Response(`\uFEFF${body}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
