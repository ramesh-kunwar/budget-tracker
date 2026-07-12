import { Suspense } from "react";
import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata = { title: "Sign up — Budget Tracker" };

export default function SignupPage() {
  return (
    <Suspense>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
