import Link from 'next/link'
import { ArrowRightIcon } from '@/components/ui/Icon'
import { getArtifacts } from '@/lib/content/artifacts'
import LatestArtifactsGrid from './LatestArtifactsGrid'
import styles from './LatestArtifacts.module.css'

const LATEST_COUNT = 3

/** The three newest artifacts, in the same newest-first order as the artifacts index. */
export default async function LatestArtifacts() {
  const artifacts = (await getArtifacts()).slice(0, LATEST_COUNT)
  return (
    <section id='latest-artifacts' className={styles.section} aria-labelledby='latest-artifacts-heading'>
      <div className={styles.container}>
        <div className={styles.heading}>
          <h2 id='latest-artifacts-heading'>Latest artifacts</h2>
          <Link href='/artifacts'>All artifacts <span aria-hidden='true'><ArrowRightIcon /></span></Link>
        </div>
        <LatestArtifactsGrid items={artifacts.map(artifact => ({
          slug: artifact.slug,
          title: artifact.title,
          summary: artifact.summary,
          publishedAt: artifact.publishedAt.toISOString(),
        }))} />
      </div>
    </section>
  )
}
