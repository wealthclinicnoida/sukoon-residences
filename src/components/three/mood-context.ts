"use client";

import { createContext, useContext } from "react";

/**
 * Which live mood a subtree reads (see liveMoodFor in mood.ts). A scope id rather
 * than the mood object itself, so frame callbacks fetch the mutable state by a
 * function call instead of mutating a value handed out by a hook.
 */
export const MoodScopeContext = createContext("main");

export const useMoodScope = () => useContext(MoodScopeContext);
