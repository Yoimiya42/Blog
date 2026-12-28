"use client";

import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Render failures below `/life` (FR-ADMIN-22). */
export default function LifeError({ reset }: { reset: () => void }) {
  return (
    <div className="blog-page">
      <h1 className="blog-page__title">页面出错了</h1>
      <p className="mb-6">没能加载这个页面，请稍后再试。</p>
      <Button onClick={reset}>
        <RotateCcw />
        重试
      </Button>
    </div>
  );
}
