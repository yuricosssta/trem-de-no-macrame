import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createNestApp } from 'src/app.factory';

async function bootstrap(): Promise<void> {
  const app = await createNestApp();
  const config = app.get(ConfigService);
  const port = config.get<number>('PORT') ?? 3001;

  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(`trem de nó Backend rodando em http://localhost:${port}`);
  console.log('Aqui você pode o que quiser');
}

void bootstrap();
