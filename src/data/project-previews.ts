export const PROJECT_PREVIEWS: Partial<Record<string, { src: string; alt: string; caption: string; width?: number; height?: number }>> = {
  primitree: { src: '/images/primitree-playground-tokens.jpg', alt: 'Primitree Playground showing token collections and configuration.', caption: 'Token configuration in Primitree Playground' },
  'a11y-companion': { src: '/images/a11y-audit-browser-demo.jpg', alt: 'a11y Companion browser demonstration with token audit results and Canvas Record.', caption: 'Token audit and Canvas Record · browser demo' },
  skydio: {
    src: '/images/skydio-orbit-widget.jpg',
    alt: 'Skydio Autonomy Widget in Orbit Mode, showing Orbiting, a countdown at 1:59, a Stop control, and the orbit progress slider.',
    caption: 'Orbit Mode widget',
    width: 1920,
    height: 1080,
  },
  glucoseiq: { src: '/images/glucoseiq-report-trace.jpg', alt: 'GlucoseIQ report on glucoseiq.dev with a latest reading of 99 mg/dL above a 24-hour glucose trace.', caption: 'Synthetic 14-day report · glucoseiq.dev' },
}
