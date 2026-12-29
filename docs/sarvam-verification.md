# Sarvam verification

Live run on 27 December 2026 UTC using local server credentials and synthetic material. Timings are single observations, including network time. Re-run with `npm run smoke`. A failed check exits nonzero. No credentials, original recordings or personal documents are stored in this report.

## Official contracts checked

[Models](https://docs.sarvam.ai/api/getting-started/models) · [Pricing and credits](https://docs.sarvam.ai/api/getting-started/pricing) · [OpenAPI](https://docs.sarvam.ai/openapi/apis.json) · [Document results](https://docs.sarvam.ai/doc-ai/parse/response-format) · [Chat](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) · [Translate](https://docs.sarvam.ai/api-reference/text/translate-text) · [Transliterate](https://docs.sarvam.ai/api-reference/text/transliterate-text) · [Speech synthesis](https://docs.sarvam.ai/api-reference/text-to-speech/convert) · [Speech recognition](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe)

All calls use https://api.sarvam.ai with the api-subscription-key header on the server. Requests are JSON POSTs unless specified below. Responses list the fields consumed by the app. Additional provider metadata is ignored.

| Live workflow | Model or mode | HTTP in order | Total ms | Result |
|---|---|---|---:|---|
| One-page PDF | sarvam-vision-v1 | 201, 200, 200, 200 | 2315 | PASS |
| Hindi translation | sarvam-translate:v1 | 200 | 711 | PASS |
| Telugu transliteration | endpoint without model field | 200 | 597 | PASS |
| Contextual definition | sarvam-105b + mayura:v1 | 200, 200 | 785 | PASS |
| English pronunciation | bulbul:v4-flash | 200 | 799 | PASS |
| Telugu fallback synthesis | bulbul:v3 | 200 | 631 | PASS |
| English speech | saaras:v4 transcribe | 200 | 401 | PASS |
| English speech | saaras:v4 codemix | 200 | 573 | PASS |
| English speech | saaras:v4 translate | 200 | 621 | PASS |
| Telugu summary and audio | sarvam-105b + bulbul:v4-flash | 200, 200 | 1370 | PASS |
| Meaning evaluation | sarvam-105b | 200 | 196 | PASS |
| Telugu analogy | sarvam-105b | 200 | 371 | PASS |

## Wire examples

The PDF fixture is generated in memory. The smoke test sends a single file and checks for the word river in the ordered result. Polling time is included above.

```text
POST /doc-ai/v1/job/parse  multipart/form-data
file=chapter.pdf, language=indic, output_format=json, model=sarvam-vision-v1
201 {job_id:string}                                               334 ms
GET /doc-ai/v1/job/{job_id}/status   200 {status:string}           46, 53 ms
GET /doc-ai/v1/job/{job_id}/results  200 {documents:[{pages:[
  {page_num:number,blocks:[{reading_order:number,layout_tag:string,text:string}]}
]}]}                                                              71 ms

POST /v2/chat/completions
{model:"sarvam-105b",reasoning_effort:"none",max_tokens:300,
 response_format:{type:"json_object"},
 messages:[{role:"system",content:string},{role:"user",content:string}]}
200 {choices:[{message:{content:string}}]}                         177 ms
The second message contains JSON.stringify({word,sentence}).
Content is parsed as {meaning:string}. Other study prompts request
{summary:string,anchor:string}, {correct:boolean,feedback:string}
or {analogy:string}. Token limits vary by task.

POST /translate
{input:string,source_language_code:"en-IN",target_language_code:"te-IN",
 model:"mayura:v1",mode:"classic-colloquial"}
200 {translated_text:string}                                        606 ms
The formal Hindi test used target_language_code="hi-IN",
model="sarvam-translate:v1", mode="formal".                          710 ms

POST /transliterate
{input:"namaskaram",source_language_code:"en-IN",target_language_code:"te-IN"}
200 {transliterated_text:string}                                    594 ms

POST /text-to-speech
{text:string,language_code:"en-IN",speaker:"aditi_en_stories",
 model:"bulbul:v4-flash",pace:1,speech_sample_rate:24000,output_audio_codec:"wav"}
200 {request_id:string,audios:[string]}                              796 ms
The app checks the first base64 WAV. The v3 test used te-IN and kavya. 629 ms

POST /speech-to-text  multipart/form-data
file=reply.wav, model=saaras:v4, language_code=en-IN, mode=transcribe
200 {transcript:string}                                              398 ms
The same file with mode=codemix and mode=translate returned 200 in 571 and 619 ms.
```

## Failures and coverage

- **DEGRADED on the initial run**. Mayura modern-colloquial returned HTTP 200 with too much Latin text for the Telugu script guard. After switching to classic-colloquial with a formal fallback, the repeated pair of requests returned 200 and passed validation. Conversational output can still include English terms.
- Chrome uploaded a generated PDF, saved a word, recorded a synthetic WAV through a virtual microphone, transcribed it with Saaras and graded the response. A physical microphone in a noisy classroom remains unverified.
- A separate live pass exercised contextual lookup, v4 Flash synthesis and nonempty transcription for te-IN, hi-IN, ta-IN, kn-IN, ml-IN, mr-IN, bn-IN, gu-IN, pa-IN and od-IN. Script checks and nonempty transcripts do not measure pronunciation or semantic accuracy.
- The smoke test checks all three STT modes with English audio. Translation accuracy on mixed-language speech and every regional accent remains unverified. The v3 call was exercised directly. Forced upstream failure and retry behaviour use simulated responses.
- Authentication, exhausted quota and throttling were not intentionally triggered against a paid key. The app distinguishes 401/403, 402 and 429. Only transient 502/503/504 responses are retried once. Document creation is never replayed automatically.

## 29 December · Dictate and Prism

- [Dictate clip](https://docs.sarvam.ai/api-reference/dictate/clip) · POST `/v2/dictate` with multipart `file` (16 kHz mono PCM WAV), `model=dictate-v1`, `language_code`, `mode` and JSON `style` with `preset=clean` and preservation rules. Read `text`, `transcript`, `degraded`. English synthetic speech returned HTTP 200 in 969 ms with a filler removed and both sentences retained. A degraded response displays the raw transcript. Other languages were checked with fixtures. Odia maps to `or-IN`.
- [Prism decisions](https://docs.sarvam.ai/api/token-factory/decisions-api) · POST `/v2/systemone` with `model=sarvam-prism`, `state` keyed by scene and `questions` with one `noul` instruction per scene. Read `answers[sceneId].noul`. HTTP 200 in 206 ms. Two planted contradictions scored 0.976 and 0.966. Three controls scored below 0.05. This small check does not establish general accuracy.
- Ashoka study passage · five scenes returned after one revision. Seven 105B responses and one Prism batch returned HTTP 200. The Prism call took 86 ms.
- A synthetic 97.46-second microphone run in Chrome at 375 px used intercepted responses to check ordering, the final partial clip and retention of existing text. No live 30-minute session or live regional-language dictation was tested.
