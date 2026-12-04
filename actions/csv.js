function parseCsv(text) {
  return String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(",").map((cell) => cell.trim()));
}

function toCsv(headers, rows) {
  const lines = [headers.join(",")];
  rows.forEach((row) => {
    lines.push(row.map((cell) => String(cell ?? "")).join(","));
  });
  return `\uFEFF${lines.join("\n")}\n`;
}

module.exports = {
  parseCsv,
  toCsv,
};
