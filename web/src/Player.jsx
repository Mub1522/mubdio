import { useEffect, useMemo, useState } from 'react';

export default function Player() {
    const [devices, setDevices] = useState([]);
    const [device, setDevice] = useState('');

    useEffect(() => {
        fetch('/devices')
            .then(r => r.json())
            .then(data => {
                // console.log(data)
                setDevices(data.devices ?? []);
                if (data.devices?.length) setDevice(data.devices[0]);
            })
            .catch(() => setDevices([]));
    }, []);

    const streamUrl = useMemo(() => {
        if (!device) return '';
        const q = new URLSearchParams({ device });
        return `/stream?${q.toString()}`;
    }, [device]);

    return (
        <div style={{ padding: 16, maxWidth: 600 }}>
            <h2>Mubeat - Panel de anfitrion</h2>

            {/* Audio devices */}
            <label>
                Dispositivo de captura:
                <select
                    value={device}
                    onChange={(e) => setDevice(e.target.value)}
                    style={{ marginLeft: 8 }}
                >
                    {devices.map(d => (
                        <option key={d} value={d}>{d}</option>
                    ))}
                </select>
            </label>

            {/* Audio stream */}
            <div style={{ marginTop: 16 }}>
                {streamUrl ? (
                    <audio src={streamUrl} controls preload="none" />
                ) : (
                    <p>Selecciona un dispositivo…</p>
                )}
            </div>

            <p style={{ marginTop: 16, fontSize: 12, opacity: 0.7 }}>
                Consejo: enruta Spotify o cualquier otro programa de audio a <b>CABLE Input (VB-Audio Virtual Cable)</b> en la configuración de sonido en Windows, y selecciona <b>CABLE Output</b> en este menu.
            </p>
        </div>
    );
}
