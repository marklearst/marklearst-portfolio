import { readFileSync } from 'node:fs'
import path from 'node:path'
import { excerptRegion } from '@/lib/interruptible-motion'
import InterruptibleMotionDemo from './InterruptibleMotionDemo'

export default function InterruptibleMotion() {
  const source = readFileSync(
    path.join(process.cwd(), 'src/components/artifacts/interruptible-motion/InterruptibleMotionDemo.tsx'),
    'utf8',
  )
  return (
    <InterruptibleMotionDemo
      springSource={excerptRegion(source, 'spring')}
      releaseSource={excerptRegion(source, 'release')}
    />
  )
}
