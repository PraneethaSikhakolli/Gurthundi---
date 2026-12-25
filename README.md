# Gurthundi

*Read it, remember it forever.*

Sarvam Year-End Hackathon · Resolution 01 · Read More Books

Scan a page, hear its main idea and answer from memory. Compare attempts and review on days 1, 3 and 7.

## Run locally

1. Install Node.js 22.12 or newer.
2. Run `npm ci`.
3. Put `SARVAM_API_KEY=your_key_here` in a private `.env` beside `package.json`. [Get a key](https://indus.sarvam.ai/key-management).
4. Run `npm start` and open [Gurthundi](http://127.0.0.1:4173).
5. Run `npm test` for local and mocked API checks.

Without a key, English practice uses Tesseract, browser speech and keyword checks.

## Try Telugu

- Choose Telugu and upload a printed page or open **The Hidden Forest**.
- Check scanned text, then listen to the explanation.
- Select **Test my recall** and listen to the question.
- Speak for up to 28 seconds or type. Check the transcript before grading.
- Retry a missed answer. A correct answer schedules reviews under **Recall**.

| Feature | Sarvam integration |
| --- | --- |
| Page transcription | Token Factory · Gemma 4 |
| Lessons and feedback | Sarvam 105B |
| Translations | Sarvam Translate |
| Narration | Bulbul v3 |
| Spoken answers | Saaras v4 |

## Privacy

- Connected mode sends pages, speech and answers to Sarvam.
- Readings and reviews stay in this browser. Remove a reading from Library.
- Calendar exports are snapshots. Reminders depend on your calendar settings.
- Use HTTPS for hosted camera and microphone access. Keep API keys server-side.
