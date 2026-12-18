# Practice questions in Supabase Storage

Set `SUPABASE_PRACTICE_BUCKET` on the Render backend to the exact bucket name, for example `practiceQuestions`. Keep the existing `SUPABASE_URL` and server-side storage key used for Notes. The Notes bucket setting remains unchanged.

Place JSON, PDF or DOCX files inside folders named after published subjects, such as `PHYSICS/midsem.pdf`. PDF and DOCX files must contain readable text, numbered questions, lettered options and explicit answers. Scanned pages and separate answer-key files are not imported automatically. For example

```text
1. What is the SI unit of force?
A. Joule
B. Newton
C. Watt
D. Pascal
Answer: B
Explanation: Force is measured in newtons.
```

An `Answer key` section at the end can instead contain entries such as `1. B`. Questions without a recognizable answer are skipped. JSON files can contain an array or an object with a `questions` array. Each JSON question requires a prompt, four or five options, a zero-based answer index and an explanation.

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

Upload the file to the practice bucket and redeploy the backend after changing environment variables. The practice reader caches files for up to one minute. Existing database questions remain available.
