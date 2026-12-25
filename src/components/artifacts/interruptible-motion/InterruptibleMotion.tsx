import { readFileSync } from 'node:fs'
import path from 'node:path'
import { excerptRegion } from '@/lib/interruptible-motion'
import InterruptibleMotionDemo from './InterruptibleMotionDemo'

export default function InterruptibleMotion() {
  const demo = readFileSync(
    path.join(process.cwd(), 'src/components/artifacts/interruptible-motion/InterruptibleMotionDemo.tsx'),
    'utf8',
  )
  const release = readFileSync(path.join(process.cwd(), 'src/lib/interruptible-motion.ts'), 'utf8')
  return (
    <InterruptibleMotionDemo
      springSource={excerptRegion(demo, 'spring')}
      releaseSource={`${excerptRegion(release, 'release-target')}\n\n${excerptRegion(demo, 'release')}`}
    />
  )
}
