#!/usr/bin/env node
import { main } from './main';

// Not process.exit(), which could cut the output short when it is piped.
process.exitCode = await main(process.argv.slice(2));
