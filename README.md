# Takenlijst

Een mod voor Claude Code: een zijpaneel naast het gesprek met een takenlijst voor je projecten.

- Taken gegroepeerd per fase, met per fase een voortgangsbalk
- Elke taak klapt open: wat er moet gebeuren, subtaken met eigen vinkjes, acceptatiecriteria, afhankelijkheden en notities
- Jij vinkt zelf af; Claude kan taken toevoegen, bijwerken en afvinken tijdens het werk (tools `mcp__takenlijst__*`)
- Zoekbalk (titels, details, subtaken, criteria, notities) en filter op status: te doen / bezig / geblokkeerd / klaar
- Per taak die Claude in een gesprek aanmaakt of bijwerkt: een knop om naar dat bericht in het gesprek te springen (werkt binnen de sessie waarin de koppeling is gemaakt)
- Alles wordt bewaard tussen sessies (per computer of omgeving)

Bij de eerste start bevat de lijst een fictief voorbeeldproject (BuurtFiets) in vijf fases. Vraag Claude om het project in te stellen met `project_instellen` en `wis_taken` om met een eigen project te beginnen.

## Installeren

In een terminalsessie van Claude Code:

```
/plugin install takenlijst --marketplace VictorOTC/Takenlijst
```

Vanuit een shell:

```bash
claude plugin install takenlijst --marketplace VictorOTC/Takenlijst
```

In de desktop-app, waar `/plugin` niet werkt: klik op + naast het invoerveld, dan Plugins, Add marketplace met `VictorOTC/Takenlijst`, en daarna Add plugin.

Is de repository privé, dan werkt de installatie alleen op een computer die al toegang tot GitHub heeft (een SSH-sleutel, of `gh auth login` en daarna `gh auth setup-git`).

## Gebruik

- `/takenlijst` opent het paneel opnieuw
- `/takenlijst voorbeeld` zet het voorbeeldproject terug
