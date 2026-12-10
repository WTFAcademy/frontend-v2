'use client'

import { createAppKit } from '@reown/appkit/react'
import { mainnet, base, sepolia } from '@reown/appkit/networks'
import React, { type ReactNode } from 'react'
import { cookieToInitialState, WagmiProvider as WagmiProviderBase, type Config } from 'wagmi'
import { reconnect } from 'wagmi/actions'
import {walletStoreCookie} from '../wallet-cookie'
import { projectId, wagmiAdapter } from '../constants/wagmi'
import { useWalletStore } from './wallet-store'

if (!projectId) {
  throw new Error('Project ID is not defined')
}

// Set up metadata
const siteOrigin = typeof window === "undefined" ? "https://www.wtf.academy" : window.location.origin;
const metadata = {
  name: 'WTF Academy',
  description: 'WTF Academy',
  url: siteOrigin,
  icons: [siteOrigin + "/svgs/logo.svg"]
}

export const appKit = createAppKit({
  adapters: [wagmiAdapter],
  projectId,
  networks: [mainnet, base, sepolia],
  defaultNetwork: base,
  metadata: metadata,
  allWallets: 'ONLY_MOBILE',
  features: {
    analytics: true,
    swaps: false,
    onramp: false,
    email: false,
    socials: false,
    emailShowWallets: false
  }
})

// Ends the stored wallet connection on sign-out, even on a page that never
// mounted a wallet provider and so never restored the connection.
export async function disconnectWallet() {
  await reconnect(wagmiAdapter.wagmiConfig as Config)
  await appKit.disconnect()
}

// Mounted around the parts of the app that talk to a wallet. Several of these may
// be mounted at once; they share one config, so they share one connection.
function WagmiProvider({ children }: { children: ReactNode }) {
  const walletStore = useWalletStore();
  const initialState = React.useMemo(()=>{
    if(!walletStore) return undefined;
    try {
      return cookieToInitialState(wagmiAdapter.wagmiConfig as Config, walletStoreCookie+"="+walletStore);
    } catch {
      return undefined;
    }
  },[walletStore]);

  return (
    <WagmiProviderBase config={wagmiAdapter.wagmiConfig as Config} initialState={initialState}>
      {children}
    </WagmiProviderBase>
  )
}

export default WagmiProvider