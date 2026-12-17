# Mine Opskrifter

En personlig, reklamefri mobil- og tablet-PWA i varm nordisk kogebogsstil. Saml opskrifter fra **links** og **screenshots** på ét sted – automatisk oversat til dansk og omregnet til danske mål ("på vores måde").

## Funktioner
- **AI-import fra Link:** Indsæt et link fra en madblog eller opskriftsside – appen henter billedet, fjerner reklamer/fyldtekst, oversætter til dansk og omregner amerikanske mål (`cups`, `oz`, `°F`) til danske mål (`dl`, `g`, `°C`).
- **AI-import fra Screenshot / Foto:** Upload et screenshot (f.eks. fra Instagram eller en kogebog), udtræk opskriften med Gemini Vision, beskær evt. et madbillede direkte ud af screenshotet, eller klik **"Generér madbillede med AI"**.
- **Fokus-madlavning med Læs højt, Stemme & Inline ingredienser:** Side-om-side visning på tablet, klikbare timere, skalerede ingrediens-mængder direkte i hvert trin, dansk oplæsning + stemmestyring (*"næste"*, *"tilbage"*), og **AI-Køkkenhjælper** (*mangler ingrediens / airfryer / vegetar*).
- **Tøm køleskabet, Stjerner & Overrask os:** Match opskrifter ud fra hvad du har i køleskabet, giv 1–5 stjerner og markér *"Lavet i dag"*.
- **Ugeplan (Man–Søn) med 1-kliks ugeindkøb:** Planlæg ugens dage med opskrifter eller hurtig fritekst (*Rester*, *Rugbrød*), flyt/byt mellem dage, justér portioner og send alle ugens varer på indkøbslisten med ét klik.
- **Del opskriftskort & Print/PDF:** Del et reklamefrit link (`/del/[id]`) med venner og familie uden login-mur, kopiér som SMS-tekst eller print direkte til PDF.
- **Smart indkøbsliste & Supermarkedspriser:** Lægger automatisk ens varer sammen, sorterer dem efter afdeling i supermarkedet, og lader dig vælge butik (*REMA 1000, Kvickly, Netto, føtex, Bilka, Lidl*) med vejledende AI-prisestimater og lokal prishukommelse.
- **Realtime-synk, Offline-tilstand & Del direkte:** Live-synk mellem enheder, Service Worker + offline-kø til indkøb uden dækning, samt Web Share Target (`Del → Mine Opskrifter`).
- **Sky-billeder & Husstandslås:** Uploader opskriftsfotos til Supabase Storage (`recipe-images`) og understøtter valgfri `HOUSEHOLD_PASSWORD` før Vercel-udrulning.
- **Opgraderingsliste:** Se planlagte næste funktioner i [`ROADMAP.md`](./ROADMAP.md).

---

## Kom i gang lokalt

```bash
npm install
npm run dev
```

Åbn derefter `http://localhost:3000`.

---

## Aktivér AI-import & AI-billedgenerering (Gemini API)

1. Hent en gratis API-nøgle hos [Google AI Studio](https://aistudio.google.com/apikey).
2. Kopiér `.env.example` til `.env.local` og indsæt din nøgle:
   ```env
   GEMINI_API_KEY=din-gemini-api-noegle
   ```
   *(Du kan også indtaste en midlertidig nøgle direkte under **Indstillinger** i appen til lokal test).*

---

## Aktivér sky-synkronisering mellem mobil og tablet (Supabase – gratis)

1. Opret et gratis projekt på [supabase.com](https://supabase.com).
2. Åbn **SQL Editor** i Supabase og kør hele indholdet af [`supabase/schema.sql`](./supabase/schema.sql).
3. Gå til **Project Settings -> API** og indsæt dine to nøgler i `.env.local` (eller i Vercel):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://dit-projekt.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=din-anon-noegle
   ```
4. Genstart appen – nu synkroniseres alle opskrifter og indkøbslisten automatisk mellem alle dine enheder!

---

## Gratis hosting & installation på mobil/tablet (Vercel)

1. Push projektet til GitHub og importér det på [vercel.com](https://vercel.com).
2. Tilføj miljøvariablerne (`GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) i Vercel.
3. Åbn dit Vercel-link på **iPhone / iPad** (Safari -> Del -> *Føj til hjemmeskærm*) eller **Android** (Chrome -> Menu -> *Installér app*).
