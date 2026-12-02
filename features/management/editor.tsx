import dynamic from "next/dynamic";
import { Eye, Pencil, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  adminRequest,
  href,
  stagedEdit,
  unchanged,
  useManagement,
  type Course,
  type Chapter,
  type Translation,
} from "./shared";

const Manuscript = dynamic(() => import("@/features/workspace/manuscript"));

function TranslationFields({
  initial,
  lang,
  chapter,
  readOnly,
  onStagedEdit,
}: {
  initial?: Translation;
  lang: string;
  chapter: boolean;
  readOnly: boolean;
  onStagedEdit: () => void;
}) {
  const { t, can, run, busy } = useManagement();
  const [preview, setPreview] = useState(false);
  const [body, setBody] = useState(initial?.content || ""),
    [cover, setCover] = useState(initial?.cover || ""),
    [source, setSource] = useState(initial?.content_url || ""),
    [name, setName] = useState(initial?.title || "");
  return (
    <fieldset>
      <h3 className="ed-lang">
        {lang === "zh" ? "中文" : lang === "en" ? "English" : lang}
      </h3>
      <label>
        {t("标题", "Title")}
        <input
          disabled={readOnly}
          name={lang + ".title"}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </label>
      {chapter ? (
        <>
          <div className="ed-mode">
            <button
              type="button"
              aria-pressed={!preview}
              onClick={() => setPreview(false)}
            >
              <Pencil size={14} />
              {t("编辑正文", "Edit text")}
            </button>
            <button
              type="button"
              aria-pressed={preview}
              onClick={() => setPreview(true)}
            >
              <Eye size={15} />
              {t("预览正文", "Preview text")}
            </button>
          </div>
          {preview && <Manuscript text={body} />}
          <label style={preview ? { display: "none" } : undefined}>
            {t("章节正文", "Chapter Markdown")}
            <textarea
              disabled={readOnly}
              aria-label={t("章节正文", "Chapter Markdown")}
              name={lang + ".content"}
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <label>
            {t("导入 Markdown 文件", "Import Markdown file")}
            <input
              disabled={readOnly}
              type="file"
              accept=".md,.markdown,text/markdown"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  void run(async () => {
                    if (file.size > 1024 * 1024)
                      throw Error(t("文件超过 1 MiB", "File exceeds 1 MiB"));
                    setBody(await file.text());
                    onStagedEdit();
                    return stagedEdit;
                  });
              }}
            />
          </label>
          <label>
            {t("Markdown 来源", "Markdown source URL")}
            <input
              disabled={readOnly}
              name={lang + ".content_url"}
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          {can("chapter.read") && (
            <button
              type="button"
              disabled={readOnly || busy || !source}
              onClick={() =>
                void run(async () => {
                  const url = new URL(source);
                  if (
                    url.protocol !== "https:" ||
                    !["github.com", "raw.githubusercontent.com"].includes(
                      url.hostname,
                    )
                  )
                    throw Error(
                      t("请输入 GitHub 文件地址", "Enter a GitHub file URL"),
                    );
                  const imported = await adminRequest<Chapter>(
                    "chapter?" + new URLSearchParams({ url: source }),
                  );
                  const d = imported.details.find((x) => x.lang === lang);
                  if (!d)
                    throw Error(
                      t("来源语言不匹配", "Source language does not match"),
                    );
                  setBody(d.content || "");
                  setName(d.title);
                  onStagedEdit();
                  return stagedEdit;
                })
              }
            >
              {t("从 GitHub 载入", "Load from GitHub")}
            </button>
          )}
        </>
      ) : (
        <>
          <label>
            {t("课程封面", "Cover URL")}
            <input
              disabled={readOnly}
              name={lang + ".cover"}
              value={cover}
              onChange={(e) => setCover(e.target.value)}
            />
          </label>
          {can("upload.file") && (
            <label>
              {t("上传封面", "Upload cover")}
              <input
                disabled={readOnly}
                type="file"
                accept=".png,.jpg,.jpeg,.gif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file)
                    void run(async () => {
                      const data = new FormData();
                      data.append("file", file);
                      const result = await adminRequest<{ url: string }>(
                        "upload",
                        "POST",
                        data,
                      );
                      setCover(result.url);
                      onStagedEdit();
                      return stagedEdit;
                    });
                }}
              />
            </label>
          )}
          {(
            [
              ["description", "简介", "Description"],
              ["outline", "大纲", "Outline"],
              ["portrait", "适合人群", "Audience"],
            ] as const
          ).map(([k, zh, en]) => (
            <label key={k}>
              {t(zh, en)}
              <textarea
                disabled={readOnly}
                name={lang + "." + k}
                defaultValue={initial?.[k]}
              />
            </label>
          ))}
        </>
      )}
    </fieldset>
  );
}
export function ContentEditor({
  courseId,
  entry,
  readOnly = false,
}: {
  courseId?: number;
  entry?: Chapter | Course;
  readOnly?: boolean;
}) {
  const { lang, t, run, busy } = useManagement();
  const router = useRouter();
  const [original, setOriginal] = useState(entry),
    chapter = courseId !== undefined,
    course = original as Course | undefined,
    ch = original as Chapter | undefined;
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const guardLink = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const link =
        e.target instanceof Element
          ? e.target.closest<HTMLAnchorElement>("a[href]")
          : null;
      if (
        !link ||
        link.target === "_blank" ||
        link.origin + link.pathname + link.search ===
          location.origin + location.pathname + location.search
      )
        return;
      if (
        !window.confirm(
          lang === "en"
            ? "Leave without saving your edits?"
            : "离开并放弃尚未保存的编辑？",
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", guardLink, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", guardLink, true);
    };
  }, [dirty, lang]);
  const [langs, setLangs] = useState(
    original?.details?.length ? original.details.map((d) => d.lang) : [lang],
  );
  return (
    <section className="ed-editor">
      <form
        onChange={(e) => {
          if (!(
            e.target instanceof HTMLInputElement && e.target.type === "file"
          ))
            setDirty(true);
        }}

        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          void run(async () => {
            const payload: Record<string, unknown> = {};
            for (const key of [
              "path",
              "sort",
              ...(chapter
                ? ["study_time", "keywords"]
                : ["category", "repo", "level"]),
            ]) {
              const raw = String(data.get(key) ?? "");
              const value = ["sort", "study_time"].includes(key)
                ? Number(raw)
                : raw;
              if (!original || value !== original[key as keyof typeof original])
                payload[key] = value;
            }
            if (!chapter) {
              const from = String(data.get("from") || ""),
                to = String(data.get("to") || "");
              const dates = (course?.schedule || []).map((d) => d.slice(0, 10));
              if (from !== (dates[0] || "") || to !== (dates[1] || "")) {
                if (!from || !to || to < from)
                  throw Error(
                    t(
                      "请填写有效的起止日期",
                      "Enter a valid start and end date",
                    ),
                  );
                payload.schedule = [from, to];
              }
            }
            const details = langs.flatMap((l) => {
              const prev = original?.details?.find((d) => d.lang === l);
              const fields: Record<string, string> = {};
              for (const k of chapter
                ? ["title", "content", "content_url"]
                : ["title", "description", "outline", "portrait", "cover"]) {
                const v = String(data.get(l + "." + k) ?? "");
                if (!prev || v !== (prev[k as keyof Translation] || ""))
                  fields[k] = v;
              }
              return Object.keys(fields).length ? [{ lang: l, ...fields }] : [];
            });
            if (
              typeof payload.path === "string" &&
              (!payload.path.trim() || /[/?#]/.test(payload.path))
            ) {
              throw Error(t("请输入有效路径", "Enter a valid path segment"));
            }
            if (details.length) payload.details = details;
            if (!Object.keys(payload).length) {
              setDirty(false);
              return unchanged;
            }
            const base = chapter ? `course/${courseId}/chapter` : "course";
            const result = await adminRequest<Course | Chapter>(
              original ? base + "/" + original.id : base,
              original ? "PUT" : "POST",
              payload,
            );
            setDirty(false);
            if (original) setOriginal(result);
            else
              router.replace(
                chapter
                  ? href(lang, courseId, result.id)
                  : href(lang, result.id),
              );
          });
        }}
      >
        <div className="ed-savebar">
          <h2>
            {chapter
              ? t("章节信息", "Chapter details")
              : t("课程信息", "Course details")}
          </h2>
          {!readOnly && (
            <div className="ed-controls">
              {dirty && <small>{t("尚未保存", "Unsaved edits")}</small>}
              <button className="ed-primary" disabled={busy}>
                <Save size={16} />
                {t("保存", "Save")}
              </button>
            </div>
          )}
        </div>
        <fieldset disabled={busy}>
          {langs.map((l) => (
            <TranslationFields
              key={l}
              chapter={chapter}
              readOnly={readOnly}
              onStagedEdit={() => setDirty(true)}
              lang={l}
              initial={original?.details?.find((d) => d.lang === l)}
            />
          ))}
          <fieldset disabled={readOnly} className="grid">
            <label>
              {t("路径", "Path")}
              <input name="path" required defaultValue={original?.path} />
            </label>
            <label>
              {t("排序", "Sort order")}
              <input
                name="sort"
                type="number"
                defaultValue={original?.sort || 0}
              />
            </label>
            {chapter ? (
              <>
                <label>
                  {t("学习时长", "Study time")}
                  <input
                    name="study_time"
                    min="0"
                    type="number"
                    defaultValue={ch?.study_time || 0}
                  />
                </label>
                <label>
                  {t("关键词", "Keywords")}
                  <input name="keywords" defaultValue={ch?.keywords} />
                </label>
              </>
            ) : (
              <>
                <label>
                  {t("分类", "Category")}
                  <input name="category" defaultValue={course?.category} />
                </label>
                <label>
                  {t("难度", "Level")}
                  <input name="level" defaultValue={course?.level} />
                </label>
                <label>
                  {t("来源仓库", "Source repository")}
                  <input name="repo" defaultValue={course?.repo} />
                </label>
                <label>
                  {t("开始日期", "Start date")}
                  <input
                    name="from"
                    type="date"
                    defaultValue={course?.schedule?.[0]?.slice(0, 10)}
                  />
                </label>
                <label>
                  {t("结束日期", "End date")}
                  <input
                    name="to"
                    type="date"
                    defaultValue={course?.schedule?.[1]?.slice(0, 10)}
                  />
                </label>
              </>
            )}
          </fieldset>
          {!readOnly && (
            <div className="actions">
              {["zh", "en"]
                .filter((l) => !langs.includes(l))
                .map((l) => (
                  <button
                    type="button"
                    key={l}
                    onClick={() => {
                      setLangs([...langs, l]);
                      setDirty(true);
                    }}
                  >
                    + {l}
                  </button>
                ))}
            </div>
          )}
        </fieldset>
      </form>
    </section>
  );
}
