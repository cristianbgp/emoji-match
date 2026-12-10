import { parseArgs } from "node:util";
import type { EmojiMatcher, MatcherOptions } from "@cristianbgp/emoji-match-core";
import type { ZodType } from "zod";
import { matchEmoji, prepareEmojiIndex } from "./api/generated.js";
import { IndexResult, MatchResult, MessageInput } from "./api/schemas.js";
import { CliError, DEFAULT_API_URL } from "./api/fetcher.js";

const help = `Emoji Match — describe a message with one emoji.

Usage:
  emoji-match match "Let's order pizza" [--json]
  emoji-match prepare [--json]

Options:
  --json               Print the complete structured result
  --api                Use the API even when OPENAI_API_KEY is set
  --direct             Use your own OPENAI_API_KEY directly
  --api-url <origin>   Override the API origin (API mode only)
  --cache-dir <path>   Override the local embedding cache (direct mode only)
  --help               Show this help

Without OPENAI_API_KEY, uses the Emoji Match API:
  ${DEFAULT_API_URL}
With OPENAI_API_KEY, calls OpenAI directly using your own key.
EMOJI_MATCH_API_URL can override the API origin for local/self-hosted use.
The planned public API must be deployed before its default URL can be used.
Matching and catalog preparation use OpenAI API credits in either mode.
`;

type Environment = Record<string, string | undefined>;
type Dependencies = {
  env?: Environment;
  fetch?: typeof globalThis.fetch;
  createDirectMatcher?: (options: MatcherOptions) => EmojiMatcher | Promise<EmojiMatcher>;
};

function validResponse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new CliError("The Emoji Match API returned an invalid response. Check the server version and try again.");
  return result.data;
}

/** Execute a command with explicit environment and transport boundaries. */
export async function runCli(args: string[], dependencies: Dependencies = {}): Promise<string> {
  const env = dependencies.env ?? process.env;
  let parsed;
  try {
    parsed = parseArgs({ args, allowPositionals: true, options: {
      json: { type: "boolean" }, help: { type: "boolean" }, api: { type: "boolean" }, direct: { type: "boolean" },
      "api-url": { type: "string" }, "cache-dir": { type: "string" },
    } });
  } catch { throw new CliError("Invalid command. Run emoji-match --help for usage."); }
  const { values, positionals } = parsed;
  if (values.help || positionals.length === 0) return help;
  const [command, ...words] = positionals;
  if (command !== "match" && command !== "prepare" || command === "prepare" && words.length) {
    throw new CliError("Invalid command. Run emoji-match --help for usage.");
  }
  const message = words.join(" ").trim();
  if (command === "match" && !MessageInput.safeParse({ message }).success) {
    throw new CliError("Enter a message between 1 and 2,000 characters.");
  }
  if (values.api && values.direct) throw new CliError("Choose either --api or --direct.");
  const key = env.OPENAI_API_KEY?.trim();
  const direct = Boolean(values.direct || (!values.api && !values["api-url"] && key));
  if (direct && !key) throw new CliError("Set OPENAI_API_KEY to use direct mode.");
  if (direct && values["api-url"]) throw new CliError("--api-url only applies to API mode.");
  if (!direct && values["cache-dir"]) throw new CliError("--cache-dir only applies to direct mode with your own OPENAI_API_KEY.");

  let matcher: Pick<EmojiMatcher, "assignEmoji" | "prepareIndex">;
  if (direct) {
    const create = dependencies.createDirectMatcher ?? (async (options: MatcherOptions) =>
      (await import("@cristianbgp/emoji-match-core")).createEmojiMatcher(options));
    matcher = await create({ apiKey: key, cacheDir: values["cache-dir"] ?? env.EMOJI_MATCH_CACHE_DIR });
  } else {
    const options = { baseUrl: values["api-url"] ?? env.EMOJI_MATCH_API_URL ?? DEFAULT_API_URL, fetch: dependencies.fetch };
    matcher = {
      assignEmoji: async (input) => validResponse(MatchResult, await matchEmoji({ message: input }, options)),
      prepareIndex: async () => validResponse(IndexResult, await prepareEmojiIndex(options)),
    };
  }
  if (command === "prepare") {
    const result = await matcher.prepareIndex();
    return values.json ? JSON.stringify(result, null, 2) :
      `${result.cacheHit ? "Reused" : "Prepared"} the index of ${result.count.toLocaleString()} base emojis.`;
  }
  const result = await matcher.assignEmoji(message);
  if (values.json) return JSON.stringify(result, null, 2);
  if (result.status === "matched") return `${result.emoji}  ${result.name}`;
  return result.status === "refused" ? "OpenAI declined this selection." : "No clear emoji match.";
}
