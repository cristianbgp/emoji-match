#!/usr/bin/env bun
import { runCli } from "./cli.js";
import { CliError } from "./api/fetcher.js";

try {
  console.log(await runCli(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof CliError || error instanceof Error && error.name === "EmojiMatchError" ? error.message :
    "Emoji matching failed. Check your API connection or OpenAI configuration, then try again.");
  process.exitCode = 1;
}
