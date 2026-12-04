import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarDays, LogIn, Mail, Phone, Sparkles, Users } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { listTravellers, travellerDTO } from "@/lib/bookings";
import { prettyDate } from "@/lib/format";
import { EmptyState } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Profile" };

const maskPassport = (p: string) => (p ? `${p.slice(0, 2)}•••••${p.slice(-2)}` : "");

/** Saved travellers: the data SkyMate's agent and "Autofill from profile" fill booking forms with. */
export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <EmptyState icon={LogIn} title="Log in to see your profile" action={<Link href="/login?next=/profile" className="btn-primary">Log in</Link>}>
          Your saved travellers live here.
        </EmptyState>
      </div>
    );
  }
  const travellers = listTravellers(user.id).map(travellerDTO);
  return (
    <div className="page-enter mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-navy text-xl font-bold text-white">{user.name[0]}</span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{user.name}</h1>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
      </div>

      <div className="mt-8 flex items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Users className="h-5 w-5 text-sky" /> Saved travellers
          </h2>
          <p className="mt-1 text-xs text-muted">SkyMate fills booking forms from these details, field by field.</p>
        </div>
      </div>

      {travellers.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={Users} title="No saved travellers yet">Travellers you book for will appear here.</EmptyState>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {travellers.map((t, i) => (
            <div key={t.id} className="card p-5 transition hover:shadow-lift">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-sky-50 text-sm font-bold text-sky">
                  {t.firstName[0]}
                  {t.lastName[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {t.firstName} {t.lastName}
                  </p>
                  <p className="text-[11px] text-muted">
                    Traveller #{i + 1} · {t.gender.charAt(0) + t.gender.slice(1).toLowerCase()} · {t.nationality}
                  </p>
                </div>
                {t.isPrimary && (
                  <span className="chip bg-sunshine-50 text-navy">
                    <BadgeCheck className="h-3 w-3" /> You
                  </span>
                )}
              </div>
              <dl className="mt-4 space-y-2 text-xs">
                <Row icon={CalendarDays} label="Date of birth" value={prettyDate(t.dob, { year: "numeric" })} />
                <Row icon={Mail} label="Email" value={t.email || "—"} />
                <Row icon={Phone} label="Mobile" value={t.phone ? `+91 ${t.phone}` : "—"} />
                <Row icon={BadgeCheck} label="Passport" value={maskPassport(t.passport) || "Not added"} />
              </dl>
            </div>
          ))}
        </div>
      )}

      <div className="card mt-6 flex flex-col items-start gap-3 bg-sky-50/60 p-5 sm:flex-row sm:items-center">
        <Sparkles className="h-5 w-5 shrink-0 text-sunset" />
        <p className="flex-1 text-sm">
          Try asking SkyMate: <b>&ldquo;Book Bangalore to Mumbai tomorrow morning for me and Priya&rdquo;</b>. It fills both travellers in for you.
        </p>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted" />
      <dt className="w-24 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 truncate font-medium">{value}</dd>
    </div>
  );
}
