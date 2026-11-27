import "server-only";
import { createCore } from "@/core";
import { db } from "./db";

export const core = createCore({ db, clock: { now: () => new Date() } });
