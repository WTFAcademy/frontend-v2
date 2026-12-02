"use client";
import { EditorialFrame } from "@/features/workspace/editorial-frame";
import { useSetAtom } from "jotai";
import { openAuthModal } from "@/features/auth/atoms/auth";
import useAuth from "@/features/auth/hooks/use-auth";
import { ManagementProvider } from "@/features/management/shared";
import { Courses } from "@/features/management/courses";
import { Users } from "@/features/management/users";
import "./styles.css";

export default function ManagementPage({
  params: { lang },
  searchParams,
}: {
  params: { lang: string };
  searchParams: { course?: string; chapter?: string; tab?: string };
}) {
  const { authUser, isPendingAuthUser, isLogin } = useAuth(),
    open = useSetAtom(openAuthModal);
  const en = lang === "en",
    courses = authUser?.grants?.includes("course.list"),
    users = authUser?.grants?.includes("user.list");
  const showUsers = users && (searchParams.tab === "users" || !courses);
  return (
    <EditorialFrame
      lang={lang}
      area={showUsers ? "users" : "courses"}
      title={en ? "Editorial workspace" : "内容工作台"}
    >
      <div className="mg">
        {!authUser ? (
          isLogin && isPendingAuthUser ? (
            <p>…</p>
          ) : (
            <button onClick={() => open(true)}>
              {en ? "Sign in" : "登录 Academy"}
            </button>
          )
        ) : !courses && !users ? (
          <p>
            {en
              ? "This account has no management access."
              : "当前账号没有管理权限。"}
          </p>
        ) : (
          <ManagementProvider key={authUser.id} user={authUser} lang={lang}>
            {showUsers ? (
              <Users />
            ) : (
              <Courses
                key={[searchParams.course, searchParams.chapter].join("/")}
                courseId={searchParams.course}
                chapterId={searchParams.chapter}
              />
            )}
          </ManagementProvider>
        )}
      </div>
    </EditorialFrame>
  );
}
