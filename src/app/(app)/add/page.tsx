import { EntryForm } from "@/features/transactions/components/entry-form";

export const metadata = { title: "Add — Budget Tracker" };

export default function AddTransactionPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-bold">Add transaction</h1>
      <EntryForm />
    </div>
  );
}
