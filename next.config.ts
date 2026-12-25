import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NextConfig } from 'next'
import createMDX from '@next/mdx'

const root = path.dirname(fileURLToPath(import.meta.url))

const withMDX = createMDX({
  extension: /\.mdx?$/,
  options: {
    remarkPlugins: [
      ['remark-gfm', {}],
      path.join(root, 'src/lib/content/remark-restore-mdx-template-indent.mjs'),
    ],
  },
})

const nextConfig: NextConfig = {
  // Keep production verification separate from a running development server.
  distDir: process.env.PORTFOLIO_BUILD_DIR ?? '.next',
  agentRules: false,
  reactCompiler: true,
  pageExtensions: ['ts', 'tsx', 'mdx'],
}

export default withMDX(nextConfig)
