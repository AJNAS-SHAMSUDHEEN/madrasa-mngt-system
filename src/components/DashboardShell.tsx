"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ClipboardCheck,
  Users,
  GraduationCap,
  Shield,
  ShieldCheck,
  LogOut,
  Building2,
  Wallet,
  BookOpen,
  Megaphone,
  CalendarCheck,
  Award,
  Clock,
  UserCog,
  Briefcase,
  HeartHandshake,
  BarChart3,
  ShieldAlert,
  Home,
  MessageSquare,
  User,
} from "lucide-react";
import { signOutFirebase, type UserRole } from "@/lib/firestore-service";
import InstallAppButton from "@/components/InstallAppButton";

interface DashboardShellProps {
  userName: string;
  userRole: UserRole;
  tenantName: string;
  plan: string;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  institution_admin: "Institution Admin",
  teacher: "Teacher",
  parent: "Parent",
  student: "Student",
};

export default function DashboardShell({
  userName,
  userRole,
  tenantName,
  plan,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await signOutFirebase();
    router.replace("/login");
    router.refresh();
  }

  const navItems =
    userRole === "super_admin"
      ? [
          {
            href: "/dashboard/super-admin",
            label: "Workspaces",
            icon: ShieldCheck,
          },
        ]
      : userRole === "parent" || userRole === "student"
      ? [
          {
            href: "/dashboard/student",
            label: userRole === "parent" ? "My Children" : "My Attendance",
            icon: GraduationCap,
          },
          {
            href: "/dashboard/student/fees",
            label: "Fees",
            icon: Wallet,
          },
          {
            href: "/dashboard/student/announcements",
            label: "Notices",
            icon: Megaphone,
          },
          {
            href: "/dashboard/student/leave",
            label: "Leave",
            icon: CalendarCheck,
          },
          {
            href: "/dashboard/student/results",
            label: "Results",
            icon: Award,
          },
          {
            href: "/dashboard/student/timetable",
            label: "Timetable",
            icon: Clock,
          },
          {
            href: "/dashboard/student/privacy",
            label: "Privacy",
            icon: ShieldCheck,
          },
        ]
      : userRole === "teacher"
      ? [
          {
            href: "/dashboard/teacher",
            label: "Attendance",
            icon: ClipboardCheck,
          },
          {
            href: "/dashboard/teacher/hifz",
            label: "Hifz / Tilawah",
            icon: BookOpen,
          },
          {
            href: "/dashboard/teacher/tarbiyah",
            label: "Prayer & Behaviour",
            icon: HeartHandshake,
          },
          {
            href: "/dashboard/teacher/students",
            label: "Students",
            icon: Users,
          },
          {
            href: "/dashboard/teacher/fees",
            label: "Fees",
            icon: Wallet,
          },
          {
            href: "/dashboard/teacher/announcements",
            label: "Notices",
            icon: Megaphone,
          },
          {
            href: "/dashboard/teacher/leave",
            label: "Leave",
            icon: CalendarCheck,
          },
          {
            href: "/dashboard/teacher/exams",
            label: "Exams",
            icon: Award,
          },
          {
            href: "/dashboard/teacher/timetable",
            label: "Timetable",
            icon: Clock,
          },
          {
            href: "/dashboard/teacher/my-leave",
            label: "My Leave",
            icon: Briefcase,
          },
        ]
      : [
          {
            href: "/dashboard/admin",
            label: "Overview",
            icon: Shield,
          },
          {
            href: "/dashboard/admin/attendance",
            label: "Attendance Reports",
            icon: BarChart3,
          },
          {
            href: "/dashboard/admin/staff",
            label: "Staff",
            icon: UserCog,
          },
          {
            href: "/dashboard/admin/security",
            label: "Security & DPDP",
            icon: ShieldAlert,
          },
          {
            href: "/dashboard/teacher",
            label: "Attendance",
            icon: ClipboardCheck,
          },
          {
            href: "/dashboard/teacher/hifz",
            label: "Hifz / Tilawah",
            icon: BookOpen,
          },
          {
            href: "/dashboard/teacher/tarbiyah",
            label: "Prayer & Behaviour",
            icon: HeartHandshake,
          },
          {
            href: "/dashboard/teacher/students",
            label: "Students",
            icon: Users,
          },
          {
            href: "/dashboard/admin/fees",
            label: "Fees",
            icon: Wallet,
          },
          {
            href: "/dashboard/admin/announcements",
            label: "Notices",
            icon: Megaphone,
          },
          {
            href: "/dashboard/teacher/leave",
            label: "Leave",
            icon: CalendarCheck,
          },
          {
            href: "/dashboard/teacher/exams",
            label: "Exams",
            icon: Award,
          },
          {
            href: "/dashboard/teacher/timetable",
            label: "Timetable",
            icon: Clock,
          },
        ];

  useEffect(() => {
    const activeItem = navItems.find((item) => item.href === pathname);
    document.title = activeItem ? `${activeItem.label} | Madrasati` : "Madrasati";
  }, [pathname, navItems]);

  const mobileNavItems =
    userRole === "parent" || userRole === "student"
      ? [
          {
            href: "/dashboard/student",
            label: "Home",
            icon: Home,
          },
          {
            href: "/dashboard/student/announcements",
            label: "Messages",
            icon: MessageSquare,
          },
          {
            href: "/dashboard/student/fees",
            label: "Fees",
            icon: Wallet,
          },
          {
            href: "/dashboard/student/privacy",
            label: "Profile",
            icon: User,
          },
        ]
      : navItems.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col md:flex-row app-ambient-bg">
      {/* Desktop Sidebar (Purple Glass Theme) */}
      <aside className="hidden md:flex w-64 shrink-0 bg-gradient-to-b from-brand-primary via-brand-primary-dark to-slate-950 text-white flex-col justify-between shadow-xl">
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="p-5 border-b border-white/10">
            <Link href="/" className="inline-flex items-center">
              <img
                src="/brand/logo-white.svg"
                alt="Madrasati"
                className="h-8 w-auto"
              />
            </Link>
            <div className="mt-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white truncate">
                <Building2 className="h-3.5 w-3.5 text-brand-accent-on-purple shrink-0" />
                <span className="truncate">{tenantName}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/75">
                <span>{ROLE_LABELS[userRole]}</span>
                <span className="rounded-md bg-brand-accent px-1.5 py-0.5 font-bold uppercase text-slate-950">
                  {plan}
                </span>
              </div>
            </div>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm transition ${
                    active
                      ? "bg-white text-brand-primary font-bold shadow-md"
                      : "text-white/80 font-medium hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3 bg-black/15">
          <InstallAppButton variant="dark" label="Install App" className="w-full" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{userName}</p>
              <p className="text-xs text-white/70">{ROLE_LABELS[userRole]}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="rounded-lg p-2 text-white/70 hover:bg-white/15 hover:text-white transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top App Bar */}
      <header className="md:hidden sticky top-0 z-30 border-b border-white/70 bg-white/80 backdrop-blur-xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/brand/mark.svg"
            alt="Madrasati"
            className="h-8 w-auto shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">{tenantName}</p>
            <p className="text-[11px] text-slate-500 truncate">
              {userName} • {ROLE_LABELS[userRole]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <InstallAppButton variant="compact" label="Install" />
          <button
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 pb-24 md:pb-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile Bottom Navigation Bar (WhatsApp-style 4 tabs, Liquid Glass) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 liquid-glass-nav flex items-center justify-around px-2 py-1.5">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 rounded-2xl px-4 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? "text-brand-primary bg-brand-primary-soft shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
