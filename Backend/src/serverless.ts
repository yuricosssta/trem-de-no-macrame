import express, { Express, Request, Response } from 'express';
import { createNestApp } from 'src/app.factory';

let cachedServerPromise: Promise<Express> | null = null;

function bootstrapServerless(): Promise<Express> {
  if (!cachedServerPromise) {
    cachedServerPromise = (async () => {
      const server = express();
      const app = await createNestApp(server);
      await app.init();
      return server;
    })().catch((error) => {
      cachedServerPromise = null;
      throw error;
    });
  }

  return cachedServerPromise;
}

export default async function handler(
  req: Request,
  res: Response,
): Promise<void> {
  const server = await bootstrapServerless();
  await new Promise<void>((resolve) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    server(req, res);
  });
}
