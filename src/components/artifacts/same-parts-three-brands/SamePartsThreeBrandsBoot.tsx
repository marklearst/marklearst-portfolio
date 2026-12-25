'use client'

import { createContext, use, type ReactNode } from 'react'
import {
  DEFAULT_BRAND_THEME_SETTINGS,
  type BrandThemeSettings,
} from '@/lib/brand-themes/demo'

const SamePartsThreeBrandsBootContext = createContext<BrandThemeSettings>(DEFAULT_BRAND_THEME_SETTINGS)

export function SamePartsThreeBrandsBoot({
  initial,
  children,
}: {
  initial: BrandThemeSettings
  children: ReactNode
}) {
  return (
    <SamePartsThreeBrandsBootContext value={initial}>
      {children}
    </SamePartsThreeBrandsBootContext>
  )
}

export function useSamePartsThreeBrandsBoot(): BrandThemeSettings {
  return use(SamePartsThreeBrandsBootContext)
}
