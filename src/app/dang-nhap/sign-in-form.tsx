"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { RETURN_PARAM } from "@/lib/return-path";
import {
  forgetSignInRequest,
  rememberSignInRequest,
  SIGN_IN_EMAIL_MINUTES,
  type SignInMethod,
} from "@/lib/sign-in-request";
import { GoogleLogo } from "./google-logo";
import { codeErrorMessage, GOOGLE_ERROR } from "./sign-in-errors";

const CODE_LENGTH = 6;

/** How long to wait before sending the sign-in email again. */
const RESEND_SECONDS = 60;

type Props = {
  /** Where to go once signed in. */
  next: string;
  /** Why the Learner was sent back here, if they were. */
  initialError?: string;
  /** How this browser last signed in, which goes first. */
  lastMethod: SignInMethod | null;
};

type Status =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "error"; message: string };

/**
 * Signs in with Google or by email. By email, Flumii sends a link; the
 * Learner either opens it in this browser, or types here the code the link
 * shows in another.
 */
export function SignInForm({ next, initialError, lastMethod }: Props) {
  const [status, setStatus] = useState<Status>(
    initialError ? { kind: "error", message: initialError } : { kind: "idle" },
  );
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(0);
  const pending = status.kind === "pending";
  const resendIn = Math.max(0, Math.ceil((resendAt - now) / 1000));

  // Counts down to when the email can be sent again.
  useEffect(() => {
    if (!resendAt) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= resendAt) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [resendAt]);

  // Signing in from the link in another tab of this browser leaves this one
  // waiting: when the Learner comes back to it, go on.
  useEffect(() => {
    if (!sentTo) return;
    async function goOnIfSignedIn() {
      if (document.visibilityState !== "visible") return;
      const { data } = await authClient.getSession();
      if (!data) return;
      forgetSignInRequest();
      window.location.assign(next);
    }
    document.addEventListener("visibilitychange", goOnIfSignedIn);
    window.addEventListener("focus", goOnIfSignedIn);
    return () => {
      document.removeEventListener("visibilitychange", goOnIfSignedIn);
      window.removeEventListener("focus", goOnIfSignedIn);
    };
  }, [sentTo, next]);

  async function signInWithGoogle() {
    setStatus({ kind: "pending" });
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
      errorCallbackURL: `/dang-nhap?${new URLSearchParams({ loi: GOOGLE_ERROR, [RETURN_PARAM]: next })}`,
    });
    if (error) {
      setStatus({
        kind: "error",
        message: "Không đăng nhập được bằng Google. Hãy thử lại.",
      });
    }
  }

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(
      new FormData(event.currentTarget).get("email") ?? "",
    ).trim();
    await sendEmail(email);
  }

  /** Sends the email with the link. A new email makes the last one's link stop working. */
  async function sendEmail(email: string) {
    setStatus({ kind: "pending" });
    const { error } = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    });
    if (error) {
      setStatus({
        kind: "error",
        message:
          error.status === 429
            ? "Bạn gửi quá nhiều lần. Hãy đợi một phút rồi thử lại."
            : "Không gửi được email đăng nhập. Hãy kiểm tra địa chỉ và thử lại.",
      });
      return;
    }
    rememberSignInRequest({ email, next });
    const sentAt = Date.now();
    setNow(sentAt);
    setResendAt(sentAt + RESEND_SECONDS * 1000);
    setSentTo(email);
    setCode("");
    setStatus({ kind: "idle" });
  }

  async function signInWithCode(email: string, otp: string) {
    setStatus({ kind: "pending" });
    const { error } = await authClient.signIn.emailOtp({ email, otp });
    if (error) {
      setCode("");
      setStatus({ kind: "error", message: codeErrorMessage(error) });
      return;
    }
    forgetSignInRequest();
    window.location.assign(next);
  }

  const errorMessage = status.kind === "error" && (
    <p className="text-sm text-destructive" role="alert">
      {status.message}
    </p>
  );

  if (sentTo) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <p role="status">
          Đã gửi liên kết đăng nhập tới <strong>{sentTo}</strong>. Mở email và
          bấm vào liên kết. Nếu bạn mở email trên thiết bị khác, nhập mã 6 số
          mà liên kết cho bạn vào đây.
        </p>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void signInWithCode(sentTo, code);
          }}
        >
          <Label htmlFor="code">Mã đăng nhập</Label>
          <InputOTP
            id="code"
            maxLength={CODE_LENGTH}
            value={code}
            onChange={setCode}
            inputMode="numeric"
            pattern="^[0-9]*$"
            autoComplete="one-time-code"
            autoFocus
            disabled={pending}
            aria-invalid={status.kind === "error"}
            onComplete={(otp: string) => signInWithCode(sentTo, otp)}
            containerClassName="w-full gap-4"
          >
            <InputOTPGroup className="flex-1 gap-2">
              {[0, 1, 2].map((index) => (
                <InputOTPSlot key={index} index={index} className="h-12 flex-1 rounded-lg border text-lg first:rounded-lg last:rounded-lg" />
              ))}
            </InputOTPGroup>
            <InputOTPGroup className="flex-1 gap-2">
              {[3, 4, 5].map((index) => (
                <InputOTPSlot key={index} index={index} className="h-12 flex-1 rounded-lg border text-lg first:rounded-lg last:rounded-lg" />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <Button
            type="submit"
            size="lg"
            disabled={pending || code.length < CODE_LENGTH}
          >
            Xác nhận mã
          </Button>
          <p className="text-xs text-muted-foreground">
            Liên kết và mã hết hạn sau {SIGN_IN_EMAIL_MINUTES} phút.
          </p>
        </form>
        {errorMessage}
        <Button
          variant="secondary"
          disabled={pending || resendIn > 0}
          onClick={() => sendEmail(sentTo)}
        >
          {resendIn > 0 ? `Gửi lại sau ${resendIn} giây` : "Gửi lại email"}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setSentTo(null);
            setCode("");
            setStatus({ kind: "idle" });
          }}
        >
          Dùng email khác
        </Button>
      </div>
    );
  }

  const google = (
    <LastUsed key="google" shown={lastMethod === "google"}>
      <Button
        variant="outline"
        size="lg"
        className="w-full"
        disabled={pending}
        onClick={signInWithGoogle}
      >
        <GoogleLogo />
        Tiếp tục với Google
      </Button>
    </LastUsed>
  );

  const byEmail = (
    <form key="email" className="flex flex-col gap-3" onSubmit={submitEmail}>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="email">Email</Label>
          {lastMethod === "email-otp" && <LastUsedBadge />}
        </div>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="ban@congty.vn"
          required
        />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        Gửi liên kết đăng nhập
      </Button>
    </form>
  );

  const or = (
    <div key="or" className="flex items-center gap-3 text-xs text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      hoặc
      <span className="h-px flex-1 bg-border" />
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {lastMethod === "email-otp" ? [byEmail, or, google] : [google, or, byEmail]}

      {errorMessage}
    </div>
  );
}

function LastUsedBadge() {
  return <Badge variant="secondary">Lần trước bạn dùng</Badge>;
}

/** Marks the way this browser last signed in. */
function LastUsed({ shown, children }: { shown: boolean; children: ReactNode }) {
  if (!shown) return children;
  return (
    <div className="relative">
      {children}
      <span className="absolute -top-2.5 right-3">
        <LastUsedBadge />
      </span>
    </div>
  );
}
