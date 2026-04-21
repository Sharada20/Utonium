
## Utonium

Utonium is a style-aware note generation app built for revision and learning.
Its job is simple: take a user's existing notes, understand how those notes are written, and generate fresh revision notes in the same overall style.

## What It Does

Users can:

- upload a note as a PDF or image
- choose whether the upload is handwritten or a document
- let Utonium analyze the visual and structural pattern of the note
- generate revision-ready notes with help from the Gemini API
- save the generated result in a persistent `Your Notes` sidebar
- reuse saved style analyses for future uploads

## Product Flow

1. Upload a source note in PDF or image format.
2. Select whether the note is handwritten or a document.
3. Run the temporary analysis stage, which studies structure, spacing, emphasis, and style cues.
4. Generate new notes in that learned style.
5. Save both the generated note and the style profile for reuse later.

## Why Utonium Exists

Many note tools generate generic summaries.
Utonium is meant to feel personal.
Instead of producing one-size-fits-all notes, it tries to preserve the rhythm and study style a user already learns best from.

## Tech Stack

- React
- Vite
- Tailwind CSS
- Gemini API

## Local Setup

Install dependencies:

```bash
npm install
```

Start the dev server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

To enable Gemini generation, add a `.env` file in the project root with:

```env
VITE_GEMINI_API_KEY=your_key_here
```

If the key is missing or Gemini is unavailable, the app falls back to a local mock generation path so the UI still works.
