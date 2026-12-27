import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DemoConfigSchema } from "./demo-schema";

const SCRIPT_PATH = path.resolve(process.cwd(), "scripts/add-demo.mjs");

describe("scripts/add-demo.mjs CLI", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("generates validated demos/<slug>.json and static demos.generated.ts with privacy default", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "add-demo-test-"));
    tempDirs.push(tmp);

    const demosDir = path.join(tmp, "demos");
    const generatedFile = path.join(tmp, "src", "config", "demos.generated.ts");
    const leadFile = path.join(tmp, "lead.json");

    fs.writeFileSync(
      leadFile,
      JSON.stringify({
        slug: "alba-accounting-nyc",
        demoType: "automation",
        sector: "accounting",
        name: "Alba Tax & Accounting LLC",
        city: "Bronx, NY",
        country: "US",
        phoneDisplay: "+1 (718) 555-0142",
        offers: [
          { name: "LLC Tax Strategy", price: 250 },
          { name: "Monthly Bookkeeping", price: 450 },
        ],
      }),
      "utf8",
    );

    const stdout = execFileSync(
      process.execPath,
      [
        SCRIPT_PATH,
        "--input",
        leadFile,
        "--demos-dir",
        demosDir,
        "--generated-file",
        generatedFile,
      ],
      { encoding: "utf8" },
    );

    const report = JSON.parse(stdout) as {
      ok: boolean;
      slug: string;
      route: string;
      liveUrl: string;
      listedInSwitcher: boolean;
      currency: { code: string; symbol: string };
      defaultLang: string;
    };

    expect(report.ok).toBe(true);
    expect(report.slug).toBe("alba-accounting-nyc");
    expect(report.route).toBe("/demo/alba-accounting-nyc");
    expect(report.liveUrl).toBe(
      "https://clinic-whatsapp-demo-chi.vercel.app/demo/alba-accounting-nyc",
    );
    expect(report.listedInSwitcher).toBe(false);
    expect(report.currency).toEqual({ code: "USD", symbol: "$" });
    expect(report.defaultLang).toBe("en");

    const writtenJson = JSON.parse(
      fs.readFileSync(path.join(demosDir, "alba-accounting-nyc.json"), "utf8"),
    );
    const validated = DemoConfigSchema.parse(writtenJson);
    expect(validated.listedInSwitcher).toBe(false);
    expect(validated.escalationMode).toBe("priority-human");
    expect(validated.services).toHaveLength(2);

    const generatedTs = fs.readFileSync(generatedFile, "utf8");
    expect(generatedTs).toContain('import demo_0 from "../../demos/alba-accounting-nyc.json";');
    expect(generatedTs).toContain('"alba-accounting-nyc": DemoConfigSchema.parse(demo_0),');
    expect(generatedTs).not.toContain("fs.");
  });

  it("supports --sync-only and exits non-zero on invalid lead payloads", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "add-demo-err-"));
    tempDirs.push(tmp);

    const demosDir = path.join(tmp, "demos");
    const generatedFile = path.join(tmp, "src", "config", "demos.generated.ts");

    const syncOut = execFileSync(
      process.execPath,
      [
        SCRIPT_PATH,
        "--sync-only",
        "--demos-dir",
        demosDir,
        "--generated-file",
        generatedFile,
      ],
      { encoding: "utf8" },
    );
    expect(JSON.parse(syncOut).totalGeneratedDemos).toBe(0);
    expect(fs.readFileSync(generatedFile, "utf8")).toContain("export const GENERATED_DEMOS");

    const badLead = path.join(tmp, "bad.json");
    fs.writeFileSync(badLead, JSON.stringify({ name: "No Services Inc", city: "NYC" }), "utf8");
    expect(() =>
      execFileSync(
        process.execPath,
        [
          SCRIPT_PATH,
          "--input",
          badLead,
          "--demos-dir",
          demosDir,
          "--generated-file",
          generatedFile,
        ],
        { stdio: "pipe" },
      ),
    ).toThrow();
  });
});
