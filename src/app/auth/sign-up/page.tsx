import Link from "next/link";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 text-slate-100">
      <Link href="/" className="text-sm text-cyan-400">← SmartHouse</Link>
      <h1 className="mt-8 text-3xl font-semibold">Create your SmartHouse account</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        This temporary testing flow creates an independent house for each verified account. Production onboarding will use a separately reviewed process.
      </p>
      <SignUpForm />
    </main>
  );
}
