import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RETURN_PARAM, returnPath } from "@/lib/return-path";
import { LAST_SIGN_IN_COOKIE, parseSignInMethod } from "@/lib/sign-in-request";
import { SIGN_IN_ERRORS } from "./sign-in-errors";
import { SignInForm, SignInIntro } from "./sign-in-form";

export const metadata: Metadata = { title: "Đăng nhập · Flumii" };

type Props = PageProps<"/dang-nhap">;

export default function SignInPage({ searchParams }: Props) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-12">
      <Link
        href="/"
        className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Brand />
      </Link>
      <Card className="w-full max-w-sm [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]">
        <CardContent>
          <Suspense
            fallback={
              <div className="flex flex-col gap-5">
                <SignInIntro />
                <Skeleton className="h-60 w-full" />
              </div>
            }
          >
            <SignInFormFor searchParams={searchParams} />
          </Suspense>
        </CardContent>
      </Card>
      <p className="max-w-sm text-center text-sm text-balance text-muted-foreground">
        Khi đăng nhập, bạn đồng ý với{" "}
        <Link href="/chinh-sach-quyen-rieng-tu" className="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          chính sách quyền riêng tư
        </Link>{" "}
        của Flumii.
      </p>
    </main>
  );
}

/**
 * The form, set to return to the page the visitor came from, saying why
 * they were sent back here if they were, with the way they last signed in
 * first.
 */
async function SignInFormFor({ searchParams }: { searchParams: Props["searchParams"] }) {
  const params = await searchParams;
  const error = Array.isArray(params.loi) ? params.loi[0] : params.loi;
  const lastMethod = (await cookies()).get(LAST_SIGN_IN_COOKIE)?.value;
  return (
    <SignInForm
      next={returnPath(params[RETURN_PARAM])}
      lastMethod={parseSignInMethod(lastMethod)}
      initialError={error ? SIGN_IN_ERRORS[error] : undefined}
    />
  );
}
