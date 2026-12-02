import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  FilePenLine,
  UsersRound,
} from "lucide-react";
import useAuth from "@/features/auth/hooks/use-auth";

type Area = "courses" | "review" | "users" | "create";

export function EditorialFrame({
  lang,
  area,
  title,
  meta,
  children,
}: {
  lang: string;
  area: Area;
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  const en = lang === "en";
  const home = `/${lang}/personal`;
  const { authUser } = useAuth();
  const grants = authUser?.grants || [];
  const sections = [
    {
      id: "create",
      label: en ? "My submissions" : "我的投稿",
      href: home + "?tab=create",
      icon: FilePenLine,
      visible: area === "create",
    },
    {
      id: "courses",
      label: en ? "Courses" : "课程管理",
      href: home + "/manage",
      icon: BookOpen,
      visible: grants.includes("course.list"),
    },
    {
      id: "review",
      label: en ? "Revision review" : "投稿审核",
      href: home + "?tab=review",
      icon: ClipboardCheck,
      visible:
        area === "review" ||
        grants.includes("revision.approve") ||
        grants.includes("revision.revert"),
    },
    {
      id: "users",
      label: en ? "Users and roles" : "用户与角色",
      href: home + "/manage?tab=users",
      icon: UsersRound,
      visible: grants.includes("user.list"),
    },
  ];
  return (
    <div className="ws editorial">
      <header className="ed-mast">
        <Link className="ed-back" href={home}>
          <ArrowLeft size={15} />
          {en ? "Personal workspace" : "个人中心"}
        </Link>
        <div className="ed-title">
          <h1>{title}</h1>
          {meta}
        </div>
        <nav
          aria-label={en ? "Editorial workspace" : "内容工作台"}
          className="ed-nav"
        >
          {sections
            .filter((s) => s.visible)
            .map(({ id, label, href, icon: Icon }) => (
              <Link
                key={id}
                href={href}
                aria-current={area === id ? "page" : undefined}
              >
                <Icon size={17} aria-hidden />
                {label}
              </Link>
            ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
