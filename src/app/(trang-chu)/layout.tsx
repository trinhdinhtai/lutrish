import { LearnerFrame } from "@/app/learner-frame";

/**
 * Trang chủ, the signed-in Learner's home at /, in the Learner's frame.
 * Visitors see the introduction at / instead (src/proxy.ts).
 */
export default function HomeLayout({ children }: LayoutProps<"/">) {
  return <LearnerFrame>{children}</LearnerFrame>;
}
