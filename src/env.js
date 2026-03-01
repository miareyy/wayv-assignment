import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().url(),
    DIRECT_URL: z.string().url().optional(),
    CODEFAST_API_URL: z.string().url().optional(),
    CODEFAST_API_KEY: z.string().optional(),
    OPENAI_API_URL: z.string().url().optional(),
    OPENAI_API_KEY: z.string().optional(),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
  },
  client: {
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
    CODEFAST_API_URL: process.env.CODEFAST_API_URL,
    CODEFAST_API_KEY: process.env.CODEFAST_API_KEY,
    OPENAI_API_URL: process.env.OPENAI_API_URL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    NODE_ENV: process.env.NODE_ENV,
  },
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
