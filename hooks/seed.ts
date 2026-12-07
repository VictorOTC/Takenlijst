import type { Note, Project, Status, Task } from '../types'

// Fictief voorbeeldproject: BuurtFiets, een app om fietsen te delen met buren.

const AT = '2026-12-01T09:00:00.000Z'

function n(text: string, by: Note['by'] = 'jij'): Note {
  return { text, by, at: AT }
}

function t(
  id: string,
  phase: string,
  title: string,
  status: Status,
  details: string,
  subtasks: Array<[string, boolean]>,
  criteria: string[],
  dependsOn: string[],
  notes: Note[],
): Task {
  return {
    id,
    phase,
    title,
    status,
    details,
    subtasks: subtasks.map(([title, done], i) => ({ id: `${id}.${i + 1}`, title, done })),
    criteria,
    dependsOn,
    notes,
  }
}

export function seedProject(): Project {
  return {
    name: 'BuurtFiets (voorbeeldproject)',
    phases: [
      { id: 'voorbereiding', title: '1. Voorbereiding' },
      { id: 'ontwerp', title: '2. Ontwerp' },
      { id: 'bouwen', title: '3. Bouwen' },
      { id: 'testen', title: '4. Testen' },
      { id: 'oplevering', title: '5. Oplevering' },
    ],
    tasks: [
      // ── 1. Voorbereiding ──────────────────────────────────────────
      t(
        'V1', 'voorbereiding', 'Doelgroep- en behoefteonderzoek', 'done',
        'Achterhalen wie fietsen wil delen in de buurt, waarom, en wat hen nu tegenhoudt. Combinatie van interviews en een korte online enquête in drie pilotwijken.',
        [
          ['Interviewgids opstellen (10 open vragen)', true],
          ['8 bewoners interviewen in drie wijken', true],
          ['Online enquête uitzetten via buurtapps', true],
          ['Resultaten clusteren in een affinity map', true],
          ['Drie persona\'s uitwerken', true],
        ],
        [
          'Minimaal 8 interviews en 120 enquête-reacties verwerkt',
          'Top 5 behoeften en top 5 bezwaren zijn onderbouwd met citaten',
          'Persona\'s zijn door het team besproken en geaccordeerd',
        ],
        [],
        [
          n('Grootste bezwaar: angst voor schade aan de eigen fiets. Neem verzekering mee in de scope.'),
          n('Bakfietsen worden vaker gevraagd dan verwacht (34% van de reacties).', 'Claude'),
        ],
      ),
      t(
        'V2', 'voorbereiding', 'Scope en MVP-afbakening', 'done',
        'Vastleggen wat wel en niet in de eerste versie zit, op basis van het onderzoek. Doel: binnen 10 weken een werkende pilot in één wijk.',
        [
          ['Feature-longlist maken', true],
          ['MoSCoW-prioritering met het team', true],
          ['MVP-scope op één A4 vastleggen', true],
          ['Akkoord van opdrachtgever ophalen', true],
        ],
        [
          'Er is een ondertekende MVP-scope met expliciete "niet in v1"-lijst',
          'Elke must-have is te herleiden naar een behoefte uit V1',
        ],
        ['V1'],
        [
          n('Betalen tussen buren valt buiten v1: delen is gratis, alleen borg via de app.'),
          n('Chatfunctie verschoven naar v1.1; v1 gebruikt een vaste set berichten.'),
        ],
      ),
      t(
        'V3', 'voorbereiding', 'Techstack en architectuurkeuze', 'done',
        'Kiezen voor een cross-platform app met een beheerde backend, zodat een klein team snel kan opleveren. Inclusief hosting, authenticatie en kaartdienst.',
        [
          ['Opties vergelijken: React Native vs. Flutter', true],
          ['Backend kiezen (beheerde Postgres + auth)', true],
          ['Kaartdienst en kosten per 1.000 gebruikers berekenen', true],
          ['Architectuurschets maken', true],
          ['Beslissing vastleggen in een ADR', true],
        ],
        [
          'ADR is gemerged en door twee ontwikkelaars gereviewd',
          'Geschatte maandkosten voor 5.000 gebruikers liggen onder € 300',
        ],
        ['V2'],
        [n('Gekozen: React Native + Expo, Postgres met row-level security, OpenStreetMap-tegels.')],
      ),
      t(
        'V4', 'voorbereiding', 'Planning, budget en risico\'s', 'done',
        'Projectplanning in sprints van twee weken, budget per fase en een risicolog met eigenaar per risico.',
        [
          ['Sprintplanning voor 5 sprints', true],
          ['Budget per fase begroten', true],
          ['Risicolog met top 8 risico\'s', true],
          ['Kick-off met alle betrokkenen', true],
        ],
        [
          'Planning en budget zijn goedgekeurd door de opdrachtgever',
          'Elk risico heeft een eigenaar en een maatregel',
        ],
        ['V2', 'V3'],
        [n('Hoogste risico: lage deelname in de pilotwijk. Maatregel: buurtambassadeurs werven.')],
      ),

      // ── 2. Ontwerp ────────────────────────────────────────────────
      t(
        'O1', 'ontwerp', 'Informatiearchitectuur en user flows', 'done',
        'De belangrijkste routes door de app uittekenen: aanmelden, fiets aanbieden, fiets zoeken en reserveren, ophalen en terugbrengen.',
        [
          ['Sitemap van alle schermen', true],
          ['Flow "fiets aanbieden" uittekenen', true],
          ['Flow "zoeken en reserveren" uittekenen', true],
          ['Flow "ophalen en terugbrengen met foto-check"', true],
          ['Flows doorlopen met twee persona\'s', true],
        ],
        [
          'Elke must-have uit de MVP-scope zit in minstens één flow',
          'Een reservering kost maximaal 4 tikken vanaf het startscherm',
        ],
        ['V2'],
        [n('Foto-check bij ophalen én terugbrengen voorkomt discussie over schade.', 'Claude')],
      ),
      t(
        'O2', 'ontwerp', 'Wireframes en klikbaar prototype', 'done',
        'Low-fi wireframes voor alle schermen, daarna een klikbaar prototype om met echte bewoners te testen.',
        [
          ['Wireframes voor 14 schermen', true],
          ['Klikbaar prototype in het ontwerppakket', true],
          ['5 gebruikerstests met het prototype', true],
          ['Bevindingen verwerken in versie 2', true],
        ],
        [
          '4 van de 5 testpersonen kunnen zonder hulp een fiets reserveren',
          'Alle blokkerende bevindingen zijn opgelost in versie 2',
        ],
        ['O1'],
        [n('Kaartweergave werd als standaard verwacht, niet de lijst. Aangepast in v2.')],
      ),
      t(
        'O3', 'ontwerp', 'Visueel ontwerp en designsysteem', 'doing',
        'Kleuren, typografie, iconen en componenten vastleggen in een klein designsysteem, zodat bouwen consistent en snel kan.',
        [
          ['Moodboard en twee stijlrichtingen', true],
          ['Kleurenpalet met contrastcheck (WCAG AA)', true],
          ['Componentenbibliotheek: knoppen, kaarten, formulieren', false],
          ['Iconenset (24 iconen)', false],
          ['Design tokens exporteren voor de app', false],
        ],
        [
          'Alle tekstkleuren halen minimaal contrast 4.5:1',
          'Componenten bestaan in licht en donker thema',
          'Tokens zijn als JSON beschikbaar in de repository',
        ],
        ['O2'],
        [
          n('Stijlrichting "warm en buurtgericht" gekozen boven "strak en techy".'),
          n('Wacht op definitief logo van de opdrachtgever voor de iconenset.'),
        ],
      ),
      t(
        'O4', 'ontwerp', 'Datamodel en API-ontwerp', 'doing',
        'Tabellen en relaties voor gebruikers, fietsen, reserveringen en foto-checks, plus de API-endpoints die de app nodig heeft.',
        [
          ['Entiteiten en relaties uittekenen', true],
          ['Row-level security-regels per tabel', true],
          ['API-endpoints specificeren (OpenAPI)', false],
          ['Review met backend-ontwikkelaar', false],
        ],
        [
          'Een gebruiker kan nooit de reserveringen van een ander zien',
          'OpenAPI-specificatie valideert zonder fouten',
        ],
        ['O1', 'V3'],
        [n('Reservering krijgt statussen: aangevraagd, bevestigd, opgehaald, teruggebracht, geannuleerd.', 'Claude')],
      ),

      // ── 3. Bouwen ─────────────────────────────────────────────────
      t(
        'B1', 'bouwen', 'Projectopzet en CI/CD-pijplijn', 'done',
        'Repository, codekwaliteit en automatische builds inrichten, zodat iedere wijziging getest en als testversie gedeeld wordt.',
        [
          ['Repository met monorepo-structuur', true],
          ['Linting, formattering en type-check', true],
          ['CI: tests bij elke pull request', true],
          ['Automatische testbuilds voor iOS en Android', true],
        ],
        [
          'Een pull request kan niet gemerged worden met falende checks',
          'Elke merge op main levert binnen 20 minuten een testbuild op',
        ],
        ['V3'],
        [],
      ),
      t(
        'B2', 'bouwen', 'Accounts en authenticatie', 'doing',
        'Aanmelden met e-mail of telefoonnummer, adresverificatie zodat alleen buurtbewoners meedoen, en een profiel met foto.',
        [
          ['Aanmelden en inloggen met magic link', true],
          ['Adresverificatie via postcode + huisnummer', true],
          ['Profielscherm met foto en korte bio', false],
          ['Account verwijderen (AVG)', false],
          ['Unit- en integratietests', false],
        ],
        [
          'Alleen adressen binnen de pilotwijk kunnen een account aanmaken',
          'Verwijderen van een account wist alle persoonsgegevens binnen 24 uur',
          'Testdekking van de auth-module minimaal 80%',
        ],
        ['B1', 'O4'],
        [n('Postcodecheck gebruikt een lokale lijst van de pilotwijk; geen externe dienst nodig.')],
      ),
      t(
        'B3', 'bouwen', 'Fietsen aanbieden en zoeken op de kaart', 'todo',
        'Een bewoner zet een fiets online met foto\'s, type en beschikbaarheid; anderen zien beschikbare fietsen op een kaart en in een lijst.',
        [
          ['Formulier "fiets aanbieden" met foto-upload', false],
          ['Beschikbaarheidskalender per fiets', false],
          ['Kaartweergave met clustering van markers', false],
          ['Filters: type fiets, afstand, beschikbaar nu', false],
          ['Lijstweergave als alternatief', false],
          ['Lege-staat en foutmeldingen', false],
        ],
        [
          'Kaart laadt binnen 2 seconden op een middenklasse telefoon',
          'Exacte adressen zijn pas zichtbaar na een bevestigde reservering',
          'Werkt met schermlezer (labels op alle markers en knoppen)',
        ],
        ['B2', 'O3'],
        [n('Privacy: toon de locatie op de kaart afgerond op ±150 m.', 'Claude')],
      ),
      t(
        'B4', 'bouwen', 'Reserveren, ophalen en terugbrengen', 'blocked',
        'De kern van de app: een reservering aanvragen en bevestigen, met foto-check bij ophalen en terugbrengen en een borg via de betaalprovider.',
        [
          ['Reserveringsaanvraag en bevestiging', false],
          ['Pushmeldingen bij statuswijzigingen', false],
          ['Foto-check bij ophalen en terugbrengen', false],
          ['Borg vastzetten en vrijgeven via betaalprovider', false],
          ['Annuleren en no-show-regels', false],
        ],
        [
          'Een fiets kan nooit dubbel geboekt worden in hetzelfde tijdvak',
          'Borg wordt binnen 1 uur na terugbrengen automatisch vrijgegeven',
          'Alle statusovergangen zijn gelogd',
        ],
        ['B3', 'O4'],
        [
          n('Geblokkeerd: contract met de betaalprovider is nog niet getekend.'),
          n('Reserveren zonder borg kan al gebouwd worden achter een feature flag.', 'Claude'),
        ],
      ),

      // ── 4. Testen ─────────────────────────────────────────────────
      t(
        'T1', 'testen', 'Testplan en testdata', 'todo',
        'Vastleggen wat, hoe en door wie getest wordt, en een realistische set testdata zonder echte persoonsgegevens.',
        [
          ['Testplan met scope en testsoorten', false],
          ['Testgevallen per user flow', false],
          ['Generator voor fictieve gebruikers en fietsen', false],
          ['Testomgeving gescheiden van productie', false],
        ],
        [
          'Elke flow uit O1 heeft minimaal één positief en één negatief testgeval',
          'Testdata bevat geen echte namen, adressen of telefoonnummers',
        ],
        ['O1'],
        [],
      ),
      t(
        'T2', 'testen', 'Geautomatiseerde end-to-end tests', 'todo',
        'De belangrijkste routes automatisch laten doorlopen op een emulator bij elke release-kandidaat.',
        [
          ['E2E-framework kiezen en opzetten', false],
          ['Test: aanmelden en adresverificatie', false],
          ['Test: fiets aanbieden en terugvinden op de kaart', false],
          ['Test: volledige reservering met foto-check', false],
          ['E2E-tests opnemen in de CI-pijplijn', false],
        ],
        [
          'Alle E2E-tests slagen drie keer achter elkaar zonder flakiness',
          'De volledige suite draait in minder dan 15 minuten',
        ],
        ['B2', 'B3', 'B4', 'T1'],
        [],
      ),
      t(
        'T3', 'testen', 'Toegankelijkheid en prestaties', 'todo',
        'Controleren dat de app bruikbaar is met schermlezer en grote letters, en snel genoeg op oudere toestellen.',
        [
          ['Audit met schermlezer op iOS en Android', false],
          ['Test met systeemlettergrootte 200%', false],
          ['Prestatiemeting op een toestel van 4 jaar oud', false],
          ['Bevindingen prioriteren en oplossen', false],
        ],
        [
          'Geen blokkerende toegankelijkheidsproblemen (WCAG 2.2 AA)',
          'Opstarttijd onder 3 seconden op het referentietoestel',
        ],
        ['B3'],
        [n('Vraag de lokale ouderenvereniging om mee te testen.')],
      ),
      t(
        'T4', 'testen', 'Bètatest in de pilotwijk', 'todo',
        'Twee weken lang 30 bewoners de app laten gebruiken, met een feedbackknop in de app en een afsluitende enquête.',
        [
          ['30 bètatesters werven via buurtambassadeurs', false],
          ['Testversies verspreiden', false],
          ['Feedbackknop en crashrapportage aanzetten', false],
          ['Wekelijkse evaluatie van bevindingen', false],
          ['Afsluitende enquête en tevredenheidsscore', false],
        ],
        [
          'Minimaal 20 reserveringen tijdens de bètaperiode',
          'Crashvrije sessies boven 99%',
          'Tevredenheidsscore van minimaal 7,5',
        ],
        ['T2', 'T3'],
        [],
      ),

      // ── 5. Oplevering ─────────────────────────────────────────────
      t(
        'L1', 'oplevering', 'Privacy, AVG en voorwaarden', 'todo',
        'Juridische basis op orde voordat de app openbaar gaat: privacyverklaring, voorwaarden, verwerkersovereenkomsten en een DPIA.',
        [
          ['Privacyverklaring schrijven', false],
          ['Gebruiksvoorwaarden en schaderegeling', false],
          ['Verwerkersovereenkomsten met leveranciers', false],
          ['DPIA uitvoeren voor locatie- en fotogegevens', false],
        ],
        [
          'Juridische review is afgerond zonder openstaande punten',
          'Privacyverklaring is in de app en de winkelpagina\'s te vinden',
        ],
        ['V2'],
        [n('Schaderegeling afstemmen met de verzekeraar uit de V1-bevindingen.')],
      ),
      t(
        'L2', 'oplevering', 'App-store-publicatie', 'todo',
        'De app indienen bij beide app-winkels met teksten, schermafbeeldingen en de juiste privacylabels.',
        [
          ['Winkelteksten in het Nederlands en Engels', false],
          ['Schermafbeeldingen voor alle formaten', false],
          ['Privacylabels invullen', false],
          ['Indienen en review-opmerkingen verwerken', false],
        ],
        [
          'De app is goedgekeurd in beide winkels',
          'Winkelpagina\'s tonen de juiste versie en privacylabels',
        ],
        ['T4', 'L1'],
        [],
      ),
      t(
        'L3', 'oplevering', 'Lancering in de pilotwijk', 'todo',
        'Officiële start met een buurtbijeenkomst, flyers en de buurtambassadeurs als eerste aanspreekpunt.',
        [
          ['Lanceringsbijeenkomst organiseren', false],
          ['Flyers en posters in de wijk', false],
          ['Ambassadeurs trainen in helpvragen', false],
          ['Supportkanaal en FAQ online', false],
          ['Dashboard met kerncijfers inrichten', false],
        ],
        [
          '100 accounts in de eerste maand',
          'Supportvragen worden binnen 24 uur beantwoord',
        ],
        ['L2'],
        [],
      ),
      t(
        'L4', 'oplevering', 'Overdracht en evaluatie', 'todo',
        'Het project overdragen aan beheer en terugkijken: wat werkte, wat niet, en wat komt in v1.1.',
        [
          ['Beheerdocumentatie en runbook', false],
          ['Overdrachtssessie met het beheerteam', false],
          ['Retrospective met het hele team', false],
          ['Roadmap v1.1 (chat, betalen tussen buren)', false],
        ],
        [
          'Beheerteam kan zelfstandig een release uitrollen',
          'Evaluatierapport is gedeeld met de opdrachtgever',
        ],
        ['L3'],
        [],
      ),
    ],
  }
}
