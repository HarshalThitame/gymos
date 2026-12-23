import assert from "node:assert/strict";
import { privateChat } from "../staging/pair-telegram.mjs";

const challenge = "/start fixture";
const message = { chat: { id: 42, type: "private" }, from: { id: 42, is_bot: false }, text: challenge };
const rejected = [{}, { message: { ...message, text: "/start old" } },
  { message: { ...message, chat: { id: 42, type: "group" } } },
  { message: { ...message, from: { id: 41, is_bot: false } } },
  { message: { ...message, from: { id: 42, is_bot: true } } }];
assert.equal(privateChat(rejected, challenge), undefined);
assert.equal(privateChat([...rejected, { message }], challenge), 42);
