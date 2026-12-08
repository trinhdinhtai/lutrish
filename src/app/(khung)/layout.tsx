import { LearnerFrame } from "@/app/learner-frame";

/**
 * The Learner's frame around every page that has it: Trang chủ at /, the
 * pages under /hoc, /tu-vung, /nguoi-hoc and /ban-be. One layout for all of them, so
 * moving between them keeps the sidebar and the account as they are instead
 * of building the frame, and loading the account, again. Study sessions stay
 * outside this group, full screen. Visitors see the introduction at / instead
 * (src/proxy.ts).
 *
 * `thanh` is what a page puts in the bar beside the sidebar button; only the
 * Từ vựng pages put something there (@thanh/tu-vung).
 */
export default function FrameLayout({ children, thanh }: LayoutProps<"/">) {
  return <LearnerFrame bar={thanh}>{children}</LearnerFrame>;
}
