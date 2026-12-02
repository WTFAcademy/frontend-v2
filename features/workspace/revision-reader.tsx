import { useState } from "react";
import dynamic from "next/dynamic";
import { FileText, Images } from "lucide-react";
import type { RevisionDetail } from "./api";

const Manuscript = dynamic(() => import("./manuscript"));
export function RevisionReader({
  detail,
  lang,
  refresh,
}: {
  detail: RevisionDetail;
  lang: string;
  refresh: () => void;
}) {
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const chapters = detail.submission?.chapters || [];
  const images = detail.preview_images || [];
  const [path, select] = useState(chapters[0]?.path);
  const [language, chooseLanguage] = useState(lang);
  const [raw, setRaw] = useState(false);
  const chapter = chapters.find((ch) => ch.path === path) || chapters[0];
  const bodies = chapter?.bodies || {};
  const activeLang = bodies[language] ? language : Object.keys(bodies)[0];
  const body = bodies[activeLang];
  const quiz = chapter?.quizzes?.[activeLang]?.choices;
  return (
    <div className="ed-split">
      <aside className="ed-rail">
        <h2>
          <FileText size={17} />
          {t("投稿章节", "Submitted chapters")} <small>{chapters.length}</small>
        </h2>
        <div className="ed-directory">
          {chapters.map((ch, i) => (
            <button
              key={ch.path}
              type="button"
              aria-pressed={ch.path === chapter?.path}
              onClick={() => select(ch.path)}
            >
              <span className="ed-index">{i + 1}</span>
              <span>
                {(ch.bodies?.[lang] || Object.values(ch.bodies || {})[0])
                  ?.title || ch.path}
              </span>
            </button>
          ))}
        </div>
      </aside>
      <div className="ed-stack">
        {chapter ? (
          <section className="ed-panel">
            <div className="ed-panel-head">
              <div>
                <small>{chapter.path}</small>
                <h2>{body?.title || chapter.path}</h2>
              </div>
              <div className="ed-controls">
                {Object.keys(bodies).length > 1 && (
                  <select
                    aria-label={t("正文语言", "Content language")}
                    value={activeLang}
                    onChange={(e) => chooseLanguage(e.target.value)}
                  >
                    {Object.keys(bodies).map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                )}
                <button
                  className="ws-tool"
                  aria-pressed={raw}
                  onClick={() => setRaw(!raw)}
                >
                  {t("查看原文", "View source")}
                </button>
              </div>
            </div>
            {raw ? (
              <pre className="ed-source">{body?.content}</pre>
            ) : (
              <Manuscript text={body?.content || ""} />
            )}
            {!!quiz?.length && (
              <details className="ed-quiz">
                <summary>
                  {t("章节测验", "Chapter quiz")} · {quiz.length}
                </summary>
                <ol>
                  {quiz.map((item, i) => (
                    <li key={i}>
                      <strong>{item.title}</strong>
                      <p>
                        {t("答案", "Answer")} · {item.meta.answer.join(", ")}
                      </p>
                      {item.meta.explanation && <p>{item.meta.explanation}</p>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </section>
        ) : (
          <div className="ed-panel ed-empty">
            {detail.submission
              ? t(
                  "本次投稿未包含章节。",
                  "This submission contains no chapters.",
                )
              : t(
                  "此历史版本仅保留状态记录。",
                  "Only status information is available for this version.",
                )}
          </div>
        )}
        {!!images.length && (
          <section className="ed-panel">
            <div className="ed-panel-head">
              <h2>
                <Images size={18} />
                {t("投稿配图", "Submission images")}{" "}
                <small>{images.length}</small>
              </h2>
              <button className="ws-tool" onClick={refresh}>
                {t("刷新配图", "Refresh images")}
              </button>
            </div>
            <div className="ed-gallery">
              {images.map((url, i) => (
                <figure key={url}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    alt={t("投稿配图", "Submission image") + " " + (i + 1)}
                  />
                </figure>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
