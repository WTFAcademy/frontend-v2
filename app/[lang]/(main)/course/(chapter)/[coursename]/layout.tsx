import CourseSidebar from "@/features/course/components/course-sidebar";
import { readerOutlineSeed } from "@/features/course/api/public-outline.server";
import CourseSidebarSkeleton from "@/features/course/components/skeletons/course-sidebar-skeleton";
import { Metadata } from "next";
import { ReactNode, Suspense } from "react";

export const metadata: Metadata = {
  title: "WTF Solidity课程",
  description: "Learn Solidity step by step",
  openGraph: {
    title: "WTF Solidity课程",
    description: "Learn Solidity step by step",
    images: [
      {
        url: "/images/course-placeholder.jpg", // 你的OG图片URL
        width: 1200,
        height: 630,
        alt: "WTF Solidity课程",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "WTF Solidity课程",
    description: "Learn Solidity step by step",
    images: ["/images/course-placeholder.jpg"], // 你的Twitter卡片图片URL
  },
};

async function SeededSidebar({
  coursePath,
  lang,
}: {
  coursePath: string;
  lang: string;
}) {
  const initial = await readerOutlineSeed(coursePath, lang);
  return <CourseSidebar coursePath={coursePath} initial={initial} />;
}

const CourseChapterLayout = ({
  children,
  params,
}: {
  children: ReactNode;
  params: { lang: string; coursename: string };
}) => {
  return (
    <div className="flex w-full h-screen md:mx-auto md:max-w-[1920px] overflow-hidden">
      <Suspense fallback={<CourseSidebarSkeleton />}>
        <div className="hidden md:block pt-20">
          <SeededSidebar coursePath={params.coursename} lang={params.lang} />
        </div>
      </Suspense>
      {children}
    </div>
  );
};

export default CourseChapterLayout;
