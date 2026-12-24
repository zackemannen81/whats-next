# Vad händer nu då?

A Swedish, illustrated choose-your-own-adventure storybook. Enter a character and a setting, get an opening scene with three choices, then continue with a choice or your own idea.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
cp .env.example .env.local
```

Add your key to `.env.local`:

```dotenv
OPENAI_API_KEY=your-key-here
```

Then start the app and open <http://localhost:3000>:

```sh
npm start
```

The server also reads `OPENAI_TEXT_MODEL`, `OPENAI_IMAGE_ROUTER_MODEL`, `OPENAI_IMAGE_MODEL`, and `PORT`. Defaults are `gpt-4.1-mini`, `gpt-4.1`, `gpt-image-1`, and `3000`. Keep `.env.local` private; it is ignored by Git. Never add a key to browser code or a `NEXT_PUBLIC_*` variable.

## How it works

- Story text is requested from the OpenAI **Responses API** with a strict JSON schema.
- Each scene illustration is generated with the Responses API `image_generation` tool. If a generated image is missing, the scene remains readable and the illustration can be retried.
- The browser sends the character, setting, recent scene history, recurring character appearance, continuity summary, and latest choice/idea to the server on each turn. This keeps the story coherent without a database.
- The app does not persist stories. Scene text, prompts, and continuity are sent to OpenAI to fulfill generation requests. Responses are requested with `store: false`.
- The API key stays in the Node server process. The browser only talks to this app's same-origin API routes.

Each story turn uses a text generation call and an image-generation call; retrying an illustration makes another image-generation call. API usage may incur charges. The in-memory request limiter is a lightweight development safeguard, not a substitute for production abuse protection.

## Checks

```sh
npm test
npm run check
```

Tests exercise static serving, health response shape, security headers, and invalid-request handling. They do not make paid OpenAI calls. For hosting, deploy the Node server over HTTPS and configure `OPENAI_API_KEY` as a server-side secret in the hosting provider.
