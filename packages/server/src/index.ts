import { listen } from '@colyseus/tools';
import appConfig from './app-config.js';

listen(appConfig, Number(process.env.PORT ?? 2567));
