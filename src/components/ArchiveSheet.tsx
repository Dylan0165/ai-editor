import { useEffect, useState } from 'react'
import type { AppModel } from '../lib/app-types'
import type { Run } from '../lib/types'
import { listRuns } from '../lib/bridge'
import { formatShortDate } from '../lib/format'
import { wordCount } from '../lib/text'
import { Icon, Kicker, Modal } from '../components/ui'

export function ArchiveSheet({ app, open, onClose }: { app: AppModel; open: boolean; onClose: () => void }) {
  const [runs, setRuns] = useState<Run[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError(null)
    listRuns()
      .then(setRuns)
      .catch((exception) => setError(exception instanceof Error ? exception.message : String(exception)))
      .finally(() => setLoading(false))
  }, [open])

  return (
    <Modal open={open} onClose={onClose} kicker="Archief" title="Wat er eerder is gemaakt" wide>
      {error ? <div className="inline-error">{error}</div> : null}
      {loading ? <p className="section-note">Laden…</p> : null}
      {!loading && !runs.length ? (
        <div className="archive-empty">
          <p>Nog geen runs. Maak eerst vier vormen; daarna staat hier de herkomst van elk artikel.</p>
          <button className="text-btn" onClick={() => { onClose(); app.setView('werkbank') }}>
            <Icon name="arrow" size={13} />
            Naar de werkbank
          </button>
        </div>
      ) : null}

      {runs.length ? (
        <ul className="archive-list">
          {runs.map((run) => (
            <li key={run.id}>
              <button
                className="archive-row"
                onClick={() => {
                  app.openRun(run)
                  onClose()
                }}
              >
                <span className="archive-date mono">{formatShortDate(run.createdAt)}</span>
                <span className="archive-main">
                  <strong>{run.article.title || run.outputs?.title || 'Zonder titel'}</strong>
                  <em>
                    {run.meta?.model ?? 'lokaal'} · {run.outputs?.bullets?.length ?? 0} bullets ·{' '}
                    {wordCount(run.article.body)} woorden bron
                  </em>
                </span>
                <span className={`pill ${run.publishedAt ? 'pill-ok' : run.approved ? 'pill-ok' : 'pill-warn'}`}>
                  {run.publishedAt ? 'gepubliceerd' : run.approved ? 'goedgekeurd' : 'concept'}
                </span>
                <Icon name="arrow" size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <footer className="sheet-foot">
        <span className="micro">Elke run bewaart bron, model, tijd en controles. Maximaal 60.</span>
        <span className="archive-count mono">{runs.length} runs</span>
      </footer>
    </Modal>
  )
}
