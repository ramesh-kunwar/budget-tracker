/**
 * Orchestrates the app → Google Sheet mirror. Translates transaction mutations
 * into Sheets API calls, keeping the DB-side row map ({ txId: rowNumber }) in
 * step with the physical rows in the sheet.
 *
 * Every public function here is best-effort: it catches its own failures,
 * records them on the connection (status='error'), and never throws into the
 * caller's request path (see §5 of the system design). A dropped sync self-
 * heals on the next full resync.
 */
import type { TransactionRow } from "@/server/features/transactions/transaction.repository";
import {
  findAnyForSync,
  listAllForExport,
} from "@/server/features/transactions/transaction.repository";
import * as sheets from "./google.sheets";
import * as repo from "./google.repository";
import type { ConnectionRow } from "./google.repository";
import { ConnectionRevokedError, getValidAccessToken } from "./google.tokens";

/**
 * Amount as a real number in major units (e.g. 1200.5), so the sheet stores it
 * numerically — the currency number-format, SUMIF, and the Summary tab's QUERY
 * all depend on this being a number, not a text string. Division by 100 is the
 * only float op and is exact for the 2-decimal values we store.
 */
function formatAmount(amountMinor: number): number {
  return amountMinor / 100;
}

/** Cell values for one transaction — column A is always the stable id. */
function toRow(tx: TransactionRow): sheets.CellRow {
  return [
    tx.id,
    tx.occurredOn,
    tx.occurredAt.toISOString(),
    tx.type,
    formatAmount(tx.amountMinor),
    tx.categoryName,
    tx.paymentMethod,
    tx.note ?? "",
  ];
}

/**
 * Loads the connection if the user has an active one. Returns null when there
 * is nothing to sync (not connected, or previously revoked) — callers no-op.
 */
async function activeConnection(userId: string): Promise<ConnectionRow | null> {
  const connection = await repo.findConnection(userId);
  if (!connection || connection.status === "revoked") return null;
  return connection;
}

/** Records a sync failure without throwing (revoked handled specially). */
async function recordFailure(userId: string, error: unknown): Promise<void> {
  if (error instanceof ConnectionRevokedError) {
    // Token manager already marked the connection revoked.
    return;
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[google-sync] user=${userId}`, message);
  await repo.markStatus(userId, "error", message).catch(() => {});
}

/**
 * Full (re)dump: ensure a spreadsheet exists, clear it, write every current
 * transaction, and rebuild the row map. This is the safety net — it always
 * produces a consistent sheet + map, healing any drift. Used on connect and
 * on the manual "Resync" button.
 */
export async function fullResync(userId: string): Promise<void> {
  const connection = await activeConnection(userId);
  if (!connection) return;

  try {
    const accessToken = await getValidAccessToken(connection);

    let spreadsheetId = connection.spreadsheetId;
    if (!spreadsheetId) {
      const created = await sheets.createSpreadsheet(accessToken);
      spreadsheetId = created.spreadsheetId;
    } else {
      // Sheet may have been deleted by the user — recreate on 404.
      try {
        await sheets.clearBelowHeader(accessToken, spreadsheetId);
      } catch (error) {
        if (error instanceof Error && error.name === "SheetNotFoundError") {
          const created = await sheets.createSpreadsheet(accessToken);
          spreadsheetId = created.spreadsheetId;
        } else {
          throw error;
        }
      }
    }

    const rows = await listAllForExport(userId);
    const rowMap: Record<string, number> = {};
    if (rows.length > 0) {
      const cellRows = rows.map(toRow);
      await sheets.writeRows(accessToken, spreadsheetId, 2, cellRows);
      // Rows start at 2 (row 1 is the header) in dump order.
      rows.forEach((tx, i) => {
        rowMap[tx.id] = i + 2;
      });
    }

    await repo.updateSpreadsheet(userId, spreadsheetId, rowMap);
  } catch (error) {
    await recordFailure(userId, error);
  }
}

/** Appends a newly created transaction and records its row. */
export async function syncCreate(userId: string, txId: string): Promise<void> {
  const connection = await activeConnection(userId);
  if (!connection?.spreadsheetId) {
    // No sheet yet → a full resync will pick this up. If connected but never
    // dumped, kick a full resync so the row lands somewhere consistent.
    if (connection) await fullResync(userId);
    return;
  }

  try {
    const tx = await findAnyForSync(userId, txId);
    if (!tx) return;
    const accessToken = await getValidAccessToken(connection);
    const rowNumber = await sheets.appendRow(
      accessToken,
      connection.spreadsheetId,
      toRow(tx),
    );
    await repo.updateRowMap(userId, {
      ...connection.sheetRowMap,
      [txId]: rowNumber,
    });
  } catch (error) {
    await recordFailure(userId, error);
  }
}

/** Rewrites the row of an updated transaction (falls back to append). */
export async function syncUpdate(userId: string, txId: string): Promise<void> {
  const connection = await activeConnection(userId);
  if (!connection?.spreadsheetId) return;

  try {
    const tx = await findAnyForSync(userId, txId);
    if (!tx) return;
    const accessToken = await getValidAccessToken(connection);
    const rowNumber = connection.sheetRowMap[txId];

    if (!rowNumber) {
      // We never recorded this row (e.g. created while disconnected) — append.
      const appended = await sheets.appendRow(
        accessToken,
        connection.spreadsheetId,
        toRow(tx),
      );
      await repo.updateRowMap(userId, {
        ...connection.sheetRowMap,
        [txId]: appended,
      });
      return;
    }

    await sheets.writeRow(
      accessToken,
      connection.spreadsheetId,
      rowNumber,
      toRow(tx),
    );
    await repo.updateRowMap(userId, connection.sheetRowMap);
  } catch (error) {
    await recordFailure(userId, error);
  }
}

/**
 * Removes the transaction's row and shifts the row map: every row below the
 * deleted one moves up by one. Used for both soft-delete and — via the app —
 * anything that should disappear from the backup.
 */
export async function syncDelete(userId: string, txId: string): Promise<void> {
  const connection = await activeConnection(userId);
  if (!connection?.spreadsheetId) return;

  const rowNumber = connection.sheetRowMap[txId];
  if (!rowNumber) return; // not in the sheet, nothing to remove

  try {
    const accessToken = await getValidAccessToken(connection);
    const sheetId = await sheets.getSheetId(
      accessToken,
      connection.spreadsheetId,
    );
    await sheets.deleteRow(
      accessToken,
      connection.spreadsheetId,
      sheetId,
      rowNumber,
    );

    // Deleting row N shifts every row > N up by one.
    const nextMap: Record<string, number> = {};
    for (const [id, row] of Object.entries(connection.sheetRowMap)) {
      if (id === txId) continue;
      nextMap[id] = row > rowNumber ? row - 1 : row;
    }
    await repo.updateRowMap(userId, nextMap);
  } catch (error) {
    await recordFailure(userId, error);
  }
}
