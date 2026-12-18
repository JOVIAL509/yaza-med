# Practice questions in Supabase Storage

Set `SUPABASE_PRACTICE_BUCKET` on the Render backend to the exact bucket name, for example `practiceQuestions`. Keep the existing `SUPABASE_URL` and server-side storage key used for Notes. The Notes bucket setting remains unchanged.

Place JSON files inside folders named after published subjects, such as `PHYSICS/midsem.json`. A file can contain an array or an object with a `questions` array. Each question requires a prompt, five options, a zero-based answer index and an explanation.

```json
{
  "questions": [
    {
      "prompt": "What is the SI unit of force?",
      "options": ["Joule", "Newton", "Watt", "Pascal", "Volt"],
      "answer": 1,
      "explanation": "Force is measured in newtons.",
      "difficulty": "easy"
    }
  ]
}
```

Upload the file to the practice bucket and redeploy the backend after changing environment variables. The practice reader caches files for up to one minute. PDF and Word files are not imported as questions. Existing database questions remain available.
