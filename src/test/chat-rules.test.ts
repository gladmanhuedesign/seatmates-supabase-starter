import { describe, expect, it } from "vitest";
import { conversationKindForRecipients, directConversationKey } from "@/lib/rules";

describe("chat conversation rules", () => {
  it("uses a one-to-one conversation for one selected recipient", () => {
    expect(conversationKindForRecipients(1)).toBe("direct");
  });

  it("uses a custom group conversation for two or more selected recipients", () => {
    expect(conversationKindForRecipients(2)).toBe("custom");
    expect(conversationKindForRecipients(5)).toBe("custom");
  });

  it("requires at least one recipient", () => {
    expect(() => conversationKindForRecipients(0)).toThrow("Choose at least one person");
  });

  it("uses the same direct-chat key regardless of who starts the chat", () => {
    expect(directConversationKey("user-b", "user-a")).toBe("user-a:user-b");
    expect(directConversationKey("user-a", "user-b")).toBe("user-a:user-b");
  });
});
