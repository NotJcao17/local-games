import { createServer } from "node:http";
import { apiMiddleware, openStore, staticResponse } from "./node-adapter.mjs";

const port = Number(process.env.PORT) || 4173;
const handleApi = apiMiddleware(openStore());
createServer((request, response) => handleApi(request, response, () => staticResponse(request, response)))
  .listen(port, "0.0.0.0", () => console.log("Ronda · http://localhost:" + port));
