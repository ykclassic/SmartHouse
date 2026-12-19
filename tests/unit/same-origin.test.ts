import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "@/lib/http/origin";

describe("isSameOriginRequest", () => {
  it("accepts an exact same-origin request", () => {
    expect(isSameOriginRequest(new Request("https://house.example.test/api/state", {
      method: "POST",
      headers: { origin: "https://house.example.test" },
    }))).toBe(true);
  });

  it("rejects a cross-origin request", () => {
    expect(isSameOriginRequest(new Request("https://house.example.test/api/state", {
      method: "POST",
      headers: { origin: "https://attacker.example.test" },
    }))).toBe(false);
  });

  it("rejects a missing or malformed origin", () => {
    expect(isSameOriginRequest(new Request("https://house.example.test/api/state", { method: "POST" }))).toBe(false);
    expect(isSameOriginRequest(new Request("https://house.example.test/api/state", {
      method: "POST",
      headers: { origin: "not a url" },
    }))).toBe(false);
  });

  it("does not treat sibling subdomains as same-origin", () => {
    expect(isSameOriginRequest(new Request("https://house.example.test/api/state", {
      method: "POST",
      headers: { origin: "https://preview.example.test" },
    }))).toBe(false);
  });
});
