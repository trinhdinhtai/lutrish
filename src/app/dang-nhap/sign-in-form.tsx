"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

type Status =
  | { kind: "idle" }
  | { kind: "pending" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string };

/** Signs in with Google or by email, then goes on to `next`. */
export function SignInForm({ next }: { next: string }) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const pending = status.kind === "pending";

  async function signInWithGoogle() {
    setStatus({ kind: "pending" });
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
    });
    if (error) {
      setStatus({
        kind: "error",
        message: "Không đăng nhập được bằng Google. Hãy thử lại.",
      });
    }
  }

  async function sendMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(
      new FormData(event.currentTarget).get("email") ?? "",
    ).trim();
    setStatus({ kind: "pending" });
    const { error } = await authClient.signIn.magicLink({
      email,
      callbackURL: next,
    });
    setStatus(
      error
        ? {
            kind: "error",
            message:
              "Không gửi được email đăng nhập. Hãy kiểm tra địa chỉ và thử lại.",
          }
        : { kind: "sent", email },
    );
  }

  if (status.kind === "sent") {
    return (
      <div className="flex flex-col gap-3 text-sm" role="status">
        <p>
          Đã gửi liên kết đăng nhập tới <strong>{status.email}</strong>. Mở
          email và bấm vào liên kết để tiếp tục.
        </p>
        <Button variant="outline" onClick={() => setStatus({ kind: "idle" })}>
          Dùng email khác
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Button
        variant="outline"
        size="lg"
        disabled={pending}
        onClick={signInWithGoogle}
      >
        Tiếp tục với Google
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        hoặc
        <span className="h-px flex-1 bg-border" />
      </div>

      <form className="flex flex-col gap-3" onSubmit={sendMagicLink}>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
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

      {status.kind === "error" && (
        <p className="text-sm text-destructive" role="alert">
          {status.message}
        </p>
      )}
    </div>
  );
}
