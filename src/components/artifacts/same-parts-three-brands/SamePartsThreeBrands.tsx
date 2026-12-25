import { readFileSync } from 'node:fs'
import path from 'node:path'
import { BRAND_IDS, diffTokenLineIndices, type BrandId } from '@/lib/brand-themes/tokens'
import { highlightSource, type CodeLines } from './highlight'
import SamePartsThreeBrandsDemo from './SamePartsThreeBrandsDemo'

function readSource(relativePath: string) {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

export default function SamePartsThreeBrands() {
  const tokenRaw = Object.fromEntries(
    BRAND_IDS.map((brandId) => [
      brandId,
      readSource(`src/lib/brand-themes/tokens/${brandId}.tokens.json`),
    ]),
  ) as Record<BrandId, string>

  const tokenHighlighted = Object.fromEntries(
    BRAND_IDS.map((brandId) => [brandId, highlightSource(tokenRaw[brandId], 'json')]),
  ) as Record<BrandId, CodeLines>

  const tokenDiffLines = Object.fromEntries(
    BRAND_IDS.map((brandId) => [brandId, diffTokenLineIndices(brandId, tokenRaw)]),
  ) as Record<BrandId, number[]>

  const cssRaw = readSource(
    'src/components/artifacts/same-parts-three-brands/BookingScreen.module.css',
  )
  const cssHighlighted = highlightSource(cssRaw, 'css')

  return (
    <SamePartsThreeBrandsDemo
      tokenRaw={tokenRaw}
      tokenHighlighted={tokenHighlighted}
      tokenDiffLines={tokenDiffLines}
      cssRaw={cssRaw}
      cssHighlighted={cssHighlighted}
    />
  )
}
