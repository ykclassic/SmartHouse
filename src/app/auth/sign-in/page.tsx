import Link from "next/link";
import { SignInForm } from "@/components/auth/sign-in-form";

export const dynamic = "force-dynamic";

export default function SignInPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-slate-100">
      <Link href="/" className="text-sm text-cyan-400">← SmartHouse</Link>
      <h1 className="mt-8 text-3xl font-semibold">Owner sign-in</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Sign in with the owner email and password you set for this SmartHouse deployment.
      </p>
      <SignInForm />
    </main>
  );
}
