import { Btn, Card, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { OnboardingPatch } from '../../shared/types'
import { plannerPage, usePlanner } from './page'
import { LoadView, SaveProblem } from './parts'
import { SetupFlats } from './SetupFlats'
import { SetupPersons } from './SetupPersons'
import { SetupProfiles } from './SetupProfiles'
import { SETUP_STEPS, STEP_TEXT, type SetupStep } from './setupSteps'
import { SetupSummary } from './SetupSummary'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Setup() {
  const api = usePlanner()
  const load = useLoad(
    useCallback(async () => {
      const [onboarding, persons, flats, profiles] = await Promise.all([
        api.getOnboarding(),
        api.listPersons(),
        api.listFlats(),
        api.listProfiles(),
      ])
      return { onboarding, persons, flats, profiles }
    }, [api]),
  )
  const progress = useSave()
  // Set by the person; null means the step that the server holds, so that a reload resumes there.
  const [visited, setVisited] = useState<SetupStep | null>(null)
  const step = visited ?? load.data?.onboarding.currentStep ?? 'persons'
  const index = SETUP_STEPS.indexOf(step)

  function goTo(next: SetupStep) {
    setVisited(next)
    void progress.run(() => api.updateOnboarding({ currentStep: next }))
  }

  async function settle(patch: OnboardingPatch) {
    if (await progress.run(() => api.updateOnboarding(patch))) window.location.replace('woche')
  }

  return (
    <>
      <PageHead title="Essen einrichten" sub={STEP_TEXT[step].hint}>
        <Btn variant="secondary" disabled={progress.pending} onClick={() => void settle({ status: 'skipped' })}>
          Überspringen
        </Btn>
      </PageHead>
      <ol className="ernaehrung-planer-steps" aria-label="Einrichtungsschritte">
        {SETUP_STEPS.map((each, at) => (
          <li key={each} aria-current={each === step ? 'step' : undefined}>
            {STEP_TEXT[each].label}
            {at < index && ' (erledigt)'}
          </li>
        ))}
      </ol>
      <SaveProblem save={progress} />
      <LoadView load={load}>
        {({ persons, flats, profiles }) => (
          <>
            <Card title={STEP_TEXT[step].heading}>
              {step === 'persons' && <SetupPersons persons={persons} onSaved={load.reload} />}
              {step === 'flats' && <SetupFlats flats={flats} onSaved={load.reload} />}
              {step === 'profiles' && <SetupProfiles persons={persons} profiles={profiles} onSaved={load.reload} />}
              {step === 'done' && <SetupSummary persons={persons} flats={flats} profiles={profiles} />}
            </Card>
            <div className="ernaehrung-planer-row">
              {step === 'done' ? (
                <>
                  <Btn variant="secondary" disabled={progress.pending} onClick={() => goTo('persons')}>
                    Einrichtung erneut durchgehen
                  </Btn>
                  <Btn
                    disabled={progress.pending}
                    onClick={() => void settle({ currentStep: 'done', status: 'completed' })}
                  >
                    Zum Wochenplan
                  </Btn>
                </>
              ) : (
                <>
                  <Btn
                    variant="secondary"
                    disabled={index === 0 || progress.pending}
                    onClick={() => goTo(SETUP_STEPS[index - 1])}
                  >
                    Zurück
                  </Btn>
                  <Btn disabled={progress.pending} onClick={() => goTo(SETUP_STEPS[index + 1])}>
                    Weiter
                  </Btn>
                </>
              )}
            </div>
          </>
        )}
      </LoadView>
    </>
  )
}

export const SetupPage = plannerPage(Setup)
