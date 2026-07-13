import { EntryForm } from "@/features/transactions/components/entry-form";

export const metadata = { title: "Add — Budget Tracker" };

export default function AddTransactionPage() {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-0.5 px-1">
        <span className="text-muted-foreground text-[13px] font-medium">
          New entry
        </span>
        <h1 className="text-xl font-bold tracking-tight">Add transaction</h1>
      </header>
      <EntryForm />
    </div>
  );
}
