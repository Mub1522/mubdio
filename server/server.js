import 'dotenv/config';
import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { log } from './utils/log.js'

const app = express();
const PORT = process.env.PORT || 3000;
const FFMPEG_PATH = process.env.FFMPEG_PATH || 'ffmpeg';
const DEFAULT_DEVICE = process.env.AUDIO_DEVICE || 'CABLE Output (VB-Audio Virtual Cable)';

// Listar dispositivos dshow con ffmpeg (Windows)
function listDshowAudioDevices() {
    return new Promise((resolve, reject) => {
        const args = ['-hide_banner', '-list_devices', 'true', '-f', 'dshow', '-i', 'dummy'];
        const ff = spawn(FFMPEG_PATH, args, { stdio: ['ignore', 'ignore', 'pipe'] });

        let err = '';
        ff.stderr.on('data', d => (err += d.toString()));
        ff.on('error', reject);
        ff.on('close', () => {
            const lines = err.split(/\r?\n/);
            const devices = [];

            // 1) Coincide líneas tipo:  [dshow @ ...] "Nombre del dispositivo" (audio)
            const reAudioLine = /"(.+?)"\s+\(audio\)/i;

            // 2) (Opcional) Si tuvieras el encabezado clásico, aún funciona:
            let inAudioBlock = false;

            for (const raw of lines) {
                const line = raw.trim();
                // log(line);

                if (/DirectShow audio devices/i.test(line)) {
                    inAudioBlock = true;
                    continue;
                }
                if (inAudioBlock && /DirectShow video devices/i.test(line)) {
                    inAudioBlock = false;
                    continue;
                }

                // Detectar líneas con (audio)
                const mAudio = reAudioLine.exec(line);
                if (mAudio) {
                    // console.log(mAudio)
                    devices.push(mAudio[1]);
                    continue;
                }

                // Fallback: si alguna build imprime solo Nombre dentro del bloque de audio
                if (inAudioBlock) {
                    const mNameOnly = line.match(/^"(.+?)"$/);

                    if (mNameOnly) {
                        devices.push(mNameOnly[1]);
                        continue;
                    }
                }
            }

            resolve(devices);
        });
    });
}

// GET /devices: lista de dispositivos de audio capturables
app.get('/devices', async (_req, res) => {
    try {
        const devices = await listDshowAudioDevices();
        res.json({ devices });
    } catch (e) {
        res.status(500).json({ error: 'No se pudieron listar dispositivos', detail: String(e) });
    }
});

// GET /stream?device=<nombre exacto>
app.get('/stream', (req, res) => {
    const device = req.query.device ? String(req.query.device) : DEFAULT_DEVICE;

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');

    const args = [
        '-f', 'dshow',
        '-i', `audio=${device}`,
        // Opcional: menos ganancia o normalización distinta
        '-af', 'volume=2.0',
        '-acodec', 'libmp3lame',
        '-ar', '44100',
        '-b:a', '192k',
        '-f', 'mp3',
        'pipe:1'
    ];

    /* 
        stdin: Enviar algo a ffmpeg
        stdout: Leer datos de ffmpeg
        stderr: Logs de ffmpeg
    */
    const ff = spawn(FFMPEG_PATH, args, { stdio: ['ignore', 'pipe', 'pipe'] });

    ff.stderr.on('data', d => {
        // Descomenta para ver logs:
        // process.stdout.write(d.toString());
    });

    ff.stdout.pipe(res);

    ff.on('close', () => {
        if (!res.headersSent) res.status(500);
        res.end();
    });

    req.on('close', () => {
        if (ff && !ff.killed) {
            ff.kill('SIGTERM');
            setTimeout(() => { if (!ff.killed) ff.kill('SIGKILL'); }, 1200);
        }
    });
});

// Servir build
const webBuild = path.join(process.cwd(), '..', 'web', 'dist');
if (fs.existsSync(webBuild)) {
    app.use(express.static(webBuild));
    app.get('/', (_req, res) => res.sendFile(path.join(webBuild, 'index.html')));
}

app.listen(PORT, () => {
    console.log(`Server on http://localhost:${PORT}`);
});
