import fs from 'fs';
import path from 'path';
import 'dotenv/config';

const logFile = path.resolve(process.cwd(), process.env.LOG_FILE || 'logs/server.log');

fs.mkdirSync(path.dirname(logFile), { recursive: true });

export function log(msg) {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    fs.appendFileSync(logFile, line, 'utf8');
}
