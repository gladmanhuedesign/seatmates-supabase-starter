import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public: people in an inner circle without a Rowbird account open these from a personal link.
// The random token in the link is the only credential, and only that offer's basics are returned.
const tokenInput = z.object({ token: z.string().regex(/^[a-f0-9]{48}$/) });

export const getContactClaim = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenInput.parse(d))
  .handler(async ({ data }) => {
    const { loadContactClaim } = await import("./contact-claims.server");
    return loadContactClaim(data.token);
  });

export const answerContactClaim = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenInput.extend({ answer: z.enum(["claim", "pass"]) }).parse(d))
  .handler(async ({ data }) => {
    const { respondToContactClaim } = await import("./contact-claims.server");
    return respondToContactClaim(data.token, data.answer);
  });
