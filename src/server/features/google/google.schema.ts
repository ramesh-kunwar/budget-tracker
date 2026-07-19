/**
 * Shared shape of the mirror spreadsheet — imported by both the Sheets client
 * and the formatting module (kept here to avoid a circular import between them).
 */

/** Header row; column A is the stable transaction id key. */
export const HEADER_ROW = [
  "id",
  "date",
  "time",
  "type",
  "amount",
  "category",
  "payment_method",
  "note",
];

/** The tab the app owns and rewrites: the raw transaction mirror. */
export const SHEET_TITLE = "Transactions";

/** The tab the user owns: live-formula summary, never rewritten by the app. */
export const SUMMARY_TITLE = "Summary";

export type CellRow = (string | number)[];

/** 0-based column index → spreadsheet letter (0 → A, 1 → B, …). */
export function columnLetter(index: number): string {
  let n = index;
  let letter = "";
  do {
    letter = String.fromCharCode(65 + (n % 26)) + letter;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letter;
}
