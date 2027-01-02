# Ask the guides

The [documentation site](https://khalid999devs.github.io/react-native-pose-detection/) has a chat that answers from
the guides. It is built with [AI Connect](https://github.com/tensorpass/aiconnect), so each answer runs on the reader's
own AI account. The site has no server and pays nothing for it.

## What happens when someone asks

1. The reader's model gets the question and one tool, `search_guides`.
2. The tool runs in the page. It ranks the sections of `guides/` for the model's words and returns the best five.
3. The model answers from those sections and ends with a link to the one it used. The link opens that guide beside
   the chat, and the conversation stays where it is.

A reader with no AI account gets a few free answers a day from TensorPass. Those questions go to a model provider that
may train on them, and the open chat says so.

## The files

Everything is in `guides/.vitepress/theme/`.

| File | What it does |
| --- | --- |
| `chat.mjs` | The chat's instructions, questions, tool and settings |
| `search.mjs` | The ranking |
| `sections.data.mjs` | Splits the guides into sections when the site builds |
| `Home.vue`, `AskButton.vue` | The two ways in, on the home page and on every other page |
| `ask.css`, `home.css`, `panel.css` | The colors the site and the chat share, the home page, and the look of the open chat |
| `DemoStage.vue`, `CodeLines.vue` | The home page's demo: a trigger, and a phone that runs it |
| `Features.vue` | The home page's features, each drawn from the library's own numbers |
| `AgentPrompt.vue`, `prompt.data.mjs` | The setup prompt for a coding agent, made from the skill in the package |
| `pose.mjs`, `PoseFigure.vue` | The figure and its movements. Each one is counted by the rule the demo shows |

The guides themselves stay plain Markdown, so nothing here changes how they read on GitHub.

## Worth knowing

- **The site key is public.** It names the site and works only on its own address and on localhost.
- **`panel.css` names classes of the pinned version.** Open the chat and look at it again when that version goes up.
- **`LOADER_HASH` goes up with the version.** With an old hash the browser refuses the chat's script, and the button
  opens the site's search instead. Get the new one with
  `curl -s <the file's URL> | openssl dgst -sha384 -binary | base64`.
- **`Home.vue` is the site's first page.** `guides/README.md` is the same index for GitHub, and the site leaves its
  text out. A new guide goes in both, through the sidebar in `config.mjs`.
- **The chat loads on demand.** The page fetches it when the reader reaches for the button. Before that it costs one
  small script.
- **Event handlers stay in the guides.** The chat holds back an answer with code such as `onTrigger={...}` in a tag.
  `withoutHandlers` takes them out of what the model reads, and the instructions ask for them in words.
- **`keepTyping` in `chat.mjs` is a workaround.** Without it, "/" in a question opens the site's own search.
