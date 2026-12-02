import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Inbox, Search } from "lucide-react";
import { statusName, type Revision } from "./api";

export function RevisionInbox({
  rows,
  lang,
}: {
  rows: Revision[];
  lang: string;
}) {
  const en = lang === "en";
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const pending = rows.filter((r) => r.status === "pending").length;
  const options = [
    ["all", en ? "All" : "全部", rows.length],
    ["pending", en ? "In review" : "待审核", pending],
    [
      "approved",
      en ? "Published" : "已发布",
      rows.filter((r) => r.status === "approved").length,
    ],
  ] as const;
  const matches = rows.filter(
    (r) =>
      (filter === "all" || r.status === filter) &&
      (r.title + " " + r.path)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="ed-panel">
      <div className="ed-panel-head">
        <h2>{en ? "Revision queue" : "审核队列"}</h2>
        <label className="ed-search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            aria-label={en ? "Search revisions" : "搜索投稿"}
            placeholder={en ? "Search revisions" : "搜索投稿"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="ed-filters">
        {options.map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
            <span>{count}</span>
          </button>
        ))}
      </div>
      {matches.map((r) => (
        <Link
          className="ed-queue-row"
          key={r.id}
          href={`/${lang}/personal/studio/${r.id}`}
        >
          <div>
            <strong>{r.title}</strong>
            <small>
              {r.path} · {r.created_at.slice(0, 10)}
            </small>
          </div>
          <span className="ed-pill" data-state={r.status}>
            {statusName(r.status, en)}
          </span>
          <ChevronRight size={17} aria-hidden />
        </Link>
      ))}
      {!matches.length && (
        <div className="ed-empty">
          <Inbox aria-hidden />
          <p>
            {rows.length
              ? en
                ? "No matching revisions"
                : "没有匹配的投稿"
              : en
                ? "No revisions to review"
                : "没有待处理的版本"}
          </p>
        </div>
      )}
    </section>
  );
}
