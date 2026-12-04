import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { PhotoBackdrop } from "@/components/ui/PhotoBackdrop";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <PhotoBackdrop image="runway.jpg" className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <Suspense fallback={<div className="card h-96 w-full max-w-md" />}>
        <AuthForm mode="signup" />
      </Suspense>
    </PhotoBackdrop>
  );
}
