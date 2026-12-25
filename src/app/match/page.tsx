import type { Metadata } from 'next'
import dynamic from 'next/dynamic'
import Footer from '@/components/shell/Footer'
import styles from '@/components/match/MatchPage.module.css'

const MatchApp = dynamic(() => import('@/components/match/MatchApp'))

export const metadata: Metadata = {
  title: 'Match a job | Mark Learst',
  description:
    'Paste a job description and see which requirements my published work backs up, with links to the case studies and a match percentage calculated on this site.',
}

export default function MatchPage() {
  return (
    <div className={styles.page}>
      <main>
        <div className={styles.container}>
          <header className={styles.header}>
            <h1>Match a job to my published work</h1>
            <p>
              Paste a job description or drop a file. I show which requirements this site can back up,
              link to the case study, and calculate the percentage from those requirements. This is not
              an ATS score and not a hiring prediction.
            </p>
          </header>
          <MatchApp />
        </div>
      </main>
      <Footer />
    </div>
  )
}
