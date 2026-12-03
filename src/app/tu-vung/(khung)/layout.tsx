import { LearnerFrame } from "@/app/learner-frame";

export default function VocabularyLayout({ children, thanh }: LayoutProps<"/tu-vung">) {
  return <LearnerFrame bar={thanh}>{children}</LearnerFrame>;
}
