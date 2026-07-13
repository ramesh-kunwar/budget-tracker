"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn, signUp } from "@/features/auth/auth-client";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const { error: authError } =
      mode === "login"
        ? await signIn.email({ email, password })
        : await signUp.email({
            name: name.trim() || email.split("@")[0],
            email,
            password,
          });

    setSubmitting(false);
    if (authError) {
      setError(
        mode === "login"
          ? "Wrong email or password"
          : (authError.message ?? "Could not create your account"),
      );
      return;
    }
    router.replace(searchParams.get("next") ?? "/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center gap-5 text-center">
        <span className="hero-gradient shadow-primary flex size-16 items-center justify-center rounded-2xl text-white">
          <Wallet className="size-8" strokeWidth={2.25} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight">
            {mode === "login" ? "Welcome back" : "Create account"}
          </h1>
          <p className="text-muted-foreground text-[15px]">
            {mode === "login"
              ? "Log in to keep tracking your money."
              : "Start tracking your money in seconds."}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
        {mode === "signup" && (
          <Input
            type="text"
            placeholder="Name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
        <Input
          type="email"
          placeholder="Email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          type="password"
          placeholder="Password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p role="alert" className="text-destructive text-sm font-medium">
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="enabled:shadow-primary mt-1 h-13 text-base"
          disabled={submitting || !email || !password}
        >
          {submitting
            ? "Please wait…"
            : mode === "login"
              ? "Log in"
              : "Sign up"}
        </Button>
      </form>

      <p className="text-muted-foreground text-center text-sm">
        {mode === "login" ? (
          <>
            No account?{" "}
            <Link href="/signup" className="text-primary font-semibold">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-semibold">
              Log in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
