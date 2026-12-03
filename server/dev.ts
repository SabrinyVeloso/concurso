import "dotenv/config";
import { createServer } from "node:http";
import { handleApiRequest } from "./api.js";

const port = Number(process.env.API_PORT ?? 3001);
const server = createServer((request, response) => {
  void handleApiRequest(request, response);
});

server.listen(port, "127.0.0.1", () => {
  console.info(`SETEC Study API listening on http://127.0.0.1:${port}`);
});
