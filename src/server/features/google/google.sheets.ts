/**
 * Minimal Google Sheets + Drive REST client (fetch-based). Only the handful
 * of operations the mirror needs: create a spreadsheet, append rows, update a
 * single row, delete a row, and clear the sheet.
 *
 * A "row" here is the array of cell values for one transaction. Column A is
 * always the transaction id (our stable key), so update/delete can find the
 * right row via the DB-side row map.
 */

import { applyInitialDesign } from "./google.format";
import {
  HEADER_ROW,
  SHEET_TITLE,
  SUMMARY_TITLE,
  type CellRow,
} from "./google.schema";

export { HEADER_ROW, SHEET_TITLE };
export type { CellRow };

const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

async function api<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${SHEETS_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`Google Sheets API ${res.status}: ${body}`);
    // Surface not-found so callers can recreate a deleted sheet.
    if (res.status === 404) err.name = "SheetNotFoundError";
    throw err;
  }
  return res.json() as Promise<T>;
}

/**
 * Creates a spreadsheet in the user's Drive with a single "Transactions" tab
 * and the header row. Returns its id and the numeric sheetId of the tab
 * (needed for row-delete requests). drive.file scope means the app can only
 * see files it created — this is one of them.
 */
export async function createSpreadsheet(
  accessToken: string,
): Promise<{ spreadsheetId: string; sheetId: number }> {
  const created = await api<{
    spreadsheetId: string;
    sheets: { properties: { sheetId: number; title: string } }[];
  }>(accessToken, "", {
    method: "POST",
    body: JSON.stringify({
      properties: { title: "Budget Tracker — Transactions" },
      // Two tabs: the raw mirror the app owns, and a Summary tab of live
      // formulas the user owns (see google.format.ts).
      sheets: [
        { properties: { title: SHEET_TITLE } },
        { properties: { title: SUMMARY_TITLE } },
      ],
    }),
  });
  const spreadsheetId = created.spreadsheetId;
  const byTitle = (title: string) =>
    created.sheets.find((s) => s.properties.title === title)!.properties
      .sheetId;
  const sheetId = byTitle(SHEET_TITLE);
  const summarySheetId = byTitle(SUMMARY_TITLE);

  await writeRow(accessToken, spreadsheetId, 1, HEADER_ROW);
  // One-time styling + the Summary tab's live formulas. Applied at creation so
  // it survives the value-only re-dump.
  await applyInitialDesign(accessToken, spreadsheetId, sheetId, summarySheetId);
  return { spreadsheetId, sheetId };
}

/** Looks up the numeric sheetId of the Transactions tab. */
export async function getSheetId(
  accessToken: string,
  spreadsheetId: string,
): Promise<number> {
  const data = await api<{
    sheets: { properties: { sheetId: number; title: string } }[];
  }>(accessToken, `/${spreadsheetId}?fields=sheets.properties`);
  const sheet =
    data.sheets.find((s) => s.properties.title === SHEET_TITLE) ??
    data.sheets[0];
  return sheet.properties.sheetId;
}

/** Overwrites the cells of a single 1-based row. */
export async function writeRow(
  accessToken: string,
  spreadsheetId: string,
  rowNumber: number,
  values: CellRow,
): Promise<void> {
  const range = `${SHEET_TITLE}!A${rowNumber}`;
  await api(
    accessToken,
    `/${spreadsheetId}/values/${encodeURIComponent(
      range,
    )}?valueInputOption=RAW`,
    {
      method: "PUT",
      body: JSON.stringify({ values: [values] }),
    },
  );
}

/**
 * Writes many rows at once starting at a 1-based row. Used for the full dump
 * on connect / resync.
 */
export async function writeRows(
  accessToken: string,
  spreadsheetId: string,
  startRow: number,
  rows: CellRow[],
): Promise<void> {
  if (rows.length === 0) return;
  const range = `${SHEET_TITLE}!A${startRow}`;
  await api(
    accessToken,
    `/${spreadsheetId}/values/${encodeURIComponent(
      range,
    )}?valueInputOption=RAW`,
    {
      method: "PUT",
      body: JSON.stringify({ values: rows }),
    },
  );
}

/** Appends a row at the bottom; returns the 1-based row it landed on. */
export async function appendRow(
  accessToken: string,
  spreadsheetId: string,
  values: CellRow,
): Promise<number> {
  const range = `${SHEET_TITLE}!A:A`;
  const res = await api<{ updates: { updatedRange: string } }>(
    accessToken,
    `/${spreadsheetId}/values/${encodeURIComponent(
      range,
    )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      body: JSON.stringify({ values: [values] }),
    },
  );
  // updatedRange looks like "Transactions!A42:H42" — pull the row number.
  const match = res.updates.updatedRange.match(/![A-Z]+(\d+):/);
  if (!match) throw new Error("Could not parse appended row number");
  return Number(match[1]);
}

/**
 * Physically deletes a 1-based row (shifting everything below up by one).
 * Callers must adjust their row map for the shift.
 */
export async function deleteRow(
  accessToken: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number,
): Promise<void> {
  await api(accessToken, `/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: "ROWS",
              startIndex: rowNumber - 1, // 0-based, inclusive
              endIndex: rowNumber, // exclusive
            },
          },
        },
      ],
    }),
  });
}

/** Clears every value below the header (row 1) for a full re-dump. */
export async function clearBelowHeader(
  accessToken: string,
  spreadsheetId: string,
): Promise<void> {
  const range = `${SHEET_TITLE}!A2:H`;
  await api(
    accessToken,
    `/${spreadsheetId}/values/${encodeURIComponent(range)}:clear`,
    { method: "POST" },
  );
}
