import { setupAction } from "../actions";
import { Msg } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <p className="kicker">WorldPulse AI</p>
      <h1 className="mt-2 font-serif text-3xl font-bold">Create first admin</h1>
      <Msg msg={sp.msg} />
      <form action={setupAction} className="card mt-6 grid gap-3 p-5">
        <label className="grid gap-1 text-sm">
          Setup token (if configured)
          <input className="input" name="token" type="password" autoComplete="off" />
        </label>
        <label className="grid gap-1 text-sm">
          Email
          <input className="input" name="email" type="email" required autoComplete="email" />
        </label>
        <label className="grid gap-1 text-sm">
          Password
          <input className="input" name="password" type="password" required autoComplete="new-password" />
        </label>
        <label className="grid gap-1 text-sm">
          Confirm password
          <input className="input" name="confirm" type="password" required autoComplete="new-password" />
        </label>
        <button className="btn btn-primary" type="submit">
          Create admin
        </button>
      </form>
    </main>
  );
}
