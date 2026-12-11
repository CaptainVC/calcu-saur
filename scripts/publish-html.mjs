// Copies the single-file build next to package.json so it can be double-clicked.
import { copyFileSync } from "node:fs"

copyFileSync("dist/index.html", "salary-calculator.html")
console.log("✓ salary-calculator.html updated")
