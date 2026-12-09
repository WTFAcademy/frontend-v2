"use client";

import { useReader, useWarmChapter } from "@/features/course/api/reader";
import type { TChapterDetail } from "@/features/course/api/use-chapters-api";
import type { ReaderCourse } from "@/features/course/api/reader";
import useAuth from "@/features/auth/hooks/use-auth";
import ChapterDetailFooter from "@/features/course/components/chapter-detail-footer";
import ChapterDetailHeader from "@/features/course/components/chapter-detail-header";
import ChapterMobileNav from "@/features/course/components/chapter-mobile-nav";
import { useMobileReaderInteraction } from "@/features/course/hooks/use-mobile-reader-interaction";
import Markdown from "@/features/mdx/components/markdown";

import { Suspense, use } from "react";
import type { ReaderSeed } from "@/features/course/api/public-outline.server";
import { useQuery, useSuspenseQueries } from "@tanstack/react-query";

import Link from "next/link";

type ChapterParams = { lang: string; coursename: string; chaptername: string };

const CourseChapterPage = ({
  params,
  initial,
  outline,
}: {
  params: ChapterParams;
  // Guest-only server reads; members load per-user progress in the browser.
  initial?: {
    course: ReaderCourse;
    chapter: TChapterDetail;
  };
  outline: Promise<ReaderSeed | undefined>;
}) => {
  const { scrollRef } = useMobileReaderInteraction();

  const reader = useReader(params.coursename);
  const { isLogin } = useAuth();
  const seed = isLogin ? undefined : initial;
  const [{ data: course }, { data: chapter }] = useSuspenseQueries({
    queries: [
      { ...reader.course, initialData: seed?.course },
      {
        ...reader.chapter(params.chaptername),
        initialData:
          seed?.chapter.path === params.chaptername ? seed.chapter : undefined,
      },
    ],
  });
  const quizCount =
    course.status === "published" && chapter.status === "published"
      ? chapter.quiz_questions
      : 0;
  return (
    <div className="relative flex-auto overflow-y-auto pt-20" ref={scrollRef}>
      <Suspense fallback={<div className="h-[56px] md:hidden" />}>
        <ChapterNavigation
          position="mobile"
          course={course}
          params={params}
          outline={outline}
          questions={quizCount}
        />
      </Suspense>
      <div className="px-4 py-6 md:p-10">
        <ChapterDetailHeader
          title={chapter.title}
          studyTime={chapter.study_time}
          bestScore={chapter.progress}
        />
        {quizCount > 0 && (
          <Link
            className="mb-5 inline-flex rounded-full border border-wtf-border-outline px-4 py-2 text-sm font-semibold hover:bg-wtf-function-brandBg"
            href={`/${params.lang}/course/${params.coursename}/${params.chaptername}/quiz`}
          >
            {params.lang === "en"
              ? `Take the chapter quiz · ${quizCount} questions`
              : `参加章节测验 · ${quizCount} 题`}{" "}
            →
          </Link>
        )}
        <Markdown source={chapter.content_url}>{chapter.content}</Markdown>
        {course.status === "published" && chapter.status === "published" && (
          <a className="text-sm underline" href={`/${params.lang}/course/${encodeURIComponent(course.path)}/${encodeURIComponent(chapter.path)}/source`}>
            {params.lang === "zh" ? "查看 Markdown 原文" : "View Markdown source"}
          </a>
        )}
      </div>
      <Suspense fallback={null}>
        <ChapterNavigation
          position="footer"
          course={course}
          params={params}
          outline={outline}
          questions={quizCount}
        />
      </Suspense>
    </div>
  );
};

function ChapterNavigation({
  position,
  course,
  params,
  outline,
  questions,
}: {
  position: "mobile" | "footer";
  course: ReaderCourse;
  params: ChapterParams;
  outline: Promise<ReaderSeed | undefined>;
  questions: number;
}) {
  const { isLogin } = useAuth();
  const reader = useReader(params.coursename);
  const seed = isLogin ? undefined : use(outline);
  const { data: chapters = [] } = useQuery({
    ...reader.list,
    initialData: seed?.chapters,
  });
  const current = chapters.findIndex((ch) => ch.path === params.chaptername);
  useWarmChapter(
    params.coursename,
    position === "footer" && current >= 0 ? chapters[current + 1]?.path : undefined,
  );

  return position === "mobile" ? (
    <ChapterMobileNav
      chapters={chapters}
      lang={params.lang}
      course={course}
      chapterPath={params.chaptername}
    />
  ) : (
    <ChapterDetailFooter
      chapters={chapters}
      currentChapterPath={params.chaptername}
      coursePath={params.coursename}
      lang={params.lang}
      questions={questions}
    />
  );
}

export default CourseChapterPage;
