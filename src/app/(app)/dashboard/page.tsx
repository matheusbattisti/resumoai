import { SummaryWorkspace } from "@/components/dashboard/summary-workspace";

import { generateSummaryAction } from "./actions";

export default function DashboardPage() {
  return <SummaryWorkspace generateSummaryAction={generateSummaryAction} />;
}
