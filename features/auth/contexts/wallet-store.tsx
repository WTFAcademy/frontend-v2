"use client";

import { createContext, useContext } from "react";

// The wallet libraries load only where they are used (the auth modal and SBT
// claim). The root layout reads the wallet cookie once and passes it down so
// those late-mounted providers start from the same state the server saw.
const WalletStoreContext = createContext<string | null>(null);

export const WalletStoreProvider = WalletStoreContext.Provider;

export const useWalletStore = () => useContext(WalletStoreContext);
