import type { Transition } from "motion/react";

export const settle: Transition = { type: "spring", duration: 0.24, bounce: 0 };
export const fade: Transition = { duration: 0.1, ease: "easeOut" };
export const press: Transition = { type: "spring", duration: 0.15, bounce: 0 };
export const emojiPop: Transition = {
  type: "tween", duration: 0.32, times: [0, 0.5, 1],
  ease: ["easeOut", "easeInOut"],
};
