import { LANGUAGES, type Language } from './language'

/** The switch between German and English in the own application. In OrgMe, the button of OrgMe does this. */
export function LanguageSwitch({ language, choose }: { language: Language; choose: (next: Language) => void }) {
  return (
    <div className="ui-chips" role="group" aria-label={language === 'de' ? 'Sprache' : 'Language'}>
      {LANGUAGES.map(({ code, name }) => (
        <button
          key={code}
          type="button"
          className="ui-chip"
          lang={code}
          aria-pressed={code === language}
          onClick={() => choose(code)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
