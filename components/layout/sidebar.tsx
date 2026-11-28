"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import NavItem, { NavSelectionItem, NavSwitchItem } from "../nav-item";
import { FORUM_URL } from "@/features/home/constants";
import { getCourseWithType } from "@/features/course/api/use-courses-api";
import { Separator } from "../ui/separator";
import { useTheme } from "next-themes";
import { useDictionary } from "@/features/lang";
import useAuth from "@/features/auth/hooks/use-auth";
import { useLanguage } from "@/features/lang/hooks/use-language";
import { capitalizeFirstLetter } from "@/features/course/components/course-keyword-tag";

const Sidebar = () => {
  const { changeLanguage, language } = useLanguage();
  const { setTheme, resolvedTheme: theme } = useTheme();
  const t = useDictionary();
  const { logout, isLogin } = useAuth();

  const { data } = useSuspenseQuery({
    queryKey: ["coursesWithType", language],
    queryFn: () => getCourseWithType(language),
  });

  const courseItems =
    data?.map(({ name, list }) => {
      return {
        name: capitalizeFirstLetter(name),
        children: list.map((c) => ({
          name: c.title,
          url: `/${language}/course/${c.path}`,
        })),
      };
    }) || [];

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="flex flex-col w-full">
      <NavItem items={courseItems} groupName={t.mobile.Course} />
      <NavItem
        items={[
          {
            name: t.mobile.WTF_Town,
            url: "https://wtf.town",
          },
          {
            name: t.mobile.RescuETH,
            url: "https://rescue.wtf",
          },
        ]}
        groupName={t.mobile.Project}
      />
      <NavItem items={[]} groupName={t.mobile.Forum} url={FORUM_URL} />
      <NavItem
        items={[]}
        groupName={t.mobile.Personal_Center}
        url={`/${language}/personal`}
      />
      {/* <NavItem
        items={[]}
        groupName={t.mobile.About_us}
        url="/about"
      /> */}
      <Separator className="my-4" />
      <NavSelectionItem
        options={[
          {
            label: t.mobile.English,
            value: "en",
          },
          {
            label: t.mobile.Chinese,
            value: "zh",
          },
        ]}
        groupName={t.mobile.Language}
        value={language}
        onChange={(value) => changeLanguage(value as "zh" | "en")}
      />
      <NavSwitchItem
        groupName={t.mobile.Dark_Mode}
        value={theme === "dark"}
        onChange={() => setTheme(theme === "dark" ? "light" : "dark")}
      />
      <Separator className="my-4" />
      {isLogin && (
        <div className="relative z-20 flex flex-col mb-6">
          <div
            className="flex items-center h-[56px] px-5 cursor-pointer"
            onClick={handleLogout}
          >
            <div className="flex items-center gap-2 text-base font-medium text-wtf-function-error">
              <span>{t.index.Logout}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sidebar;
