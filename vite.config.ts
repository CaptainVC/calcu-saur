import { existsSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { viteSingleFile } from "vite-plugin-singlefile"

// Your own numbers live in a gitignored file. CI, fresh clones and tests use the committed example instead.
const localData = resolve(import.meta.dirname, "src/data/salary-data.json")
const exampleData = resolve(import.meta.dirname, "src/data/salary-data.example.json")
const dataFile = existsSync(localData) && !process.env.VITEST ? localData : exampleData

// Builds to one self-contained HTML file so it can be opened straight from disk (file://).
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@data/salary-data.json": dataFile,
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
