import { Suspense } from "react";
import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = { title: "Log in — Budget Tracker" };

export default function LoginPage() {
  return (
    <Suspense>
      <AuthForm mode="login" />
    </Suspense>
  );
}
