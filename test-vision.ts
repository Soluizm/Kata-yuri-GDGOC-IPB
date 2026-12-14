import { readFileSync } from "node:fs";
import { readReceipt } from "./src/lib/agent/vision";

readReceipt(readFileSync("bukti.jpg").toString("base64"), "image/jpeg")
  .then(console.log)
  .catch(console.error);