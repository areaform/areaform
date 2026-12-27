#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './server.ts';

// One server, so one Draft, for the connection; it answers the 2026-07-28 protocol and the older ones.
serveStdio(() => createServer());
