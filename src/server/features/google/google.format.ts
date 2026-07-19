/**
 * One-time visual styling for the mirror spreadsheet. Everything here is
 * applied ONCE at sheet creation and lives on cells/columns/tabs — not on
 * values — so it survives the full re-dump (which only clears values). The
 * Summary tab is built entirely from live formulas that reference the
 * Transactions tab, so it auto-updates and the app never rewrites it.
 */
import {
  columnLetter,
  HEADER_ROW,
  SHEET_TITLE,
  SUMMARY_TITLE,
} from "./google.schema";

const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";

// Brand-ish palette (0..1 float RGB, as the Sheets API wants).
const HEADER_BG = { red: 0.11, green: 0.15, blue: 0.23 }; // slate-900-ish
const HEADER_FG = { red: 1, green: 1, blue: 1 };
const INCOME_BG = { red: 0.9, green: 0.97, blue: 0.92 }; // faint green
const EXPENSE_BG = { red: 0.99, green: 0.93, blue: 0.93 }; // faint red
const SUMMARY_ACCENT = { red: 0.09, green: 0.55, blue: 0.38 }; // emerald

async function batchUpdate(
  accessToken: string,
  spreadsheetId: string,
  requests: unknown[],
): Promise<void> {
  const res = await fetch(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requests }),
  });
  if (!res.ok) {
    throw new Error(
      `Sheets batchUpdate failed: ${res.status} ${await res.text()}`,
    );
  }
}

async function writeValues(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  values: (string | number)[][],
): Promise<void> {
  const res = await fetch(
    `${SHEETS_API}/${spreadsheetId}/values/${encodeURIComponent(
      range,
    )}?valueInputOption=USER_ENTERED`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values }),
    },
  );
  if (!res.ok) {
    throw new Error(`Sheets values write failed: ${res.status}`);
  }
}

/**
 * Styles the Transactions tab: bold frozen colored header, a native filter on
 * every column, a currency format on the amount column, and green/red row
 * tints for income/expense via conditional formatting. Index of the amount
 * column (0-based) is derived from the header so it stays correct if columns
 * move.
 */
function transactionStylingRequests(sheetId: number): unknown[] {
  const amountCol = HEADER_ROW.indexOf("amount");
  const typeCol = HEADER_ROW.indexOf("type");
  const lastCol = HEADER_ROW.length;

  return [
    // Freeze the header row.
    {
      updateSheetProperties: {
        properties: { sheetId, gridProperties: { frozenRowCount: 1 } },
        fields: "gridProperties.frozenRowCount",
      },
    },
    // Header: bold, white, dark background, centered.
    {
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: {
          userEnteredFormat: {
            backgroundColor: HEADER_BG,
            horizontalAlignment: "CENTER",
            textFormat: {
              foregroundColor: HEADER_FG,
              bold: true,
              fontSize: 11,
            },
          },
        },
        fields:
          "userEnteredFormat(backgroundColor,horizontalAlignment,textFormat)",
      },
    },
    // Currency number format on the amount column (skip header).
    {
      repeatCell: {
        range: {
          sheetId,
          startRowIndex: 1,
          startColumnIndex: amountCol,
          endColumnIndex: amountCol + 1,
        },
        cell: {
          userEnteredFormat: {
            numberFormat: { type: "NUMBER", pattern: "#,##0.00" },
          },
        },
        fields: "userEnteredFormat.numberFormat",
      },
    },
    // A basic filter over the whole data range so users get sort/filter arrows.
    {
      setBasicFilter: {
        filter: {
          range: {
            sheetId,
            startRowIndex: 0,
            startColumnIndex: 0,
            endColumnIndex: lastCol,
          },
        },
      },
    },
    // Green tint for income rows.
    {
      addConditionalFormatRule: {
        rule: {
          ranges: [
            {
              sheetId,
              startRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: lastCol,
            },
          ],
          booleanRule: {
            condition: {
              type: "CUSTOM_FORMULA",
              values: [
                { userEnteredValue: `=$${columnLetter(typeCol)}2="income"` },
              ],
            },
            format: { backgroundColor: INCOME_BG },
          },
        },
        index: 0,
      },
    },
    // Red tint for expense rows.
    {
      addConditionalFormatRule: {
        rule: {
          ranges: [
            {
              sheetId,
              startRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: lastCol,
            },
          ],
          booleanRule: {
            condition: {
              type: "CUSTOM_FORMULA",
              values: [
                { userEnteredValue: `=$${columnLetter(typeCol)}2="expense"` },
              ],
            },
            format: { backgroundColor: EXPENSE_BG },
          },
        },
        index: 1,
      },
    },
    // Auto-resize all columns to fit content.
    {
      autoResizeDimensions: {
        dimensions: {
          sheetId,
          dimension: "COLUMNS",
          startIndex: 0,
          endIndex: lastCol,
        },
      },
    },
  ];
}

function summaryTitleRequests(summarySheetId: number): unknown[] {
  return [
    {
      updateSheetProperties: {
        properties: {
          sheetId: summarySheetId,
          gridProperties: { frozenRowCount: 1 },
        },
        fields: "gridProperties.frozenRowCount",
      },
    },
    // Style the two header cells (A1 label, and the section titles we write).
    {
      repeatCell: {
        range: { sheetId: summarySheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: {
          userEnteredFormat: {
            backgroundColor: SUMMARY_ACCENT,
            textFormat: {
              foregroundColor: HEADER_FG,
              bold: true,
              fontSize: 12,
            },
          },
        },
        fields: "userEnteredFormat(backgroundColor,textFormat)",
      },
    },
  ];
}

/**
 * Builds the whole spreadsheet in one shot: two tabs (Transactions + Summary),
 * all styling, and the live Summary formulas. Called once from createSpreadsheet.
 */
export async function applyInitialDesign(
  accessToken: string,
  spreadsheetId: string,
  transactionsSheetId: number,
  summarySheetId: number,
): Promise<void> {
  await batchUpdate(accessToken, spreadsheetId, [
    ...transactionStylingRequests(transactionsSheetId),
    ...summaryTitleRequests(summarySheetId),
  ]);

  // Live formulas on the Summary tab — they reference the Transactions tab and
  // recompute automatically whenever the mirror changes. The app never
  // rewrites this tab, so anything the user adds here is safe.
  const amountCol = columnLetter(HEADER_ROW.indexOf("amount"));
  const typeCol = columnLetter(HEADER_ROW.indexOf("type"));
  const categoryCol = columnLetter(HEADER_ROW.indexOf("category"));
  const T = SHEET_TITLE;

  // QUERY runs over the whole A:H range, so the column letters inside the query
  // string are the real sheet columns (D=type, E=amount, F=category). We filter
  // to expenses and group by category.
  const query = `select ${categoryCol}, sum(${amountCol}) where ${typeCol} = 'expense' group by ${categoryCol} order by sum(${amountCol}) desc label ${categoryCol} 'Category', sum(${amountCol}) 'Total'`;

  await writeValues(accessToken, spreadsheetId, `${SUMMARY_TITLE}!A1`, [
    ["Budget summary", ""],
    [
      "Total income",
      `=SUMIF(${T}!${typeCol}:${typeCol},"income",${T}!${amountCol}:${amountCol})`,
    ],
    [
      "Total expense",
      `=SUMIF(${T}!${typeCol}:${typeCol},"expense",${T}!${amountCol}:${amountCol})`,
    ],
    ["Net balance", "=B2-B3"],
    ["", ""],
    ["Spending by category (expenses)", ""],
    [`=QUERY(${T}!A:H, "${query}", 1)`, ""],
  ]);
}
