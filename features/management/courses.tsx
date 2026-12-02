import { BookOpen, ChevronRight, ListTree, Plus } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  adminRequest,
  href,
  Load,
  title,
  useAdmin,
  useManagement,
  type Course,
  type Chapter,
} from "./shared";
import { ContentEditor } from "./editor";
import { QuizEditor } from "./quiz";

export function Courses({
  courseId,
  chapterId,
}: {
  courseId?: string;
  chapterId?: string;
}) {
  const { lang, t, can } = useManagement();
  if (courseId === "new" && can("course.create")) return <ContentEditor />;
  if (courseId && /^[1-9]\d*$/.test(courseId) && can("course.read"))
    return <CoursePage id={Number(courseId)} chapterId={chapterId} />;
  if (courseId) return <p>{t("课程不可用", "Course unavailable")}</p>;
  return <CourseList key={lang} />;
}
function EntryStatus({ status }: { status: string }) {
  const { t } = useManagement();
  const names: Record<string, string> = {
    published: t("已发布", "Published"),
    prepublished: t("预发布", "Prepublished"),
    draft: t("草稿", "Draft"),
  };
  return (
    <span className="ed-pill" data-state={status}>
      {names[status] || status}
    </span>
  );
}
function CourseList() {
  const { lang, t, can } = useManagement(),
    q = useAdmin<{ list: Course[] }>("courses", "course.list"),
    [filter, setFilter] = useState("");
  if (!q.data) return <Load query={q} />;
  const rows = q.data.list.filter((c) =>
    (title(c, lang) + " " + c.path)
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <section className="ed-panel">
      <div className="ed-panel-head">
        <h2>
          {t("课程", "Courses")} <small>{q.data.list.length}</small>
        </h2>
        {can("course.create") && (
          <Link className="action" href={href(lang, "new")}>
            <Plus size={16} />
            {t("新建课程", "New course")}
          </Link>
        )}
      </div>
      <label>
        {t("搜索课程", "Search courses")}
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      {rows.map((c) => (
        <div className="row ed-course-row" key={c.id}>
          <BookOpen size={19} aria-hidden />
          <div>
            <strong>{title(c, lang)}</strong>
            <small>{c.path}</small>
          </div>
          <EntryStatus status={c.status} />
          {can("course.read") && (
            <Link className="action" href={href(lang, c.id)}>
              {t("管理", "Manage")}
              <ChevronRight size={14} />
            </Link>
          )}
        </div>
      ))}
      {!rows.length && <p>{t("没有匹配的课程", "No matching courses")}</p>}
    </section>
  );
}
function CoursePage({ id, chapterId }: { id: number; chapterId?: string }) {
  const { lang, user, t, can } = useManagement(),
    q = useAdmin<Course>("course/" + id, "course.read");
  if (!q.data) return <Load query={q} />;
  const c = q.data,
    owner =
      user.role_id === 1 || user.role_id === 2 || user.id === c.author?.id;
  const editable = owner || !["published", "prepublished"].includes(c.status);
  const overview = (
    <>
      <div className="ed-item-title">
        <h2>{title(c, lang)}</h2>
        <EntryStatus status={c.status} />
      </div>
      <PublishActions
        path={"course/" + id}
        type="course"
        owner={owner}
        editable={editable}
        back={href(lang)}
        status={c.status}
      />
      <ContentEditor entry={c} readOnly={!editable || !can("course.update")} />
      <Contributors course={c} owner={owner} />
      {can("revision.submit") && <GithubImport course={c} />}
    </>
  );
  let content = overview;
  if (chapterId) {
    if (chapterId === "new" && can("chapter.create"))
      content = <ContentEditor courseId={id} />;
    else if (/^[1-9]\d*$/.test(chapterId) && can("chapter.read"))
      content = <ChapterPage course={c} owner={owner} id={Number(chapterId)} />;
    else content = <p>{t("章节不可用", "Chapter unavailable")}</p>;
  }
  return (
    <div className={can("chapter.list") ? "ed-split" : undefined}>
      {can("chapter.list") && <ChapterList course={c} active={chapterId} />}
      <div className="ed-stack">{content}</div>
    </div>
  );
}
function PublishActions({
  path,
  type,
  owner,
  editable,
  back,
  status,
}: {
  path: string;
  type: "course" | "chapter";
  owner: boolean;
  editable: boolean;
  back: string;
  status: string;
}) {
  const { can, t, busy, run } = useManagement(),
    router = useRouter();
  const options =
    type === "course"
      ? ([
          [2, "published", t("发布", "Publish")],
          [4, "prepublished", t("预发布", "Prepublish")],
          [0, "draft", t("转为草稿", "Return to draft")],
        ] as const)
      : ([[2, "published", t("发布", "Publish")]] as const);
  return (
    <div className="actions">
      {owner &&
        can(type + ".update") &&
        options
          .filter(([, state]) => state !== status)
          .map(([code, , label]) => (
            <button
              key={code}
              disabled={busy}
              onClick={() => {
                if (confirm(label + "?"))
                  void run(() => adminRequest(path, "PUT", { status: code }));
              }}
            >
              {label}
            </button>
          ))}
      {editable && can(type + ".delete") && (
        <button
          disabled={busy}
          onClick={() => {
            if (confirm(t("确定删除当前条目？", "Delete this item?")))
              void run(
                () => adminRequest(path, "DELETE"),
                () => router.replace(back),
                true,
              );
          }}
        >
          {t("删除", "Delete")}
        </button>
      )}
    </div>
  );
}
function ChapterList({ course, active }: { course: Course; active?: string }) {
  const { lang, t, can } = useManagement(),
    q = useAdmin<{ list: Chapter[] }>(
      `course/${course.id}/chapters`,
      "chapter.list",
    );
  return (
    <aside className="ed-rail">
      <h2>
        <ListTree size={18} />
        {t("课程目录", "Course outline")} <small>{q.data?.list.length}</small>
      </h2>
      <div className="ed-directory">
        <Link
          href={href(lang, course.id)}
          aria-current={!active ? "page" : undefined}
        >
          <BookOpen size={16} />
          {title(course, lang)}
        </Link>
        {!q.data ? (
          <Load query={q} />
        ) : (
          q.data.list.map((ch) => {
            const label = (
              <>
                <span className="ed-index">{ch.sort}</span>
                <span>
                  {title(ch, lang)}
                  <small>
                    <EntryStatus status={ch.status} />
                  </small>
                </span>
              </>
            );
            return can("chapter.read") ? (
              <Link
                key={ch.id}
                href={href(lang, course.id, ch.id)}
                aria-current={String(ch.id) === active ? "page" : undefined}
              >
                {label}
              </Link>
            ) : (
              <div key={ch.id}>{label}</div>
            );
          })
        )}
      </div>
      {can("chapter.create") && (
        <Link
          className="ed-new"
          href={href(lang, course.id, "new")}
          aria-current={active === "new" ? "page" : undefined}
        >
          <Plus size={15} />
          {t("新建章节", "New chapter")}
        </Link>
      )}
    </aside>
  );
}
function ChapterPage({
  course,
  id,
  owner,
}: {
  course: Course;
  id: number;
  owner: boolean;
}) {
  const { lang, can } = useManagement(),
    path = `course/${course.id}/chapter/${id}`,
    q = useAdmin<Chapter>(path, "chapter.read");
  if (!q.data) return <Load query={q} />;
  const ch = q.data,
    editable = owner || !["published", "prepublished"].includes(ch.status);
  return (
    <>
      {!can("chapter.list") && (
        <Link href={href(lang, course.id)}>← {title(course, lang)}</Link>
      )}
      <div className="ed-item-title">
        <h2>{title(ch, lang)}</h2>
        <EntryStatus status={ch.status} />
      </div>
      <PublishActions
        path={path}
        type="chapter"
        status={ch.status}
        back={href(lang, course.id)}
        owner={owner}
        editable={editable}
      />
      <ContentEditor
        entry={ch}
        courseId={course.id}
        readOnly={!editable || !can("chapter.update")}
      />
      {can("quiz.choice.list") && (
        <QuizEditor
          path={path + "/quiz/choices"}
          languages={ch.details.map((d) => d.lang)}
          editable={editable && can("quiz.choice.create")}
        />
      )}
    </>
  );
}
function Contributors({ course, owner }: { course: Course; owner: boolean }) {
  const { t, can, busy, run } = useManagement(),
    [login, setLogin] = useState("");
  const base = `course/${course.id}/contributor/`;
  return (
    <section>
      <h2>{t("协作者", "Contributors")}</h2>
      {course.contributors?.map((p) => (
        <div className="row" key={p.id}>
          {p.username}
          {owner && can("course.contributor.remove") && (
            <button
              disabled={busy}
              onClick={() => {
                if (confirm(t("移除此协作者？", "Remove this contributor?")))
                  void run(() =>
                    adminRequest(
                      base + encodeURIComponent(p.github_id || p.username),
                      "DELETE",
                    ),
                  );
              }}
            >
              {t("移除", "Remove")}
            </button>
          )}
        </div>
      ))}
      {owner && can("course.contributor.add") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              () =>
                adminRequest(base + encodeURIComponent(login.trim()), "PUT"),
              () => setLogin(""),
            );
          }}
        >
          <label>
            {t("GitHub 用户名或 ID", "GitHub username or ID")}
            <input
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
              pattern="[A-Za-z0-9\-]+"
            />
          </label>
          <button disabled={busy}>{t("添加协作者", "Add contributor")}</button>
        </form>
      )}
    </section>
  );
}
function GithubImport({ course }: { course: Course }) {
  const { t, busy, run, lang } = useManagement(),
    router = useRouter();
  return (
    <details>
      <summary>
        {t("从 GitHub 导入教程", "Import tutorial from GitHub")}
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          void run(async () => {
            const rev = await adminRequest<{ id: number }>(
              `course/${course.id}/revisions`,
              "POST",
              { repository: d.get("repository"), commit: d.get("commit") },
            );
            router.push(`/${lang}/personal/studio/${rev.id}`);
          });
        }}
      >
        <label>
          {t("仓库（组织/仓库名）", "Repository (owner/name)")}
          <input
            name="repository"
            required
            pattern="[A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+"
          />
        </label>
        <label>
          Commit SHA
          <input name="commit" required pattern="[0-9a-fA-F]{40}" />
        </label>
        <button disabled={busy}>{t("提交审核", "Submit for review")}</button>
      </form>
    </details>
  );
}
