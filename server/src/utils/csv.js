/**
 * Converts rows into CSV text (RFC 4180 quoting). Cells that start with
 * = + - @ are prefixed with ' so spreadsheet apps don't run them as
 * formulas (CSV injection).
 */
function toCsvCell(value) {
  if (value === null || value === undefined) return '';
  let s = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(columns, rows) {
  const header = columns.map((c) => toCsvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => toCsvCell(row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
}

module.exports = { toCsv, toCsvCell };
