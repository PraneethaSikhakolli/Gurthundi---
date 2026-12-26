# Gurthundi

*Read it, remember it forever.*

[Try Gurthundi live](https://gurthundi.vercel.app/)

Sarvam Year-End Hackathon · Resolution 01 · Read More Books

Paste or scan a page. Read five illustrated scenes, listen, then explain the idea from memory or take a quiz. Story reviews return on days 1, 3, 7 and 14.

## Run locally

1. Install Node.js 22.12 or newer.
2. Run `npm ci`.
3. Put `SARVAM_API_KEY=your_key_here` in a private `.env` beside `package.json`. [Get a key](https://indus.sarvam.ai/key-management).
4. Run `npm start` and open [Gurthundi](http://127.0.0.1:4173).
5. Run `npm test` for local and mocked API checks.

Try Bodyville without a key in any listed language. Read five scenes, answer the local quiz and skip to a demo review. Offline speech depends on installed voices.

## 10 Indian languages + English

Change **Learn in** to switch navigation, Bodyville, quizzes and reviews. Saved chapters keep their language. The original passage stays visible alongside the translation.

Connect Sarvam for custom stories, Quick Explain, narration, dictation and answer feedback. Connected dictation sends recordings to Sarvam.

| Language | Code | Example recall question from The Hidden Forest |
| --- | --- | --- |
| Telugu | te-IN | ఫంగస్ దారాలు చెట్టుకు ఏవి తీసుకొస్తాయి? |
| Hindi | hi-IN | पानी और खनिजों के बदले पेड़ कवक को क्या प्रदान करते हैं? |
| Tamil | ta-IN | இந்தக் கூட்டுறவில் மரங்கள் பூஞ்சைகளுக்கு என்ன வழங்குகின்றன? |
| Kannada | kn-IN | ಮೈಕೋರೈಜಾ ಸಹಭಾಗಿತ್ವದಲ್ಲಿ ಮರಗಳು ಶಿಲೀಂಧ್ರಗಳಿಗೆ ಏನು ಪೂರೈಸುತ್ತವೆ? |
| Malayalam | ml-IN | ഫംഗസുകളും മരങ്ങളും തമ്മിലുള്ള ഈ പങ്കാളിത്തത്തെ എന്താണ് വിളിക്കുന്നതെന്ന് ഈ ഭാഗം പറയുന്നു? |
| Marathi | mr-IN | मायकोरायझा भागीदारीमध्ये झाडांसाठी बुरशीचे धागे काय गोळा करतात? |
| Bengali | bn-IN | মাইকোরাইজা অংশীদারিত্বে গাছপালা ছত্রাককে কী সরবরাহ করে? |
| Gujarati | gu-IN | ઝાડ માટે ફૂગના તાંતણા શું એકત્રિત કરે છે? |
| Punjabi | pa-IN | ਫੰਗਲ ਧਾਗੇ ਰੁੱਖਾਂ ਲਈ ਕੀ ਇਕੱਠਾ ਕਰਦੇ ਹਨ? |
| Odia | od-IN | ଶର୍କରା ବଦଳରେ ଗଛ ପାଇଁ କବକ ସୂତା କ'ଣ ସଂଗ୍ରହ କରେ? |

Run [the live check](scripts/check-languages.js) with `npm run check:languages` or `npm run check:languages -- te-IN` for one language. This uses Sarvam credits.

The check generates a lesson, reads its answer with Bulbul, transcribes it with Saaras and grades it. It checks the script and result. Test microphone quality separately on your device.

## Try Telugu

- Choose Telugu and upload a printed page or open **The Hidden Forest**.
- Check scanned text, then listen to the explanation.
- Select **Test my recall** and listen to the question.
- Speak for up to 90 seconds or type. Use **Add speech** to continue. Check the transcript before grading.
- Retry a missed answer. A correct answer schedules reviews under **Recall**.

| Feature | Sarvam integration |
| --- | --- |
| Page transcription | Token Factory · Gemma 4 |
| Lessons and feedback | Sarvam 105B |
| Everyday Telugu | Sarvam 105B directly |
| Other Indian language translations | Sarvam Translate |
| Narration | Bulbul v3 |
| Spoken answers | Saaras v4 |

## Privacy

- Connected mode sends pages, speech and answers to Sarvam.
- Readings and reviews stay in this browser. Remove a reading from Library.
- Calendar exports are snapshots. Reminders depend on your calendar settings.
- Use HTTPS for hosted camera and microphone access. Keep API keys server-side.
