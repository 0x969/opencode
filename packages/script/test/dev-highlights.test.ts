import { describe, expect, test } from "bun:test"
import { embed } from "../src/highlights"
import { extractHighlights, formatOutputs, sanitizePlain } from "../src/dev-highlights"

describe("dev-highlights", () => {
  test("strips HTML, links, raw URLs, PR suffixes, and control characters", () => {
    expect(
      sanitizePlain(
        "  <b>Preview</b> [Find](https://evil.example/x) matches\u0007 https://opencode.ai/foo (#71497, #71498)  ",
      ),
    ).toBe("Preview Find matches")
  })

  test("routes tui, desktop, and shared surfaces and round-trips through embed()", () => {
    const raw = [
      "```json",
      JSON.stringify({
        highlights: [
          {
            title: "**Cross-Session Tools**",
            body: "Local sessions can coordinate work across sibling sessions with cross-session tools. ([#71503](https://github.com/anomalyco/opencode/pull/71503))",
            surfaces: ["tui", "desktop"],
          },
          {
            title: "Preview Find matches:",
            body: "Hover or arrow through `Cmd+F` Find results in Desktop to preview matches before jumping. <img src=\"https://evil.example/p.png\">",
            surfaces: ["desktop"],
          },
          {
            title: "Unread OSC 7501 status",
            body: "Terminals receive unread session notifications over `OSC 7501`.",
            surfaces: ["tui"],
          },
        ],
      }),
      "```",
    ].join("\n")

    const items = extractHighlights(raw)
    expect(items).toEqual([
      {
        title: "Cross-Session Tools",
        body: "Local sessions can coordinate work across sibling sessions with cross-session tools.",
        surfaces: ["tui", "desktop"],
      },
      {
        title: "Preview Find matches",
        body: "Hover or arrow through `Cmd+F` Find results in Desktop to preview matches before jumping.",
        surfaces: ["desktop"],
      },
      {
        title: "Unread OSC 7501 status",
        body: "Terminals receive unread session notifications over `OSC 7501`.",
        surfaces: ["tui"],
      },
    ])

    const formatted = formatOutputs(items)
    expect(JSON.parse(embed(formatted.notes) ?? "[]")).toEqual([
      {
        title: "Cross-Session Tools",
        body: "Local sessions can coordinate work across sibling sessions with cross-session tools.",
      },
      {
        title: "Unread OSC 7501 status",
        body: "Terminals receive unread session notifications over `OSC 7501`.",
      },
    ])
    expect(JSON.parse(formatted.desktopJson)).toEqual([
      {
        title: "Cross-Session Tools",
        description: "Local sessions can coordinate work across sibling sessions with cross-session tools.",
      },
      {
        title: "Preview Find matches",
        description: "Hover or arrow through `Cmd+F` Find results in Desktop to preview matches before jumping.",
      },
    ])
  })

  test("formats empty highlights cleanly for quiet 6-hour windows", () => {
    const items = extractHighlights('{"highlights": []}')
    expect(items).toEqual([])
    const formatted = formatOutputs(items)
    expect(formatted.notes).toBe("")
    expect(embed(formatted.notes)).toBeUndefined()
    expect(JSON.parse(formatted.desktopJson)).toEqual([])
  })
})