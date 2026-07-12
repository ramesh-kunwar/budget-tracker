import { requireUserId, withErrorHandling } from "@/server/lib/http";
import { exportCsv } from "@/server/features/transactions/transaction.service";

export const GET = withErrorHandling(async () => {
  const userId = await requireUserId();
  const csv = await exportCsv(userId);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="transactions.csv"',
    },
  });
});
