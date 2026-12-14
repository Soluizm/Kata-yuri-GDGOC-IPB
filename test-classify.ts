import { classifyMessage } from "./src/lib/agent/classify";

classifyMessage(
  "Halo kak, aku Dina. Pesan 2 brownies coklat, ambil sore ya. Aku alergi kacang."
)
  .then((r) => console.log(JSON.stringify(r, null, 2)))
  .catch(console.error);