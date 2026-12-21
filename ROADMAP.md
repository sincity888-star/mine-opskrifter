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

## Bygget i Version 3 (Realtime, Offline, Deling & Supermarkedspriser)
- [x] **#3 Realtime-synk & Offline-tilstand (Service Worker + Offline-kø):**
  - Live-opdatering mellem enheder via Supabase Realtime + automatisk spejling i IndexedDB, så opskrifter og indkøbsliste virker i supermarkedet uden dækning (og synker så snart nettet er tilbage).
- [x] **#4 "Del direkte til Mine Opskrifter" (Web Share Target & iOS Genvej):**
  - Android Share Target til både links og screenshots i `manifest.webmanifest` + `/sw.js` & `/share-target`, samt iOS Genvej-URL (`/tilfoej?sharedUrl=...`).
- [x] **Supermarkeds-priser & Prishukommelse på indkøbslisten:**
  - Vælg supermarked (*REMA 1000, Kvickly, Netto, føtex, Bilka, Lidl*), hent vejledende AI-prisestimater i kr., gem dine egne priser pr. butik og se samlet kurv-total.

---

## Planlagt til næste arbejdspas (Version 4)
- [x] **#5 Uge-madplan (Man–Søn) med 1-kliks ugeindkøb:**
  - Enkel ugekalender (`/ugeplan`) til at planlægge aftensmad mandag–søndag (opskrifter + fritekst som *Rester*/*Rugbrød*, flyt/byt mellem dage, portionsjustering, knap på opskriftssiden) og lægge hele ugens manglende varer på indkøbslisten med ét klik.
- [x] **Læs højt & Stemmestyring (Håndfri oplæsning i Fokus-madlavning):**
  - Dansk oplæsning (`Læs højt` / `Auto-læs`) + stemmestyring (*"næste"*, *"tilbage"*, *"gentag"*, *"ingredienser"*) samt inline skalerede ingrediens-chips på hvert trin.
- [x] **#7 AI-Køkkenhjælper direkte på opskriften:**
  - Hurtige knapper på opskriften som *"Mangler du en ingrediens?"*, *"Lav i airfryer"*, *"Gør vegetarisk"* eller *"Gør børnevenlig"* drevet af Gemini med 1-kliks gem i noter.
- [x] **#8 "Tøm køleskabet" + Stjerner, "Lavet i dag" & "Overrask os!":**
  - Stjernebedømmelse (1–5), knap til *"Lavet i dag"*, tilfældig ret-knap (*Overrask os!*) og køleskabssøgning der matcher opskrifter og sender manglende varer til indkøbslisten.
- [ ] **Idé C – "Indsæt tekst"-import (Facebook, SMS & Reels):**
  - Ekstra fane i `/tilfoej` til at indsætte rå opskriftstekst direkte.
- [x] **#9 Del opskriftskort ("Send til en ven" / Print & PDF):**
  - Del en reklamefri visning (`/del/[id]` uden kodekrav, med OpenGraph-billede til SMS/WhatsApp) eller kopiér som tekst / printvenlig PDF med *"by Sincity"*-signatur.
- [ ] **#11 Flerbruger & personlige husstande (erstat én fælles `HOUSEHOLD_PASSWORD`):**
  - Skift fra global husstandskode til **Supabase Auth** (Google-login / Magic Link / email) med `user_id` + `household_id` + RLS i Supabase.
  - Valgfri **personlig husstands-invitationskode**, så par/familier stadig kan dele kogebog & indkøbsliste indbyrdes, helt adskilt fra andre brugere.
  - Rate-limit pr. bruger på serverens `GEMINI_API_KEY` (eller brugers egen nøgle under Indstillinger).
- [ ] **#12 Betalingsapp & 14 dages gratis prøveperiode (Stripe Checkout på PWA):**
  - **Betaling på Web/PWA via Stripe:** Understøtter Dankort, Visa/Mastercard, Apple Pay, Google Pay og MobilePay – uden Apples/Googles 15–30 % App Store-gebyr.
  - **14 dages prøveperiode:**
    - *Model A (uden kort ved start):* Ny bruger får automatisk `trial_ends_at = now() + 14 dage` i Supabase `profiles`. Kan læse gamle opskrifter bagefter, men AI-import/nye opskrifter/synk kræver aktivt abonnement.
    - *Model B (kort ved start):* Stripe Checkout med `trial_period_days: 14` (0 kr. i dag, automatisk fornyelse dag 14).
  - **Tekniske dele:** `subscriptions`-tabel i Supabase + `/api/stripe/checkout` + `/api/stripe/portal` (1-kliks opsigelse & fakturaer) + `/api/stripe/webhook` + abonnementstjek på alle `/api/import-*` og `/api/estimate-prices`-ruter.
  - **Pris-forslag & jura (DK):** F.eks. 29 kr./md eller 249 kr./år + CVR-nummer (krav hos Stripe) + sider til *Handelsbetingelser* & *Privatlivspolitik*.

---

## Øvrige kommende opgraderinger (på vores liste til senere)
- [ ] **Næringsberegning med AI (inspireret af Arla.dk):**
  - 1-kliks beregning af ca. `kcal/kJ`, `protein`, `kulhydrater` og `fedt` pr. portion på enhver opskrift.
- [ ] **"Foreslå ugeplan"-knap på `/ugeplan` (inspireret af Arla.dk):**
  - Auto-fyld mandag–søndag ud fra dine egne opskrifter (fx hurtige hverdagsretter, fisk, vegetar + rester), som du kan rette til bagefter.
- [ ] **Hurtigfiltre på forsiden (inspireret af Arla.dk):**
  - Filter-chips til *"Under 30 min"*, *"4–5 ★"*, *"Ikke lavet længe"* og *"Hurtig hverdag"*.
