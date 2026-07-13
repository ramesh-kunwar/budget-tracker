import { EditForm } from "@/features/transactions/components/edit-form";

export const metadata = { title: "Edit — Budget Tracker" };

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-0.5 px-1">
        <span className="text-muted-foreground text-[13px] font-medium">
          Edit entry
        </span>
        <h1 className="text-xl font-bold tracking-tight">Edit transaction</h1>
      </header>
      <EditForm id={id} />
    </div>
  );
}
