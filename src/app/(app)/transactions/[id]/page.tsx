import { EditForm } from "@/features/transactions/components/edit-form";

export const metadata = { title: "Edit — Budget Tracker" };

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-bold">Edit transaction</h1>
      <EditForm id={id} />
    </div>
  );
}
