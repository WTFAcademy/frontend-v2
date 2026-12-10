"use client";

import { ThemeProvider } from "@/components/theme/theme-provider";
import AuthProvider from "@/features/auth/contexts/auth-context";
import { WalletStoreProvider } from "@/features/auth/contexts/wallet-store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider as JotaiProvider } from "jotai";
import { useState } from "react";

const makeQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const Providers = ({
  children,
  walletStore,
  initialSession,
}: {
  children: React.ReactNode;
  walletStore: string | null;
  initialSession: string;
}) => {
  const [queryClient] = useState(makeQueryClient);
  return (
    <JotaiProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <QueryClientProvider client={queryClient}>
          <WalletStoreProvider value={walletStore}>
            <AuthProvider initialSession={initialSession}>{children}</AuthProvider>
          </WalletStoreProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </JotaiProvider>
  );
};

export default Providers;
