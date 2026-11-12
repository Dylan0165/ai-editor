import type { AppModel } from '../lib/app-types'
import { Button, Icon, Kicker } from '../components/ui'

export function NoOutputs({
  app,
  kicker,
  title,
  text,
}: {
  app: AppModel
  kicker: string
  title: string
  text: string
}) {
  return (
    <div className="no-outputs">
      <div className="no-outputs-inner">
        <Kicker>{kicker}</Kicker>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="no-outputs-actions">
          <Button variant="primary" onClick={() => app.setView('werkbank')}>
            Naar de werkbank
            <Icon name="arrow" size={14} />
          </Button>
          {app.hasArticle ? (
            <Button variant="ghost" onClick={app.generate} disabled={app.busy}>
              Maak vier vormen
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
