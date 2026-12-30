import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Workbench } from "@/components/Workbench";

export default function HomePage() {
  return (
    <ErrorBoundary>
      <Workbench />
    </ErrorBoundary>
  );
}
