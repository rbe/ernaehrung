export function Guide() {
  return (
    <div className="prose">
      <h2>So gehst du vor</h2>
      <ol>
        <li>
          Zwei bis drei Wochen lang jede Mahlzeit eintragen, möglichst direkt danach. Auch Snacks, Soßen,
          Gewürzmischungen und Getränke.
        </li>
        <li>
          Beschwerden nach 3 bis 4 Stunden und abends nachtragen. Trag auch „Keine Beschwerden“ ein. Die guten
          Mahlzeiten braucht die Auswertung genauso wie die schlechten.
        </li>
        <li>Einmal täglich den Tag eintragen: Stuhlgang, Schlaf, Stress.</li>
        <li>
          In der ersten Woche normal essen und nichts weglassen. Danach gezielt testen, immer nur eine Änderung auf
          einmal und mit 2 bis 3 Tagen Abstand.
        </li>
      </ol>

      <h2>Magen oder Darm?</h2>
      <p>Die beiden Beschwerdegruppen haben meist unterschiedliche Ursachen. Deshalb trennt die Auswertung sie.</p>
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th />
              <th>Magen</th>
              <th>Darm</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Gefühl</td>
              <td>Völlegefühl, Druck im Oberbauch, „liegt schwer“, Sodbrennen</td>
              <td>Blähbauch, Winde, Krämpfe</td>
            </tr>
            <tr>
              <td>Beginn</td>
              <td>meist innerhalb von 30 min bis 2 h</td>
              <td>meist nach 2 bis 6 h</td>
            </tr>
            <tr>
              <td>Typische Auslöser</td>
              <td>große Portion, schnelles Essen, sehr fettreich, Stress</td>
              <td>vergärbare Kohlenhydrate (FODMAPs), z. B. Zwiebel, Lauch, Weizen, Roggen, Hülsenfrüchte</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>Drei Fragen, die sich testen lassen</h2>
      <h3>1. Zwiebel und Lauch: Liegt es an der Menge?</h3>
      <p>
        Koch dasselbe Gericht noch einmal und ändere nur eine Sache: einmal ohne Lauch, einmal mit nur einer halben
        Zwiebel. Kommen die Winde nur bei der vollen Kombination, war es die Gesamtmenge an Fructanen.
      </p>
      <h3>2. Frühstück: Uhrzeit oder Inhalt?</h3>
      <p>
        Iss ein Frühstück, das du gut verträgst, an mehreren Tagen bewusst früh. Bleibt es dabei gut, liegt es nicht an
        der Uhrzeit, sondern an dem, was du früher morgens gegessen hast. Danach das alte Frühstück einmal zur späteren
        Uhrzeit testen.
      </p>
      <h3>3. Backwaren: Welche genau?</h3>
      <p>
        Teste über zwei Wochen verschiedene Sorten je zwei- bis dreimal, jeweils zum sonst gleichen Frühstück, und trag
        Herkunft und Teig ein:
      </p>
      <ul>
        <li>Weizenbrötchen vom Bäcker</li>
        <li>Aufbackbrötchen aus dem Supermarkt</li>
        <li>Misch-, Roggen- oder Vollkornbrot</li>
        <li>Sauerteigbrot mit langer Teigführung</li>
        <li>Croissant, Kuchen oder anderes Süßgebäck</li>
      </ul>
      <p className="note">
        Hintergrund: Beim Brotbacken bauen Hefe und Milchsäurebakterien einen Teil der Fructane ab. In einer Laborstudie
        sank der Fructangehalt mit direktem Hefeteig um weniger als die Hälfte, mit klassischem Sauerteig um 65 bis 70
        Prozent. Quelle: Li, Loponen &amp; Gänzle 2020,{' '}
        <a href="https://doi.org/10.1021/acs.jafc.0c02313" target="_blank" rel="noopener noreferrer">
          doi:10.1021/acs.jafc.0c02313
        </a>
        .
      </p>

      <h2>Bevor du Brot dauerhaft weglässt</h2>
      <p>
        Lass ärztlich eine Zöliakie ausschließen (Bluttest auf Antikörper). Der Test ist nur zuverlässig, solange du
        noch regelmäßig glutenhaltig isst. Viele Menschen, die Brot schlecht vertragen, reagieren laut einer
        Fachübersicht eher auf die Fructane im Weizen als auf das Gluten (Brouns et al. 2022,{' '}
        <a href="https://doi.org/10.1111/nbu.12551" target="_blank" rel="noopener noreferrer">
          doi:10.1111/nbu.12551
        </a>
        ).
      </p>

      <h2>Ärztlich abklären lassen</h2>
      <ul>
        <li>ungewollter Gewichtsverlust</li>
        <li>Blut im Stuhl oder schwarzer Stuhl</li>
        <li>Schluckbeschwerden oder wiederholtes Erbrechen</li>
        <li>Beschwerden, die dich nachts wecken, oder Fieber</li>
        <li>Beschwerden, die erst ab etwa 50 neu auftreten, oder Darmkrebs in der Familie</li>
        <li>wenn die Beschwerden über Wochen regelmäßig auftreten</li>
      </ul>

      <h2>Daten mitnehmen</h2>
      <p>
        Unter „Daten“ speicherst du das Tagebuch als CSV für Ärztin, Arzt oder Ernährungsberatung, oder als JSON zur
        Sicherung. Dort lässt sich auch der CSV-Export aus dem Claude-Artefakt übernehmen.
      </p>
      <p className="note">
        Dieses Tagebuch ersetzt keine ärztliche Untersuchung. Die Auswertung zeigt Zusammenhänge, keine Ursachen.
      </p>
    </div>
  )
}
