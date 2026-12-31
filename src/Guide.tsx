import { TEXTS } from './Guide.texts'
import { useTexts } from './language'

function Items({ items }: { items: string[] }) {
  return items.map((item) => <li key={item}>{item}</li>)
}

function Doi({ id }: { id: string }) {
  return (
    <a href={`https://doi.org/${id}`} target="_blank" rel="noopener noreferrer">
      doi:{id}
    </a>
  )
}

export function Guide() {
  const texts = useTexts(TEXTS)
  return (
    <div className="prose">
      <h2>{texts.stepsHeading}</h2>
      <ol>
        <Items items={texts.steps} />
      </ol>

      <h2>{texts.organsHeading}</h2>
      <p>{texts.organsIntro}</p>
      <div className="ui-scroll">
        <table>
          <thead>
            <tr>
              <th />
              <th>{texts.stomach}</th>
              <th>{texts.bowel}</th>
            </tr>
          </thead>
          <tbody>
            {texts.organs.map((row) => (
              <tr key={row[0]}>
                {row.map((cell) => (
                  <td key={cell}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>{texts.questionsHeading}</h2>
      <h3>{texts.onionHeading}</h3>
      <p>{texts.onion}</p>
      <h3>{texts.breakfastHeading}</h3>
      <p>{texts.breakfast}</p>
      <h3>{texts.breadHeading}</h3>
      <p>{texts.breadIntro}</p>
      <ul>
        <Items items={texts.breads} />
      </ul>
      <p className="note">
        {texts.breadBackground} <Doi id="10.1021/acs.jafc.0c02313" />.
      </p>

      <h2>{texts.coeliacHeading}</h2>
      <p>
        {texts.coeliac} <Doi id="10.1111/nbu.12551" />
        ).
      </p>

      <h2>{texts.doctorHeading}</h2>
      <ul>
        <Items items={texts.doctor} />
      </ul>

      <h2>{texts.dataHeading}</h2>
      <p>{texts.data}</p>
      <p className="note">{texts.disclaimer}</p>
    </div>
  )
}
