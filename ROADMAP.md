# Opgraderingsliste – Mine Opskrifter (by Sincity)

En levende liste over funktioner i **Mine Opskrifter**, så vi altid kan samle tråden op og bygge videre.

---

## Bygget i Version 1 (Grundsystem)
- [x] Varm nordisk kogebogs-PWA (Top-bar + 4-faners bund-menu: *Opskrifter*, *Tilføj*, *Favoritter*, *Indkøbsliste*)
- [x] Personlig signatur: *"På vores måde · by Sincity"*
- [x] AI-import fra **Link** og **Screenshot/Foto** (Gemini Vision, op til 4 billeder, automatisk dansk oversættelse & omregning til `dl`/`g`/`°C`)
- [x] Billedbeskæring fra screenshot + **"Generér madbillede med AI"**
- [x] Køkkenvisning med tablet side-om-side layout, portions-omregner, afkrydsning og *"Hold skærm tændt"*
- [x] Supabase sky-synkronisering mellem PC, mobil og tablet + lokal IndexedDB-fallback & JSON backup

---

## Bygget i Version 2 (Udvalgte pro-opgraderinger)
- [x] **#1 Smart indkøbsliste:** Automatisk sammenlægning af ens varer + gruppering efter supermarkeds-afdelinger (*Frugt & Grønt, Mejeri & Æg, Kød & Fisk, Brød & Bagværk, Kolonial & Krydderier, Frost & Øvrige*)
- [x] **#2 Klikbare timere & Fokus-madlavning:** Tidsangivelser i opskriftstrin bliver til klikbare nedtællings-timere med køkkenalarm + fuldskærms *"Fokus-madlavning"* (trin-for-trin med swipe og ingrediens-skuffe)
- [x] **#6 Billed-lagring i skyen:** Automatisk upload af opskriftsbilleder til Supabase Storage (`recipe-images`) for hurtig indlæsning
- [x] **#10 Husstandslås:** Valgfri `HOUSEHOLD_PASSWORD` adgangskodebeskyttelse med `/login`-skærm før offentlig Vercel-udrulning

---

## Kommende opgraderinger (på vores liste til næste runde)
- [ ] **#3 Realtime-synk & Offline-tilstand (Service Worker):**
  - Supabase Realtime så varer tilføjet på én enhed dukker op øjeblikkeligt på andre enheder uden reload.
  - Service Worker caching så gemte opskrifter og indkøbslisten virker offline (f.eks. i supermarkedet eller sommerhuset).
- [ ] **#4 "Del direkte til Mine Opskrifter" (Web Share Target & iOS Genvej):**
  - Gør det muligt at dele et opskriftslink eller screenshot direkte fra Safari, Chrome eller Instagram ind i *Mine Opskrifter* via telefonens Del-menu.
- [ ] **#5 Uge-madplan (Man–Søn) med 1-kliks ugeindkøb:**
  - Enkel ugekalender til at planlægge aftensmad mandag–søndag (inkl. markering af rester) og lægge hele ugens manglende varer på indkøbslisten med ét klik.
- [ ] **#7 AI-Køkkenhjælper direkte på opskriften:**
  - Hurtige knapper på opskriften som *"Mangler du en ingrediens?"*, *"Gør vegetarisk"* eller *"Tilpas til airfryer"* drevet af Gemini.
- [ ] **#8 "Hvad har jeg i køleskabet?" + Bedømmelse & historik:**
  - Stjernebedømmelse (1–5), dato for *"Sidst lavet"* og køleskabssøgning der matcher opskrifter ud fra 2–3 ingredienser du allerede har.
- [ ] **#9 Del opskriftskort ("Send til en ven" / Print & PDF):**
  - Del en reklamefri visning eller et pænt *"by Sincity"*-opskriftskort via SMS/WhatsApp eller printvenlig PDF.
