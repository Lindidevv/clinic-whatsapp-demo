import { MemoryClinicStore } from "./memory-store";
import { PrismaClinicStore } from "./prisma-store";
import type { ClinicStore } from "./types";

const globalForStore = globalThis as unknown as {
  __clinicMemoryStore?: MemoryClinicStore;
  __clinicPrismaStore?: PrismaClinicStore;
};

export function getStorageMode(): "postgres" | "memory" {
  return process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0
    ? "postgres"
    : "memory";
}

export function getClinicStore(): ClinicStore {
  if (getStorageMode() === "postgres") {
    if (!globalForStore.__clinicPrismaStore) {
      globalForStore.__clinicPrismaStore = new PrismaClinicStore();
    }
    return globalForStore.__clinicPrismaStore;
  }

  if (!globalForStore.__clinicMemoryStore) {
    globalForStore.__clinicMemoryStore = new MemoryClinicStore();
  }
  return globalForStore.__clinicMemoryStore;
}
