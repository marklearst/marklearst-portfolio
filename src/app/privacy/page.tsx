import type { Metadata } from 'next'
import Link from 'next/link'
import { connection } from 'next/server'
import styles from '../../components/privacy/PrivacyPage.module.css'
import PrivacyBackLink from '@/components/privacy/PrivacyBackLink'
import Footer from '@/components/shell/Footer'
import { matchAiEnabled } from '@/lib/match/ai-flag'

export const metadata: Metadata = {
  title: 'Privacy | Mark Learst',
  description:
    'Privacy details for marklearst.com, including anonymous analytics, the job matcher, and opt-out controls.',
}

export default async function PrivacyPage() {
  await connection()
  const modelOn = matchAiEnabled()
  return (
    <div className={styles.page}>
      <main>
        <div className={styles.container}>
          <PrivacyBackLink />
          <header className={styles.header}>
            <h1>Privacy</h1>
            <p>
              This site uses Vercel Web Analytics to understand which pages and
              projects resonate. Data is anonymous and aggregated. No cookies,
              no ads, and no cross-site tracking.
            </p>
          </header>

          <div className={styles.content}>
            <section>
              <h2>What I collect</h2>
              <ul role='list'>
                <li>Anonymous page views and route transitions</li>
                <li>
                  Interaction events like clicks, scroll depth, and section
                  views
                </li>
                <li>
                  Case study read signals such as impressions and completion
                </li>
              </ul>
            </section>

            <section>
              <h2>Job matcher</h2>
              <p>
                The <Link href='/match'>job matcher</Link> reads a job
                description you paste or a file you choose. Files are read in
                your browser. I do not store the job text, and I do not send it
                to analytics.
              </p>
              {modelOn ? (
                <p>
                  If you choose to use the model, the text is sent to Vercel AI
                  Gateway and then to NVIDIA for the free Nemotron endpoint. NVIDIA
                  may keep prompts and outputs on that free endpoint. You can
                  match without AI, and then the text stays on this site.
                </p>
              ) : null}
              <p>
                The matcher keeps a short-lived request count in server memory
                to slow abuse. That count is not the job text.
              </p>
            </section>

            <section>
              <h2>Why I collect it</h2>
              <p>
                I use the data to improve the site and see which projects and
                articles people find useful.
              </p>
            </section>

            <section>
              <h2>Your control</h2>
              <p>
                Appearance follows your system unless you choose Light or Dark
                in the footer. That choice is saved only in your browser.
                Choosing System removes the saved override. The job matcher
                keeps the last result in this tab so Back can restore it. That
                saved result does not include the job text.
              </p>
              <p className={styles.control}>
                <strong>Opt out anytime:</strong> use the
                "analytics on/off" toggle in the footer. Your preference is
                stored locally in your browser.
              </p>
              <p>
                The inspector's motion setting is stored the same way, and
                only when you choose reduced or default motion against your
                system setting. Slow motion is never stored. Neither one
                leaves your browser.
              </p>
            </section>

            <section>
              <h2>Questions</h2>
              <p>
                If you have questions, reach out at{' '}
                <a href='mailto:me@marklearst.com'>
                  me@marklearst.com
                </a>
                . You can also head back to the{' '}
                <Link href='/'>
                  homepage
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer showPrivacyLink={false} />
    </div>
  )
}
