"use client";
import { useParams } from "next/navigation";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

export default function PageError({ reset }: { reset: () => void }) {
  const en = useParams().lang === "en";
  const query = useQueryErrorResetBoundary();
  return (
    <main role="alert" className="container py-28">
      <p>{en ? "This page could not be loaded." : "页面暂时无法加载。"}</p>
      <Button
        className="mt-4"
        onClick={() => {
          query.reset();
          reset();
        }}
      >
        {en ? "Retry" : "重试"}
      </Button>
    </main>
  );
}
