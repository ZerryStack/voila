import { QueryClientProvider } from "@tanstack/react-query";
import { Routes } from "#app/Routes";
import { Shell } from "#app/Shell";
import { AccessGate } from "#features/access";
import { queryClient } from "#shared/api";
import { ToastList } from "#shared/ui";

export const App = () => (
  <QueryClientProvider client={queryClient}>
    <ToastList />
    <AccessGate>
      <Shell>
        <Routes />
      </Shell>
    </AccessGate>
  </QueryClientProvider>
);
