import { LearnerFrame } from "@/app/learner-frame";

export default function HocLayout({ children }: LayoutProps<"/hoc">) {
  return <LearnerFrame>{children}</LearnerFrame>;
}
