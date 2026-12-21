import express, { Express, Request, Response } from 'express';
import { createNestApp } from 'src/app.factory';

let cachedServer: Express | null = null;

async function bootstrapServerless(): Promise<Express> {
  if (cachedServer) {
    return cachedServer;
  }

  const server = express();
  const app = await createNestApp(server);
  await app.init();

  cachedServer = server;
  return server;
}

export default async function handler(
  req: Request,
  res: Response,
): Promise<void> {
  const server = await bootstrapServerless();
  server(req, res);
}
